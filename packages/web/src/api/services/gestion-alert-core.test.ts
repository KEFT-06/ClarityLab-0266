import { expect, test } from "bun:test";
import { receiptAlert, saleAnomalies, invoiceAlerts } from "./gestion-alert-core";
import { extractInvoice, parseCsv, sampleInvoice } from "./gestion-document-core";
test("règle sales : référence des quatre semaines avant le jour analysé", () => {
  const rows = [
    ...Array.from({ length: 28 }, () => ({ quantity: 6 })),
    { quantity: 42 },
    { quantity: 0 },
  ];
  expect(saleAnomalies(rows).map((a) => [a.row.quantity, a.mean, a.direction])).toEqual([
    [42, 6, "high"],
    [0, 6, "low"],
  ]);
});
test("facture et réception : signaux positifs et cas sains", () => {
  const invoice = extractInvoice(parseCsv(sampleInvoice))!;
  expect(invoiceAlerts([{ id: "ok", invoice, version: 1 }])).toEqual([]);
  const other = {
    ...invoice,
    number: "NEXT",
    date: "2026-10-22",
    lines: invoice.lines.map((x) => ({ ...x, unitPrice: "900" })),
  };
  expect(
    invoiceAlerts([
      { id: "ok", invoice, version: 1 },
      { id: "next", invoice: other, version: 1 },
    ]).map((x) => x.type),
  ).toEqual(["Total incohérent", "Variation de prix ≥ 30 %"]);
  expect(
    receiptAlert({ id: "recep", productId: "p", expected: 1, received: 1, date: "2026-10-01" }),
  ).toEqual([]);
});
