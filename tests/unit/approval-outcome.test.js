import test from "node:test";
import assert from "node:assert/strict";
import { PurchaseAwardService } from "../../src/purchase-ordering/application/purchase-award.service.js";
import { HttpPurchaseAwardRepository } from "../../src/purchase-ordering/infrastructure/http-ordering-policy.repository.js";
import { ApprovalOutcome } from "../../src/purchase-ordering/domain/approval-outcome.entity.js";

// US-TB10 E1: la orden ya emitida se recupera sin volver a emitir.
test("US-TB10 E1 — an issued outcome exposes the linked order instead of requiring a new approval", () => {
  const outcome = new ApprovalOutcome({
    simulationRunId: "run-1",
    requestId: "req-1",
    mode: "SingleSupplier",
    status: "Issued",
    award: { id: "award-1", approvedBy: "user-1", approvedAt: "2026-11-01T00:00:00Z", totalPen: 100 },
    orders: [{ purchaseOrderId: "order-1", orderNumber: "OC-0001", supplierBusinessName: "Granja X", total: 100, currency: "PEN" }],
  });
  assert.equal(outcome.issued, true);
  assert.equal(outcome.orders.length, 1);
  assert.equal(outcome.orders[0].orderNumber, "OC-0001");
});

// US-TB10 E2: sin aprobación confirmada no se emite ni se simula una orden.
test("US-TB10 E2 — a decision without a confirmed approval reports no order and keeps it unconfirmed", () => {
  const outcome = new ApprovalOutcome({
    simulationRunId: "run-2", requestId: "req-1", mode: "SingleSupplier",
    status: "NotConfirmed", award: null, orders: [],
  });
  assert.equal(outcome.issued, false);
  assert.deepEqual(outcome.orders, []);
});

test("US-TB10 — the service delegates the outcome lookup to the repository by run id", async () => {
  let requested;
  const service = new PurchaseAwardService({
    approvalOutcome: async (runId) => {
      requested = runId;
      return new ApprovalOutcome({ simulationRunId: runId, requestId: "req-1", mode: "SingleSupplier", status: "Issued", award: {}, orders: [] });
    },
  });
  const outcome = await service.approvalOutcome("run-3");
  assert.equal(requested, "run-3");
  assert.equal(outcome.issued, true);
});

test("US-TB10 — the repository reads the outcome from the simulation's own approval-outcome endpoint", async () => {
  const paths = [];
  const repository = new HttpPurchaseAwardRepository({
    request: async (path) => {
      paths.push(path);
      return { simulationRunId: "run-4", requestId: "req-1", mode: "SingleSupplier", status: "NotConfirmed", award: null, orders: [] };
    },
  });
  const outcome = await repository.approvalOutcome("run-4");
  assert.equal(paths[0], "/simulations/run-4/approval-outcome");
  assert.equal(outcome.issued, false);
});
