import { describe, test, expect } from "bun:test";
import fixtures from "../../../../../ml/contacts-parity.json";
import { normalize, dice, features, pairScore, analyzeContacts } from "./contact-matching";
import {
  readContactsCSV,
  encodeCSV,
  resolveDecisions,
  sampleContacts,
} from "../../web/lib/contacts-csv";
describe("ClearMatch modèle", () => {
  test("parité Python / TypeScript sur 20 paires", () => {
    for (const p of fixtures) {
      expect(features(p.a, p.b)).toEqual(p.features);
      expect(pairScore(p.a, p.b).score).toBeCloseTo(p.score, 12);
    }
  });
  test("normalisation et données absentes", () => {
    expect(normalize(" ÉMILY  Carter! ")).toBe("emily carter");
    expect(dice("", "")).toBe(0);
  });
  test("égalité email indépendante du seuil ML", () => {
    const result = analyzeContacts(
      [
        { id: 0, name: "James", address: "", email: "a@example.com", digest: "a" },
        { id: 1, name: "Other", address: "", email: "A@example.com", digest: "b" },
      ],
      0.99,
    );
    expect(result.pairs).toHaveLength(1);
    expect(result.pairs[0].sameEmail).toBe(true);
    expect(result.pairs[0].exact).toBe(false);
  });
  test("identité de ligne indépendante du mapping", () => {
    const result = analyzeContacts(
      [
        { id: 0, name: "", address: "", email: "", digest: "a" },
        { id: 1, name: "", address: "", email: "", digest: "a" },
      ],
      0.99,
    );
    expect(result.pairs[0].exact).toBe(true);
  });
});
describe("CSV et décisions", () => {
  test("démonstration et colonnes préservées", () => {
    const f = readContactsCSV(sampleContacts);
    expect(f.rows).toHaveLength(8);
    expect(f.headers[3]).toBe("company");
    expect(readContactsCSV(encodeCSV([f.headers, ...f.rows]))).toEqual(f);
  });
  test("guillemets et retours à la ligne", () => {
    expect(readContactsCSV('name,address\n"A, B","x\ny"\nC,Z').rows[0]).toEqual(["A, B", "x\ny"]);
  });
  test("CSV invalide rejeté", () => {
    for (const text of ["a,a\nx,y\nz,q", "a,b\nx\ny,z", 'a\n"x\ny'])
      expect(() => readContactsCSV(text)).toThrow();
  });
  test("formules tableur neutralisées", () => {
    expect(encodeCSV([["=1+1", " +SUM(A1)", "normal"]])).toBe('"\'=1+1","\' +SUM(A1)","normal"');
  });
  test("aucun retrait implicite et transitivité", () => {
    expect(resolveDecisions(3, []).kept).toEqual([0, 1, 2]);
    expect(
      resolveDecisions(3, [
        { a: 0, b: 1, keep: 0 },
        { a: 1, b: 2, keep: 1 },
      ]),
    ).toEqual({ removed: [1, 2], kept: [0], roots: [0, 0, 0] });
  });
  test("contradictions, cycles et distincts", () => {
    for (const d of [
      [
        { a: 0, b: 1, keep: 0 },
        { a: 1, b: 2, keep: 2 },
      ],
      [
        { a: 0, b: 1, keep: 0 },
        { a: 1, b: 2, keep: 1 },
        { a: 2, b: 0, keep: 2 },
      ],
      [
        { a: 0, b: 1, keep: 0 },
        { a: 1, b: 2, keep: 1 },
        { a: 0, b: 2, keep: null },
      ],
    ])
      expect(() => resolveDecisions(3, d)).toThrow();
  });
});
