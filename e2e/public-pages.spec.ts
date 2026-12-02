import type { Page } from "@playwright/test";
import { expect, step, test, VIDEO } from "./helpers/test";

// Public pages load, draw a heading, log no errors and don't scroll sideways (E2E5).
const PAGES = ["/", "/schools", "/faq", "/terms", "/privacy", "/demo", "/login"];

for (const path of PAGES) {
  test(`${path} loads cleanly`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });

    await step(`${path} answers and draws its heading`, async () => {
      const res = await page.goto(path);
      expect(res?.status(), "HTTP status").toBeLessThan(400);
      await expect(page.locator("h1").first()).toBeVisible();
      await page.waitForLoadState("networkidle");
    });

    // on the video, the whole page goes by
    if (VIDEO) await step("Scroll through the page", () => scrollThrough(page));

    await step("No sideways scroll and no console errors", async () => {
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, "horizontal scroll in px").toBeLessThanOrEqual(0);
      expect(errors, "console errors").toEqual([]);
    });
  });
}

/** Scrolls to the bottom a screen at a time, then back to the top. */
async function scrollThrough(page: Page) {
  const screens = await page.evaluate(() => Math.ceil(document.documentElement.scrollHeight / window.innerHeight));
  for (let i = 1; i < Math.min(screens, 12); i++) {
    await page.evaluate(() => window.scrollBy({ top: window.innerHeight * 0.8, behavior: "smooth" }));
    await page.waitForTimeout(600);
  }
  await page.evaluate(() => window.scrollTo({ top: 0 }));
}
