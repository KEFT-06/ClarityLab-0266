import { cents, money } from "./gestion-document-core";
export const allowlistedTools = [
  "search_documents",
  "get_inventory",
  "get_sales_forecast",
  "get_supplier_terms",
  "calculate_reorder",
  "create_reorder_draft",
] as const;
export function recognizedIntent(command: string) {
  return /\b(ruptures?|reapprovision\w*|stocks?)\b/.test(
    command.toLowerCase().normalize("NFD").replace(/\p{M}/gu, ""),
  );
}
export function calculateReorder(stock: number, expected: number, minimum: number) {
  const netNeed = Math.max(0, Math.ceil(expected - stock));
  return { netNeed, quantity: netNeed ? Math.max(netNeed, minimum) : 0 };
}
export function lineCost(quantity: number, unitPrice: string) {
  return money(BigInt(quantity) * cents(unitPrice));
}
