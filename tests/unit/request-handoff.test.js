import test from "node:test";
import assert from "node:assert/strict";
import { RequestCollaborationService } from "../../src/supply-requests/application/request-collaboration.service.js";
import { HttpRequestCollaborationRepository } from "../../src/supply-requests/infrastructure/http-request-collaboration.repository.js";

const ANALYST = "11111111-1111-1111-1111-111111111111";
const OTHER = "22222222-2222-2222-2222-222222222222";
const request = (overrides = {}) => ({
  requestId: "r1", version: 3, assignedAnalystId: null, ...overrides,
});
function recorder(response) {
  const calls = [];
  const http = {
    request: async (path, init = {}) => {
      calls.push({ path, body: init.body ? JSON.parse(init.body) : null, init });
      return response;
    },
  };
  http.calls = calls;
  return http;
}

// US-TB05 E1: el traspaso vincula quién entrega, quién recibe, el siguiente paso y la nota de contexto.
test("US-TB05 E1 — a reassignment carries the next step and context note to the handoff", async () => {
  const http = recorder({ requestId: "r1", assignedAnalystId: OTHER, items: [] });
  const service = new RequestCollaborationService(new HttpRequestCollaborationRepository(http));
  const assigned = request({ assignedAnalystId: ANALYST });
  await service.assign(assigned, OTHER, "Redistribución de carga", "Verificar la cotización pendiente", "El proveedor ya confirmó precio");
  assert.deepEqual(http.calls[0].body, {
    analystId: OTHER,
    reason: "Redistribución de carga",
    expectedVersion: 3,
    nextStep: "Verificar la cotización pendiente",
    contextNote: "El proveedor ya confirmó precio",
  });
});

test("US-TB05 — a first assignment without a handoff omits next step and context note from the request", async () => {
  const http = recorder({ requestId: "r1", assignedAnalystId: ANALYST, items: [] });
  const service = new RequestCollaborationService(new HttpRequestCollaborationRepository(http));
  await service.assign(request(), ANALYST, "");
  assert.deepEqual(http.calls[0].body, { analystId: ANALYST, reason: null, expectedVersion: 3 });
  assert.equal("nextStep" in http.calls[0].body, false);
});

// US-TB05 E2: el nuevo responsable recupera el siguiente paso y la nota de contexto sin alterar el estado.
test("US-TB05 E2 — the assignment history exposes the handoff's next step and context note to the new analyst", async () => {
  const http = recorder([
    { id: "a1", previousAnalystId: ANALYST, analystId: OTHER, assignedBy: "manager-1", assignedAt: "2026-12-01T00:00:00Z",
      reason: "Redistribución", nextStep: "Verificar la cotización pendiente", contextNote: "El proveedor ya confirmó precio" },
  ]);
  const service = new RequestCollaborationService(new HttpRequestCollaborationRepository(http));
  const history = await service.assignmentHistory("r1");
  assert.equal(history[0].nextStep, "Verificar la cotización pendiente");
  assert.equal(history[0].contextNote, "El proveedor ya confirmó precio");
});
