import artifact from "../models/spam.json";
const vocabulary = artifact.vocabulary as Record<string, number>;
export function classify(subject: string, body: string) {
  const tokens =
    (subject + "\n" + body)
      .toLowerCase()
      .replace(/<[^>]*>/g, " ")
      .match(/\b[a-z0-9]{2,}\b/g) || [];
  const counts = new Map<string, number>();
  for (const t of tokens) counts.set(t, (counts.get(t) || 0) + 1);
  let delta = artifact.logPrior[1] - artifact.logPrior[0];
  let known = 0;
  const terms: { word: string; contribution: number }[] = [];
  for (const [word, count] of counts) {
    const i = vocabulary[word];
    if (i === undefined) continue;
    known += count;
    const contribution = count * (artifact.logProb[1][i] - artifact.logProb[0][i]);
    delta += contribution;
    terms.push({ word, contribution });
  }
  const score = 1 / (1 + Math.exp(-Math.max(-700, Math.min(700, delta))));
  const coverage = tokens.length ? known / tokens.length : 0;
  const label =
    known < 5 || coverage < 0.2
      ? "incertain"
      : score >= 0.95
        ? "spam"
        : score <= 0.05
          ? "legitime"
          : "incertain";
  return {
    label,
    score,
    coverage,
    known,
    tokens: tokens.length,
    terms: terms.sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution)).slice(0, 8),
    version: artifact.meta.version,
  };
}
export const modelInfo = artifact.meta;
