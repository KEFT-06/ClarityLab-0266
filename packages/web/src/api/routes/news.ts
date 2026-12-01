import { z } from "zod";
import { base } from "../middleware/auth";
import { classifyNews, newsInfo } from "../services/news-classifier";
const statement = z.object({ text: z.string().trim().min(10).max(5000) });
export const news = {
  info: base.handler(() => {
    return newsInfo;
  }),
  analyze: base.input(statement).handler(({ input }) => {
    return classifyNews(input.text);
  }),
  batch: base
    .input(z.object({ statements: z.array(statement).min(2).max(50) }))
    .handler(({ input }) => {
      return input.statements.map((s, index) => ({
        index,
        ...classifyNews(s.text),
      }));
    }),
};
