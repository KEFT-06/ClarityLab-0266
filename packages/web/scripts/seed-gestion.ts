import { receipts } from "../src/api/database/gestion-alert-schema";
import { importDoc } from "../src/api/services/gestion-documents";
import { sampleInvoice } from "../src/api/services/gestion-document-core";
import { hashPassword } from "better-auth/crypto";
import { db } from "../src/api/database";
import * as s from "../src/api/database/gestion-schema";
import { user, account } from "../src/api/database/auth-schema";
import { syntheticSales, SEED } from "../src/api/services/gestion-fixtures";

// Synthetic demo users only. No signup call, verification mail or production auth bypass.
if (process.env.OPSPILOT_ALLOW_DEMO_SEED !== "1") {
  throw new Error(
    "Comptes partagés : utilisez une base de démonstration et définissez OPSPILOT_ALLOW_DEMO_SEED=1.",
  );
}
const password = "OpsPilot-Demo-2026!";
const hash = await hashPassword(password);
for (const suffix of ["a", "b"] as const) {
  const companyId = `ops-demo-${suffix}`;
  await db
    .insert(s.companies)
    .values({
      id: companyId,
      name: suffix === "a" ? "Douala Distribution · Démo" : "Yaoundé Négoce · Démo",
      currency: "XAF",
      synthetic: true,
    })
    .onConflictDoNothing();
  for (const role of ["admin", "analyst", "reader"] as const) {
    const id = `${companyId}-${role}`,
      email = `${role}.${suffix}@opspilot.example`;
    await db
      .insert(user)
      .values({ id, email, name: `Démo ${suffix.toUpperCase()} · ${role}`, emailVerified: true })
      .onConflictDoNothing();
    await db
      .insert(account)
      .values({
        id: `${id}-credential`,
        accountId: id,
        providerId: "credential",
        userId: id,
        password: hash,
      })
      .onConflictDoNothing();
    await db.insert(s.memberships).values({ userId: id, companyId, role }).onConflictDoNothing();
  }
  for (let i = 0; i < 4; i++)
    await db
      .insert(s.suppliers)
      .values({
        id: `${companyId}-s-${i}`,
        companyId,
        name:
          ["Atlas Grossiste", "Cacao & Co", "Sahel Appro", "Littoral Supply"][i]! +
          ` ${suffix.toUpperCase()}`,
        leadDays: [3, 7, 10, 14][i]!,
        minimumUnits: 12,
        terms:
          "Contrat synthétique : paiement à 30 jours ; minimum 12 unités ; délai indicatif sans engagement réel.",
      })
      .onConflictDoNothing();
  const names = [
    "Riz parfumé 5 kg",
    "Huile végétale 1 L",
    "Savon de ménage",
    "Farine de blé 1 kg",
    "Lait UHT 1 L",
  ];
  for (let p = 0; p < 25; p++) {
    const id = `${companyId}-p-${p}`,
      stock = p % 5 === 0 ? 8 + p : 100 + p * 7;
    await db
      .insert(s.products)
      .values({
        id,
        companyId,
        supplierId: `${companyId}-s-${p % 4}`,
        sku: `${suffix.toUpperCase()}-${String(p + 1).padStart(3, "0")}`,
        name: `${names[p % 5]} · gamme ${Math.floor(p / 5) + 1}`,
        category: p % 5 === 2 ? "Hygiène" : "Épicerie",
        stock,
        reorderPoint: 35 + p,
        unitPrice: String(500 + p * 150) + ".00",
        currency: "XAF",
      })
      .onConflictDoNothing();
    await db
      .insert(s.movements)
      .values({
        id: `${id}-opening`,
        companyId,
        productId: id,
        date: "2026-11-01",
        quantity: stock,
        reason:
          "Solde initial synthétique au 1er novembre 2026 ; indépendant de l’historique des ventes.",
      })
      .onConflictDoNothing();
  }
  const rows = syntheticSales(companyId);
  for (let i = 0; i < rows.length; i += 100)
    await db
      .insert(s.sales)
      .values(rows.slice(i, i + 100))
      .onConflictDoNothing();
  await db
    .insert(s.audit)
    .values({
      id: `${companyId}-seed-v1`,
      companyId,
      userId: "seed-generator",
      action: "demo.seed_created",
      resourceId: companyId,
      createdAt: "2026-11-01T00:00:00Z",
      details: JSON.stringify({
        seed: SEED,
        products: 25,
        dailySales: rows.length,
        synthetic: true,
        period: "2025-05-01/2026-10-31",
      }),
    })
    .onConflictDoNothing();
  console.log(
    `${companyId}: 25 produits, ${rows.length} ventes synthétiques. Comptes ${["admin", "analyst", "reader"].map((role) => `${role}.${suffix}@opspilot.example`).join(", ")}`,
  );
}
console.log("Seed idempotent terminé. Mot de passe des comptes démo : " + password);

for (const suffix of ["a", "b"] as const) {
  const id = `ops-demo-${suffix}`,
    letter = suffix.toUpperCase();
  const invoice = sampleInvoice.replace("Atlas Grossiste A", `Atlas Grossiste ${letter}`);
  const contract = `fournisseur,condition,valeur\nAtlas Grossiste ${letter},délai indicatif,3 jours calendaires\nAtlas Grossiste ${letter},paiement,30 jours\nAtlas Grossiste ${letter},quantité minimale,12 unités`;
  await importDoc(
    id,
    "seed-generator",
    "facture-demo-241.csv",
    Buffer.from(invoice).toString("base64"),
    `${id}-invoice`,
  );
  await importDoc(
    id,
    "seed-generator",
    "contrat-atlas-demo.csv",
    Buffer.from(contract).toString("base64"),
    `${id}-contract`,
  );
}

for (const suffix of ["a", "b"] as const) {
  const companyId = `ops-demo-${suffix}`;
  await db
    .insert(receipts)
    .values({
      id: `${companyId}-reception-1`,
      companyId,
      productId: `${companyId}-p-0`,
      date: "2026-10-28",
      expected: 42,
      received: 36,
      injected: true,
    })
    .onConflictDoNothing();
  const invoice = sampleInvoice
    .replace("Atlas Grossiste A", `Atlas Grossiste ${suffix.toUpperCase()}`)
    .replace("6600.00", "6500.00");
  await importDoc(
    companyId,
    "seed-generator",
    "facture-duplicat-241.csv",
    Buffer.from(invoice).toString("base64"),
    `${companyId}-duplicate`,
  );
  const expensive = invoice
    .replace("DEMO-241", "DEMO-259")
    .replace("2026-10-20", "2026-10-24")
    .replace("500.00,600.00,6500.00", "725.00,600.00,9300.00");
  await importDoc(
    companyId,
    "seed-generator",
    "facture-demo-259.csv",
    Buffer.from(expensive).toString("base64"),
    `${companyId}-price`,
  );
}
