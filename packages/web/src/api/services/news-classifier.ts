import artifact from "../models/news.json";
const vocabulary = artifact.vocabulary as Record<string, number>;
export function classifyNews(text: string) {
  const tokens = text.toLowerCase().match(/\b[a-z0-9]{2,}\b/g) || [];
  const counts = new Map<number, number>();
  let known = 0;
  for (const word of tokens) {
    const i = vocabulary[word];
    if (i !== undefined) {
      known++;
      counts.set(i, (counts.get(i) || 0) + 1);
    }
  }
  const values = [...counts].map(([i, count]) => ({
    i,
    value: (1 + Math.log(count)) * artifact.idf[i],
  }));
  const norm = Math.sqrt(values.reduce((s, v) => s + v.value * v.value, 0));
  let logit = artifact.intercept;
  const reverse = new Map(Object.entries(vocabulary).map(([w, i]) => [i, w]));
  const terms = values.map(({ i, value }) => {
    const contribution = norm ? (value / norm) * artifact.weights[i] : 0;
    logit += contribution;
    return { word: reverse.get(i)!, contribution };
  });
  const score = 1 / (1 + Math.exp(-logit));
  const coverage = tokens.length ? known / tokens.length : 0;
  const reason =
    known < 5
      ? "too_short"
      : coverage < 0.35
        ? "low_coverage"
        : tokens.length > 120
          ? "long_text"
          : score > 0.35 && score < 0.65
            ? "ambiguous"
            : null;
  return {
    label: reason ? "incertain" : score >= 0.65 ? "false_like" : "true_like",
    reason,
    score,
    coverage,
    known,
    tokens: tokens.length,
    terms: terms.sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution)).slice(0, 10),
    version: artifact.meta.version,
  };
}
export const newsInfo = artifact.meta;
