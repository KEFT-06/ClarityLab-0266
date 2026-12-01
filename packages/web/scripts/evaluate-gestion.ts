import { alertsFor } from "../src/api/services/gestion-alerts";
import { searchDocs } from "../src/api/services/gestion-documents";
import { forecastProduct } from "../src/api/services/gestion-forecast";
import { questions } from "./gestion-eval-fixtures";

let ok = true;
for (const suffix of ["a", "b"]) {
  const company = `ops-demo-${suffix}`;
  const evals = [];
  for (const sample of questions) {
    const start = performance.now();
    const result = await searchDocs(company, "evaluation", sample.query);
    const matched = sample.document
      ? result.sources.some(
          (s) =>
            s.documentId === `${company}-${sample.document}` &&
            s.excerpt.includes(sample.evidence) &&
            s.page === null,
        )
      : result.abstained && result.sources.length === 0;
    const success = matched && result.sources.every((s) => s.documentId.startsWith(company));
    ok &&= success;
    evals.push({ ...sample, success, latencyMs: Math.round(performance.now() - start) });
  }
  const f = await forecastProduct(company, `${company}-p-0`);
  if (!f.forecast) throw Error("Prévision absente : seed démo requis.");
  console.log(
    JSON.stringify(
      {
        company,
        search: evals,
        forecast: {
          sku: f.product.sku,
          version: f.forecast.version,
          selected: f.forecast.chosen,
          test: f.forecast.test,
          risk: f.risk,
        },
        salesAlerts: (await alertsFor(company)).salesEval,
      },
      null,
      2,
    ),
  );
}
if (!ok) process.exitCode = 1;
