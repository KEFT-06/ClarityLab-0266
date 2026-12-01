import { sql } from "drizzle-orm";
import { ORPCError } from "@orpc/server";
import { db } from "../database";
import { rateLimit } from "../database/auth-schema";
/** Shared SQLite counter, one bounded key per account; reset atomically. */
export async function consumeQuota(userId: string, now = Date.now()) {
  const key = `tools:${userId}`;
  const windowStart = Math.floor(now / 60_000) * 60_000;
  const [row] = await db
    .insert(rateLimit)
    .values({ id: key, key, count: 1, lastRequest: windowStart })
    .onConflictDoUpdate({
      target: rateLimit.key,
      set: {
        count: sql`CASE WHEN ${rateLimit.lastRequest} < ${windowStart} THEN 1 ELSE ${rateLimit.count} + 1 END`,
        lastRequest: windowStart,
      },
    })
    .returning({ count: rateLimit.count });
  if (row.count > 30)
    throw new ORPCError("TOO_MANY_REQUESTS", {
      message:
        "Limite de 30 requêtes par minute atteinte. Patientez avant de réessayer.",
    });
}
