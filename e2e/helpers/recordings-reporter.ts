import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import type { FullConfig, Reporter, TestCase, TestResult, TestStep } from "@playwright/test/reporter";

// With E2E_VIDEO=1 (npm run e2e:video) this copies each test's video to e2e/recordings/<spec>/ and writes
// e2e/recordings/index.html: a player with every recording, its steps listed beside it, a click on a step jumping
// to it. The folder is git-ignored. Recordings of specs a run leaves out stay listed, from manifest.json.
// Each test's `about` and each step's note (e2e/helpers/test.ts) are shown with it. The player and its videos are also
// copied into the HTML report's folder, and the report's index page gets a ▶ on each recorded test's row that plays
// its video right there, with its about and steps (e2e/helpers/report-inline.js), no navigating away.
// Nothing is written until the last test has run: a file appearing in the repo while `next dev` serves the tests
// makes it rebuild and reload every open page, which fails the tests that had one open.

const DIR = "e2e/recordings";

interface Recording {
  key: string;
  /** Playwright's test id, which the HTML report's rows link by (#?testId=…) */
  testId?: string;
  /** the spec's path under e2e/, without .spec.ts: "teacher/students"; its folder is who uses the app */
  spec: string;
  /** the test.describe it sits in: "Happy path" or "Edge cases" */
  group?: string;
  title: string;
  project: string;
  status: string;
  seconds: number;
  video: string;
  error?: string;
  /** what the test is about, from its `about` details */
  about?: string;
  steps: { title: string; at: number; depth: number; note?: string }[];
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70) || "home";

function stepsOf(steps: TestStep[], from: number, depth = 0): Recording["steps"] {
  return steps
    .filter((s) => s.category === "test.step")
    .flatMap((s) => [
      { title: s.title, at: Math.max(0, (s.startTime.getTime() - from) / 1000), depth },
      ...stepsOf(s.steps, from, depth + 1),
    ]);
}

/** The notes `step(title, body, note)` left as annotations, put on their steps by title. */
function withNotes(steps: Recording["steps"], annotations: { type: string; description?: string }[]): Recording["steps"] {
  const notes = new Map<string, string>();
  for (const a of annotations) {
    if (a.type !== "step-note" || !a.description) continue;
    const { title, note } = JSON.parse(a.description) as { title: string; note: string };
    notes.set(title, note);
  }
  return steps.map((s) => (notes.has(s.title) ? { ...s, note: notes.get(s.title) } : s));
}

/** The folders under e2e/, one per kind of person, in the order the app meets them. */
const WHO = ["visitor", "student", "teacher", "admin"];
const whoOrder = (spec: string) => {
  const i = WHO.indexOf(spec.split("/")[0]);
  return i < 0 ? WHO.length : i;
};
const groupOrder = (g?: string) => (g === "Happy path" ? 0 : g ? 1 : 2);

export default class RecordingsReporter implements Reporter {
  private recordings = new Map<string, Recording>();
  /** test-results video → path under DIR, copied in onEnd */
  private copies: [string, string][] = [];

  onBegin() {
    const manifest = join(DIR, "manifest.json");
    if (!existsSync(manifest)) return;
    // a spec moved or removed since leaves its old recordings out
    for (const r of JSON.parse(readFileSync(manifest, "utf8")) as Recording[]) if (existsSync(`e2e/${r.spec}.spec.ts`)) this.recordings.set(r.key, r);
  }

