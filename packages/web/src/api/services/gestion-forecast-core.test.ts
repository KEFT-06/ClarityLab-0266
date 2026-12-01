import { expect, test } from "bun:test";
import { forecast, trainingFeatures, metrics, stockRisk } from "./gestion-forecast-core";
import { syntheticSales } from "./gestion-fixtures";
const data = syntheticSales("ops-demo-a", 1);
test("variables calculées avant la date, sans valeur du jour ni du futur", () => {
  const modified = data.map((r, i) => (i >= 100 ? { ...r, quantity: 9000 } : r));
  expect(trainingFeatures(data)[72]!.x).toEqual(trainingFeatures(modified)[72]!.x);
  expect(trainingFeatures(data)[73]!.x).not.toEqual(trainingFeatures(modified)[73]!.x);
  const changedTest = data.map((r, i) =>
    i >= Math.floor(data.length * 0.85) ? { ...r, quantity: 9000 } : r,
  );
  expect(forecast(data)!.validation).toEqual(forecast(changedTest)!.validation);
  expect(forecast(data)!.chosen).toEqual(forecast(changedTest)!.chosen);
});
test("prévision à 14 jours, métriques test et limites", () => {
  const result = forecast(data)!;
  expect(result.daily).toHaveLength(14);
  expect(result.daily[0]!.date).toBe("2026-11-01");
  expect(result.daily.every((d) => Number.isFinite(d.quantity) && d.quantity >= 0)).toBe(true);
  expect(result.test.ridge.observations).toBe(70);
  expect(metrics([0, 0], [1, 2])).toEqual({ mae: 1.5, wape: null, observations: 2 });
  expect(forecast(data.slice(-100))).toBeNull();
  expect(forecast(data.filter((_, i) => i !== 25))).toBeNull();
});
test("risque stock explicite", () => {
  const daily = [
    { date: "2026-11-01", quantity: 5 },
    { date: "2026-11-02", quantity: 7 },
  ];
  expect(stockRisk(5, 2, daily)).toEqual({
    demand14: 12,
    leadDemand: 12,
    depletionDate: "2026-11-02",
    beforeDelivery: true,
    leadCovered: true,
  });
  expect(stockRisk(12, 2, daily).depletionDate).toBeNull();
});
