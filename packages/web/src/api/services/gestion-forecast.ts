import { and, asc, eq } from "drizzle-orm";
import { db } from "../database";
import { sales, suppliers } from "../database/gestion-schema";
import { productForCompany } from "./gestion";
import { forecast, stockRisk } from "./gestion-forecast-core";
export async function forecastProduct(companyId: string, id: string) {
  const product = await productForCompany(companyId, id);
  const [supplier] = await db
    .select()
    .from(suppliers)
    .where(and(eq(suppliers.companyId, companyId), eq(suppliers.id, product.supplierId)));
  const history = await db
    .select({ date: sales.date, quantity: sales.quantity })
    .from(sales)
    .where(and(eq(sales.companyId, companyId), eq(sales.productId, id)))
    .orderBy(asc(sales.date));
  const result = forecast(history);
  return {
    product,
    supplier: supplier ? { name: supplier.name, leadDays: supplier.leadDays } : null,
    forecast: result,
    risk: result && supplier ? stockRisk(product.stock, supplier.leadDays, result.daily) : null,
  };
}
