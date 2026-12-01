import { z } from "zod";
import { base } from "../middleware/auth";
import { classify, modelInfo } from "../services/classifier";
const message = z.object({ subject: z.string().max(500), body: z.string().min(10).max(20000) });
export const spam = {
  info: base.handler(() => modelInfo),
  analyze: base.input(message).handler(({ input }) => classify(input.subject, input.body)),
  batch: base
    .input(z.object({ messages: z.array(message).min(1).max(100) }))
    .handler(({ input }) =>
      input.messages.map((m, index) => ({ index, ...classify(m.subject, m.body) })),
    ),
};
