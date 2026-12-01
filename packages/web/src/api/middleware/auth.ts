import { ORPCError } from "@orpc/server";
import { base as publicBase } from "../__core/app";
import { consumeQuota } from "../services/quota";
import { auth } from "../auth";
export const base = publicBase.use(async ({ context, next }) => {
  const session = await auth.api.getSession({ headers: context.headers });
  if (!session) throw new ORPCError("UNAUTHORIZED");
  if (!session.user.emailVerified)
    throw new ORPCError("FORBIDDEN", {
      message: "Confirmez votre adresse email.",
    });
  await consumeQuota(session.user.id);
  return next({ context: { user: session.user, sessionId: session.session.id } });
});
