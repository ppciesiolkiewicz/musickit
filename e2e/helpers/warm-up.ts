import type { FullConfig } from "@playwright/test";

// The test server is a cold `next dev`, which compiles each route on its first request. When parallel tests open
// routes that are still compiling, a finished compile reloads the page under a test (`Execution context was
// destroyed`) or the page hydrates against the loading shell (a hydration error in the console). Requesting every
// route the specs open once, before any test, compiles them first.
const ROUTES = ["/", "/schools", "/faq", "/terms", "/privacy", "/demo", "/login", "/admin/admin/users"];

export default async function warmUp(config: FullConfig) {
  const baseURL = config.projects[0]?.use.baseURL;
  if (!baseURL) return;
  for (const route of ROUTES) {
    try {
      await fetch(new URL(route, baseURL), { signal: AbortSignal.timeout(120_000) });
    } catch (e) {
      // a route that fails here fails in its own test, with a clearer message
      console.warn(`warm-up: ${route}: ${(e as Error).message}`);
    }
  }
}
