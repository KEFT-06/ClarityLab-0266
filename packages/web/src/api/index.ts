import type { RouterClient } from "@orpc/server";
import { createApp } from "./__core/app";
import { ping } from "./routes/ping";
import { spam } from "./routes/spam";
import { contacts } from "./routes/contacts";
import { auth } from "./auth";
import { secureApp } from "./services/http-security";
import { news } from "./routes/news";
import { gestion } from "./routes/gestion";
import { gestionDocuments } from "./routes/gestion-documents";
import { gestionAnalysis } from "./routes/gestion-analysis";
import { gestionReorder } from "./routes/gestion-reorder";

import { integrations } from "./routes/integrations";
import { gestionChat } from "./routes/gestion-chat";
import { gmail } from "./routes/gmail";

// API features are oRPC procedures, one file per feature in ./routes/,
// composed into this router — typed end-to-end via the clients
// (web: src/web/lib/api.ts, mobile: lib/api.ts).
// Keep each routes/ file under 500 lines (`bun run lint` enforces this);
// split into more feature files as they grow.
// Patterns and examples: skills/app/references/api.md
export const router = {
  ping,
  spam,
  contacts,
  news,
  gestion,
  gestionDocuments,
  gestionAnalysis,
  gestionReorder,
  ...integrations,
  gestionChat,
  mailIntegration: gmail,
};

export type AppRouter = typeof router;
/** Typed client for the router — used by the web and mobile api clients. */
export type AppRouterClient = RouterClient<AppRouter>;

const app = createApp(router);
// Rare plain-HTTP endpoints (webhooks, streaming, the Better Auth handler)
// register here with full paths, e.g. app.post("/api/webhooks/example", ...)

app.on(["GET", "POST"], "/api/auth/*", (c) => auth.handler(c.req.raw));
export default secureApp(app);
