import { createAuthClient } from "better-auth/react";
import { managedAuthClient } from "@runablehq/managed-auth/client";
export const authClient = createAuthClient({
  baseURL: window.location.origin,
  basePath: "/api/auth",
  plugins: [
    managedAuthClient({
      applicationId: import.meta.env.VITE_APPLICATION_ID,
      issuer: import.meta.env.VITE_RUNABLE_AUTH_ISSUER,
    }),
  ],
  fetchOptions: {
    auth: {
      type: "Bearer",
      token: () => sessionStorage.getItem("clarity-session") || undefined,
    },
    onSuccess: (ctx) => {
      const token = ctx.response.headers.get("set-auth-token");
      if (token) sessionStorage.setItem("clarity-session", token);
    },
  },
});
export const authToken = () =>
  authClient.managedAuth.getToken() ||
  sessionStorage.getItem("clarity-session");
export const authStartup = authClient.managedAuth
  .handleRedirect()
  .catch(() => null);
