import { cents, invoiceCheck, type Invoice } from "./gestion-document-core";
export type Alert = {
  id: string;
  type: string;
  severity: "high" | "medium";
  evidence: string;
  documentId?: string;
  productId?: string;
};
export function invoiceAlerts(rows: { id: string; invoice: Invoice; version: number }[]): Alert[] {
  const out: Alert[] = [],
    seen = new Map<string, string>(),
    historical = new Map<string, { price: string; date: string; id: string }>();
  const ordered = [...rows].sort(
    (a, b) => a.invoice.date.localeCompare(b.invoice.date) || a.id.localeCompare(b.id),
  );
  const key = (value: string) => value.trim().toLowerCase().normalize("NFC");
  for (const { id, invoice, version } of ordered) {
    const duplicateKey = JSON.stringify([key(invoice.number), key(invoice.supplier)]),
      before = seen.get(duplicateKey);
    if (before)
      out.push({
        id: `duplicate:${id}:${version}:${before}`,
        type: "Doublon potentiel",
        severity: "medium",
        evidence: `Même numéro ${invoice.number} et même fournisseur ${invoice.supplier} que le document ${before}.`,
        documentId: id,
      });
    else seen.set(duplicateKey, id);
    const check = invoiceCheck(invoice);
    if (!check.consistent)
      out.push({
        id: `total:${id}:${version}`,
        type: "Total incohérent",
        severity: "high",
        evidence: `${invoice.total} ${invoice.currency} déclaré ; ${check.calculated} recalculé (quantité × prix + taxe de ligne).`,
        documentId: id,
      });
    invoice.lines.forEach((line, i) => {
      const priceKey = JSON.stringify([key(invoice.supplier), key(line.label), invoice.currency]),
        prev = historical.get(priceKey);
      if (prev && prev.date < invoice.date && cents(prev.price) > 0n) {
        const old = cents(prev.price),
          current = cents(line.unitPrice),
          diff = old > current ? old - current : current - old;
        if (diff * 100n >= old * 30n)
          out.push({
            id: `price:${id}:${version}:${i}:${prev.id}`,
            type: "Variation de prix ≥ 30 %",
            severity: "medium",
            evidence: `${line.label} : ${prev.price} → ${line.unitPrice} ${invoice.currency}, référence ${prev.date} (${prev.id}).`,
            documentId: id,
          });
      }
      if (!prev || prev.date < invoice.date)
        historical.set(priceKey, { price: line.unitPrice, date: invoice.date, id });
    });
  }
  return out;
}
export function saleAnomalies<T extends { quantity: number }>(rows: T[]) {
  const alerts: { row: T; mean: number; direction: "high" | "low" }[] = [];
  for (let i = 28; i < rows.length; i++) {
    // Same weekday from the four previous weeks only.
    const past = [7, 14, 21, 28].map((lag) => rows[i - lag]!.quantity),
      mean = past.reduce((a, b) => a + b, 0) / 4,
      row = rows[i]!;
    if (mean >= 2 && row.quantity >= Math.max(mean * 3, mean + 8))
      alerts.push({ row, mean, direction: "high" });
    if (mean >= 5 && row.quantity <= mean * 0.25) alerts.push({ row, mean, direction: "low" });
  }
  return alerts;
}
export function receiptAlert(row: {
  id: string;
  productId: string;
  expected: number;
  received: number;
  date: string;
}): Alert[] {
  return row.expected === row.received
    ? []
    : [
        {
          id: `receipt:${row.id}`,
          type: "Écart de réception",
          severity: "medium",
          evidence: `${row.date} : ${row.expected} attendues, ${row.received} reçues (${row.received - row.expected} unités).`,
          productId: row.productId,
        },
      ];
}
