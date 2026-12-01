import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";
import { companies } from "./gestion-schema";

export const documents = sqliteTable(
  "ops_documents",
  {
    id: text("id").primaryKey(),
    companyId: text("company_id")
      .notNull()
      .references(() => companies.id),
    name: text("name").notNull(),
    kind: text("kind").notNull(),
    status: text("status").notNull(),
    original: text("original").notNull(),
    digest: text("digest").notNull(),
    message: text("message").notNull(),
    invoice: text("invoice"),
    version: integer("version").notNull().default(1),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("ops_doc_company").on(t.companyId)],
);
export const passages = sqliteTable(
  "ops_passages",
  {
    id: text("id").primaryKey(),
    companyId: text("company_id")
      .notNull()
      .references(() => companies.id),
    documentId: text("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    page: integer("page"),
    ordinal: integer("ordinal").notNull(),
    excerpt: text("excerpt").notNull(),
  },
  (t) => [index("ops_passages_company_doc").on(t.companyId, t.documentId)],
);
export const documentRevisions = sqliteTable(
  "ops_document_revisions",
  {
    id: text("id").primaryKey(),
    companyId: text("company_id")
      .notNull()
      .references(() => companies.id),
    documentId: text("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    actor: text("actor").notNull(),
    createdAt: text("created_at").notNull(),
    invoice: text("invoice").notNull(),
  },
  (t) => [index("ops_doc_rev_company_doc").on(t.companyId, t.documentId)],
);
