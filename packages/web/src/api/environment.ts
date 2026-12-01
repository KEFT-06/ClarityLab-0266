declare global {
  namespace NodeJS {
    interface ProcessEnv {
      RESEND_API_KEY?: string;
      AUTH_EMAIL_FROM?: string;
      NODE_ENV?: string;
      BETTER_AUTH_SECRET?: string;
      APPLICATION_ID?: string;
      VITE_RUNABLE_AUTH_ISSUER?: string;
      DATABASE_URL?: string;
      DATABASE_AUTH_TOKEN?: string;
      WEBSITE_URL?: string;
    }
  }
}
export {};
