import "./environment";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { runableManagedAuth } from "@runablehq/managed-auth/server";
import { db } from "./database";
async function sendMail(to: string, subject: string, url: string) {
  // Le domaine des fixtures ne reçoit pas de courriel, même lors d'un reset.
  if (to.toLowerCase().endsWith("@opspilot.example")) return;
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.AUTH_EMAIL_FROM,
      to: [to],
      subject,
      text: `${subject}\n\n${url}\n\nSi vous n’êtes pas à l’origine de cette demande, ignorez ce message.`,
    }),
  });
  if (!response.ok) throw new Error("Envoi du message indisponible");
}
export const trustedOrigins = [
  new URL(process.env.WEBSITE_URL!).origin,
  ...(process.env.NODE_ENV !== "production" ? ["http://localhost:4200"] : []),
];
export const auth = betterAuth({
  appName: "ClarityLab",
  basePath: "/api/auth",
  baseURL: process.env.WEBSITE_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "sqlite" }),
  trustedOrigins,
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 12,
    requireEmailVerification: true,
    sendResetPassword: async ({ user, url }) =>
      sendMail(user.email, "Réinitialiser votre mot de passe ClarityLab", url),
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) =>
      sendMail(user.email, "Confirmer votre compte ClarityLab", url),
  },
  rateLimit: { enabled: true, storage: "database", window: 60, max: 30 },
  plugins: [
    ...runableManagedAuth({
      applicationId: process.env.APPLICATION_ID!,
      issuer: process.env.VITE_RUNABLE_AUTH_ISSUER!,
    }),
  ],
});
