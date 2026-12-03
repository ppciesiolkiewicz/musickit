// Added to the HTML report's index page by e2e/helpers/recordings-reporter.ts after a recorded run (npm run e2e:video).
// `window.__recordings` (written above this by the reporter) holds each recorded test by Playwright's test id. Every
// row of the report's list whose link carries one of those ids gets a ▶ button; it opens the video under the row,
// with what the test is about, a caption of the step playing (and its note), and the steps to jump to. The report
// redraws its list as you filter and page, so new rows are watched for and given their button too.
(() => {
  const all = window.__recordings || {};
  const mmss = (s) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");

  const style = document.createElement("style");
  style.textContent = `
    .rec-play { all: unset; cursor: pointer; margin-left: 8px; padding: 0 8px; border-radius: 6px; font-size: 12px; line-height: 22px;
      border: 1px solid var(--color-border-default); color: var(--color-fg-default); vertical-align: middle; }
    .rec-play:hover, .rec-play[aria-expanded=true] { background: var(--color-canvas-subtle); }
    .rec-panel { display: grid; grid-template-columns: minmax(0, 1fr) 260px; gap: 12px; padding: 8px 0 14px; line-height: 1.45; }
    .rec-panel video { width: 100%; max-height: 70vh; background: #000; border-radius: 6px; display: block; }
    .rec-about { grid-column: 1 / -1; margin: 0; font-size: 14px; color: var(--color-fg-default); max-width: 80ch; }
    .rec-caption { font-size: 14px; padding: 6px 2px; min-height: 2.9em; }
    .rec-caption small { color: var(--color-fg-muted); margin-right: 6px; }
    .rec-caption .rec-note, .rec-steps .rec-note { display: block; color: var(--color-fg-muted); font-size: 12px; }
    .rec-steps { list-style: none; margin: 0; padding: 0; font-size: 13px; overflow: auto; max-height: 70vh; }
    .rec-steps button { all: unset; cursor: pointer; display: flex; gap: 8px; width: 100%; box-sizing: border-box; padding: 4px 6px; border-radius: 6px; }
    .rec-steps button:hover, .rec-steps button.now { background: var(--color-canvas-subtle); }
    .rec-steps time { flex: none; width: 34px; color: var(--color-fg-muted); font-variant-numeric: tabular-nums; }
    @media (max-width: 700px) { .rec-panel { grid-template-columns: 1fr; } }
  `;
  document.head.append(style);

  const idOf = (row) => {
    const link = row.querySelector("a[href*='testId=']");
    return link && new URLSearchParams(link.getAttribute("href").split("?")[1] || "").get("testId");
  };

  function panel(r) {
    const box = document.createElement("div");
    box.className = "rec-panel";
    const about = document.createElement("p");
    about.className = "rec-about";
    about.textContent = r.about || "";
    const left = document.createElement("div");
    const video = document.createElement("video");
    video.controls = true;
    video.autoplay = true;
    video.muted = true;
    video.src = "recordings/" + r.video;
    const caption = document.createElement("div");
    caption.className = "rec-caption";
    left.append(video, caption);
    const ol = document.createElement("ol");
    ol.className = "rec-steps";
    const buttons = r.steps.map((s) => {
      const li = document.createElement("li"), b = document.createElement("button");
      b.innerHTML = "<time></time><span><span></span><span class='rec-note'></span></span>";
      b.children[0].textContent = mmss(s.at);
      b.children[1].children[0].textContent = s.title;
      b.children[1].children[1].textContent = s.note || "";
      b.style.paddingLeft = 6 + s.depth * 14 + "px";
      b.onclick = () => { video.currentTime = s.at; video.play(); };
      li.append(b);
      ol.append(li);
      return b;
    });
    const show = () => {
      let now = -1;
      r.steps.forEach((s, i) => { if (s.at <= video.currentTime + 0.05) now = i; });
      buttons.forEach((b, i) => b.classList.toggle("now", i === now));
      caption.textContent = "";
      if (now < 0) { caption.textContent = r.steps.length ? "Setting up…" : ""; return; }
      const n = document.createElement("small"), t = document.createElement("span"), note = document.createElement("span");
      n.textContent = "Step " + (now + 1) + " of " + r.steps.length;
      t.textContent = r.steps[now].title;
      note.className = "rec-note";
      note.textContent = r.steps[now].note || "";
      caption.append(n, t, note);
    };
    video.ontimeupdate = show;
    show();
    if (r.about) box.append(about);
    box.append(left, ol);
    // clicks inside the panel stay here, never reaching the row's link
    box.addEventListener("click", (e) => e.stopPropagation());
    return box;
  }

  function decorate() {
    document.querySelectorAll(".test-file-test").forEach((row) => {
      const r = all[idOf(row)];
      if (!r || row.querySelector(".rec-play")) return;
      const title = row.querySelector(".test-file-title");
      if (!title) return;
      const b = document.createElement("button");
      b.className = "rec-play";
      b.type = "button";
      b.textContent = "▶ Video";
      b.setAttribute("aria-expanded", "false");
      b.title = "Play the recording here";
      b.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const open = row.querySelector(".rec-panel");
        if (open) { open.remove(); b.setAttribute("aria-expanded", "false"); b.textContent = "▶ Video"; return; }
        row.append(panel(r));
        b.setAttribute("aria-expanded", "true");
        b.textContent = "■ Close";
      };
      // after the title's link, not inside it
      title.closest("a").after(b);
    });
  }

  new MutationObserver(decorate).observe(document.body, { childList: true, subtree: true });
  decorate();
})();
