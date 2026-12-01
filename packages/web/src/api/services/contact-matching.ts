import model from "../models/contacts.json";
export type Contact = { id: number; name: string; email: string; address: string; digest: string };
export function normalize(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}
function grams(s: string) {
  const set = new Set<string>();
  for (let i = 0; i < s.length - 1; i++) set.add(s.slice(i, i + 2));
  return set;
}
export function dice(a: string, b: string) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const x = grams(a),
    y = grams(b);
  let overlap = 0;
  for (const g of x) if (y.has(g)) overlap++;
  return x.size + y.size ? (2 * overlap) / (x.size + y.size) : 0;
}
export function features(
  a: Pick<Contact, "name" | "address">,
  b: Pick<Contact, "name" | "address">,
) {
  const n = normalize(a.name),
    m = normalize(b.name),
    x = normalize(a.address),
    y = normalize(b.address);
  return [
    dice(n, m),
    dice(x, y),
    Number(Boolean(n) && n === m),
    Number(Boolean(x) && x === y),
    Number(!n || !m),
    Number(!x || !y),
  ];
}
export function pairScore(
  a: Pick<Contact, "name" | "address">,
  b: Pick<Contact, "name" | "address">,
) {
  const f = features(a, b);
  const contributions = f.map((value, i) => ({
    name: model.meta.features[i],
    value,
    contribution: value * model.weights[i],
  }));
  const logit = model.intercept + contributions.reduce((s, c) => s + c.contribution, 0);
  return { score: 1 / (1 + Math.exp(-logit)), contributions };
}
function keys(c: Contact) {
  const n = normalize(c.name),
    a = normalize(c.address),
    e = c.email.trim().toLowerCase();
  const result = new Set<string>();
  if (n) {
    result.add("n:" + n.slice(0, 3));
    result.add("s:" + n.split(" ").at(-1)!.slice(0, 3));
  }
  for (const p of a.match(/\b\d{4,5}\b/g) || []) result.add("p:" + p);
  if (e) result.add("e:" + e);
  if (c.digest) result.add("d:" + c.digest);
  return result;
}
export function analyzeContacts(contacts: Contact[], threshold: number) {
  const buckets = new Map<string, number[]>(),
    candidates = new Set<string>();
  contacts.forEach((c, i) => {
    for (const k of keys(c)) {
      const bucket = buckets.get(k) || [];
      for (const j of bucket) candidates.add(j + ":" + i);
      bucket.push(i);
      buckets.set(k, bucket);
    }
  });
  const pairs = [];
  for (const key of candidates) {
    const [i, j] = key.split(":").map(Number),
      a = contacts[i],
      b = contacts[j];
    const prediction = pairScore(a, b);
    const sameEmail =
      Boolean(a.email.trim()) && a.email.trim().toLowerCase() === b.email.trim().toLowerCase();
    const exact = Boolean(a.digest) && a.digest === b.digest;
    if (prediction.score >= threshold || sameEmail || exact)
      pairs.push({
        key: a.id + ":" + b.id,
        a: a.id,
        b: b.id,
        ...prediction,
        sameEmail,
        exact,
        nameSimilarity: prediction.contributions[0].value,
        addressSimilarity: prediction.contributions[1].value,
      });
  }
  pairs.sort(
    (a, b) =>
      Number(b.exact) - Number(a.exact) ||
      Number(b.sameEmail) - Number(a.sameEmail) ||
      b.score - a.score,
  );
  return {
    pairs: pairs.slice(0, 500),
    candidateCount: candidates.size,
    totalPossible: (contacts.length * (contacts.length - 1)) / 2,
    matchedCount: pairs.length,
    truncated: pairs.length > 500,
    threshold,
    version: model.meta.version,
  };
}
export const contactsInfo = model.meta;
