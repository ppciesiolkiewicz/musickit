import { chromium, type FullConfig, type Page } from "@playwright/test";

// The test server is a cold `next dev`, which compiles each route on its first request. When parallel tests open
// routes that are still compiling, a finished compile reloads the page under a test (`Execution context was
// destroyed`) or the page hydrates against the loading shell (a hydration error in the console). Requesting every
// route the specs open once, before any test, compiles them first. Pages are opened in a browser, not fetched: the
// browser's first visit builds the page's client code too, and a fetch leaves that for the first test to meet. Each
// page is scrolled to the bottom as well, for the code that loads only further down.
const ROUTES = [
  "/", "/schools", "/faq", "/terms", "/privacy", "/demo", "/login",
  "/admin/admin/users", "/admin/admin/users/00000000-0000-4000-8000-000000000000",
  // the API the specs set their accounts up through (signed out, they answer an error, but they compile)
  "/api/auth/session", "/api/auth/email-link", "/api/auth/email-code", "/api/account/setup", "/api/me/documents/plan",
];

export default async function warmUp(config: FullConfig) {
  const baseURL = config.projects[0]?.use.baseURL;
  if (!baseURL) return;
  const browser = await chromium.launch();
  try {
    // as each project (desktop, phone): a phone-sized page loads code a desktop one doesn't
    for (const { use } of config.projects) {
      const page = await browser.newPage({ viewport: use.viewport, isMobile: use.isMobile, hasTouch: use.hasTouch });
      await visit(page, baseURL);
      await page.close();
    }
  } finally {
    await browser.close();
  }
}

async function visit(page: Page, baseURL: string) {
  for (const route of ROUTES) {
    const url = new URL(route, baseURL).toString();
    try {
      if (route.startsWith("/api/")) {
        await fetch(url, { signal: AbortSignal.timeout(120_000) });
        continue;
      }
      await page.goto(url, { timeout: 120_000 });
      await page.waitForLoadState("networkidle", { timeout: 60_000 });
      // what loads further down the page (the recorded runs scroll through it)
      for (let i = 0; i < 12; i++) await page.evaluate(() => window.scrollBy(0, window.innerHeight));
      await page.waitForLoadState("networkidle", { timeout: 60_000 });
    } catch (e) {
      // a route that fails here fails in its own test, with a clearer message
      console.warn(`warm-up: ${route}: ${(e as Error).message}`);
    }
  }
}
