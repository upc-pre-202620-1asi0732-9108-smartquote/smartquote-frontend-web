import test from "node:test";
import assert from "node:assert/strict";
import { QuotationService } from "../../src/quotation-intake/application/quotation.service.js";

const quote = {
  quotationId: "q1",
  version: 3,
  fields: [{ fieldId: "f1", fieldPath: "lines[0].unitPrice", hasPendingConflict: false, candidates: [] }],
};

// US-TB07 E1: validación o contrato del cliente; los dobles no prueban persistencia.
test("US-TB07 E1 — a correction with a precise fragment reference sends the evidence to the repository", async () => {
  let sent;
  const service = new QuotationService({
    correct: async (q, fieldId, value, reason, evidence) => {
      sent = { q, fieldId, value, reason, evidence };
    },
  });
  await service.correct(quote, "f1", "100.00", "Confirmed", {
    documentSha256: "abc123",
    pageNumber: 1,
    fragment: "S/ 100.00",
  });
  assert.deepEqual(sent.evidence, { documentSha256: "abc123", pageNumber: 1, fragment: "S/ 100.00" });
  assert.equal(sent.value, "100.00");
});

test("US-TB07 E1 — a correction without evidence still sends normally", async () => {
  let sentEvidence = "untouched";
  const service = new QuotationService({
    correct: async (_q, _fieldId, _value, _reason, evidence) => {
      sentEvidence = evidence;
    },
  });
  await service.correct(quote, "f1", "100.00", "Confirmed");
  assert.equal(sentEvidence, null);
});

// US-TB07 E2: validación o contrato del cliente; los dobles no prueban persistencia.
test("US-TB07 E2 — an evidence reference with a blank fragment is rejected before calling the API", async () => {
  let calls = 0;
  const service = new QuotationService({
    correct: async () => {
      calls++;
    },
  });
  await assert.rejects(
    async () => service.correct(quote, "f1", "100.00", "Confirmed", { documentSha256: "abc123", pageNumber: 1, fragment: "   " }),
    { code: "evidenceRequired" },
  );
  assert.equal(calls, 0);
});

test("US-TB07 — fetching a document page delegates to the repository", async () => {
  let requested;
  const service = new QuotationService({
    documentPage: async (quotationId, pageNumber) => {
      requested = { quotationId, pageNumber };
      return { documentSha256: "abc123", pageNumber, text: "S/ 100.00 total" };
    },
  });
  const page = await service.documentPage("q1", 2);
  assert.deepEqual(requested, { quotationId: "q1", pageNumber: 2 });
  assert.equal(page.text, "S/ 100.00 total");
});
