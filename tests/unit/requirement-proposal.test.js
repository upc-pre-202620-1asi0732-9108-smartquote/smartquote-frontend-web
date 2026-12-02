import test from "node:test";
import assert from "node:assert/strict";
import { RequirementProposal } from "../../src/supply-requests/domain/requirement-proposal.entity.js";
import { RequirementProposalService } from "../../src/supply-requests/application/requirement-proposal.service.js";

const current = { operator: "Equals", expectedValue: "10", unitOfMeasure: "kg" };

// US-TB01 E1: validación o contrato del cliente; los dobles no prueban persistencia.
test("US-TB01 E1 — a proposal identical to the current specification is rejected", () => {
  assert.throws(
    () => RequirementProposal.validateProposal(current, { ...current }, "Reason"),
    { code: "unchangedRequirement" },
  );
});

test("US-TB01 E1 — an unknown operator or an empty value is rejected", () => {
  assert.throws(
    () =>
      RequirementProposal.validateProposal(
        current,
        { operator: "Unknown", expectedValue: "12", unitOfMeasure: "kg" },
        "Reason",
      ),
    { code: "invalidRequirement" },
  );
  assert.throws(
    () =>
      RequirementProposal.validateProposal(
        current,
        { operator: "Equals", expectedValue: "   ", unitOfMeasure: "kg" },
        "Reason",
      ),
    { code: "invalidRequirement" },
  );
});

test("US-TB01 E1 — a proposal without a reason is rejected before calling the API", async () => {
  let calls = 0;
  const service = new RequirementProposalService({
    propose: async () => {
      calls++;
    },
  });
  await assert.rejects(
    async () =>
      service.propose(
        { id: "c1", version: 1 },
        { version: 1 },
        current,
        { operator: "Equals", expectedValue: "12", unitOfMeasure: "kg" },
        "   ",
      ),
    { code: "reasonRequired" },
  );
  assert.equal(calls, 0);
});

test("US-TB01 E1 — a valid proposal is sent with the trimmed reason", async () => {
  let sent;
  const service = new RequirementProposalService({
    propose: async (clarification, request, proposed, reason) => {
      sent = { clarification, request, proposed, reason };
      return { id: "p1" };
    },
  });
  await service.propose(
    { id: "c1", version: 1 },
    { version: 1 },
    current,
    { operator: "Equals", expectedValue: "12", unitOfMeasure: "kg" },
    "  Supplier confirmed a new tolerance.  ",
  );
  assert.equal(sent.reason, "Supplier confirmed a new tolerance.");
  assert.equal(sent.proposed.expectedValue, "12");
});

// US-TB01 E2: validación o contrato del cliente; los dobles no prueban persistencia.
test("US-TB01 E2 — a decision without a reason is rejected before calling the API", async () => {
  let calls = 0;
  const service = new RequirementProposalService({
    decide: async () => {
      calls++;
    },
  });
  await assert.rejects(
    async () => service.decide({ id: "p1" }, true, ""),
    { code: "reasonRequired" },
  );
  assert.equal(calls, 0);
});

test("US-TB01 E2 — accepting and rejecting send the expected decision", async () => {
  const decisions = [];
  const service = new RequirementProposalService({
    decide: async (proposal, accept, reason) => {
      decisions.push({ proposal, accept, reason });
      return { id: proposal.id };
    },
  });
  await service.decide({ id: "p1" }, true, "Confirmed with the supplier");
  await service.decide({ id: "p2" }, false, "Still under the mandatory limit");
  assert.deepEqual(decisions.map((d) => d.accept), [true, false]);
});

// US-TB01 E2: pending-only business rule that the UI relies on.
test("US-TB01 E2 — only a pending proposal can be decided by a manager", () => {
  const pending = new RequirementProposal({ status: "Pending" });
  const decided = new RequirementProposal({ status: "Accepted" });
  const manager = { manager: true };
  const analyst = { manager: false };
  assert.equal(pending.canBeDecidedBy(manager), true);
  assert.equal(pending.canBeDecidedBy(analyst), false);
  assert.equal(decided.canBeDecidedBy(manager), false);
});
