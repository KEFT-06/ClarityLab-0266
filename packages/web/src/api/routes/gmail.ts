import { createHash, randomBytes } from "node:crypto";
import { ORPCError } from "@orpc/server";
import { z } from "zod";
import { trustedOrigins } from "../auth";
import { base } from "../middleware/auth";
import { classify } from "../services/classifier";

const scope = "https://www.googleapis.com/auth/gmail.readonly";
const authEndpoint = "https://accounts.google.com/o/oauth2/v2/auth";
const tokenEndpoint = "https://oauth2.googleapis.com/token";
const clientId = () => process.env.GMAIL_CLIENT_ID;
const clientSecret = () => process.env.GMAIL_CLIENT_SECRET;
const configured = () => Boolean(clientId() && clientSecret());
const stateStore = new Map<string, { state: string; verifier: string; redirect: string; expires: number }>();
const grants = new Map<string, { token: string; expires: number; offered: Set<string> }>();
function temporary<T extends { expires: number }>(store: Map<string, T>, id: string, value: T) {
  store.set(id, value);
  setTimeout(() => { if (store.get(id) === value) store.delete(id); }, value.expires - Date.now()).unref();
}
function prune(store: Map<string, { expires: number }>) {
  for (const [id, record] of store) if (record.expires <= Date.now()) store.delete(id);
  if (store.size >= 2000) throw new ORPCError("TOO_MANY_REQUESTS");
}
const tokenPayload = z.object({ access_token: z.string().min(1), expires_in: z.number().positive(), scope: z.string() });
const messageId = z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/);
const headers = z.array(z.object({ name: z.string(), value: z.string() })).optional();
type Part = { mimeType?: string; filename?: string; headers?: { name: string; value: string }[]; body?: { data?: string }; parts?: Part[] };
function plainText(part: Part | undefined, depth = 0): string {
  if (!part || depth > 8 || part.filename || part.headers?.some((h) => h.name.toLowerCase() === "content-disposition" && /^attachment/i.test(h.value.trim()))) return "";
  if (part.mimeType === "text/plain" && part.body?.data) return Buffer.from(part.body.data.slice(0, 107_000), "base64url").toString("utf8").slice(0, 20_000);
  if (!part.mimeType?.startsWith("multipart/")) return "";
  return (part.parts ?? []).slice(0, 20).map((p) => plainText(p, depth + 1)).filter(Boolean).join("\n").slice(0, 20_000);
}
function getGrant(id: string) {
  const grant = grants.get(id);
  if (!grant || grant.expires <= Date.now()) {
    grants.delete(id);
    throw new ORPCError("UNAUTHORIZED", { message: "Session Gmail expirée. Reconnectez Gmail." });
  }
  return grant;
}
async function gmailRequest(id: string, path: string, params: URLSearchParams) {
  const { token } = getGrant(id);
  const result = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/${path}?${params}`, {
    headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(8000), redirect: "error",
  });
  if (result.status === 401) { grants.delete(id); throw new ORPCError("UNAUTHORIZED", { message: "Reconnectez Gmail." }); }
  if (!result.ok) throw new ORPCError("BAD_GATEWAY", { message: "Gmail est indisponible ou l’autorisation a été refusée." });
  if (!result.body) throw new ORPCError("BAD_GATEWAY");
  const reader = result.body.getReader();
  const decoder = new TextDecoder();
  let size = 0, text = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 1_000_000) {
      await reader.cancel();
      throw new ORPCError("PAYLOAD_TOO_LARGE", { message: "Message trop volumineux. Utilisez la saisie manuelle." });
    }
    text += decoder.decode(value, { stream: true });
  }
  return JSON.parse(text + decoder.decode()) as unknown;
}
const header = (h: { name: string; value: string }[] | undefined, name: string, length: number) => h?.find((v) => v.name.toLowerCase() === name)?.value.slice(0, length) ?? "";
export const gmail = {
  status: base.handler(({ context }) => ({ configured: configured(), connected: (grants.get(context.sessionId)?.expires ?? 0) > Date.now() })),
  start: base.input(z.object({ origin: z.string().max(300) }).strict()).handler(({ context, input }) => {
    if (!configured()) throw new ORPCError("SERVICE_UNAVAILABLE", { message: "Le pilote OAuth Gmail n’est pas configuré." });
    if (context.user.email.toLowerCase().endsWith("@opspilot.example")) throw new ORPCError("FORBIDDEN", { message: "N’utilisez pas une boîte réelle depuis un compte de démo partagé." });
    if (!trustedOrigins.includes(input.origin)) throw new ORPCError("FORBIDDEN");
    prune(stateStore);
    const state = randomBytes(32).toString("base64url");
    const verifier = randomBytes(48).toString("base64url");
    const redirect = `${input.origin}/mailguard`;
    temporary(stateStore, context.sessionId, { state, verifier, redirect, expires: Date.now() + 300_000 });
    return { url: `${authEndpoint}?${new URLSearchParams({ client_id: clientId()!, redirect_uri: redirect,
      response_type: "code", scope, access_type: "online", prompt: "consent select_account", state,
      code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256" })}` };
  }),
  finish: base.input(z.object({ state: z.string().length(43), code: z.string().min(1).max(2048) }).strict()).handler(async ({ input, context }) => {
    const pending = stateStore.get(context.sessionId);
    if (!configured() || !pending || pending.expires <= Date.now() || pending.state !== input.state) throw new ORPCError("FORBIDDEN", { message: "Retour OAuth périmé ou invalide. Relancez la connexion." });
    stateStore.delete(context.sessionId);
    prune(grants);
    const result = await fetch(tokenEndpoint, { method: "POST", body: new URLSearchParams({
      client_id: clientId()!, client_secret: clientSecret()!, grant_type: "authorization_code", code: input.code,
      redirect_uri: pending.redirect, code_verifier: pending.verifier,
    }), signal: AbortSignal.timeout(10_000), redirect: "error" });
    if (!result.ok) throw new ORPCError("BAD_GATEWAY", { message: "Google n’a pas validé cette connexion." });
    const parsed = tokenPayload.safeParse(await result.json());
    if (!parsed.success || parsed.data.scope.trim() !== scope) throw new ORPCError("FORBIDDEN", { message: "L’autorisation doit être limitée à la lecture Gmail." });
    temporary(grants, context.sessionId, { token: parsed.data.access_token, expires: Date.now() + 1000 * Math.min(parsed.data.expires_in, 900), offered: new Set() });
    return { connected: true };
  }),
  list: base.handler(async ({ context }) => {
    const grant = getGrant(context.sessionId);
    const ids = z.object({ messages: z.array(z.object({ id: messageId })).max(8).optional() }).parse(
      await gmailRequest(context.sessionId, "messages", new URLSearchParams({ labelIds: "INBOX", maxResults: "8", fields: "messages(id)" })),
    ).messages ?? [];
    const messages = await Promise.all(ids.map(async ({ id }) => {
      const data = z.object({ payload: z.object({ headers }).optional(), internalDate: z.string().optional() }).parse(
        await gmailRequest(context.sessionId, `messages/${id}`, new URLSearchParams([["format", "metadata"], ["metadataHeaders", "Subject"], ["fields", "payload(headers),internalDate"]])),
      );
      return { id, subject: header(data.payload?.headers, "subject", 500), date: data.internalDate ?? "" };
    }));
    grant.offered = new Set(messages.map((m) => m.id));
    return messages;
  }),
  analyze: base.input(z.object({ id: messageId }).strict()).handler(async ({ input, context }) => {
    if (!getGrant(context.sessionId).offered.has(input.id)) throw new ORPCError("NOT_FOUND");
    const params = new URLSearchParams({ format: "full" });
    const data = await gmailRequest(context.sessionId, `messages/${input.id}`, params) as { payload?: Part };
    const body = plainText(data.payload).trim();
    if (body.length < 10) throw new ORPCError("UNPROCESSABLE_CONTENT", { message: "Aucun texte brut exploitable. Collez le texte manuellement ; le HTML et les pièces jointes ne sont pas ouverts." });
    const subject = header(data.payload?.headers, "subject", 500);
    return { subject, result: classify(subject, body) };
  }),
  disconnect: base.handler(async ({ context }) => {
    stateStore.delete(context.sessionId);
    const grant = grants.get(context.sessionId);
    grants.delete(context.sessionId);
    const revokedAtGoogle = grant ? await fetch("https://oauth2.googleapis.com/revoke", { method: "POST", body: new URLSearchParams({ token: grant.token }), signal: AbortSignal.timeout(5000), redirect: "error" }).then((r) => r.ok).catch(() => false) : false;
    return { connected: false, revokedAtGoogle };
  }),
};
