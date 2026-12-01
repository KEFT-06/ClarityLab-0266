import { z } from "zod";
import { companyBase } from "./gestion";
import { requireWrite } from "../services/gestion";
import { invoiceSchema } from "../services/gestion-document-core";
import {
  listDocs,
  detailDoc,
  originalDoc,
  importDoc,
  correctDoc,
  searchDocs,
} from "../services/gestion-documents";
const docId = z.string().min(1).max(120);
const idInput = z.object({ id: docId }).strict();
export const gestionDocuments = {
  list: companyBase.handler(({ context }) => listDocs(context.membership.companyId)),
  detail: companyBase
    .input(idInput)
    .handler(({ context, input }) => detailDoc(context.membership.companyId, input.id)),
  original: companyBase
    .input(idInput)
    .handler(({ context, input }) => originalDoc(context.membership.companyId, input.id)),
  import: companyBase
    .input(
      z
        .object({
          name: z
            .string()
            .trim()
            .min(1)
            .max(160)
            .regex(/^[^/\\\p{Cc}]+$/u),
          bytes: z.string().min(4).max(320_000),
          synthetic: z.literal(true),
        })
        .strict(),
    )
    .handler(({ context, input }) => {
      requireWrite(context.membership.role);
      return importDoc(context.membership.companyId, context.user.id, input.name, input.bytes);
    }),
  correct: companyBase
    .input(
      z
        .object({ id: docId, version: z.number().int().positive(), invoice: invoiceSchema })
        .strict(),
    )
    .handler(({ context, input }) => {
      requireWrite(context.membership.role);
      return correctDoc(
        context.membership.companyId,
        context.user.id,
        input.id,
        input.version,
        input.invoice,
      );
    }),
  search: companyBase
    .input(z.object({ query: z.string().trim().min(3).max(250) }).strict())
    .handler(({ context, input }) =>
      searchDocs(context.membership.companyId, context.user.id, input.query),
    ),
};
