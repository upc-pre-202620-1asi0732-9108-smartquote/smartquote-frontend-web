import test from "node:test";
import assert from "node:assert/strict";
import { EvaluationService } from "../../src/evaluation-simulation/application/evaluation.service.js";
import { HttpEvaluationRepository } from "../../src/evaluation-simulation/infrastructure/http-evaluation.repository.js";

// US-TB03 E1: validación o contrato del cliente; los dobles no prueban persistencia.
test("US-TB03 — comparing two saved runs requires both ids before calling the API", async () => {
  let calls = 0;
  const service = new EvaluationService({ compare: async () => { calls++; } });
  await assert.rejects(
    async () => service.compare("run-a", null),
    { code: "comparisonTargetRequired" },
  );
  assert.equal(calls, 0);
});

test("US-TB03 — comparing two saved runs delegates to the repository with both run ids", async () => {
  let sent;
  const service = new EvaluationService({
    compare: async (baseRunId, targetRunId) => {
      sent = { baseRunId, targetRunId };
      return { leaderChanged: false };
    },
  });
  const result = await service.compare("run-a", "run-b");
  assert.deepEqual(sent, { baseRunId: "run-a", targetRunId: "run-b" });
  assert.equal(result.leaderChanged, false);
});

test("US-TB03 — the comparison request targets the base run and carries the target run id as a query parameter", async () => {
  const paths = [];
  const repository = new HttpEvaluationRepository({
    request: async (path) => {
      paths.push(path);
      return {
        baseRunId: "run-a", targetRunId: "run-b", requestId: "req-1",
        baseCriteriaVersion: 1, targetCriteriaVersion: 2,
        canAttributeChangesToWeights: true, weightsChanged: true, warning: null,
        inputDifferences: [], baseLeader: {}, targetLeader: {},
        leaderChanged: true, leadingSupplierChanged: true, criteria: [], suppliers: [],
      };
    },
  });
  const comparison = await repository.compare("run-a", "run-b");
  assert.equal(paths[0], "/simulations/run-a/comparison?targetRunId=run-b");
  assert.equal(comparison.leaderChanged, true);
  assert.deepEqual(comparison.suppliers, []);
});
