import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { ORPCError } from "@orpc/server";
import { z } from "zod";
import { base as rpc } from "../__core/app";
import { base as account } from "../middleware/auth";
import { db } from "../database";
import { apiKeys, user } from "../database/schema";
import { inventory, resolveMembership } from "../services/gestion";
import { forecastProduct } from "../services/gestion-forecast";
import { classify } from "../services/classifier";
import { classifyNews } from "../services/news-classifier";
import { consumeQuota } from "../services/quota";

const scopes = z.enum(["mailguard:analyze", "verity:analyze", "stock:read", "forecast:read"]);
const digest = (secret: string) => createHash("sha256").update(secret).digest();
const display = { id: apiKeys.id, name: apiKeys.name, scopes: apiKeys.scopes, createdAt: apiKeys.createdAt, expiresAt: apiKeys.expiresAt, revokedAt: apiKeys.revokedAt };
export const apiKeyManagement = {
  list: account.handler(({ context }) => db.select(display).from(apiKeys)
    .where(eq(apiKeys.userId, context.user.id)).orderBy(desc(apiKeys.createdAt)).limit(100)),
  create: account.input(z.object({ name: z.string().trim().min(2).max(64), scopes: z.array(scopes).min(1).max(4) }).strict())
    .handler(async ({ context, input }) => {
      const requested = [...new Set(input.scopes)];
      const uid = context.user.id;
      if (context.user.email.toLowerCase().endsWith("@opspilot.example")) throw new ORPCError("FORBIDDEN", { message: "Les comptes de démonstration partagés ne peuvent pas créer de clé." });
      const membership = requested.some((s) => s === "stock:read" || s === "forecast:read") ? await resolveMembership(uid) : null;
      const id = randomBytes(12).toString("hex");
      const key = `cl_live_${id}.${randomBytes(32).toString("base64url")}`;
      const now = Date.now();
      const expiresAt = now + 90 * 86_400_000;
      const saved = await db.get<{ id: string }>(sql`
        INSERT INTO clarity_api_keys (id, user_id, company_id, name, digest, scopes, created_at, expires_at)
        SELECT ${id}, ${uid}, ${membership?.companyId ?? null}, ${input.name}, ${digest(key).toString("hex")},
               ${JSON.stringify(requested)}, ${now}, ${expiresAt}
        WHERE (SELECT count(*) FROM clarity_api_keys WHERE user_id = ${uid} AND revoked_at IS NULL AND expires_at > ${now}) < 10
        RETURNING id
      `);
      if (!saved) throw new ORPCError("CONFLICT", { message: "Dix clés actives maximum. Révoquez une clé existante." });
      return { id, key, expiresAt };
    }),
  revoke: account.input(z.object({ id: z.string().regex(/^[a-f0-9]{24}$/) }).strict())
    .handler(async ({ context, input }) => {
      const [updated] = await db.update(apiKeys).set({ revokedAt: Date.now() })
        .where(and(eq(apiKeys.userId, context.user.id), eq(apiKeys.id, input.id), isNull(apiKeys.revokedAt)))
        .returning({ id: apiKeys.id });
      if (!updated) throw new ORPCError("NOT_FOUND");
      return { revoked: true };
    }),
};
function authorized(scope: z.infer<typeof scopes>) {
  return rpc.use(async ({ context, next }) => {
    const token = context.headers?.get("authorization")?.match(/^Bearer (cl_live_([a-f0-9]{24})\.[A-Za-z0-9_-]{43})$/i);
    if (!token) throw new ORPCError("UNAUTHORIZED");
    const [record] = await db.select({ key: apiKeys, verified: user.emailVerified }).from(apiKeys)
      .innerJoin(user, eq(apiKeys.userId, user.id))
      .where(and(eq(apiKeys.id, token[2]), gt(apiKeys.expiresAt, Date.now()), isNull(apiKeys.revokedAt)));
    if (!record?.verified || !timingSafeEqual(Buffer.from(record.key.digest, "hex"), digest(token[1]))) throw new ORPCError("UNAUTHORIZED");
    await consumeQuota(record.key.userId);
    if (!record.key.scopes.includes(scope)) throw new ORPCError("FORBIDDEN");
    if (scope === "stock:read" || scope === "forecast:read") {
      const membership = await resolveMembership(record.key.userId);
      if (membership.companyId !== record.key.companyId) throw new ORPCError("FORBIDDEN");
      return next({ context: { companyId: membership.companyId } });
    }
    return next({ context: { companyId: "" } });
  });
}
export const external = {
  stock: authorized("stock:read").handler(async ({ context }) => (await inventory(context.companyId))
    .map(({ id, sku, name, category, stock, reorderPoint }) => ({ id, sku, name, category, stock, reorderPoint }))),
  forecast: authorized("forecast:read").input(z.object({ productId: z.string().min(1).max(120) }).strict())
    .handler(async ({ context, input }) => {
      const { forecast, risk } = await forecastProduct(context.companyId, input.productId);
      return { productId: input.productId, forecast, risk };
    }),
  mailguard: authorized("mailguard:analyze").input(z.object({ subject: z.string().max(500), body: z.string().min(10).max(20_000) }).strict())
    .handler(({ input }) => classify(input.subject, input.body)),
  verity: authorized("verity:analyze").input(z.object({ text: z.string().trim().min(10).max(5000) }).strict())
    .handler(({ input }) => classifyNews(input.text)),
};

export const integrations = { apiKeyManagement, external };
