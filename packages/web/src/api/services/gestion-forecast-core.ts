export type Daily = { date: string; quantity: number };
export const forecastVersion = "ridge-recursive-v1";
const day = 86400000;
export function features(date: string, history: number[]) {
  const d = new Date(date + "T00:00:00Z"),
    n = d.getTime() / day;
  const avg = (length: number) => history.slice(-length).reduce((a, b) => a + b, 0) / length;
  return [
    1,
    Math.sin((n * 2 * Math.PI) / 365.25),
    Math.cos((n * 2 * Math.PI) / 365.25),
    Number(d.getUTCDay() === 0),
    Number(d.getUTCDay() === 6),
    (history.at(-1) ?? 0) / 10,
    (history.at(-7) ?? 0) / 10,
    (history.at(-28) ?? 0) / 10,
    avg(7) / 10,
    avg(28) / 10,
  ];
}
export function trainingFeatures(data: Daily[]) {
  const history: number[] = [];
  return data.flatMap((row) => {
    const x = history.length >= 28 ? features(row.date, history) : null;
    history.push(row.quantity);
    return x ? [{ date: row.date, x, y: row.quantity }] : [];
  });
}
const dot = (a: number[], b: number[]) => a.reduce((sum, x, i) => sum + x * b[i]!, 0);
function fit(data: Daily[], lambda: number) {
  const rows = trainingFeatures(data),
    k = 10;
  const m = Array.from({ length: k }, (_, i) =>
    Array.from(
      { length: k + 1 },
      (_, j) =>
        rows.reduce((sum, r) => sum + r.x[i]! * (j === k ? r.y : r.x[j]!), 0) +
        (i === j && i > 0 ? lambda : 0),
    ),
  );
  for (let i = 0; i < k; i++) {
    const pivot = m[i]![i]!;
    for (let j = i; j <= k; j++) m[i]![j] = m[i]![j]! / pivot;
    for (let r = 0; r < k; r++)
      if (r !== i) {
        const factor = m[r]![i]!;
        for (let j = i; j <= k; j++) m[r]![j] = m[r]![j]! - factor * m[i]![j]!;
      }
  }
  return m.map((row) => row[k]!);
}
export function predict(data: Daily[], model: number[] | null, horizon = 14) {
  const history = data.map((d) => d.quantity),
    last = Date.parse(data.at(-1)!.date);
  return Array.from({ length: horizon }, (_, i) => {
    const date = new Date(last + (i + 1) * day).toISOString().slice(0, 10);
    const quantity = Math.max(
      0,
      model ? dot(features(date, history), model) : (history.at(-7) ?? 0),
    );
    history.push(quantity);
    return { date, quantity };
  });
}
export function metrics(actual: number[], expected: number[]) {
  const error = actual.reduce((s, x, i) => s + Math.abs(x - expected[i]!), 0),
    denom = actual.reduce((s, x) => s + Math.abs(x), 0);
  return {
    mae: actual.length ? error / actual.length : null,
    wape: denom ? error / denom : null,
    observations: actual.length,
  };
}
function backtest(data: Daily[], start: number, end: number, lambda: number | null) {
  const actual: number[] = [],
    estimated: number[] = [];
  for (let cut = start; cut + 14 <= end; cut += 14) {
    const past = data.slice(0, cut),
      future = data.slice(cut, cut + 14);
    actual.push(...future.map((d) => d.quantity));
    estimated.push(
      ...predict(past, lambda === null ? null : fit(past, lambda)).map((d) => d.quantity),
    );
  }
  return metrics(actual, estimated);
}
export function forecast(data: Daily[]) {
  if (
    data.length < 150 ||
    data.some((d, i) => i > 0 && Date.parse(d.date) - Date.parse(data[i - 1]!.date) !== day)
  )
    return null;
  const trainEnd = Math.floor(data.length * 0.7),
    validationEnd = Math.floor(data.length * 0.85);
  const validation = [1, 5, 20]
    .map((lambda) => ({ lambda, ...backtest(data, trainEnd, validationEnd, lambda) }))
    .sort((a, b) => a.mae! - b.mae!);
  const lambda = validation[0]!.lambda,
    baselineValidation = backtest(data, trainEnd, validationEnd, null);
  const chosen =
    validation[0]!.mae! <= baselineValidation.mae!
      ? ("ridge" as const)
      : ("seasonal-naive" as const);
  return {
    version: forecastVersion,
    chosen,
    lambda,
    start: data[0]!.date,
    initialTrainingEnd: data[trainEnd - 1]!.date,
    validationEnd: data[validationEnd - 1]!.date,
    refitEnd: data.at(-1)!.date,
    validation: { ridge: validation[0]!, baseline: baselineValidation },
    test: {
      ridge: backtest(data, validationEnd, data.length, lambda),
      baseline: backtest(data, validationEnd, data.length, null),
    },
    daily: predict(data, chosen === "ridge" ? fit(data, lambda) : null),
  };
}
export function stockRisk(
  stock: number,
  leadDays: number,
  daily: { date: string; quantity: number }[],
) {
  let consumed = 0;
  const depletion = daily.find((row) => (consumed += row.quantity) > stock);
  const leadDemand = daily.slice(0, leadDays).reduce((a, b) => a + b.quantity, 0);
  const demand14 = daily.reduce((a, b) => a + b.quantity, 0);
  return {
    demand14,
    leadDemand,
    depletionDate: depletion?.date ?? null,
    beforeDelivery: leadDemand > stock,
    leadCovered: leadDays <= daily.length,
  };
}