  onTestEnd(test: TestCase, result: TestResult) {
    const video = result.attachments.find((a) => a.name === "video" && a.path)?.path;
    if (!video || !existsSync(video)) return;
    const spec = relative("e2e", test.location.file).replace(/\.spec\.ts$/, "");
    const group = test.parent.type === "describe" ? test.parent.title : undefined;
    const project = test.parent.project()?.name ?? "";
    const file = `${spec}/${slug(test.title)}-${project}.webm`;
    this.copies.push([video, file]);
    const start = Number(test.annotations.find((a) => a.type === "video-start")?.description ?? result.startTime.getTime());
    this.recordings.set(`${spec}/${test.title}/${project}`, {
      key: `${spec}/${test.title}/${project}`,
      testId: test.id,
      spec,
      group,
      title: test.title,
      project,
      status: result.status,
      seconds: result.duration / 1000,
      video: file,
      error: result.error?.message?.replace(/\u001b\[[0-9;]*m/g, "").split("\n")[0],
      about: test.annotations.find((a) => a.type === "about")?.description,
      steps: withNotes(stepsOf(result.steps, start), result.annotations),
    });
  }

  private outputFolder = "playwright-report";

  onConfigure(config: FullConfig) {
    const html = config.reporter.find(([name]) => name === "html")?.[1] as { outputFolder?: string } | undefined;
    if (html?.outputFolder) this.outputFolder = html.outputFolder;
  }

  onEnd() {
    if (!this.recordings.size) return;
    const all = [...this.recordings.values()].sort(
      (a, b) => whoOrder(a.spec) - whoOrder(b.spec) || a.spec.localeCompare(b.spec) || groupOrder(a.group) - groupOrder(b.group) || a.title.localeCompare(b.title) || a.project.localeCompare(b.project),
    );
    for (const [from, to] of this.copies) {
      mkdirSync(dirname(join(DIR, to)), { recursive: true });
      copyFileSync(from, join(DIR, to));
    }
    writeFileSync(join(DIR, "manifest.json"), JSON.stringify(all, null, 2));
    writeFileSync(join(DIR, "index.html"), page(all));
    console.log(`\nRecordings: ${join(process.cwd(), DIR, "index.html")}`);
  }

  // After every reporter's onEnd, so the HTML report has written (and first emptied) its folder.
  async onExit() {
    if (!this.recordings.size || !existsSync(this.outputFolder)) return;
    const to = join(this.outputFolder, "recordings");
    cpSync(DIR, to, { recursive: true });
    // this run's tests, by the ids the report links them with
    const byId = Object.fromEntries([...this.recordings.values()].filter((r) => r.testId).map((r) => [r.testId, r]));
    const script = readFileSync("e2e/helpers/report-inline.js", "utf8");
    writeFileSync(join(to, "inline.js"), `window.__recordings = ${JSON.stringify(byId).replace(/</g, "\\u003c")};\n${script}`);
    const index = join(this.outputFolder, "index.html");
    if (existsSync(index)) {
      const html = readFileSync(index, "utf8");
      if (!html.includes("recordings/inline.js")) writeFileSync(index, html.replace(/<\/body>|$/, (end) => `<script src="recordings/inline.js"></script>${end}`));
    }
    console.log(`Videos play on the report's index page: npx playwright show-report ${this.outputFolder}`);
  }

  printsToStdio() {
    return false;
  }
}

const page = (all: Recording[]) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>E2E recordings</title>
<style>
  :root { --bg:#111418; --panel:#191d23; --line:#2a2f37; --text:#e8eaed; --dim:#9aa0a6; --accent:#8ab4f8; --ok:#81c995; --bad:#f28b82; }
  * { box-sizing: border-box; }
  body { margin:0; background:var(--bg); color:var(--text); font:14px/1.45 system-ui, sans-serif; display:grid; grid-template-columns: 340px 1fr; height:100vh; }
  nav { border-right:1px solid var(--line); overflow:auto; padding:12px 0; }
  nav h2 { font-size:12px; letter-spacing:.06em; text-transform:uppercase; color:var(--dim); margin:12px 16px 4px; }
  nav h2.who { font-size:15px; letter-spacing:0; text-transform:none; color:var(--text); margin:22px 16px 2px; padding-top:10px; border-top:1px solid var(--line); }
  nav h3 { font-size:11px; font-weight:600; margin:8px 16px 2px; }
  nav h3.happy { color:var(--ok); }
  nav h3.edge { color:#fdd663; }
  nav button { all:unset; display:flex; gap:8px; width:100%; box-sizing:border-box; padding:8px 16px; cursor:pointer; }
  nav button:hover { background:var(--panel); }
  nav button[aria-current] { background:#22303f; }
  .dot { flex:none; width:8px; height:8px; border-radius:50%; margin-top:6px; background:var(--ok); }
  .dot.bad { background:var(--bad); }
  .tag { flex:none; font-size:11px; color:var(--dim); border:1px solid var(--line); border-radius:9px; padding:0 7px; height:18px; margin-top:1px; }
  main { overflow:auto; padding:20px 24px; display:grid; grid-template-columns: minmax(0,1fr) 300px; gap:20px; align-content:start; }
  header { grid-column:1 / -1; }
  header h1 { font-size:20px; margin:0 0 4px; font-weight:600; }
  header p { margin:0; color:var(--dim); }
  header p.about { color:var(--text); margin-top:8px; max-width:75ch; font-size:15px; }
  .caption .note { display:block; color:var(--dim); font-size:14px; margin-top:4px; }
  ol .note { display:block; color:var(--dim); font-size:12px; margin-top:2px; }
  .error { color:var(--bad); margin-top:6px; font-family:ui-monospace, monospace; font-size:12px; }
  .stage { background:#000; border-radius:8px 8px 0 0; display:flex; justify-content:center; }
  .caption { background:var(--panel); border:1px solid var(--line); border-top:0; border-radius:0 0 8px 8px; padding:10px 14px; min-height:44px; font-size:16px; }
  .caption small { color:var(--accent); margin-right:8px; font-variant-numeric:tabular-nums; }
  video { max-width:100%; max-height:calc(100vh - 170px); display:block; }
  .controls { display:flex; gap:6px; margin-top:10px; align-items:center; color:var(--dim); }
  .controls button, .controls label { all:unset; cursor:pointer; padding:3px 10px; border:1px solid var(--line); border-radius:6px; }
  .controls button[aria-pressed=true] { border-color:var(--accent); color:var(--accent); }
  ol { list-style:none; margin:0; padding:0; }
  ol h3 { margin:0 0 8px; font-size:12px; letter-spacing:.06em; text-transform:uppercase; color:var(--dim); }
  ol button { all:unset; display:flex; gap:10px; width:100%; box-sizing:border-box; padding:7px 10px; border-radius:6px; cursor:pointer; }
  ol button:hover { background:var(--panel); }
  ol button.now { background:#22303f; }
  ol time { flex:none; color:var(--dim); font-variant-numeric:tabular-nums; width:38px; }
  .empty { color:var(--dim); }
  @media (max-width: 900px) { body { grid-template-columns:1fr; height:auto; } nav { border-right:0; border-bottom:1px solid var(--line); max-height:40vh; } main { grid-template-columns:1fr; } }
</style></head>
<body>
<nav id="list"></nav>
<main>
  <header><h1 id="title"></h1><p id="meta"></p><p class="about" id="about"></p><div class="error" id="error"></div></header>
  <div>
    <div class="stage"><video id="video" controls autoplay muted></video></div>
    <div class="caption" id="caption" aria-live="polite"></div>
    <div class="controls">Speed
      ${[0.5, 1, 1.5, 2].map((r) => `<button data-rate="${r}" aria-pressed="${r === 1}">${r}×</button>`).join("")}
      <label><input type="checkbox" id="next" checked> Play next</label>
    </div>
  </div>
  <ol id="steps"></ol>
</main>
<script>
const all = ${JSON.stringify(all).replace(/</g, "\\u003c")};
const $ = (id) => document.getElementById(id);
const video = $("video");
let current = 0, rate = 1;
const mmss = (s) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
const bad = (r) => r.status !== "passed" && r.status !== "skipped";

function list() {
  const nav = $("list"); nav.textContent = "";
  let who = "", spec = "", group = "";
  all.forEach((r, i) => {
    const w = r.spec.includes("/") ? r.spec.split("/")[0] : "";
    if (w !== who) { who = w; spec = ""; const h = document.createElement("h2"); h.className = "who"; h.textContent = w ? w[0].toUpperCase() + w.slice(1) : "Other"; nav.append(h); }
    if (r.spec !== spec) { spec = r.spec; group = ""; const h = document.createElement("h2"); h.textContent = r.spec.split("/").pop().replace(/-/g, " "); nav.append(h); }
    if ((r.group || "") !== group) { group = r.group || ""; if (group) { const h = document.createElement("h3"); h.className = group === "Happy path" ? "happy" : "edge"; h.textContent = group; nav.append(h); } }
    const b = document.createElement("button");
    b.innerHTML = '<span class="dot' + (bad(r) ? " bad" : "") + '"></span><span></span><span class="tag"></span>';
    b.children[1].textContent = r.title; b.children[2].textContent = r.project;
    if (i === current) b.setAttribute("aria-current", "true");
    b.onclick = () => open(i);
    nav.append(b);
  });
}

function open(i) {
  current = i; const r = all[i];
  $("title").textContent = r.title;
  $("meta").textContent = r.spec + (r.group ? " · " + r.group : "") + " · " + r.project + " · " + (bad(r) ? "failed" : r.status) + " · " + r.seconds.toFixed(1) + " s";
  $("about").textContent = r.about || "";
  $("error").textContent = r.error || "";
  video.src = r.video; video.playbackRate = rate;
  const ol = $("steps"); ol.innerHTML = "<h3>Steps</h3>";
  if (!r.steps.length) ol.innerHTML += '<li class="empty">This test has no named steps.</li>';
  r.steps.forEach((s) => {
    const li = document.createElement("li"), b = document.createElement("button");
    b.innerHTML = "<time></time><span><span></span><span class=\"note\"></span></span>";
    b.children[0].textContent = mmss(s.at); b.children[1].children[0].textContent = s.title;
    b.children[1].children[1].textContent = s.note || "";
    b.style.paddingLeft = 10 + s.depth * 16 + "px";
    b.onclick = () => { video.currentTime = s.at; video.play(); };
    li.append(b); ol.append(li);
  });
  caption(-1);
  list();
  history.replaceState(null, "", "#" + i);
}

video.ontimeupdate = () => {
  const steps = all[current].steps, t = video.currentTime;
  let now = -1; steps.forEach((s, i) => { if (s.at <= t + 0.05) now = i; });
  document.querySelectorAll("#steps button").forEach((b, i) => b.classList.toggle("now", i === now));
  caption(now);
};
video.onended = () => { if ($("next").checked && current < all.length - 1) open(current + 1); };
video.onloadedmetadata = () => { video.playbackRate = rate; };
document.querySelectorAll("[data-rate]").forEach((b) => b.onclick = () => {
  rate = Number(b.dataset.rate); video.playbackRate = rate;
  document.querySelectorAll("[data-rate]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
});
function caption(now) {
  const steps = all[current].steps, c = $("caption");
  if (now < 0) { c.textContent = all[current].about || (steps.length ? "Setting up…" : ""); return; }
  c.innerHTML = "<small></small><span></span><span class=\"note\"></span>";
  c.children[0].textContent = "Step " + (now + 1) + " of " + steps.length;
  c.children[1].textContent = steps[now].title;
  c.children[2].textContent = steps[now].note || "";
}
const fromHash = () => Math.max(0, Math.min(Number(location.hash.slice(1)) || 0, all.length - 1));
window.onhashchange = () => { if (fromHash() !== current) open(fromHash()); };
open(fromHash());
</script>
</body></html>`;
