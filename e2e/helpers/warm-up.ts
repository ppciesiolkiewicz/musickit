import { chromium, type FullConfig, type Page } from "@playwright/test";
import { db } from "./stripe";

// The test server is a cold `next dev`, which compiles each route on its first request. When parallel tests open
// routes that are still compiling, a finished compile reloads the page under a test (`Execution context was
// destroyed`) or the page hydrates against the loading shell (a hydration error in the console). Requesting every
// route the specs open once, before any test, compiles them first. Pages are opened in a browser, not fetched: the
// browser's first visit builds the page's client code too, and a fetch leaves that for the first test to meet. Each
// page is scrolled to the bottom as well, for the code that loads only further down.
const ROUTES = [
  "/", "/schools", "/faq", "/terms", "/privacy", "/demo", "/login",
  "/admin/admin/users", "/admin/admin/users/00000000-0000-4000-8000-000000000000",
  "/admin/admin", "/admin/admin/overview", "/admin/admin/health",
  "/claim?token=warm-up",
  // the API the specs set their accounts up through (signed out, they answer an error, but they compile)
  "/api/auth/session", "/api/auth/email-link", "/api/auth/email-code", "/api/account/setup", "/api/me/documents/plan",
  "/api/students", "/api/auth/claim",
];

// Pages that send a signed-out visitor to /login, so the pass above never builds them. A second pass signs in first:
// /account/setup as a new account (a set-up one is sent on), then the rest as a teacher, who can open every one of them.
const NEW_ACCOUNT_ROUTES = ["/account/setup"];
const TEACHER_ROUTES = ["/students", "/students/00000000-0000-4000-8000-000000000000", "/plan", "/account", "/welcome"];

export default async function warmUp(config: FullConfig) {
  const baseURL = config.projects[0]?.use.baseURL;
  if (!baseURL) return;
  await forgetEarlierRuns();
  const browser = await chromium.launch();
  try {
    // as each project (desktop, phone): a phone-sized page loads code a desktop one doesn't
    for (const { use } of config.projects) {
      const context = await browser.newContext({ baseURL, viewport: use.viewport, isMobile: use.isMobile, hasTouch: use.hasTouch });
      const page = await context.newPage();
      await visit(page, baseURL, ROUTES);
      if (await signInAsNew(page)) {
        await visit(page, baseURL, NEW_ACCOUNT_ROUTES);
        if (await setUpAsTeacher(page)) await visit(page, baseURL, TEACHER_ROUTES);
      }
      await context.close();
    }
  } finally {
    await browser.close();
  }
}

/** Signs the page in as a new account, by the code the test server answers itself (as e2e/helpers/auth.ts does). */
async function signInAsNew(page: Page): Promise<boolean> {
  const email = `e2e-warm-up-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
  try {
    const link = await page.request.post("/api/auth/email-link", { data: { email }, timeout: 120_000 });
    const { devCode } = (await link.json()) as { devCode?: string };
    if (!devCode) throw new Error(`no devCode: ${link.status()}`);
    const code = await page.request.post("/api/auth/email-code", { data: { email, code: devCode }, timeout: 120_000 });
    if (!code.ok()) throw new Error(`email-code ${code.status()}`);
    return true;
  } catch (e) {
    console.warn(`warm-up: signing in: ${(e as Error).message}`);
    return false;
  }
}

async function setUpAsTeacher(page: Page): Promise<boolean> {
  const res = await page.request.post("/api/account/setup", {
    data: { name: "Warm-up", planId: "teacher-basic", billing: "year", emailUpdates: false, acceptTerms: true, reminder: { enabled: false, time: "18:00", zone: "UTC" } },
    timeout: 120_000,
  });
  if (!res.ok()) console.warn(`warm-up: setup: ${res.status()} ${await res.text()}`);
  return res.ok();
}

async function visit(page: Page, baseURL: string, routes: string[]) {
  for (const route of routes) {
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

/**
 * Every test makes its own accounts (e2e-…@example.com, `newEmail` in auth.ts), and none is removed after. Left to pile
 * up, they slow the pages that list every account (/admin/admin/users) run after run, until those tests time out. The
 * database is the test one (playwright.config.ts refuses any other), so the accounts of earlier runs go before this one.
 */
async function forgetEarlierRuns() {
  const sql = db();
  try {
    await sql`delete from auth_tokens where email like 'e2e-%@example.com'`;
    const gone = await sql`delete from users where email like 'e2e-%@example.com'`;
    if (gone.count) console.log(`warm-up: removed ${gone.count} test accounts of earlier runs`);
  } catch (e) {
    console.warn(`warm-up: removing earlier test accounts: ${(e as Error).message}`);
  } finally {
    await sql.end();
  }
}
