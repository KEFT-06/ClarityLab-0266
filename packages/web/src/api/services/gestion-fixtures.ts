export const SEED = 20261118;
export function randomGenerator(seed = SEED) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
export function syntheticSales(companyId: string, count = 25) {
  const random = randomGenerator(SEED + (companyId === "ops-demo-b" ? 1 : 0));
  const result: {
    id: string;
    companyId: string;
    productId: string;
    date: string;
    quantity: number;
    injectedAnomaly: boolean;
  }[] = [];
  const start = Date.UTC(2025, 4, 1),
    end = Date.UTC(2026, 10, 1);
  for (let p = 0; p < count; p++)
    for (let day = start, i = 0; day < end; day += 86400000, i++) {
      const date = new Date(day),
        seasonal = 1 + 0.28 * Math.sin((i * 2 * Math.PI) / 365),
        weekly = date.getUTCDay() === 0 ? 0.45 : 1;
      const injectedAnomaly = p < 3 && i === 500;
      const quantity =
        Math.max(0, Math.round((3 + (p % 8)) * seasonal * weekly + (random() - 0.5) * 5)) *
        (injectedAnomaly ? 8 : 1);
      result.push({
        id: `${companyId}-sale-${p}-${i}`,
        companyId,
        productId: `${companyId}-p-${p}`,
        date: date.toISOString().slice(0, 10),
        quantity,
        injectedAnomaly,
      });
    }
  return result;
}
