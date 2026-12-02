import test from "node:test";
import assert from "node:assert/strict";
import { Quotation } from "../../src/quotation-intake/domain/quotation.entity.js";
import { QuotationService } from "../../src/quotation-intake/application/quotation.service.js";

const candidateA = { id: "cand-a", value: "100.00", evidence: { pageNumber: 1, fragment: "S/ 100.00" } };
const candidateB = { id: "cand-b", value: "120.00", evidence: { pageNumber: 2, fragment: "S/ 120.00" } };
const conflictedQuote = {
  quotationId: "q1",
  version: 2,
  fields: [
    { fieldId: "f1", fieldPath: "lines[0].unitPrice", hasPendingConflict: true, candidates: [candidateA, candidateB] },
    { fieldId: "f2", fieldPath: "currency", hasPendingConflict: false, candidates: [] },
  ],
};

// US-TB06 E1: validación o contrato del cliente; los dobles no prueban persistencia.
test("US-TB06 E1 — a field without a pending conflict cannot be resolved", async () => {
  let calls = 0;
  const service = new QuotationService({
    resolveConflict: async () => {
      calls++;
    },
  });
  await assert.rejects(
    async () => service.resolveConflict(conflictedQuote, "f2", "cand-a", "Confirmed in page 1"),
    { code: "fieldReadOnly" },
  );
  assert.equal(calls, 0);
});

test("US-TB06 E1 — a candidate outside the conflict's own list is rejected", async () => {
  let calls = 0;
  const service = new QuotationService({
    resolveConflict: async () => {
      calls++;
    },
  });
  await assert.rejects(
    async () => service.resolveConflict(conflictedQuote, "f1", "not-a-real-candidate", "Confirmed"),
    { code: "invalidRequirement" },
  );
  assert.equal(calls, 0);
});

test("US-TB06 E1 — resolving without a reason is rejected before calling the API", async () => {
  let calls = 0;
  const service = new QuotationService({
    resolveConflict: async () => {
      calls++;
    },
  });
  await assert.rejects(
    async () => service.resolveConflict(conflictedQuote, "f1", "cand-b", "   "),
    { code: "reasonRequired" },
  );
  assert.equal(calls, 0);
});

// US-TB06 E2: validación o contrato del cliente; los dobles no prueban persistencia.
test("US-TB06 E2 — a documented candidate resolves the conflict with the trimmed reason", async () => {
  let sent;
  const service = new QuotationService({
    resolveConflict: async (quote, fieldId, candidateId, reason) => {
      sent = { quote, fieldId, candidateId, reason };
    },
  });
  await service.resolveConflict(conflictedQuote, "f1", "cand-b", "  Matches the signed page.  ");
  assert.deepEqual(sent, {
    quote: conflictedQuote,
    fieldId: "f1",
    candidateId: "cand-b",
    reason: "Matches the signed page.",
  });
});

test("Quotation.validateConflictResolution requires a non-blank reason", () => {
  assert.throws(() => Quotation.validateConflictResolution(""), { code: "reasonRequired" });
  assert.doesNotThrow(() => Quotation.validateConflictResolution("Confirmed with the supplier"));
});
