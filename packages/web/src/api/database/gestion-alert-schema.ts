import { sqliteTable, text, integer, primaryKey } from "drizzle-orm/sqlite-core";
import { companies, products } from "./gestion-schema";
export const alertReviews = sqliteTable(
  "ops_alert_reviews",
  {
    companyId: text("company_id")
      .notNull()
      .references(() => companies.id),
    alertId: text("alert_id").notNull(),
    status: text("status", { enum: ["new", "reviewing", "resolved", "false_positive"] }).notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.companyId, t.alertId] })],
);
export const receipts = sqliteTable("ops_receipts", {
  id: text("id").primaryKey(),
  companyId: text("company_id")
    .notNull()
    .references(() => companies.id),
  productId: text("product_id")
    .notNull()
    .references(() => products.id),
  date: text("date").notNull(),
  expected: integer("expected").notNull(),
  received: integer("received").notNull(),
  injected: integer("injected", { mode: "boolean" }).notNull(),
});
