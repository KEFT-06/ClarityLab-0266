import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";
import { user } from "./auth-schema";

export const companies = sqliteTable("ops_companies", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  currency: text("currency").notNull().default("XAF"),
  synthetic: integer("synthetic", { mode: "boolean" }).notNull().default(true),
});
export const memberships = sqliteTable("ops_memberships", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  companyId: text("company_id")
    .notNull()
    .references(() => companies.id),
  role: text("role", { enum: ["admin", "analyst", "reader"] }).notNull(),
});
export const suppliers = sqliteTable("ops_suppliers", {
  id: text("id").primaryKey(),
  companyId: text("company_id")
    .notNull()
    .references(() => companies.id),
  name: text("name").notNull(),
  leadDays: integer("lead_days").notNull(),
  minimumUnits: integer("minimum_units").notNull(),
  terms: text("terms").notNull(),
});
export const products = sqliteTable(
  "ops_products",
  {
    id: text("id").primaryKey(),
    companyId: text("company_id")
      .notNull()
      .references(() => companies.id),
    supplierId: text("supplier_id")
      .notNull()
      .references(() => suppliers.id),
    sku: text("sku").notNull(),
    name: text("name").notNull(),
    category: text("category").notNull(),
    stock: integer("stock").notNull(),
    reorderPoint: integer("reorder_point").notNull(),
    unitPrice: text("unit_price").notNull(),
    currency: text("currency").notNull(),
  },
  (t) => [index("ops_product_company").on(t.companyId)],
);
export const sales = sqliteTable(
  "ops_sales",
  {
    id: text("id").primaryKey(),
    companyId: text("company_id")
      .notNull()
      .references(() => companies.id),
    productId: text("product_id")
      .notNull()
      .references(() => products.id),
    date: text("date").notNull(),
    quantity: integer("quantity").notNull(),
    injectedAnomaly: integer("injected_anomaly", { mode: "boolean" }).notNull().default(false),
  },
  (t) => [index("ops_sales_company_date").on(t.companyId, t.date)],
);
export const movements = sqliteTable("ops_movements", {
  id: text("id").primaryKey(),
  companyId: text("company_id")
    .notNull()
    .references(() => companies.id),
  productId: text("product_id")
    .notNull()
    .references(() => products.id),
  date: text("date").notNull(),
  quantity: integer("quantity").notNull(),
  reason: text("reason").notNull(),
});
export const audit = sqliteTable("ops_audit", {
  id: text("id").primaryKey(),
  companyId: text("company_id")
    .notNull()
    .references(() => companies.id),
  userId: text("user_id").notNull(),
  action: text("action").notNull(),
  resourceId: text("resource_id"),
  createdAt: text("created_at").notNull(),
  details: text("details").notNull(),
});
