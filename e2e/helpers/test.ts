import { test as base, type Page, type TestInfo } from "@playwright/test";

export { expect } from "@playwright/test";

// The specs' `test`: Playwright's, plus a title card while the video records (E2E_VIDEO=1, playwright.config.ts).
// A test signs in and writes its data through the API before it opens a page, so without the card the first
// seconds of its video are a blank white tab. The card says which test this is and what it checks; the steps
// (test.step) then caption the video as it runs. The card's time is noted for the recordings player
// (e2e/helpers/recordings-reporter.ts), which lines the step list up with the video.
//
// A test says what it is about with `about("…")` in its details, a few plain sentences: who the person is, what they
// do and what must come out of it. The card shows it, and so do the player and the HTML report. A step can carry a
// note too (`step(title, body, note)`): why it matters or what to look at on the screen, shown under its caption.

export const VIDEO = process.env.E2E_VIDEO === "1";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** The test's details: `test(title, about("…"), fn)`. Shown on the title card, in the player and in the HTML report. */
export const about = (text: string) => ({ annotation: { type: "about", description: text } });

const aboutOf = (info: TestInfo) => info.annotations.find((a) => a.type === "about")?.description;

/** "Teacher · students · Happy path · desktop": who (the spec's folder), the spec, its group and the project. */
const where = (info: TestInfo) => {
  const [who, spec] = info.file.split("/e2e/").pop()!.replace(/\.spec\.ts$/, "").split("/");
  const parts = spec ? [who[0].toUpperCase() + who.slice(1), spec.replace(/-/g, " ")] : [who];
  // titlePath: the file, any describe titles, then the test's own title
  return [...parts, ...info.titlePath.slice(1, -1), info.project.name].join(" · ");
};

const card = (info: TestInfo) => `<!doctype html><meta charset="utf-8">
<style>
  html, body { margin: 0; height: 100%; background: #111418; color: #e8eaed; font: 16px/1.45 system-ui, sans-serif; }
  main { box-sizing: border-box; height: 100%; display: flex; flex-direction: column; justify-content: center; padding: 8vw; gap: 14px; }
  small { color: #8ab4f8; letter-spacing: .06em; text-transform: uppercase; font-size: 13px; }
  h1 { margin: 0; font-size: clamp(22px, 4vw, 38px); line-height: 1.2; font-weight: 600; }
  p { margin: 0; color: #9aa0a6; }
  p.about { color: #e8eaed; font-size: clamp(16px, 2vw, 20px); max-width: 60ch; }
</style>
<main>
  <small>${esc(where(info))}</small>
  <h1>${esc(info.title)}</h1>
  ${aboutOf(info) ? `<p class="about">${esc(aboutOf(info)!)}</p>` : ""}
  <p>Setting up the account and its data…</p>
</main>`;

export const test = base.extend<{ titleCard: void }>({
  titleCard: [
    async ({ page }, use, info) => {
      // the page, and so its video, has just started
      info.annotations.push({ type: "video-start", description: String(Date.now()) });
      if (VIDEO) {
        await page.setContent(card(info));
        // time to read what the test is about before the setup's own wait
        if (aboutOf(info)) await page.waitForTimeout(2500);
      }
      await use();
    },
    { auto: true },
  ],
});

/**
 * test.step, which in a recorded run then holds the screen for a moment, so the video shows what the step checked.
 * `note`, when given, is a sentence more for the player: why the step matters, or what to look at.
 */
export async function step<T>(title: string, body: () => Promise<T>, note?: string): Promise<T> {
  if (note) test.info().annotations.push({ type: "step-note", description: JSON.stringify({ title, note }) });
  return test.step(title, async () => {
    const result = await body();
    if (VIDEO) await new Promise((r) => setTimeout(r, 1200));
    return result;
  });
}

/**
 * Waits until the page has stopped loading, so its buttons work. The test server is `next dev`: on a cold or busy
 * server a page draws its HTML well before React takes it over (hydrates), and a press in between does nothing.
 */
export async function settled(page: Page) {
  await page.waitForLoadState("networkidle", { timeout: 45_000 });
}

/**
 * GETs `url` from inside the page, with its cookies, as the app's own code does: { status, body }. Used instead of
 * page.request, whose kept-alive connection the test server closes after a few idle seconds; the steps' pauses on
 * the video make that likely, and the next call then fails with ECONNRESET.
 */
export async function getJson<T = Record<string, unknown>>(page: Page, url: string): Promise<{ status: number; body: T }> {
  return page.evaluate(async (u) => {
    const r = await fetch(u, { cache: "no-store" });
    return { status: r.status, body: await r.json().catch(() => null) };
  }, url);
}

/** POSTs `data` as JSON from inside the page (see getJson): { status, body }. */
export async function postJson<T = Record<string, unknown>>(page: Page, url: string, data: unknown): Promise<{ status: number; body: T }> {
  return page.evaluate(
    async ([u, d]) => {
      const r = await fetch(u as string, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(d) });
      return { status: r.status, body: await r.json().catch(() => null) };
    },
    [url, data] as const,
  );
}
