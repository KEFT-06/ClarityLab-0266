import { and, eq, desc } from "drizzle-orm";
import { ORPCError } from "@orpc/server";
import { db } from "../database";
import { proposals, demoOrders } from "../database/gestion-reorder-schema";
import { audit, suppliers, sales } from "../database/gestion-schema";
import { inventory, productForCompany } from "./gestion";
import { forecast, forecastVersion, stockRisk } from "./gestion-forecast-core";
import { searchDocs } from "./gestion-documents";
import {
  allowlistedTools,
  calculateReorder,
  lineCost,
  recognizedIntent,
} from "./gestion-reorder-core";

type ReorderLine = {
  productId: string;
  sku: string;
  name: string;
  stock: number;
  demand14: number;
  netNeed: number;
  quantity: number;
  supplierId: string;
  supplier: string;
  minimumUnits: number;
  leadDays: number;
  terms: string;
  beforeDelivery: boolean | null;
  unitPrice: string | null;
  currency: string;
  subtotal: string | null;
  edited: boolean;
  sources: { documentId: string; name: string; page: number | null; excerpt: string }[];
};
type Snapshot = {
  lines: ReorderLine[];
  modelVersion: string;
  periodStart: string;
  periodEnd: string;
  assumptions: string[];
};
const pScope = (companyId: string, id: string) =>
  and(eq(proposals.companyId, companyId), eq(proposals.id, id));
const oScope = (companyId: string, id: string) =>
  and(eq(demoOrders.companyId, companyId), eq(demoOrders.proposalId, id));
const notFound = () => new ORPCError("NOT_FOUND", { message: "Proposition introuvable." });
const stale = () =>
  new ORPCError("CONFLICT", {
    message: "Version périmée ou proposition déjà approuvée. Rechargez la proposition.",
  });
export const supplierOptions = (companyId: string) =>
  db.select().from(suppliers).where(eq(suppliers.companyId, companyId));
