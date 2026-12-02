import test from "node:test";
import assert from "node:assert/strict";
import { EvaluationService } from "../../src/evaluation-simulation/application/evaluation.service.js";
import { HttpEvaluationRepository } from "../../src/evaluation-simulation/infrastructure/http-evaluation.repository.js";
import { HttpClient } from "../../src/shared/infrastructure/http-client.js";

// US-TB08 E1: validación o contrato del cliente; los dobles no prueban persistencia.
test("US-TB08 E1 — exporting a comparison requires a run id before calling the API", async () => {
  let calls = 0;
  const service = new EvaluationService({ exportComparison: async () => { calls++; } });
  await assert.rejects(
    async () => service.exportComparison(null),
    { code: "comparisonTargetRequired" },
  );
  assert.equal(calls, 0);
});

test("US-TB08 E1 — the repository requests the run's own comparative-export file", async () => {
  const paths = [];
  const repository = new HttpEvaluationRepository({
    requestFile: async (path) => {
      paths.push(path);
      return { blob: new Blob(["data"]), filename: "smartquote-simulacion-run-1.xlsx" };
    },
  });
  const exported = await repository.exportComparison("run-1");
  assert.equal(paths[0], "/simulations/run-1/comparative-export");
  assert.equal(exported.filename, "smartquote-simulacion-run-1.xlsx");
});

// US-TB08 E2: el archivo exportado refleja la ejecución guardada, no cambios posteriores.
test("US-TB08 E2 — HttpClient.requestFile reads the filename from Content-Disposition without touching later state", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(new Blob(["binary"]), {
      status: 200,
      headers: { "Content-Disposition": 'attachment; filename="smartquote-simulacion-run-2.xlsx"' },
    });
  try {
    const client = new HttpClient({ baseUrl: "http://localhost:8080", token: "test" });
    const { filename, blob } = await client.requestFile("/simulations/run-2/comparative-export");
    assert.equal(filename, "smartquote-simulacion-run-2.xlsx");
    assert.equal(blob.constructor.name, "Blob");
  } finally {
    globalThis.fetch = original;
  }
});
