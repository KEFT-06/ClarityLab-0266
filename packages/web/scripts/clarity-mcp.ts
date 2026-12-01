import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const key = process.env.CLARITY_API_KEY;
const endpoint = new URL(process.env.CLARITY_API_URL ?? "about:blank");
const origin = endpoint.origin;
const local = endpoint.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(endpoint.hostname);
if (!key || !/^cl_live_[a-f0-9]{24}\.[A-Za-z0-9_-]{43}$/.test(key) || (endpoint.protocol !== "https:" && !local) || endpoint.username || endpoint.password || endpoint.pathname !== "/" || endpoint.search || endpoint.hash) {
  console.error("Configurez CLARITY_API_URL (origine HTTPS) et CLARITY_API_KEY dans l’environnement local.");
  process.exit(1);
}
const mcp = new McpServer({ name: "claritylab", version: "1.0.0" });
const read = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
async function call(path: "stock" | "forecast" | "mailguard" | "verity", input = {}) {
  try {
    const result = await fetch(`${origin}/api/rpc/external/${path}`, {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(20_000),
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ json: input }),
    });
    if (!result.ok) return { isError: true, content: [{ type: "text" as const, text: `ClarityLab HTTP ${result.status}. Vérifiez la portée, l’expiration ou les limites de la clé.` }] };
    const payload = await result.json() as { json?: unknown };
    return { content: [{ type: "text" as const, text: JSON.stringify(payload.json ?? null) }] };
  } catch {
    return { isError: true, content: [{ type: "text" as const, text: "ClarityLab indisponible." }] };
  }
}
mcp.registerTool("opspilot_stock", { title: "Stocks OpsPilot", description: "Consulte le stock de l’entreprise autorisée. Lecture seule.", annotations: read }, () => call("stock"));
mcp.registerTool("opspilot_prevision", { title: "Prévision OpsPilot", description: "Consulte la prévision d’un produit identifié dans le stock. Lecture seule.", annotations: read, inputSchema: { productId: z.string().min(1).max(120) } }, (input) => call("forecast", input));
mcp.registerTool("mailguard_analyse", { title: "Analyse MailGuard", description: "Analyse le texte fourni, sans accéder à Gmail ni envoyer un email.", annotations: read, inputSchema: { subject: z.string().max(500), body: z.string().min(10).max(20_000) } }, (input) => call("mailguard", input));
mcp.registerTool("verity_analyse", { title: "Analyse Verity", description: "Analyse un texte fourni. Le score n’est pas une vérification factuelle.", annotations: read, inputSchema: { text: z.string().trim().min(10).max(5000) } }, (input) => call("verity", input));
await mcp.connect(new StdioServerTransport());