const getSnapshot = (text: string) => JSON.parse(text) as Snapshot;
export async function listProposals(companyId: string) {
  const rows = await db
    .select()
    .from(proposals)
    .where(eq(proposals.companyId, companyId))
    .orderBy(desc(proposals.createdAt))
    .limit(50);
  const orders = await db
    .select({
      id: demoOrders.id,
      proposalId: demoOrders.proposalId,
      version: demoOrders.version,
      createdAt: demoOrders.createdAt,
    })
    .from(demoOrders)
    .where(eq(demoOrders.companyId, companyId));
  return {
    proposals: rows.map((p) => ({
      ...p,
      snapshot: getSnapshot(p.snapshot),
      order: orders.find((o) => o.proposalId === p.id) ?? null,
    })),
    suppliers: await supplierOptions(companyId),
  };
}
export async function orchestrate(
  companyId: string,
  actor: string,
  command: string,
  productId?: string,
) {
  const start = performance.now(),
    createdAt = new Date().toISOString();
  if (!recognizedIntent(command))
    return {
      id: null,
      count: 0,
      message:
        "Demande non reconnue. Exemple : « Analyse les stocks et prépare un réapprovisionnement à 14 jours. » Aucun outil appelé.",
    };
  if (productId) await productForCompany(companyId, productId);
  const used: { name: (typeof allowlistedTools)[number]; latencyMs: number; calls: number }[] = [];
  async function tool<T>(name: (typeof allowlistedTools)[number], callback: () => T | Promise<T>) {
    const begin = performance.now();
    try {
      return await callback();
    } finally {
      const existing = used.find((x) => x.name === name),
        ms = Math.round(performance.now() - begin);
      if (existing) {
        existing.calls++;
        existing.latencyMs += ms;
      } else used.push({ name, latencyMs: ms, calls: 1 });
    }
  }
  const items = (await tool("get_inventory", () => inventory(companyId))).filter(
    (p) => !productId || p.id === productId,
  );
  const terms = await tool("get_supplier_terms", () => supplierOptions(companyId));
  const history = await tool("get_sales_forecast", async () => {
    const rows = await db
      .select({ productId: sales.productId, date: sales.date, quantity: sales.quantity })
      .from(sales)
      .where(
        productId
          ? and(eq(sales.companyId, companyId), eq(sales.productId, productId))
          : eq(sales.companyId, companyId),
      )
      .orderBy(sales.date);
    const grouped = new Map<string, typeof rows>();
    for (const row of rows) {
      const group = grouped.get(row.productId) ?? [];
      group.push(row);
      grouped.set(row.productId, group);
    }
    return items.map((item) => ({ item, prediction: forecast(grouped.get(item.id) ?? []) }));
  });
  const lines: ReorderLine[] = [],
    sourceCache = new Map<string, ReorderLine["sources"]>();
  let periodStart = "",
    periodEnd = "";
  for (const { item, prediction } of history) {
    const supplier = terms.find((t) => t.id === item.supplierId);
    if (!prediction || !supplier) continue;
    const risk = stockRisk(item.stock, supplier.leadDays, prediction.daily);
    const needs = await tool("calculate_reorder", () =>
      calculateReorder(item.stock, risk.demand14, supplier.minimumUnits),
    );
    if (!needs.quantity) continue;
    periodStart = prediction.daily[0]!.date;
    periodEnd = prediction.daily.at(-1)!.date;
    if (!sourceCache.has(supplier.id)) {
      const found = await tool("search_documents", () =>
        searchDocs(companyId, actor, `${supplier.name} délai`),
      );
      sourceCache.set(
        supplier.id,
        found.sources.filter((x) => x.name.startsWith("contrat-")).slice(0, 2),
      );
    }
    lines.push({
      productId: item.id,
      sku: item.sku,
      name: item.name,
      stock: item.stock,
      demand14: risk.demand14,
      ...needs,
      supplierId: supplier.id,
      supplier: supplier.name,
      minimumUnits: supplier.minimumUnits,
      leadDays: supplier.leadDays,
      terms: supplier.terms,
      beforeDelivery: risk.beforeDelivery,
      unitPrice: item.unitPrice,
      currency: item.currency,
      subtotal: lineCost(needs.quantity, item.unitPrice),
      edited: false,
      sources: sourceCache.get(supplier.id) ?? [],
    });
  }
  const id = lines.length ? crypto.randomUUID() : null;
  const snapshot: Snapshot = {
    lines,
    modelVersion: forecastVersion,
    periodStart,
    periodEnd,
    assumptions: [
      "Besoin net = max(0, plafond(demande prévue à 14 jours − stock)). Quantité proposée = max(besoin net, minimum fournisseur) si le besoin est positif.",
      "Pas de réservations, stock de sécurité, ni réceptions en transit. Les prix sont indicatifs, hors taxes et frais, dans la devise source.",
      "Une rupture avant la fin du délai peut rester inévitable. Les propositions historiques sont des simulations et ne déclenchent aucun achat.",
    ],
  };
  await db.transaction(async (tx) => {
    if (id)
      await tool("create_reorder_draft", () =>
        tx.insert(proposals).values({
          id,
          companyId,
          status: "draft",
          version: 1,
          snapshot: JSON.stringify(snapshot),
          createdAt,
          updatedAt: createdAt,
        }),
      );
    await tx.insert(audit).values({
      id: crypto.randomUUID(),
      companyId,
      userId: actor,
      action: id ? "proposal.draft_created" : "proposal.no_need",
      resourceId: id,
      createdAt,
      details: JSON.stringify({
        tools: used,
        modelVersion: forecastVersion,
        latencyMs: Math.round(performance.now() - start),
        lines: lines.length,
      }),
    });
  });
  return {
    id,
    count: lines.length,
    message: id
      ? "Brouillon enregistré. Aucune commande créée."
      : "Aucun besoin calculable sur le périmètre sélectionné : stock suffisant ou historique insuffisant.",
  };
}
export async function editProposal(
  companyId: string,
  actor: string,
  id: string,
  version: number,
  edit: { productId: string; quantity: number; supplierId: string; unitPrice: string | null },
) {
  const [p] = await db.select().from(proposals).where(pScope(companyId, id));
  if (!p) throw notFound();
  if (p.status !== "draft" || p.version !== version) throw stale();
  const [supplier] = await db
    .select()
    .from(suppliers)
    .where(and(eq(suppliers.companyId, companyId), eq(suppliers.id, edit.supplierId)));
  if (!supplier) throw new ORPCError("NOT_FOUND", { message: "Fournisseur introuvable." });
  if (edit.quantity < supplier.minimumUnits)
    throw new ORPCError("BAD_REQUEST", {
      message: `Minimum fournisseur : ${supplier.minimumUnits} unités.`,
    });
  const snapshot = getSnapshot(p.snapshot),
    line = snapshot.lines.find((l) => l.productId === edit.productId);
  if (!line) throw new ORPCError("NOT_FOUND", { message: "Ligne introuvable." });
  if (
    line.supplierId !== supplier.id &&
    edit.unitPrice !== null &&
    edit.unitPrice === line.unitPrice
  )
    throw new ORPCError("BAD_REQUEST", {
      message:
        "Pour un nouveau fournisseur, effacez le prix ou indiquez un nouveau prix explicite.",
    });
  Object.assign(line, {
    quantity: edit.quantity,
    supplierId: supplier.id,
    supplier: supplier.name,
    minimumUnits: supplier.minimumUnits,
    leadDays: supplier.leadDays,
    terms: supplier.terms,
    beforeDelivery: null,
    unitPrice: edit.unitPrice,
    subtotal: edit.unitPrice === null ? null : lineCost(edit.quantity, edit.unitPrice),
    edited: true,
    sources: line.supplierId === supplier.id ? line.sources : [],
  });
  const updatedAt = new Date().toISOString();
  await db.transaction(async (tx) => {
    const [update] = await tx
      .update(proposals)
      .set({ snapshot: JSON.stringify(snapshot), version: version + 1, updatedAt })
      .where(
        and(pScope(companyId, id), eq(proposals.version, version), eq(proposals.status, "draft")),
      )
      .returning({ id: proposals.id });
    if (!update) throw stale();
    await tx.insert(audit).values({
      id: crypto.randomUUID(),
      companyId,
      userId: actor,
      action: "proposal.version_changed",
      resourceId: id,
      createdAt: updatedAt,
      details: JSON.stringify({ version: version + 1 }),
    });
  });
  return { version: version + 1 };
}
export async function approveProposal(
  companyId: string,
  actor: string,
  id: string,
  version: number,
) {
  const createdAt = new Date().toISOString();
  return db.transaction(async (tx) => {
    const [approved] = await tx
      .update(proposals)
      .set({ status: "approved", updatedAt: createdAt })
      .where(
        and(pScope(companyId, id), eq(proposals.version, version), eq(proposals.status, "draft")),
      )
      .returning({ snapshot: proposals.snapshot });
    if (!approved) {
      const [old] = await tx
        .select({ id: demoOrders.id, version: demoOrders.version })
        .from(demoOrders)
        .where(oScope(companyId, id));
      if (old?.version === version) return { ...old, replayed: true };
      const [p] = await tx
        .select({ id: proposals.id })
        .from(proposals)
        .where(pScope(companyId, id));
      if (!p) throw notFound();
      throw stale();
    }
    const orderId = crypto.randomUUID();
    await tx.insert(demoOrders).values({
      id: orderId,
      companyId,
      proposalId: id,
      version,
      approvedBy: actor,
      createdAt,
      snapshot: approved.snapshot,
    });
    await tx.insert(audit).values({
      id: crypto.randomUUID(),
      companyId,
      userId: actor,
      action: "demo_order.approved_created",
      resourceId: id,
      createdAt,
      details: JSON.stringify({ version, orderId }),
    });
    return { id: orderId, version, replayed: false };
  });
}
