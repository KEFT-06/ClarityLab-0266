import { test, expect } from "bun:test";
import { classifyNews } from "./news-classifier";
import fixtures from "../../../../../ml/news-parity.json";
test("parité du score sklearn / TypeScript sur 20 affirmations", () => {
  for (const f of fixtures) expect(classifyNews(f.text).score).toBeCloseTo(f.score, 12);
});
test("abstention sur mots inconnus", () => {
  const r = classifyNews("zzzzxxxx qqqqqyyyy fffrrrzzz");
  expect(r.label).toBe("incertain");
  expect(r.reason).toBe("too_short");
  expect(Number.isFinite(r.score)).toBe(true);
});
test("abstention sur texte long", () => {
  const r = classifyNews("The government has spent money on education. ".repeat(30));
  expect(r.label).toBe("incertain");
  expect(r.reason).toBe("long_text");
});
test("contributions bornées et scores finis", () => {
  const r = classifyNews("The government has spent more money on education than ever before.");
  expect(r.score).toBeGreaterThanOrEqual(0);
  expect(r.score).toBeLessThanOrEqual(1);
  expect(r.terms.length).toBeLessThanOrEqual(10);
  expect(r.coverage).toBeLessThanOrEqual(1);
});
