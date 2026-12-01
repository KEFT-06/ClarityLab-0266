import { sqliteTable, text, integer, index, uniqueIndex } from "drizzle-orm/sqlite-core";
import { companies } from "./gestion-schema";
export const proposals = sqliteTable(
  "ops_proposals",
  {
    id: text("id").primaryKey(),
    companyId: text("company_id")
      .notNull()
      .references(() => companies.id),
    version: integer("version").notNull(),
    status: text("status", { enum: ["draft", "approved"] }).notNull(),
    snapshot: text("snapshot").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [index("ops_proposal_company").on(t.companyId)],
);
export const demoOrders = sqliteTable(
  "ops_demo_orders",
  {
    id: text("id").primaryKey(),
    companyId: text("company_id")
      .notNull()
      .references(() => companies.id),
    proposalId: text("proposal_id")
      .notNull()
      .references(() => proposals.id),
    version: integer("version").notNull(),
    snapshot: text("snapshot").notNull(),
    approvedBy: text("approved_by").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (t) => [uniqueIndex("ops_demo_one_order_per_proposal").on(t.companyId, t.proposalId)],
);
