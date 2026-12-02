import test from "node:test";
import assert from "node:assert/strict";
import { PurchaseRequestDraft } from "../../src/supply-requests/domain/purchase-request-draft.entity.js";
import { PurchaseRequestDraftService } from "../../src/supply-requests/application/purchase-request-draft.service.js";

// US-TB09 E1: validación o contrato del cliente; los dobles no prueban persistencia.
test("US-TB09 E1 — creating a draft sends the content unmodified", async () => {
  let sent;
  const service = new PurchaseRequestDraftService({
    create: async (content) => {
      sent = content;
      return { draftId: "d1" };
    },
  });
  const content = { requiredDate: null, priority: "Normal", items: [] };
  const result = await service.create(content);
  assert.equal(sent, content);
  assert.equal(result.draftId, "d1");
});

test("US-TB09 E1 — editing a draft sends its id and expected version", async () => {
  let sent;
  const service = new PurchaseRequestDraftService({
    edit: async (draft, content) => {
      sent = { draft, content };
      return { draftId: draft.draftId, version: draft.version + 1 };
    },
  });
  const draft = { draftId: "d1", version: 3 };
  const result = await service.edit(draft, { priority: "High" });
  assert.equal(sent.draft, draft);
  assert.equal(result.version, 4);
});

// US-TB09 E2: validación o contrato del cliente; los dobles no prueban persistencia.
test("US-TB09 E2 — submitting a draft returns the created request", async () => {
  const service = new PurchaseRequestDraftService({
    submit: async () => ({ requestId: "r1", status: "Submitted" }),
  });
  const result = await service.submit({ draftId: "d1", version: 2 });
  assert.equal(result.requestId, "r1");
});

test("a draft is only considered submitted once it has a requestId", () => {
  assert.equal(new PurchaseRequestDraft({ requestId: null }).submitted, false);
  assert.equal(new PurchaseRequestDraft({ requestId: "r1" }).submitted, true);
});
