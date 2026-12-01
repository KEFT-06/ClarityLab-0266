/// <reference types="node" />
import { z } from "zod";
import { mkdtemp, rm, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
const execute = promisify(execFile);

export const maxDocument = 240_000;
const decimal = z.string().regex(/^\d{1,10}(?:\.\d{1,2})?$/);
const label = z.string().trim().min(1).max(180);
export const invoiceSchema = z
  .object({
    number: label,
    supplier: label,
    date: z.iso.date(),
    currency: z.enum(["XAF", "EUR", "USD"]),
    lines: z
      .array(
        z
          .object({
            label,
            quantity: z.number().int().min(1).max(1_000_000),
            unitPrice: decimal,
            tax: decimal,
          })
          .strict(),
      )
      .min(1)
      .max(50),
    total: decimal,
  })
  .strict();
export type Invoice = z.infer<typeof invoiceSchema>;
export function cents(value: string) {
  const [i, f = ""] = value.split(".");
  return BigInt(i!) * 100n + BigInt(f.padEnd(2, "0"));
}
export function money(value: bigint) {
  return `${value / 100n}.${String(value % 100n).padStart(2, "0")}`;
}
export function invoiceCheck(invoice: Invoice) {
  const calculated = invoice.lines.reduce(
    (sum, line) => sum + BigInt(line.quantity) * cents(line.unitPrice) + cents(line.tax),
    0n,
  );
  return { calculated: money(calculated), consistent: calculated === cents(invoice.total) };
}
export const invoiceHeader =
  "numero,fournisseur,date,devise,article,quantite,prix_unitaire,taxe_ligne,total";
export const sampleInvoice =
  invoiceHeader +
  "\nDEMO-241,Atlas Grossiste A,2026-10-20,XAF,Riz parfumé,12,500.00,600.00,6600.00";
export function parseCsv(text: string): string[][] {
  const out: string[][] = [];
  let row: string[] = [],
    cell = "",
    quoted = false,
    closed = false;
  text = text.replace(/^\uFEFF/, "");
  const end = () => {
    row.push(cell);
    cell = "";
    closed = false;
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') {
        quoted = false;
        closed = true;
      } else cell += c;
    } else if (c === ",") end();
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      end();
      if (row.some(Boolean)) out.push(row);
      row = [];
    } else if (c === '"' && !cell && !closed) quoted = true;
    else if (closed || c === '"') throw Error("Guillemets CSV invalides.");
    else cell += c;
    if (cell.length > 2000 || row.length > 30 || out.length > 501)
      throw Error("CSV trop complexe.");
  }
  if (quoted) throw Error("CSV non fermé.");
  if (cell || row.length || closed) {
    end();
    if (row.some(Boolean)) out.push(row);
  }
  if (out.length < 2 || out[0]!.length < 2 || out.some((r) => r.length !== out[0]!.length))
    throw Error("CSV invalide : en-tête et lignes de même largeur requis.");
  return out;
}
export function extractInvoice(rows: string[][]) {
  if (rows[0]?.join(",") !== invoiceHeader) return null;
  const [number, supplier, date, currency, , , , , total] = rows[1]!;
  const result = invoiceSchema.safeParse({
    number,
    supplier,
    date,
    currency,
    total,
    lines: rows.slice(1).map((r) => ({
      label: r[4],
      quantity: /^\d+$/.test(r[5] ?? "") ? Number(r[5]) : NaN,
      unitPrice: r[6],
      tax: r[7],
    })),
  });
  return result.success &&
    rows
      .slice(1)
      .every(
        (r) =>
          r[0] === number &&
          r[1] === supplier &&
          r[2] === date &&
          r[3] === currency &&
          r[8] === total,
      )
    ? result.data
    : null;
}
// Gabarit texte explicite, pas d'inférence à partir de champs ambigus.
export function extractPdfInvoice(pages: string[]): Invoice | null {
  const rows = pages
    .join("\n")
    .split("\n")
    .map((line) => line.trim());
  const field = (key: string) => {
    const prefix = `${key}:`;
    const matches = rows.filter((row) => row.startsWith(prefix));
    return matches.length === 1 ? matches[0]!.slice(prefix.length).trim() : undefined;
  };
  const result = invoiceSchema.safeParse({
    number: field("FACTURE"),
    supplier: field("FOURNISSEUR"),
    date: field("DATE"),
    currency: field("DEVISE"),
    total: field("TOTAL"),
    lines: rows
      .filter((row) => row.startsWith("ARTICLE:"))
      .map((row) => {
        const parts = row
          .slice("ARTICLE:".length)
          .split("|")
          .map((part) => part.trim());
        const [label, quantity, unitPrice, tax] = parts;
        return {
          label,
          quantity: parts.length === 4 && /^\d+$/.test(quantity ?? "") ? Number(quantity) : NaN,
          unitPrice,
          tax,
        };
      }),
  });
  return result.success ? result.data : null;
}
export function validateFile(name: string, original: string) {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(original) || original.length % 4)
    throw Error("Encodage invalide.");
  const bytes = Buffer.from(original, "base64");
  if (!bytes.length || bytes.length > maxDocument) throw Error("Taille maximale : 240 Ko.");
  const ext = name.split(".").at(-1)?.toLowerCase();
  if (ext === "pdf" && bytes.subarray(0, 5).toString() === "%PDF-")
    return { kind: "pdf" as const, bytes };
  if (
    ext === "png" &&
    bytes.length > 33 &&
    bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a" &&
    bytes.subarray(12, 16).toString() === "IHDR" &&
    bytes.subarray(-8, -4).toString() === "IEND"
  )
    return { kind: "image" as const, bytes };
  if (
    (ext === "jpg" || ext === "jpeg") &&
    bytes.length > 32 &&
    bytes.subarray(0, 3).toString("hex") === "ffd8ff" &&
    bytes.subarray(-2).toString("hex") === "ffd9"
  )
    return { kind: "image" as const, bytes };
  if (ext === "csv") {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    if (
      Array.from(text).some((c) => c.charCodeAt(0) < 32 && ![9, 10, 13].includes(c.charCodeAt(0)))
    )
      throw Error("Caractères non textuels dans le CSV.");
    return { kind: "csv" as const, bytes, text, rows: parseCsv(text) };
  }
  throw Error("Type ou signature non admis. Formats : CSV UTF-8, PDF, PNG, JPEG.");
}
export async function pdfText(bytes: Buffer) {
  const folder = await mkdtemp(join(tmpdir(), "ops-pdf-"));
  try {
    const input = join(folder, "source.pdf"),
      output = join(folder, "text.txt");
    await writeFile(input, bytes);
    try {
      await execute(
        "prlimit",
        [
          "--as=268435456",
          "--fsize=150000",
          "--cpu=3",
          "--",
          "pdftotext",
          "-f",
          "1",
          "-l",
          "20",
          "-layout",
          input,
          output,
        ],
        { timeout: 5000, maxBuffer: 16000, killSignal: "SIGKILL" },
      );
    } catch {
      return {
        pages: [],
        message: "Extracteur indisponible, PDF illisible, protégé ou au-delà des limites.",
      };
    }
    const pages = (await readFile(output, "utf8")).split("\f");
    return {
      pages,
      message: pages.some((x) => x.trim())
        ? "Texte PDF extrait (20 premières pages maximum). Gabarit facture non reconnu ; correction manuelle possible."
        : "PDF sans texte exploitable. OCR indisponible.",
    };
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}
const stop = new Set(
  "quel quels quelle quelles combien dans pour avec sont est des les une sur qui que quoi comment quel-le délai-le et aux du de la le un veuillez indique selon donne donnez peux jours".split(
    " ",
  ),
);
const tokens = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .match(/[a-z0-9]{3,}/g) ?? [];
export function rankPassages<T extends { excerpt: string }>(query: string, rows: T[]) {
  const terms = [...new Set(tokens(query).filter((t) => !stop.has(t)))];
  if (!terms.length) return [];
  return rows
    .map((row) => {
      const wordset = new Set(tokens(row.excerpt));
      return { row, score: terms.filter((t) => wordset.has(t)).length };
    })
    .filter((x) => x.score >= Math.max(1, Math.ceil(terms.length * 0.6)))
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map((x) => x.row);
}

/** Comparaison conservative de clauses tabulaires, sans interprétation du texte libre. */
export function conflictingTerms(sources: { name: string; excerpt: string }[]) {
  const clauses = new Map<string, { supplier: string; term: string; values: Set<string> }>();
  for (const { name, excerpt } of sources) {
    if (!/^contrat-.*\.csv$/i.test(name)) continue;
    const [supplier, term, value, ...extra] = excerpt.replace(/^Ligne \d+ : /, "").split(" | ");
    if (!supplier || !term || !value || extra.length || supplier === "fournisseur") continue;
    const key = `${supplier.trim().toLowerCase()}\0${term.trim().toLowerCase()}`;
    const group = clauses.get(key) ?? { supplier, term, values: new Set<string>() };
    group.values.add(value.trim().toLowerCase());
    clauses.set(key, group);
  }
  return [...clauses.values()]
    .filter(({ values }) => values.size > 1)
    .map(({ supplier, term }) => ({ supplier, term }));
}
