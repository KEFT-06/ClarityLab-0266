import { z } from "zod";
import { companyBase } from "./gestion";
import { requireWrite } from "../services/gestion";
import {
  approveProposal,
  editProposal,
  listProposals,
  orchestrate,
} from "../services/gestion-reorder";
const id = z.string().min(1).max(120),
  version = z.number().int().positive();
export const gestionReorder = {
  list: companyBase.handler(({ context }) => listProposals(context.membership.companyId)),
  draft: companyBase
    .input(
      z.object({ command: z.string().trim().min(3).max(500), productId: id.optional() }).strict(),
    )
    .handler(({ context, input }) => {
      requireWrite(context.membership.role);
      return orchestrate(
        context.membership.companyId,
        context.user.id,
        input.command,
        input.productId,
      );
    }),
  edit: companyBase
    .input(
      z
        .object({
          id,
          version,
          productId: id,
          supplierId: id,
          quantity: z.number().int().min(1).max(100000),
          unitPrice: z
            .string()
            .regex(/^\d{1,10}(?:\.\d{1,2})?$/)
            .nullable(),
        })
        .strict(),
    )
    .handler(({ context, input }) => {
      requireWrite(context.membership.role);
      return editProposal(
        context.membership.companyId,
        context.user.id,
        input.id,
        input.version,
        input,
      );
    }),
  approve: companyBase
    .input(z.object({ id, version, confirm: z.literal(true) }).strict())
    .handler(({ context, input }) => {
      requireWrite(context.membership.role, true);
      return approveProposal(
        context.membership.companyId,
        context.user.id,
        input.id,
        input.version,
      );
    }),
};
