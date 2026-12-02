import test from "node:test";
import assert from "node:assert/strict";
import { EvaluationService } from "../../src/evaluation-simulation/application/evaluation.service.js";
import { HttpEvaluationRepository } from "../../src/evaluation-simulation/infrastructure/http-evaluation.repository.js";

// US-TB04 E1: validación o contrato del cliente; los dobles no prueban persistencia.
test("US-TB04 E1 — previewing a distributed variant requires a scenario, an item and a quotation", async () => {
  let calls = 0;
  const service = new EvaluationService({ previewDistributed: async () => { calls++; } });
  await assert.rejects(
    async () => service.previewDistributed("scenario-1", null, "quote-1"),
    { code: "distributedPinRequired" },
  );
  assert.equal(calls, 0);
});

test("US-TB04 E1 — a viable fixed-supplier variant returns the baseline, the variant and their difference", async () => {
  let sent;
  const service = new EvaluationService({
    previewDistributed: async (scenarioId, requestedItemId, quotationId) => {
      sent = { scenarioId, requestedItemId, quotationId };
      return {
        canUseVariant: true,
        baseline: { totalPen: 1000 },
        variant: { totalPen: 1100, allocations: [] },
        differencePen: 100,
        issues: [],
      };
    },
  });
  const preview = await service.previewDistributed("scenario-1", "item-1", "quote-1");
  assert.deepEqual(sent, { scenarioId: "scenario-1", requestedItemId: "item-1", quotationId: "quote-1" });
  assert.equal(preview.differencePen, 100);
});

// US-TB04 E2: la oferta fijada no elegible identifica el ítem y el motivo, sin devolver una combinación viable.
test("US-TB04 E2 — a quotation that is not eligible for the fixed item is reported with an issue, not a combination", async () => {
  const repository = new HttpEvaluationRepository({
    request: async () => ({
      scenarioId: "scenario-1", criteriaVersion: 1, requestId: "req-1", operationDate: "2026-12-01",
      exchangeRate: null, pin: { requestedItemId: "item-1", quotationId: "quote-1" },
      canUseVariant: false, baseline: { isComplete: true, allocations: [], uncoveredItemIds: [], totalPen: 1000 },
      variant: null, differencePen: null, candidates: [],
      issues: [{ code: "ITEM_NOT_COVERED", requestedItemId: "item-1", message: "La oferta fijada no cubre la cantidad requerida." }],
    }),
  });
  const preview = await repository.previewDistributed("scenario-1", "item-1", "quote-1");
  assert.equal(preview.canUseVariant, false);
  assert.equal(preview.variant, null);
  assert.equal(preview.issues[0].code, "ITEM_NOT_COVERED");
});
