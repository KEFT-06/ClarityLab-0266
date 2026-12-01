import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { base } from "../middleware/auth";
import { db } from "../database";
import * as s from "../database/gestion-schema";
import {
  resolveMembership,
  inventory,
  overview,
  productForCompany,
  auditEntries,
  changeCurrency,
} from "../services/gestion";

export const companyBase = base.use(async ({ context, next }) => {
  const membership = await resolveMembership(context.user.id);
  return next({ context: { membership } });
});
export const gestion = {
  overview: companyBase.handler(async ({ context }) => ({
    ...(await overview(context.membership.companyId)),
    role: context.membership.role,
  })),
  inventory: companyBase.handler(({ context }) => inventory(context.membership.companyId)),
  product: companyBase
    .input(z.object({ id: z.string().max(120) }).strict())
    .handler(async ({ context, input }) => {
      const companyId = context.membership.companyId;
      const product = await productForCompany(companyId, input.id);
      const history = await db
        .select()
        .from(s.movements)
        .where(and(eq(s.movements.companyId, companyId), eq(s.movements.productId, product.id)));
      return { product, movements: history };
    }),
  audit: companyBase.handler(({ context }) => auditEntries(context.membership.companyId)),
  currency: companyBase
    .input(z.object({ currency: z.enum(["XAF", "EUR", "USD"]) }).strict())
    .handler(({ context, input }) =>
      changeCurrency(
        context.membership.companyId,
        context.user.id,
        context.membership.role,
        input.currency,
      ),
    ),
};
