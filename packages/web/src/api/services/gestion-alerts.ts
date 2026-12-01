import { asc, eq, and, isNotNull } from "drizzle-orm";
import { ORPCError } from "@orpc/server";
import { db } from "../database";
import { audit, sales } from "../database/gestion-schema";
import { documents } from "../database/gestion-doc-schema";
import { alertReviews, receipts } from "../database/gestion-alert-schema";
import { invoiceAlerts, saleAnomalies, receiptAlert, type Alert } from "./gestion-alert-core";
import { invoiceSchema } from "./gestion-document-core";
type Review = (typeof alertReviews.$inferInsert)["status"];
export async function alertsFor(companyId: string) {
  const [docs, daily, deliveries, reviews] = await Promise.all([
    db
      .select({ id: documents.id, invoice: documents.invoice, version: documents.version })
      .from(documents)
      .where(and(eq(documents.companyId, companyId), isNotNull(documents.invoice)))
      .limit(100),
    db
      .select({
        id: sales.id,
        productId: sales.productId,
        date: sales.date,
        quantity: sales.quantity,
        injected: sales.injectedAnomaly,
      })
      .from(sales)
      .where(eq(sales.companyId, companyId))
      .orderBy(asc(sales.date)),
    db.select().from(receipts).where(eq(receipts.companyId, companyId)),
    db.select().from(alertReviews).where(eq(alertReviews.companyId, companyId)),
  ]);
  const alerts = invoiceAlerts(
    docs.map((d) => ({ ...d, invoice: invoiceSchema.parse(JSON.parse(d.invoice!)) })),
  );
  const byProduct = new Map<string, typeof daily>();
  for (const row of daily) {
    const list = byProduct.get(row.productId) ?? [];
    list.push(row);
    byProduct.set(row.productId, list);
  }
  const flagged = new Set<string>();
  for (const [productId, rows] of byProduct)
    for (const { row, mean, direction } of saleAnomalies(rows)) {
      flagged.add(row.id);
      alerts.push({
        id: `sale:${row.id}`,
        type:
          direction === "high"
            ? "Vente exceptionnellement haute"
            : "Vente exceptionnellement basse",
        severity: "medium",
        evidence: `${row.date} : ${row.quantity} unités ; référence ${mean.toFixed(2)} (même jour, 4 semaines précédentes).`,
        productId,
      });
    }
  alerts.push(...deliveries.flatMap(receiptAlert));
  const status = new Map(reviews.map((r) => [r.alertId, r.status]));
  const truePositive = daily.filter((r) => r.injected && flagged.has(r.id)).length,
    injected = daily.filter((r) => r.injected).length;
  return {
    alerts: alerts.map((a: Alert) => ({ ...a, status: status.get(a.id) ?? ("new" as const) })),
    salesEval: {
      flagged: flagged.size,
      injected,
      truePositive,
      precision: flagged.size ? truePositive / flagged.size : null,
      recall: injected ? truePositive / injected : null,
    },
  };
}
export async function reviewAlert(
  companyId: string,
  actor: string,
  alertId: string,
  status: Review,
) {
  if (!(await alertsFor(companyId)).alerts.some((a) => a.id === alertId))
    throw new ORPCError("NOT_FOUND", { message: "Alerte introuvable." });
  const updatedAt = new Date().toISOString();
  await db.transaction(async (tx) => {
    await tx
      .insert(alertReviews)
      .values({ companyId, alertId, status, updatedAt })
      .onConflictDoUpdate({
        target: [alertReviews.companyId, alertReviews.alertId],
        set: { status, updatedAt },
      });
    await tx
      .insert(audit)
      .values({
        id: crypto.randomUUID(),
        companyId,
        userId: actor,
        resourceId: alertId,
        action: "alert.review",
        createdAt: updatedAt,
        details: JSON.stringify({ status }),
      });
  });
  return { status };
}
