import type { Plugin } from "vite";

// Keep the managed analytics plugin intact. Quarantine its tag before HTML reaches the browser.
export function consentPlugin(): Plugin {
  return {
    name: "clarity-consent",
    transformIndexHtml: {
      order: "post",
      handler: (html) => html.replace(/<script\b[^>]*\bsrc="\/runable\.js"[^>]*><\/script>/g, (tag) =>
        tag.replace("<script", '<script type="application/x-clarity-consent"').replace('src="/runable.js"', 'data-consent-src="/runable.js"')),
    },
  };
}
