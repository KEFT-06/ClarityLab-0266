import { createHash } from "node:crypto";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { ORPCError } from "@orpc/server";
import { db } from "../database";
import {
  documents as d,
  passages as p,
  documentRevisions as revisions,
} from "../database/gestion-doc-schema";
import { audit } from "../database/gestion-schema";
import {
  extractInvoice,
  extractPdfInvoice,
  conflictingTerms,
  invoiceCheck,
  pdfText,
  rankPassages,
  validateFile,
  type Invoice,
} from "./gestion-document-core";

const fields = {
  id: d.id,
  name: d.name,
  kind: d.kind,
  status: d.status,
  message: d.message,
  invoice: d.invoice,
  version: d.version,
  createdAt: d.createdAt,
  digest: d.digest,
};
const scope = (companyId: string, id: string) => and(eq(d.companyId, companyId), eq(d.id, id));
const timestamp = () => new Date().toISOString();
export const listDocs = (companyId: string) =>
  db.select(fields).from(d).where(eq(d.companyId, companyId)).orderBy(desc(d.createdAt)).limit(100);
export async function detailDoc(companyId: string, id: string) {
  const [document] = await db.select(fields).from(d).where(scope(companyId, id));
  if (!document) throw new ORPCError("NOT_FOUND", { message: "Document introuvable." });
  const excerpts = await db
    .select()
    .from(p)
    .where(and(eq(p.companyId, companyId), eq(p.documentId, id)))
    .orderBy(asc(p.ordinal));
  const history = await db
    .select()
    .from(revisions)
    .where(and(eq(revisions.companyId, companyId), eq(revisions.documentId, id)))
    .orderBy(desc(revisions.version))
    .limit(30);
  const invoice = document.invoice ? (JSON.parse(document.invoice) as Invoice) : null;
  return { ...document, invoice, check: invoice && invoiceCheck(invoice), excerpts, history };
}
export async function originalDoc(companyId: string, id: string) {
  const [file] = await db
    .select({ name: d.name, bytes: d.original })
    .from(d)
    .where(scope(companyId, id));
  if (!file) throw new ORPCError("NOT_FOUND", { message: "Document introuvable." });
  return file;
}
function chunk(text: string) {
  const words = text.trim().split(/\s+/);
  const blocks: string[] = [];
  for (let i = 0; i < words.length; i += 60) {
    const block = words
      .slice(i, i + 75)
      .join(" ")
      .slice(0, 1000);
    if (block) blocks.push(block);
  }
  return blocks;
}
export async function importDoc(
  companyId: string,
  actor: string,
  name: string,
  original: string,
  stableId?: string,
) {
  const started = performance.now();
  let file: ReturnType<typeof validateFile>;
  try {
    file = validateFile(name, original);
  } catch (error) {
    throw new ORPCError("BAD_REQUEST", {
      message: error instanceof Error ? error.message : "Fichier invalide.",
    });
  }
  const id = stableId ?? crypto.randomUUID(),
    createdAt = timestamp();
  if (stableId && (await db.select({ id: d.id }).from(d).where(scope(companyId, id))).length)
    return { id, status: "existing" };
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)` })
    .from(d)
    .where(eq(d.companyId, companyId));
  if (count >= 100)
    throw new ORPCError("CONFLICT", { message: "Limite de 100 documents par entreprise démo." });
  await db.insert(d).values({
    id,
    companyId,
    name,
    kind: file.kind,
    status: "processing",
    original,
    digest: createHash("sha256").update(file.bytes).digest("hex"),
    message: "Traitement en cours",
    createdAt,
  });
  try {
    let message = "OCR indisponible : vérifiez l’original et saisissez les champs manuellement.",
      invoice: Invoice | null = null;
    let inputs: { page: number | null; text: string }[] = [];
    if (file.kind === "csv") {
      inputs = file.rows.map((row, i) => ({
        page: null,
        text: `Ligne ${i + 1} : ${row.join(" | ")}`,
      }));
      invoice = extractInvoice(file.rows);
      message = invoice
        ? "Champs extraits du CSV selon le schéma facture."
        : "CSV indexé. Aucune facture structurée reconnue ; correction manuelle possible.";
    } else if (file.kind === "pdf") {
      const pdf = await pdfText(file.bytes);
      invoice = extractPdfInvoice(pdf.pages);
      message = invoice ? "Champs extraits du gabarit texte PDF." : pdf.message;
      inputs = pdf.pages.map((text, i) => ({ text, page: i + 1 }));
    }
    const excerpts = inputs
      .flatMap((item) => chunk(item.text).map((excerpt) => ({ page: item.page, excerpt })))
      .slice(0, 200)
      .map((row, ordinal) => ({
        ...row,
        ordinal,
        companyId,
        documentId: id,
        id: `${id}-${ordinal}`,
      }));
    if (inputs.length > 200 || excerpts.length === 200) message += " Index limité à 200 extraits.";
    const status = invoice
      ? invoiceCheck(invoice).consistent
        ? "extracted"
        : "review"
      : excerpts.length
        ? "indexed"
        : "review";
    await db.transaction(async (tx) => {
      await tx
        .update(d)
        .set({ status, message, invoice: invoice ? JSON.stringify(invoice) : null })
        .where(scope(companyId, id));
      if (invoice)
        await tx.insert(revisions).values({
          id: `${id}-v1`,
          companyId,
          documentId: id,
          actor: `extraction-${file.kind}-v1`,
          createdAt,
          version: 1,
          invoice: JSON.stringify(invoice),
        });
      for (let i = 0; i < excerpts.length; i += 75)
        await tx.insert(p).values(excerpts.slice(i, i + 75));
      await tx.insert(audit).values({
        id: crypto.randomUUID(),
        companyId,
        userId: actor,
        action: "document.import",
        resourceId: id,
        createdAt,
        details: JSON.stringify({
          status,
          format: file.kind,
          latencyMs: Math.round(performance.now() - started),
          extractionVersion: "v1",
        }),
      });
    });
    return { id, status };
  } catch {
    await db
      .update(d)
      .set({ status: "error", message: "Traitement interrompu. L’original reste disponible." })
      .where(scope(companyId, id));
    await db.insert(audit).values({
      id: crypto.randomUUID(),
      companyId,
      userId: actor,
      action: "document.import_error",
      resourceId: id,
      createdAt,
      details: JSON.stringify({ latencyMs: Math.round(performance.now() - started) }),
    });
    return { id, status: "error" };
  }
}
export async function correctDoc(
  companyId: string,
  actor: string,
  id: string,
  version: number,
  invoice: Invoice,
) {
  const createdAt = timestamp();
  const result = await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(d)
      .set({
        invoice: JSON.stringify(invoice),
        version: version + 1,
        status: invoiceCheck(invoice).consistent ? "corrected" : "review",
        message: "Champs saisis manuellement. La source originale n’a pas été modifiée.",
      })
      .where(and(scope(companyId, id), eq(d.version, version), sql`${d.status} != 'processing'`))
      .returning({ id: d.id });
    if (!updated) return false;
    await tx.insert(revisions).values({
      id: `${id}-v${version + 1}`,
      companyId,
      documentId: id,
      actor,
      createdAt,
      version: version + 1,
      invoice: JSON.stringify(invoice),
    });
    await tx.insert(audit).values({
      id: crypto.randomUUID(),
      companyId,
      userId: actor,
      action: "document.correct",
      resourceId: id,
      createdAt,
      details: JSON.stringify({
        version: version + 1,
        consistent: invoiceCheck(invoice).consistent,
      }),
    });
    return true;
  });
  if (!result) {
    const [existing] = await db.select({ id: d.id }).from(d).where(scope(companyId, id));
    if (!existing) throw new ORPCError("NOT_FOUND", { message: "Document introuvable." });
    throw new ORPCError("CONFLICT", {
      message: "Version périmée ou traitement en cours. Rechargez le document.",
    });
  }
  return { version: version + 1 };
}
export async function searchDocs(companyId: string, actor: string, query: string) {
  const start = performance.now();
  const rows = await db
    .select({ id: p.id, documentId: p.documentId, page: p.page, excerpt: p.excerpt, name: d.name })
    .from(p)
    .innerJoin(d, and(eq(p.documentId, d.id), eq(d.companyId, companyId)))
    .where(eq(p.companyId, companyId))
    .orderBy(asc(p.documentId), asc(p.ordinal))
    .limit(20_000);
  const sources = rankPassages(query, rows);
  await db.insert(audit).values({
    id: crypto.randomUUID(),
    companyId,
    userId: actor,
    action: "tool.search_documents",
    resourceId: null,
    createdAt: timestamp(),
    details: JSON.stringify({
      latencyMs: Math.round(performance.now() - start),
      sources: sources.length,
      version: "lexical-v1",
    }),
  });
  return {
    sources,
    conflicts: conflictingTerms(sources),
    abstained: !sources.length,
    mode: "lexical" as const,
  };
}
