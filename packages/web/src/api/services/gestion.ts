import { and, eq, sql, desc } from "drizzle-orm";
import { ORPCError } from "@orpc/server";
import { db } from "../database";
import * as s from "../database/gestion-schema";

export async function resolveMembership(userId: string) {
  const [membership] = await db
    .select()
    .from(s.memberships)
    .where(eq(s.memberships.userId, userId));
  if (!membership)
    throw new ORPCError("FORBIDDEN", {
      message: "Aucun accès à une entreprise Gestion. Utilisez un compte démo attribué.",
    });
  return membership;
}
export function requireWrite(role: string, adminOnly = false) {
  if (role === "reader" || (adminOnly && role !== "admin"))
    throw new ORPCError("FORBIDDEN", { message: "Votre rôle ne permet pas cette action." });
}
export async function inventory(companyId: string) {
  return db
    .select({
      id: s.products.id,
      sku: s.products.sku,
      name: s.products.name,
      category: s.products.category,
      stock: s.products.stock,
      reorderPoint: s.products.reorderPoint,
      unitPrice: s.products.unitPrice,
      currency: s.products.currency,
      supplier: s.suppliers.name,
      supplierId: s.suppliers.id,
      leadDays: s.suppliers.leadDays,
    })
    .from(s.products)
    .innerJoin(
      s.suppliers,
      and(eq(s.products.supplierId, s.suppliers.id), eq(s.suppliers.companyId, companyId)),
    )
    .where(eq(s.products.companyId, companyId));
}
export async function productForCompany(companyId: string, id: string) {
  const [product] = await db
    .select()
    .from(s.products)
    .where(and(eq(s.products.companyId, companyId), eq(s.products.id, id)));
  if (!product) throw new ORPCError("NOT_FOUND", { message: "Produit introuvable." });
  return product;
}
export async function overview(companyId: string) {
  const [company] = await db.select().from(s.companies).where(eq(s.companies.id, companyId));
  const items = await inventory(companyId);
  const series = await db
    .select({
      month: sql<string>`substr(${s.sales.date}, 1, 7)`,
      quantity: sql<number>`sum(${s.sales.quantity})`,
    })
    .from(s.sales)
    .where(eq(s.sales.companyId, companyId))
    .groupBy(sql`substr(${s.sales.date}, 1, 7)`)
    .orderBy(sql`substr(${s.sales.date}, 1, 7)`);
  const [period] = await db
    .select({
      start: sql<string>`min(${s.sales.date})`,
      end: sql<string>`max(${s.sales.date})`,
      rows: sql<number>`count(*)`,
    })
    .from(s.sales)
    .where(eq(s.sales.companyId, companyId));
  return {
    company,
    productCount: items.length,
    stockUnits: items.reduce((a, p) => a + p.stock, 0),
    belowThreshold: items.filter((p) => p.stock <= p.reorderPoint).length,
    series,
    period,
    mode: "synthetic-demo" as const,
    advancedGeneration: false,
  };
}
export async function auditEntries(companyId: string) {
  return db
    .select()
    .from(s.audit)
    .where(eq(s.audit.companyId, companyId))
    .orderBy(desc(s.audit.createdAt))
    .limit(100);
}
export async function changeCurrency(
  companyId: string,
  userId: string,
  role: string,
  currency: string,
) {
  requireWrite(role, true);
  await db.transaction(async (tx) => {
    await tx.update(s.companies).set({ currency }).where(eq(s.companies.id, companyId));
    await tx.insert(s.audit).values({
      id: crypto.randomUUID(),
      companyId,
      userId,
      action: "company.display_currency_changed",
      resourceId: companyId,
      createdAt: new Date().toISOString(),
      details: JSON.stringify({
        currency,
        notice: "Devise d’affichage uniquement : aucun taux de conversion appliqué.",
      }),
    });
  });
  return { currency };
}
