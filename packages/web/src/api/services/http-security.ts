import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { trustedOrigins } from "../auth";
export function secureApp(inner: Hono) {
  const app = new Hono();
  app.use(
    "/api/*",
    bodyLimit({
      maxSize: 2_200_000,
      onError: (c) => c.json({ error: "Requête trop volumineuse" }, 413),
    }),
  );
  app.use("/api/*", async (c, next) => {
    const origin = c.req.header("origin");
    if (origin && !trustedOrigins.includes(origin))
      return c.json({ error: "Origine non autorisée" }, 403);
    await next();
    c.header("X-Content-Type-Options", "nosniff");
    c.header("Referrer-Policy", "strict-origin-when-cross-origin");
    c.header("Cache-Control", "no-store");
  });
  app.route("/", inner);
  return app;
}
