import { z } from "zod";
import { companyBase } from "./gestion";
import { forecastProduct } from "../services/gestion-forecast";
import { alertsFor, reviewAlert } from "../services/gestion-alerts";
import { requireWrite } from "../services/gestion";
export const gestionAnalysis = {
  alerts: companyBase.handler(({ context }) => alertsFor(context.membership.companyId)),
  review: companyBase
    .input(
      z
        .object({
          id: z.string().min(1).max(400),
          status: z.enum(["new", "reviewing", "resolved", "false_positive"]),
        })
        .strict(),
    )
    .handler(({ context, input }) => {
      requireWrite(context.membership.role);
      return reviewAlert(context.membership.companyId, context.user.id, input.id, input.status);
    }),
  forecast: companyBase
    .input(z.object({ id: z.string().min(1).max(120) }).strict())
    .handler(({ context, input }) => forecastProduct(context.membership.companyId, input.id)),
};
