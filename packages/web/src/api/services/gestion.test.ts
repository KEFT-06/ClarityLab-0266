import { describe, test, expect } from "bun:test";
import { randomGenerator, syntheticSales } from "./gestion-fixtures";
import { requireWrite } from "./gestion";

describe("OpsPilot : données reproductibles et droits", () => {
  test("PRNG reproductible", () => {
    const a = randomGenerator(),
      b = randomGenerator();
    expect(Array.from({ length: 20 }, a)).toEqual(Array.from({ length: 20 }, b));
  });
  test("18 mois quotidiens, aucune quantité négative, anomalies étiquetées", () => {
    const data = syntheticSales("ops-demo-a");
    expect(data.length).toBe(13725);
    expect(data[0]!.date).toBe("2025-05-01");
    expect(data.at(-1)!.date).toBe("2026-10-31");
    expect(data.every((r) => Number.isInteger(r.quantity) && r.quantity >= 0)).toBe(true);
    expect(data.filter((r) => r.injectedAnomaly)).toHaveLength(3);
    expect(data).toEqual(syntheticSales("ops-demo-a"));
  });
  test("lecteur sans écriture, paramètres réservés administrateur", () => {
    expect(() => requireWrite("reader")).toThrow();
    expect(() => requireWrite("analyst", true)).toThrow();
    expect(() => requireWrite("admin", true)).not.toThrow();
    expect(() => requireWrite("analyst")).not.toThrow();
  });
});
