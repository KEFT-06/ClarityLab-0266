export function parseCSV(text: string) {
  const rows: string[][] = [];
  let row: string[] = [],
    field = "",
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = !quoted;
    } else if (c === "," && !quoted) {
      row.push(field);
      field = "";
    } else if (c === "\n" && !quoted) {
      row.push(field.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (quoted) throw new Error("Guillemets CSV non fermés.");
  if (field || row.length) {
    row.push(field.replace(/\r$/, ""));
    rows.push(row);
  }
  const header = rows.shift()?.map((x) => x.replace(/^﻿/, "").trim().toLowerCase()) || [];
  const s = header.indexOf("subject"),
    b = header.indexOf("body");
  if (b < 0) throw new Error("Colonne body requise ; subject est facultative.");
  const messages = rows
    .filter((r) => r.some((x) => x.trim()))
    .map((r) => ({ subject: s >= 0 ? r[s] || "" : "", body: r[b] || "" }));
  if (!messages.length || messages.length > 100)
    throw new Error("Le fichier doit contenir de 1 à 100 emails.");
  if (messages.some((m) => m.body.length < 10 || m.body.length > 20000 || m.subject.length > 500))
    throw new Error("Corps : 10–20 000 caractères ; objet : 500 maximum.");
  return messages;
}
export function download(name: string, text: string, type = "text/csv") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
