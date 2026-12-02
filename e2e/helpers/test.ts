import { test as base, type TestInfo } from "@playwright/test";

export { expect } from "@playwright/test";

// The specs' `test`: Playwright's, plus a title card while the video records (E2E_VIDEO=1, playwright.config.ts).
// A test signs in and writes its data through the API before it opens a page, so without the card the first
// seconds of its video are a blank white tab. The card says which test this is and what it checks; the steps
// (test.step) then caption the video as it runs. The card's time is noted for the recordings player
// (e2e/helpers/recordings-reporter.ts), which lines the step list up with the video.

export const VIDEO = process.env.E2E_VIDEO === "1";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

const card = (info: TestInfo) => `<!doctype html><meta charset="utf-8">
<style>
  html, body { margin: 0; height: 100%; background: #111418; color: #e8eaed; font: 16px/1.45 system-ui, sans-serif; }
  main { box-sizing: border-box; height: 100%; display: flex; flex-direction: column; justify-content: center; padding: 8vw; gap: 14px; }
  small { color: #8ab4f8; letter-spacing: .06em; text-transform: uppercase; font-size: 13px; }
  h1 { margin: 0; font-size: clamp(22px, 4vw, 38px); line-height: 1.2; font-weight: 600; }
  p { margin: 0; color: #9aa0a6; }
</style>
<main>
  <small>${esc(info.file.split("/").pop() ?? "")} · ${esc(info.project.name)}</small>
  <h1>${esc(info.title)}</h1>
  <p>Setting up the account and its data…</p>
</main>`;

export const test = base.extend<{ titleCard: void }>({
  titleCard: [
    async ({ page }, use, info) => {
      // the page, and so its video, has just started
      info.annotations.push({ type: "video-start", description: String(Date.now()) });
      if (VIDEO) await page.setContent(card(info));
      await use();
    },
    { auto: true },
  ],
});

/** test.step, which in a recorded run then holds the screen for a moment, so the video shows what the step checked. */
export async function step<T>(title: string, body: () => Promise<T>): Promise<T> {
  return test.step(title, async () => {
    const result = await body();
    if (VIDEO) await new Promise((r) => setTimeout(r, 1200));
    return result;
  });
}
