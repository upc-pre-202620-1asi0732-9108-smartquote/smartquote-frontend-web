import test from "node:test";
import assert from "node:assert/strict";
import { PurchaseRequestService } from "../../src/supply-requests/application/purchase-request.service.js";
import { HttpPurchaseRequestRepository } from "../../src/supply-requests/infrastructure/http-purchase-request.repository.js";
import { PurchaseRequest } from "../../src/supply-requests/domain/purchase-request.entity.js";

const REQUEST = "11111111-1111-1111-1111-111111111111";
const draft = (extra = {}) => new PurchaseRequest({
  requestId: REQUEST, status: "Draft", version: 2, requesterId: "req", items: [], ...extra,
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

// US-TB02 E1: el ajuste se conserva solo en el borrador, sin tocar la programación.
test("US-TB02 E1 — adjusting a generated draft's occurrence saves only that draft, unvalidated", async () => {
  const http = recorder({ draftId: "d1", requestId: REQUEST, scheduleOccurrenceId: "occ1", status: "Draft", version: 3, content: {} });
  const service = new PurchaseRequestService(new HttpPurchaseRequestRepository(http));
  const content = { requiredDate: "2026-12-05", priority: "Normal", items: [{ description: "Alimento", quantity: 800, unitOfMeasure: "kg", requirements: [] }] };
  const result = await service.saveDraftProgress(draft(), content);
  assert.equal(http.calls[0].path, `/purchase-requests/${REQUEST}/draft/capture`);
  assert.equal(http.calls[0].init.method, "PUT");
  assert.deepEqual(http.calls[0].body, { content, expectedVersion: 2 });
  assert.equal(result.version, 3);
});

test("US-TB02 — only a request currently in Draft status can have its occurrence adjusted", async () => {
  const http = recorder({});
  const service = new PurchaseRequestService(new HttpPurchaseRequestRepository(http));
  await assert.rejects(
    async () => service.saveDraftProgress(draft({ status: "Submitted" }), { requiredDate: null, priority: "Normal", items: [] }),
    { code: "draftOnly" },
  );
  assert.equal(http.calls.length, 0);
});

// US-TB02 E2: el envío con un requisito obligatorio incompleto deja el borrador sin enviar.
test("US-TB02 E2 — submitting an occurrence's draft is a separate, fully-validated step", async () => {
  const http = recorder({ requestId: REQUEST, status: "Submitted", items: [] });
  const service = new PurchaseRequestService(new HttpPurchaseRequestRepository(http));
  await service.submitDraft(draft());
  assert.equal(http.calls[0].path, `/purchase-requests/${REQUEST}/submit`);
  assert.deepEqual(http.calls[0].body, { expectedVersion: 2 });
});

// US-TB02 E1: reabrir la ocurrencia debe recuperar el último avance guardado, no la plantilla original.
test("US-TB02 E1 — reopening an occurrence reads back its last saved progress", async () => {
  const http = recorder({ draftId: "d1", requestId: REQUEST, status: "Draft", version: 3,
    content: { requiredDate: "2026-12-07", priority: "Normal", items: [{ description: "Maiz", quantity: 350, unitOfMeasure: "kg", requirements: [] }] } });
  const service = new PurchaseRequestService(new HttpPurchaseRequestRepository(http));
  const progress = await service.draftProgress(draft());
  assert.equal(http.calls[0].path, `/purchase-requests/${REQUEST}/draft`);
  assert.equal(progress.content.items[0].quantity, 350);
});

test("US-TB02 — reading an occurrence's progress is restricted to a request currently in Draft status", async () => {
  const http = recorder({});
  const service = new PurchaseRequestService(new HttpPurchaseRequestRepository(http));
  await assert.rejects(
    async () => service.draftProgress(draft({ status: "Submitted" })),
    { code: "draftOnly" },
  );
  assert.equal(http.calls.length, 0);
});
