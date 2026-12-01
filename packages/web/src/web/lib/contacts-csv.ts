export type ContactFile = { headers: string[]; rows: string[][] };
export type Decision = { a: number; b: number; keep: number | null };
export function readContactsCSV(text: string): ContactFile {
  const records: string[][] = [];
  let row: string[] = [],
    field = "",
    inside = false,
    closed = false;
  text = text.replace(/^﻿/, "");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inside) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inside = false;
          closed = true;
        }
      } else field += c;
    } else if (c === '"') {
      if (field || closed) throw new Error("Guillemets CSV mal placés.");
      inside = true;
    } else if (c === ",") {
      row.push(field);
      field = "";
      closed = false;
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      records.push(row);
      row = [];
      field = "";
      closed = false;
    } else {
      if (closed) throw new Error("Caractères après un champ entre guillemets.");
      field += c;
    }
  }
  if (inside) throw new Error("Guillemets CSV non fermés.");
  if (field || row.length || closed) {
    row.push(field);
    records.push(row);
  }
  const headers = records.shift() || [];
  if (
    !headers.length ||
    headers.length > 30 ||
    headers.some((h) => !h.trim()) ||
    new Set(headers.map((h) => h.trim().toLowerCase())).size !== headers.length
  )
    throw new Error("De 1 à 30 colonnes avec noms non vides et uniques sont requis.");
  const rows = records.filter((r) => r.some((x) => x.trim()));
  if (rows.length < 2 || rows.length > 500)
    throw new Error("Le fichier doit contenir de 2 à 500 contacts.");
  if (rows.some((r) => r.length !== headers.length))
    throw new Error("Chaque ligne doit avoir le même nombre de colonnes que l’en-tête.");
  if (rows.some((r) => r.some((v) => v.length > 2000)))
    throw new Error("Une cellule dépasse 2 000 caractères.");
  return { headers, rows };
}
export function encodeCSV(rows: string[][]) {
  return rows
    .map((r) =>
      r
        .map((v) => {
          const safe = /^[\s]*[=+\-@\t\r]/.test(v) ? "'" + v : v;
          return '"' + safe.replace(/"/g, '""') + '"';
        })
        .join(","),
    )
    .join("\r\n");
}
export async function digestRow(row: string[]) {
  const buffer = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify(row)),
  );
  return Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, "0")).join("");
}
export function resolveDecisions(count: number, decisions: Decision[]) {
  const removed = new Map<number, number>();
  for (const d of decisions) {
    if (d.a === d.b || d.a < 0 || d.b < 0 || d.a >= count || d.b >= count)
      throw new Error("Décision hors limites.");
    if (d.keep === null) continue;
    if (d.keep !== d.a && d.keep !== d.b)
      throw new Error("La ligne conservée doit appartenir à la paire.");
    const drop = d.keep === d.a ? d.b : d.a;
    const previous = removed.get(drop);
    if (previous !== undefined && previous !== d.keep)
      throw new Error(
        "Décisions contradictoires : une ligne est rattachée à plusieurs contacts. Annulez une décision.",
      );
    removed.set(drop, d.keep);
  }
  const root = (i: number) => {
    const seen = new Set<number>();
    while (removed.has(i)) {
      if (seen.has(i))
        throw new Error("Décisions circulaires : annulez une décision avant export.");
      seen.add(i);
      i = removed.get(i)!;
    }
    return i;
  };
  const roots = Array.from({ length: count }, (_, i) => root(i));
  for (const d of decisions)
    if (d.keep === null && roots[d.a] === roots[d.b])
      throw new Error(
        "Une paire déclarée distincte serait regroupée par une autre décision. Annulez le conflit.",
      );
  return {
    removed: Array.from(removed.keys()).sort((a, b) => a - b),
    kept: roots.map((r, i) => (r === i ? i : -1)).filter((i) => i >= 0),
    roots,
  };
}
export const sampleContacts =
  "name,email,address,company\nJames Miller,james@example.com,14 King Street London 4011,North Studio\nJames Miler,james@example.com,14 King St London 4011,North Studio\nEmily Carter,emily@example.com,28 Park Avenue Bristol 5000,Field Works\nEmily Carter,emily@example.com,28 Park Avenue Bristol 5000,Field Works\nOliver Smith,oliver@example.com,9 Lake Road York 7001,Oak House\nOlivia Smith,olivia@example.com,9 Lake Road York 7001,Oak House\nNoah Wilson,noah@example.com,61 Elm Street Bath 8100,West Labs\nNoah Wilsom,noah.wilson@example.com,61 Elm Street Bath 8100,West Labs\n";
