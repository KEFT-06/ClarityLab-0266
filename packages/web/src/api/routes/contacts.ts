import { z } from "zod";
import { base } from "../middleware/auth";
import { analyzeContacts, contactsInfo } from "../services/contact-matching";
const contact = z.object({
  id: z.number().int().min(0).max(499),
  name: z.string().max(300),
  email: z.string().max(300),
  address: z.string().max(600),
  digest: z.string().regex(/^[a-f0-9]{64}$/),
});
export const contacts = {
  info: base.handler(() => contactsInfo),
  analyze: base
    .input(
      z.object({
        contacts: z
          .array(contact)
          .min(2)
          .max(500)
          .refine(
            (rows) => new Set(rows.map((r) => r.id)).size === rows.length,
            "Identifiants dupliqués",
          ),
        threshold: z.number().min(0.3).max(0.99),
      }),
    )
    .handler(({ input }) => analyzeContacts(input.contacts, input.threshold)),
};
