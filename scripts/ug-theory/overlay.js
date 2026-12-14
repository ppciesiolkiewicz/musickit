// attunr on a UG tab page: the key, capo and tuning, each chord's number in the key, the scales that fit, a reader
// view built from the tab's own data, autoscroll, and the names of the notes as UG's player plays an official or Pro tab.
// Runs in the page (MAIN world) so it can read UG's data store, after theory.js (built from musickit) has set
// window.MusickitTheory. Everything stays in this page: nothing is sent anywhere.
//
// Source: musickit scripts/ug-theory/overlay.js. `npm run ug-theory` copies it into every extension that carries it
// (the public attunr one and the private saved-tabs one). Two of them can be installed at once: both run in the page's
// MAIN world, so the first one to run sets window.__mkOverlay and the second one stops.
(() => {
  const T = window.MusickitTheory;
  if (!T || window.__mkOverlay) return;
  window.__mkOverlay = true;

  const PREF = "mk-overlay";
  const prefs = (() => { try { return JSON.parse(localStorage.getItem(PREF)) || {}; } catch { return {}; } })();
  const savePrefs = () => { try { localStorage.setItem(PREF, JSON.stringify(prefs)); } catch {} };
  prefs.badges ??= true;
  const DEFAULT_SIZE = 18;
  prefs.size ??= DEFAULT_SIZE;
  prefs.speed ??= 3;
  prefs.theme ??= "auto"; // "auto" follows the system; "light" or "dark" holds it
  prefs.inline ??= false; // Reader view: each chord line folded into the lyric line under it
  prefs.bpm ??= 90; // the Metronome's tempo when the tab gives none
  prefs.sound ??= "click"; // the Metronome plays a "click" or "drums"
  prefs.groove ??= "pop"; // the drums' groove, an id from T.GROOVES

  const SIZES = [14, 16, 18, 20, 22, 25, 28, 32];
  const LEARN = "https://attunr.app/learn/";
  const SPEEDS = [6, 9, 13, 18, 25, 34, 46, 62, 84]; // px a second
  const BPM_MIN = 40, BPM_MAX = 220, BPM_STEP = 5;
  const mod12 = (n) => ((n % 12) + 12) % 12;
  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  // UG's chord sheet: `.js-tab-text pre` on a chords page, a bare `code pre` on an official tab's Chords view.
  const SHEET = ".js-tab-text pre, code pre";

  // An official tab has no text in UG's store: its notation comes from a Guitar Pro file, and its chord sheet is
  // drawn in full only once its Chords view is open. Read that sheet back into UG's [ch] markup.
  function readSheet() {
    const pre = document.querySelector(SHEET);
    if (!pre?.querySelector("span[data-name]")) return null;
    let text = "";
    for (const n of pre.childNodes) {
      if (n.nodeType === Node.TEXT_NODE) text += n.textContent;
      else if (n.dataset?.name !== undefined) text += `[ch]${n.dataset.name}[/ch]`;
      else if (n.tagName === "SPAN") text += n.textContent; // the lyrics, a word to a span
    }
    return text;
  }

  function readSong() {
    const d = window.UGAPP?.store?.page?.data;
    if (!d?.tab) return null;
    const official = d.tab.type === "Official";
    const player = official || d.tab.type === "Pro"; // drawn by UG's player, which reports the notes as it plays them
    const content = d.tab_view?.wiki_tab?.content ?? (official ? readSheet() : null);
    if (typeof content !== "string" && !player) return null;
    const meta = d.tab_view?.meta || {};
    return {
      title: `${d.tab.artist_name || ""} – ${d.tab.song_name || ""}`,
      tonality: meta.tonality || d.tab.tonality_name || "",
      capo: Number(meta.capo) || 0,
      tuning: meta.tuning || null,
      bpm: (d.tab_view?.strummings || []).map((s) => Number(s?.bpm)).find((b) => b > 0) || 0, // the tempo of its strumming patterns
      // beats in a bar, from a strumming pattern's time signature ("3/4"); 4 when none gives one
      beats: (d.tab_view?.strummings || []).map((s) => parseInt(String(s?.time_signature ?? ""), 10)).find((n) => n >= 2 && n <= 12) || 4,
      content: content || "",
      player,
      needsChordsView: official && typeof content !== "string",
      chords: [...(content || "").matchAll(/\[ch\](.*?)\[\/ch\]/g)].map((m) => m[1].trim()).filter(Boolean),
    };
  }

  // The chords UG has drawn: only the lines near the screen, transposed if its Transpose was used.
  const shownSpans = () => [...document.querySelectorAll(SHEET.split(", ").map((s) => s + " span[data-name]").join(", "))];

  // ---------------------------------------------------------------- the page parts

  const host = document.createElement("div");
  host.id = "mk-overlay";
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `
  <style>
    :host { all: initial; }
    /* Colours for the panel, the Playing box and the reader. Theme (prefs.theme) sets data-theme on the host:
       none follows the system, "light" or "dark" holds it. */
    :host { --bg: #fbfaf7; --ink: #1d2126; --head: #11151a; --soft: #6b7480; --line: #e4e1da; --row: #ecebe6; --chord: #0b5f8a;
      --hi: #0b5f8a; --rn: #0b7a55; --out: #c2410c; --link: #0b5f8a; --tool: #fff; --notes: #3a424c; }
    @media (prefers-color-scheme: dark) {
      :host(:not([data-theme="light"])) { --bg: #12161b; --ink: #e8ebef; --head: #fff; --soft: #8e99a8; --line: #2a323d; --row: #232a34;
        --chord: #7fc4e8; --hi: #ffcd4d; --rn: #6fd3a5; --out: #ff9b85; --link: #7fc4e8; --tool: #151a21; --notes: #b6c0cc; }
    }
    :host([data-theme="dark"]) { --bg: #12161b; --ink: #e8ebef; --head: #fff; --soft: #8e99a8; --line: #2a323d; --row: #232a34;
      --chord: #7fc4e8; --hi: #ffcd4d; --rn: #6fd3a5; --out: #ff9b85; --link: #7fc4e8; --tool: #151a21; --notes: #b6c0cc; }
    * { box-sizing: border-box; }
    .wrap { position: fixed; z-index: 2147483000; right: 16px; bottom: 16px; left: 16px; pointer-events: none;
      font: 13px/1.45 system-ui, -apple-system, sans-serif; color: var(--ink); display: flex; flex-direction: column; align-items: flex-end; gap: 8px; }
    .wrap > * { pointer-events: auto; }
    .bar { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 6px; }
    .group { display: flex; align-items: center; gap: 2px; background: #0b5f8a; border-radius: 999px; box-shadow: 0 4px 16px rgb(0 0 0 / .3); }
    .pill, .step { border: 0; border-radius: 999px; padding: 8px 14px; background: #0b5f8a; color: #fff; font: 600 13px/1 system-ui, sans-serif;
      cursor: pointer; box-shadow: 0 4px 16px rgb(0 0 0 / .3); }
    .group .pill { box-shadow: none; }
    .pill[aria-pressed="true"] { background: #ffcd4d; color: #151a21; }
    .step { box-shadow: none; padding: 8px 10px; font-size: 15px; }
    .speed { color: #fff; font: 600 12px/1 system-ui, sans-serif; padding: 0 2px; font-variant-numeric: tabular-nums; }
    [hidden] { display: none !important; }
    .now { display: flex; align-items: baseline; gap: 10px; background: var(--tool); border: 1px solid var(--line); border-radius: 12px;
      padding: 8px 14px; box-shadow: 0 4px 16px rgb(0 0 0 / .3); }
    .now .lbl { color: var(--soft); font: 600 11px/1 system-ui, sans-serif; text-transform: uppercase; letter-spacing: .08em; }
    .now output { color: var(--hi); font: 700 24px/1.1 ui-monospace, Menlo, monospace; white-space: pre; min-width: 2ch; }
    .now.rest output { opacity: .4; }
    .marks { position: absolute; z-index: 2147481000; pointer-events: none; overflow: hidden; }
    .mark { position: absolute; transform: translate(-50%, calc(-100% - 3px)); padding: 1px 3px; border-radius: 4px;
      background: rgb(255 255 255 / .9); color: #0b5f8a; font: 700 11px/1.15 system-ui, -apple-system, sans-serif;
      text-align: center; white-space: pre; box-shadow: 0 0 0 1px rgb(11 95 138 / .25); }
    button:focus-visible, a:focus-visible, input:focus-visible { outline: 2px solid #ffcd4d; outline-offset: 2px; }
    .panel { width: min(380px, calc(100vw - 32px)); max-height: min(70vh, 640px); overflow: auto; background: var(--tool); border: 1px solid var(--line);
      border-radius: 12px; padding: 14px 16px; box-shadow: 0 10px 40px rgb(0 0 0 / .4); }
    h2 { font: 650 15px/1.3 system-ui, sans-serif; margin: 0 0 2px; color: var(--head); }
    h3 { font: 600 11px/1.3 system-ui, sans-serif; text-transform: uppercase; letter-spacing: .08em; color: var(--soft); margin: 14px 0 6px; }
    p { margin: 0 0 6px; }
    .muted { color: var(--soft); }
    .key { font-size: 15px; color: var(--head); }
    .key b { color: var(--hi); }
    table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
    td { padding: 5px 6px 5px 0; border-top: 1px solid var(--row); vertical-align: top; }
    td.sym { font: 700 13px ui-monospace, Menlo, monospace; color: var(--hi); white-space: nowrap; }
    td.rn { font-weight: 650; white-space: nowrap; }
    td.notes { color: var(--notes); }
    td.notes i { font-style: normal; color: var(--soft); font-size: 11px; }
    tr.out td.rn { color: var(--out); }
    .out-note { color: var(--out); font-size: 12px; }
    ul { margin: 0; padding: 0 0 0 16px; }
    li { margin: 2px 0; }
    .panel a { color: var(--link); }
    label { display: flex; gap: 8px; align-items: center; cursor: pointer; }
    .panel label { margin-top: 12px; }
    .row { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
    .seg { display: inline-flex; border: 1px solid var(--line); border-radius: 8px; overflow: hidden; }
    span.seg button { border: 0; border-left: 1px solid var(--line); border-radius: 0; background: var(--bg); color: var(--ink); height: 28px;
      min-width: 0; padding: 0 10px; font: 600 12px/1 system-ui, sans-serif; cursor: pointer; }
    span.seg button:first-child { border-left: 0; }
    span.seg button[aria-pressed="true"] { background: var(--chord); color: var(--bg); }
    .x { border: 0; background: none; color: var(--soft); font-size: 18px; line-height: 1; cursor: pointer; padding: 2px 4px; }

    /* Reader view: the tab drawn again from UG's data, big and calm. */
    .reader { position: fixed; inset: 0; z-index: 2147482000; overflow: auto; background: var(--bg); color: var(--ink);
      font: 15px/1.5 system-ui, -apple-system, sans-serif; overscroll-behavior: contain; }
    .tools { position: sticky; top: 0; z-index: 1; background: var(--tool); border-bottom: 1px solid var(--line); padding: 10px 16px; }
    /* The toolbar: the song and its key on the left, Theme and close in the corner, the song's controls in a row under them. */
    .tools-in { max-width: 1100px; margin: 0 auto; display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 10px 16px; }
    .title { min-width: 0; }
    .corner { display: flex; align-items: center; gap: 10px; }
    .ctls { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 22px; }
    .title h1 { font: 650 17px/1.3 system-ui, sans-serif; margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .title p { margin: 0; color: var(--soft); font-size: 13px; }
    .title b { color: var(--ink); font-weight: 600; }
    .ctl { display: flex; align-items: center; gap: 4px; color: var(--soft); font-size: 13px; }
    .ctl button, .close { border: 1px solid var(--line); background: var(--bg); color: var(--ink); border-radius: 8px; min-width: 32px; height: 32px;
      padding: 0 8px; font: 600 14px/1 system-ui, sans-serif; cursor: pointer; }
    .ctl output { min-width: 26px; text-align: center; color: var(--ink); font-variant-numeric: tabular-nums; }
    .close { width: 32px; padding: 0; font-size: 22px; font-weight: 400; color: var(--soft); }
    .close:hover { color: var(--ink); }
    .sheet { max-width: 980px; margin: 0 auto; padding: 20px 16px 50vh; overflow-x: auto;
      font-family: ui-monospace, "Roboto Mono", "SF Mono", Menlo, monospace; white-space: pre; line-height: 1.5; }
    .ln { min-height: 1.5em; }
    .cl { color: var(--chord); font-weight: 700; }
    .nums .cl { padding-top: .8em; }
    .c { position: relative; }
    .nums .c::before { content: attr(data-rn); position: absolute; left: 0; bottom: 100%; margin-bottom: -.1em;
      font: 650 .68em/1 system-ui, -apple-system, sans-serif; color: var(--rn); white-space: nowrap; }
    .nums .c.out::before { color: var(--out); }
    .sec { font: 650 .75em/1 system-ui, sans-serif; text-transform: uppercase; letter-spacing: .08em; color: var(--soft);
      margin: 1.4em 0 .5em; }
    .sec:first-child { margin-top: 0; }
    /* Two rows per line: a chord sits in the lyric line where it's played. */
    .il .c { color: var(--chord); font-weight: 700; margin-right: .3em; }
    .nums .il { padding-top: .8em; }
    .sheet .c { cursor: default; }
    /* The chord popover: a chord's number in the key and its notes with theirs, on hover or tap in the reader. */
    .pop { position: fixed; z-index: 2147482500; max-width: min(320px, calc(100vw - 16px)); background: var(--tool); color: var(--ink);
      border: 1px solid var(--line); border-radius: 10px; padding: 8px 12px; box-shadow: 0 6px 24px rgb(0 0 0 / .3);
      font: 13px/1.45 system-ui, -apple-system, sans-serif; pointer-events: none; }
    .pop .sym { font: 700 15px ui-monospace, Menlo, monospace; color: var(--chord); margin-right: 6px; }
    .pop .rn { font-weight: 650; color: var(--rn); }
    .pop.out .rn { color: var(--out); }
    /* The Metronome's dots: one for each beat of the bar, lit as it clicks; the first is the bar's first beat. */
    .dots { display: inline-flex; gap: 5px; margin-left: 6px; }
    .dots i { width: 9px; height: 9px; border-radius: 50%; background: var(--line); }
    .dots i.on { background: var(--chord); }
    .dots i:first-child.on { background: var(--out); }
    .cfg-wrap { position: relative; display: inline-flex; }
    .ctl button.cog { display: inline-grid; place-items: center; padding: 0; color: var(--soft); }
    .ctl button.cog[aria-expanded="true"], .ctl button.cog:hover { color: var(--ink); }
    .mcfg { position: absolute; top: calc(100% + 6px); left: 0; z-index: 2; min-width: 220px; display: grid; gap: 10px;
      background: var(--tool); border: 1px solid var(--line); border-radius: 10px; padding: 12px; box-shadow: 0 8px 28px rgb(0 0 0 / .25); }
    .mrow { display: flex; align-items: center; justify-content: space-between; gap: 12px; color: var(--soft); font-size: 13px; }
    .mrow select { height: 30px; border: 1px solid var(--line); border-radius: 8px; background: var(--bg); color: var(--ink);
      font: 600 13px/1 system-ui, sans-serif; padding: 0 6px; }
    .mrow select:disabled { opacity: .5; }
    .pop i { font-style: normal; color: var(--soft); font-size: 11px; }
  </style>
  <div class="marks" id="marks"></div>
  <div class="reader" id="reader" hidden></div>
  <div class="pop" id="pop" role="tooltip" hidden></div>
  <div class="wrap">
    <div class="panel" id="panel" hidden></div>
    <div class="now" id="now" hidden><span class="lbl">Playing</span><output id="nowNotes"></output></div>
    <div class="bar">
      <button class="pill" id="readerBtn" type="button" aria-pressed="false">Reader view</button>
      <div class="group">
        <button class="pill" id="scroll" type="button" aria-pressed="false">Autoscroll</button>
        <span id="speedCtl" hidden style="display:flex;align-items:center">
          <button class="step" id="slower" type="button" aria-label="Scroll slower">−</button>
          <span class="speed" id="speed"></span>
          <button class="step" id="faster" type="button" aria-label="Scroll faster">+</button>
        </span>
      </div>
      <button class="pill" id="pill" type="button" aria-expanded="false">Theory</button>
    </div>
  </div>`;
  const $ = (id) => root.getElementById(id);

  // Numbers over the chords in UG's own tab. Set as an attribute and drawn by CSS, so UG's chord text and spacing
  // are left alone. (UG works out which lines to draw from its own line sizes, so its text can't be made bigger.)
  const badgeCss = document.createElement("style");
  badgeCss.textContent = `
    :is(.js-tab-text, code) pre span[data-mk-rn] { position: relative; }
    .mk-badges :is(.js-tab-text, code) pre span[data-mk-rn]::before { all: initial; content: attr(data-mk-rn); position: absolute;
      left: calc(100% - 7px); top: -2px; font: 700 10px/1 system-ui, -apple-system, sans-serif; color: #0b5f8a;
      pointer-events: none; white-space: nowrap; opacity: 1; z-index: 1; }
    .mk-badges :is(.js-tab-text, code) pre span[data-mk-out]::before { color: #c2410c; }`;

  let song = null;
  let shift = 0; // semitones UG's Transpose has moved the chords
  let analysis = null;

  function currentShift() {
    if (!song?.chords.length) return 0;
    return T.findShift(song.chords, shownSpans().map((s) => s.dataset.name), shift) ?? shift;
  }

  // ---------------------------------------------------------------- the theory panel

  function render() {
    if (song.needsChordsView) {
      $("panel").innerHTML = `<div class="row"><h2>${esc(song.title)}</h2><button class="x" id="x" aria-label="Close">×</button></div>
        <p class="muted">This is an official tab. Press the Chords button above the tab to see the key and the chord numbers.</p>`;
      $("x").onclick = toggle;
      return {};
    }
    const a = T.analyse({ tonality: song.tonality, capo: song.capo, tuning: song.tuning?.value, chords: song.chords });
    if (!a.shapes) {
      $("panel").innerHTML = `<div class="row"><h2>${esc(song.title)}</h2><button class="x" id="x" aria-label="Close">×</button></div>
        <p class="muted">No chords found in this tab, so there is no key to show.</p>`;
      $("x").onclick = toggle;
      return a;
    }
    const from = {
      ug: "Key from the tab.",
      "ug-shapes": "Key from the tab. It names the chord shapes, so it is the key under the capo.",
      guess: "The tab gives no key: this is the key the chords fit best.",
    }[a.keyFrom] || "";
    const keyLine = a.sounding
      ? `<p class="key">Sounds in <b>${esc(a.sounding.name)}</b></p>
         <p>With ${moveWords(a)}, you play shapes in <b>${esc(a.shapes.name)}</b>. The numbers count from ${esc(a.shapes.name.split(" ")[0])}.</p>`
      : `<p class="key">Key <b>${esc(a.shapes.name)}</b></p>`;
    const tuning = song.tuning?.value ? `${song.tuning.name ? song.tuning.name + ": " : ""}${song.tuning.value}` : "not given";
    const rows = a.chords
      .map((c) => `<tr class="${c.outside.length ? "out" : ""}"><td class="sym">${esc(c.sym)}</td><td class="rn">${esc(c.roman)}</td>
        <td class="notes">${c.notes.map((n) => `${esc(n.name)} <i>${esc(n.degree)}</i>`).join("&nbsp; ")}
        ${c.outside.length ? `<div class="out-note">${esc(c.outside.join(", "))} ${c.outside.length > 1 ? "are" : "is"} outside the key</div>` : ""}</td></tr>`)
      .join("");
    const tonic = a.shapes.name.split(" ")[0];
    const scales = a.fits.length
      ? `<p class="muted">Every chord's notes are in these scales, all starting on ${esc(tonic)}:</p>
         <ul>${a.fits.map((s) => `<li><a href="${esc(s.href)}" target="_blank" rel="noopener">${esc(s.name)}</a></li>`).join("")}</ul>`
      : `<p class="muted">No scale on ${esc(tonic)} holds every chord. The closest:</p>
         <ul>${a.closest.map((s) => `<li><a href="${esc(s.href)}" target="_blank" rel="noopener">${esc(s.name)}</a> <span class="out-note">(not ${esc(s.outside.join(", "))})</span></li>`).join("")}</ul>`;
    const solo = a.pentatonic
      ? `<p style="margin-top:8px">For a solo, start with the <a href="${esc(a.pentatonic.href)}" target="_blank" rel="noopener">${esc(a.pentatonic.name)}</a> scale${a.sounding ? `, played as if in ${esc(tonic)} above the capo` : ""}.</p>`
      : "";
    $("panel").innerHTML = `
      <div class="row"><h2>${esc(song.title)}</h2><button class="x" id="x" aria-label="Close">×</button></div>
      ${keyLine}
      <p class="muted">${esc(from)}${shift ? ` The page is transposed by ${shift > 6 ? shift - 12 : shift}; the table shows the tab as written.` : ""}</p>
      <p>Tuning: ${esc(tuning)}</p>
      ${a.tuningShift === null ? `<p class="muted">This tuning isn't standard, so the chord names may be the shapes you play or the notes that sound. The key and the numbers can be off.</p>` : ""}
      <h3>Chords</h3>
      <table>${rows}</table>
      <p class="muted" style="margin-top:6px">New to these numbers? Read about <a href="${LEARN}chords-in-a-key" target="_blank" rel="noopener">chord numbers</a>
        and <a href="${LEARN}intervals-and-solfege" target="_blank" rel="noopener">note numbers</a>.</p>
      ${a.unread.length ? `<p class="muted">Not read: ${esc(a.unread.join(", "))}</p>` : ""}
      <h3>Scales</h3>
      ${scales}
      ${solo}
      <label><input type="checkbox" id="badges" ${prefs.badges ? "checked" : ""}> Show chord numbers in the tab</label>`;
    $("x").onclick = toggle;
    $("badges").onchange = (e) => setBadges(e.target.checked);
    return a;
  }

  // "the capo on fret 2", "the guitar tuned a half step down", or both: what moves the shapes to the sound.
  function moveWords(a) {
    const t = a.tuningShift || 0;
    const steps = { 1: "a half step", 2: "a whole step" }[Math.abs(t)] || `${Math.abs(t)} semitones`;
    return [song.capo && `the capo on fret ${song.capo}`, t && `the guitar tuned ${steps} ${t < 0 ? "down" : "up"}`].filter(Boolean).join(" and ");
  }

  function setBadges(on) {
    prefs.badges = on;
    savePrefs();
    document.documentElement.classList.toggle("mk-badges", on);
    $("reader").querySelector(".sheet")?.classList.toggle("nums", on);
    for (const id of ["badges", "rNums"]) {
      const box = root.getElementById(id);
      if (box) box.checked = on;
    }
  }

  // Number the chords as shown, in the key moved by the same amount as the page's Transpose.
  function badge(a) {
    if (!a?.shapes) return;
    const key = { pc: mod12(a.shapes.pc + shift), minor: a.shapes.minor };
    const spans = shownSpans();
    const nums = T.numberChords(spans.map((s) => s.dataset.name), key);
    for (const s of spans) {
      const n = nums[s.dataset.name];
      if (!n) continue;
      if (s.dataset.mkRn !== n.roman) s.dataset.mkRn = n.roman;
      if (n.inKey) delete s.dataset.mkOut;
      else s.dataset.mkOut = "";
    }
  }

  // ---------------------------------------------------------------- theme

  const THEMES = [["auto", "Auto", "Match your system"], ["light", "Light", "Light"], ["dark", "Dark", "Dark"]];
  const themeHtml = () => `<span class="seg" role="group" aria-label="Theme">${THEMES.map(([v, label, aria]) =>
    `<button type="button" data-theme="${v}" aria-label="${aria}" aria-pressed="${prefs.theme === v}">${label}</button>`).join("")}</span>`;
  const bindTheme = (el) => { for (const b of el.querySelectorAll(".seg button[data-theme]")) b.onclick = () => setTheme(b.dataset.theme); };

  function setTheme(v) {
    prefs.theme = v;
    savePrefs();
    if (v === "auto") delete host.dataset.theme;
    else host.dataset.theme = v;
    for (const b of root.querySelectorAll(".seg button[data-theme]")) b.setAttribute("aria-pressed", String(b.dataset.theme === v));
  }

  function toggle() {
    const open = $("panel").hidden;
    $("panel").hidden = !open;
    $("pill").setAttribute("aria-expanded", String(open));
    prefs.open = open;
    savePrefs();
  }

  // ---------------------------------------------------------------- reader view

  let readerShift = 0; // the reader's own transpose, starting from the page's

  function sheetHtml() {
    const key = analysis?.shapes ? { pc: mod12(analysis.shapes.pc + readerShift), minor: analysis.shapes.minor } : null;
    const nums = analysis?.shapes ? T.numberChords(song.chords, analysis.shapes) : {};
    const chord = (sym) => {
      const n = nums[sym];
      const shown = T.transposeChord(sym, readerShift, key);
      return n
        ? `<span class="c${n.inKey ? "" : " out"}" data-rn="${esc(n.roman)}">${esc(shown)}</span>`
        : `<span class="c">${esc(shown)}</span>`;
    };
    const rows = sheetRows();
    const out = [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (r.sec) { out.push(`<div class="sec">${esc(r.sec)}</div>`); continue; }
      if (r.mixed) {
        let html = "";
        let at = 0;
        for (const m of r.mixed.matchAll(/\[ch\](.*?)\[\/ch\]/g)) {
          html += esc(r.mixed.slice(at, m.index)) + chord(m[1].trim());
          at = m.index + m[0].length;
        }
        out.push(`<div class="ln cl">${html}${esc(r.mixed.slice(at).replace(/\s+$/, ""))}</div>`);
        continue;
      }
      if (!r.chords) { out.push(`<div class="ln">${esc(r.text)}</div>`); continue; }
      const next = rows[i + 1];
      const lyric = next && !next.sec && !next.chords && !next.mixed && next.text.trim() && !/\|-|-\|/.test(next.text) ? next : null;
      if (prefs.inline && lyric) {
        // Fold the two lines into one: each chord goes in front of the word it sat above (a chord over the middle
        // of a word moves to the word's start, so the word stays whole; one over a space, to the next word).
        const t = lyric.text;
        let html = "";
        let at = 0;
        for (const c of r.chords) {
          let to = Math.min(c.at, t.length);
          while (to > at && /\S/.test(t[to] ?? " ") && /\S/.test(t[to - 1])) to--;
          while (to < t.length && /\s/.test(t[to])) to++; // over a space: the word after it
          html += esc(lyric.text.slice(at, to)) + chord(c.sym);
          at = to;
        }
        html += esc(lyric.text.slice(at));
        out.push(`<div class="ln il">${html}</div>`);
        i++;
        continue;
      }
      let html = "";
      let at = 0;
      for (const c of r.chords) {
        html += esc(" ".repeat(Math.max(0, c.at - at))) + chord(c.sym);
        at = Math.max(at, c.at) + c.sym.length;
      }
      const line = `<div class="ln cl">${html}</div>`;
      if (lyric) {
        out.push(`<div class="pair">${line}<div class="ln">${esc(lyric.text)}</div></div>`);
        i++;
      } else out.push(line);
    }
    return out.join("");
  }

  // The tab as rows: a section heading ({ sec }), a chord line ({ chords: [{ at, sym }], text }) with each chord's
  // column in the plain text, or a plain line ({ text }).
  function sheetRows() {
    return song.content
      .replace(/\[\/?tab\]/g, "")
      .split(/\r?\n/)
      .map((line) => {
        const plain = line.replace(/\[\/?ch\]/g, "").replace(/\s+$/, "");
        const head = plain.match(/^\s*\[([^\]]+)\]\s*$/);
        if (head) return { sec: head[1] };
        if (!line.includes("[ch]")) return { text: plain };
        const chords = [];
        let removed = 0;
        for (const m of line.matchAll(/\[ch\](.*?)\[\/ch\]/g)) {
          const lead = m[1].length - m[1].trimStart().length;
          chords.push({ at: m.index - removed + lead, sym: m[1].trim() });
          removed += 9; // "[ch]" and "[/ch]"
        }
        // Text between chords (a "x2", a "|") stays a plain line: only a line of chords alone folds or pairs.
        const rest = line.replace(/\[ch\].*?\[\/ch\]/g, "").trim();
        return rest ? { text: plain, mixed: line } : { chords, text: plain };
      });
  }

  function readerKeyLine() {
    if (!analysis?.shapes) return "";
    const label = (pc) => esc(T.keyLabelOf({ pc: mod12(pc), minor: analysis.shapes.minor }));
    const k = analysis.shapes.pc + readerShift;
    const move = song.capo + (analysis.tuningShift || 0);
    const how = moveWords(analysis);
    return mod12(move) && how
      ? `Shapes in <b>${label(k)}</b> · With ${how}, it sounds in <b>${label(k + move)}</b>`
      : `Key <b>${label(k)}</b>`;
  }

  function drawReader() {
    const r = $("reader");
    const t = readerShift > 6 ? readerShift - 12 : readerShift;
    r.innerHTML = `
      <div class="tools"><div class="tools-in">
        <div class="title"><h1>${esc(song.title)}</h1><p id="rKey">${readerKeyLine()}</p></div>
        <div class="corner">${themeHtml()}
          <button type="button" class="close" id="rClose" aria-label="Close reader view" title="Close (Esc)">×</button></div>
        <div class="ctls">
        <div class="ctl">Transpose
          <button type="button" id="tDown" aria-label="Transpose down a semitone">−</button>
          <output id="tVal">${t > 0 ? "+" + t : t}</output>
          <button type="button" id="tUp" aria-label="Transpose up a semitone">+</button></div>
        <div class="ctl">Text size
          <button type="button" id="aDown" aria-label="Smaller text">A−</button>
          <button type="button" id="aUp" aria-label="Larger text">A+</button>
          <button type="button" id="aReset" aria-label="Reset text size">Reset</button></div>
        <div class="ctl">Metronome
          <button type="button" id="metro" aria-pressed="${metroOn}">${metroOn ? "Stop" : "Start"}</button>
          <button type="button" id="bpmDown" aria-label="Metronome slower">−</button>
          <output id="bpm"></output>
          <button type="button" id="bpmUp" aria-label="Metronome faster">+</button>
          <span class="dots" id="dots" aria-hidden="true">${"<i></i>".repeat(barBeats())}</span>
          <span class="cfg-wrap">
            <button type="button" id="metroCfg" class="cog" aria-label="Metronome settings" aria-expanded="false" aria-controls="mcfg">${COG}</button>
            <div class="mcfg" id="mcfg" hidden>
              <div class="mrow">Sound <span class="seg" role="group" aria-label="Sound">${[["click", "Click"], ["drums", "Drums"]].map(([v, label]) =>
                `<button type="button" data-sound="${v}" aria-pressed="${prefs.sound === v}">${label}</button>`).join("")}</span></div>
              <label class="mrow">Groove <select id="groove" ${prefs.sound === "drums" ? "" : "disabled"}>${T.GROOVES.map((g) =>
                `<option value="${g.id}" ${prefs.groove === g.id ? "selected" : ""}>${esc(g.name)}</option>`).join("")}</select></label>
            </div>
          </span></div>
        ${analysis?.shapes ? `<label class="ctl"><input type="checkbox" id="rNums" ${prefs.badges ? "checked" : ""}> Chord numbers</label>` : ""}
        <label class="ctl"><input type="checkbox" id="rInline" ${prefs.inline ? "checked" : ""}> Two rows per line</label>
        </div>
      </div></div>
      <div class="sheet" id="sheet"></div>`;
    drawSheet();
    $("tDown").onclick = () => transpose(-1);
    $("tUp").onclick = () => transpose(1);
    $("aDown").onclick = () => textSize(-1);
    $("aUp").onclick = () => textSize(1);
    $("aReset").onclick = () => textSize(0, DEFAULT_SIZE);
    $("rClose").onclick = () => setReader(false);
    if ($("rNums")) $("rNums").onchange = (e) => setBadges(e.target.checked);
    $("rInline").onchange = (e) => setLayout({ inline: e.target.checked });
    bindTheme(r);
    $("metro").onclick = () => setMetronome(!metroOn);
    $("bpmDown").onclick = () => setBpm(-1);
    $("bpmUp").onclick = () => setBpm(1);
    $("metroCfg").onclick = () => showCfg($("mcfg").hidden);
    r.onpointerdown = (e) => { if (!e.target.closest?.(".cfg-wrap")) showCfg(false); }; // a press anywhere else closes the settings
    for (const b of r.querySelectorAll("[data-sound]")) b.onclick = () => setSound({ sound: b.dataset.sound });
    $("groove").onchange = (e) => setSound({ groove: e.target.value });
    drawBpm();
    const sheet = $("sheet");
    sheet.onpointerover = (e) => { const c = e.target.closest?.(".c"); if (c) showPop(c); };
    sheet.onpointerout = (e) => { if (e.target.closest?.(".c")) hidePop(); };
    sheet.onclick = (e) => { const c = e.target.closest?.(".c"); if (c) showPop(c); else hidePop(); };
    r.onscroll = hidePop;
  }

  // The chord popover: the chord as shown (after the reader's Transpose), its number in the key, and each of its
  // notes with its number in the key, worked out in the transposed key so the names match the sheet.
  function showPop(el) {
    const pop = $("pop");
    if (!analysis?.shapes) return;
    const key = { pc: mod12(analysis.shapes.pc + readerShift), minor: analysis.shapes.minor };
    const sym = el.textContent;
    const n = T.numberChords([sym], key)[sym];
    if (!n) return hidePop();
    pop.className = `pop${n.inKey ? "" : " out"}`;
    pop.innerHTML = `<div><span class="sym">${esc(sym)}</span><span class="rn">${esc(n.roman)}</span> in ${esc(T.keyLabelOf(key))}</div>
      <div>${n.notes.map((x) => `${esc(x.name)} <i>${esc(x.degree)}</i>`).join("&nbsp; ")}</div>
      ${n.outside.length ? `<div class="out-note">${esc(n.outside.join(", "))} ${n.outside.length > 1 ? "are" : "is"} outside the key</div>` : ""}`;
    pop.hidden = false;
    const b = el.getBoundingClientRect();
    const w = pop.offsetWidth, h = pop.offsetHeight;
    pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, b.left)) + "px";
    pop.style.top = (b.bottom + h + 8 > innerHeight ? b.top - h - 6 : b.bottom + 6) + "px";
  }
  const hidePop = () => { $("pop").hidden = true; };

  function drawSheet() {
    const s = $("sheet");
    s.innerHTML = sheetHtml();
    hidePop();
    s.className = `sheet${prefs.badges ? " nums" : ""}`;
    s.style.fontSize = prefs.size + "px";
  }

  function setLayout(change) {
    Object.assign(prefs, change);
    savePrefs();
    const r = $("reader");
    const frac = r.scrollTop / Math.max(1, r.scrollHeight - r.clientHeight);
    drawSheet();
    r.scrollTop = frac * (r.scrollHeight - r.clientHeight); // stay at the same place in the song
  }

  function transpose(d) {
    readerShift = mod12(readerShift + d);
    const top = $("reader").scrollTop;
    drawReader();
    $("reader").scrollTop = top;
  }

  // A step through SIZES, or straight to `to` (the Reset button).
  function textSize(d, to) {
    const i = Math.max(0, Math.min(SIZES.length - 1, SIZES.indexOf(prefs.size) + d));
    const r = $("reader");
    const frac = r.scrollTop / Math.max(1, r.scrollHeight - r.clientHeight);
    prefs.size = to ?? SIZES[i] ?? DEFAULT_SIZE;
    savePrefs();
    $("sheet").style.fontSize = prefs.size + "px";
    r.scrollTop = frac * (r.scrollHeight - r.clientHeight); // stay at the same place in the song
  }

  let pageOverflow = "";
  function setReader(on) {
    const r = $("reader");
    if (on === !r.hidden) return;
    if (on) {
      readerShift = shift;
      bpm = song.bpm || prefs.bpm;
      r.hidden = false;
      drawReader();
      pageOverflow = document.documentElement.style.overflow;
      document.documentElement.style.overflow = "hidden";
      r.focus?.();
    } else {
      r.hidden = true;
      setMetronome(false);
      r.innerHTML = "";
      hidePop();
      document.documentElement.style.overflow = pageOverflow;
    }
    $("readerBtn").setAttribute("aria-pressed", String(on));
    prefs.reader = on;
    savePrefs();
  }

  // ---------------------------------------------------------------- autoscroll

  let scrolling = false;
  let last = 0;
  let carry = 0;
  const scroller = () => ($("reader").hidden ? document.scrollingElement || document.documentElement : $("reader"));

  function drawSpeed() {
    prefs.speed = Math.max(0, Math.min(SPEEDS.length - 1, prefs.speed));
    $("speed").textContent = `Speed ${prefs.speed + 1}`;
    $("slower").disabled = prefs.speed === 0;
    $("faster").disabled = prefs.speed === SPEEDS.length - 1;
  }

  function tick(t) {
    if (!scrolling) return;
    const dt = last ? Math.min(0.1, (t - last) / 1000) : 0;
    last = t;
    carry += SPEEDS[prefs.speed] * dt;
    const px = Math.floor(carry);
    if (px) {
      carry -= px;
      const el = scroller();
      el.scrollBy({ top: px, behavior: "instant" });
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 2) return setScrolling(false); // the end of the song
    }
    requestAnimationFrame(tick);
  }

  function setScrolling(on) {
    scrolling = on;
    last = 0;
    carry = 0;
    $("scroll").textContent = on ? "Pause" : "Autoscroll";
    $("scroll").setAttribute("aria-pressed", String(on));
    $("speedCtl").hidden = !on;
    if (on) {
      drawSpeed();
      requestAnimationFrame(tick);
    }
  }

  function setSpeed(d) {
    prefs.speed += d;
    drawSpeed();
    savePrefs();
  }

  // ---------------------------------------------------------------- metronome

  // In the Reader view: a click on every beat, or the app's drum machine playing a groove, from Web Audio, scheduled
  // a little ahead on a grid of 16th notes so the beat stays even when the page is busy. It starts at the tab's own
  // tempo; a tab with none starts at the last tempo set. A groove is one bar of 4/4, so the drums count 4 to the bar.
  let bpm = 90;
  let audio = null;
  let out = null; // what every sound goes through
  let noise = null; // a second of white noise for the drums
  let metroOn = false;
  let nextStep = 0; // when the next 16th sounds, before swing
  let stepNo = 0; // the next 16th's place in its beat, 0 to 3
  let beatNo = 0; // the next beat's place in the bar, from 0
  let lit = []; // the beats scheduled but not yet lit: { t, n }
  let metroTimer = 0;

  const COG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`;
  const groove = () => (prefs.sound === "drums" ? T.GROOVES.find((g) => g.id === prefs.groove) || T.GROOVES[0] : null);
  const barBeats = () => (groove() ? 4 : song.beats);
  const HIT = { X: 1, x: 0.6, o: 0.3 }; // a groove's accent, normal hit and ghost note

  function clickAt(t, first) {
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.frequency.value = first ? 2000 : 1600;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.6, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 0.06);
  }

  function scheduleBeats() {
    const g = groove();
    const beatS = 60 / bpm;
    while (nextStep < audio.currentTime + 0.12) {
      const t = nextStep + (g && stepNo === 2 ? (g.swing / 6) * beatS : 0); // swing: the off-beat eighth sounds late
      if (g) {
        const at = (beatNo * 4 + stepNo) % 16;
        T.DRUM_LANE_IDS.forEach((lane, i) => {
          const v = HIT[g.drums[lane]?.[at]];
          if (v) T.DRUMS.trigger(audio, out, i, t, v, noise, 0);
        });
      }
      if (stepNo === 0) {
        if (!g) clickAt(t, beatNo === 0);
        lit.push({ t, n: beatNo });
      }
      nextStep += beatS / 4;
      if (++stepNo === 4) {
        stepNo = 0;
        beatNo = (beatNo + 1) % barBeats();
      }
    }
  }

  function showCfg(open) {
    $("mcfg").hidden = !open;
    $("metroCfg").setAttribute("aria-expanded", String(open));
  }

  // A new sound or groove: saved, and heard from the next beat, starting a new bar.
  function setSound(change) {
    Object.assign(prefs, change);
    savePrefs();
    for (const b of $("reader").querySelectorAll("[data-sound]")) b.setAttribute("aria-pressed", String(prefs.sound === b.dataset.sound));
    $("groove").disabled = prefs.sound !== "drums";
    $("dots").innerHTML = "<i></i>".repeat(barBeats());
    if (!metroOn) return;
    lit = [];
    beatNo = 0;
    nextStep += ((4 - stepNo) % 4) * (60 / bpm / 4);
    stepNo = 0;
  }

  // Light each dot when its click sounds: the clicks are scheduled ahead, so this waits for the audio clock.
  function drawDots() {
    if (!metroOn) return;
    let n = -1;
    while (lit.length && lit[0].t <= audio.currentTime) n = lit.shift().n;
    if (n >= 0) $("dots")?.querySelectorAll("i").forEach((d, i) => d.classList.toggle("on", i === n));
    requestAnimationFrame(drawDots);
  }

  function drawBpm() {
    bpm = Math.max(BPM_MIN, Math.min(BPM_MAX, bpm));
    $("bpm").textContent = `${bpm} bpm`;
    $("bpmDown").disabled = bpm === BPM_MIN;
    $("bpmUp").disabled = bpm === BPM_MAX;
  }

  function setMetronome(on) {
    metroOn = on;
    clearInterval(metroTimer);
    const b = $("metro");
    if (b) {
      b.textContent = on ? "Stop" : "Start";
      b.setAttribute("aria-pressed", String(on));
    }
    lit = [];
    $("dots")?.querySelectorAll("i").forEach((d) => d.classList.remove("on"));
    if (!on) return;
    if (!audio) {
      audio = new AudioContext();
      out = audio.createGain();
      out.gain.value = 0.8;
      out.connect(audio.destination);
      noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    audio.resume();
    beatNo = 0;
    stepNo = 0;
    nextStep = audio.currentTime + 0.05;
    scheduleBeats();
    metroTimer = setInterval(scheduleBeats, 25);
    requestAnimationFrame(drawDots);
  }

  // A step of BPM_STEP, landing on a multiple of it, so 76 goes to 80 or 75.
  function setBpm(d) {
    bpm = d > 0 ? Math.floor(bpm / BPM_STEP) * BPM_STEP + BPM_STEP : Math.ceil(bpm / BPM_STEP) * BPM_STEP - BPM_STEP;
    drawBpm();
    if (!song?.bpm) {
      prefs.bpm = bpm;
      savePrefs();
    }
  }

  // ---------------------------------------------------------------- notes as they play

  // UG draws an official or Pro tab with its own player (an engine in WebAssembly, on a WebGL canvas), so the notes
  // can't be read from the page. For its Fretboard, the player reports at each beat the notes of the bar and which are
  // sounding, then where the beat is across the canvas. The overlay names the sounding notes (low to high, spelled for
  // the song's key) above the red playback line and leaves them there, so the score fills with names as it plays.
  // The line's height is read from the canvas pixels, which early.js keeps readable. When it can't be found (no
  // early.js, or UG draws it differently), the names show in the Playing box above the bar instead.
  // The player is found by a line in its own module, so a UG update can only stop the names, never break the page.
  let webpackRequire = null;
  let playerModuleId = null;
  let hookedPlayer = null;
  let isPlaying = false;
  let beatNotes = []; // the names sounding at the last beat

  function findPlayer() {
    const chunks = window.webpackChunkug_react_i18n_es6;
    if (!webpackRequire && chunks?.push) chunks.push([[Symbol("mk-overlay")], {}, (r) => { webpackRequire = r; }]);
    if (!webpackRequire) return null;
    playerModuleId ??= Object.keys(webpackRequire.m).find((id) =>
      String(webpackRequire.m[id]).includes("XTZ API service is already initialized")) ?? null;
    if (playerModuleId === null) return null;
    const service = Object.values(webpackRequire(playerModuleId) || {}).find((v) => v && typeof v === "object" && "api" in v);
    return service?.api?._xtzMainWasmModule || null;
  }

  // Call the player's own handler, then ours, which never throws into UG's code.
  function wrap(m, name, after) {
    const own = m[name];
    m[name] = function () {
      const out = own?.apply(this, arguments);
      try { after(...arguments); } catch {}
      return out;
    };
  }

  function hookPlayer() {
    try {
      const m = findPlayer();
      if (!m || m === hookedPlayer || typeof m.onPlayingNotesInfo !== "function") return;
      hookedPlayer = m;
      wrap(m, "onPlaybackStatusChanged", (status) => {
        isPlaying = status === 0; // 0 is playing; paused and stopped are other numbers
        if (!isPlaying) $("now").hidden = true;
      });
      wrap(m, "onPlayingNotesInfo", (json) => {
        const sounding = (JSON.parse(json).fretboardInformation || []).filter((n) => n.active);
        // The notation and the tab staffs report the same notes: one name a pitch.
        const pitches = [...new Set(sounding.map((n) => n.pitch))].sort((a, b) => a - b);
        const key = T.parseKey(song?.tonality);
        beatNotes = pitches.map((p) => T.noteName(p, key));
      });
      // (seconds, x on the canvas, page, bar, beat, staff): mark once UG has drawn the line there.
      wrap(m, "onPlaybackPositionChanged", (_t, x, page, bar, beat) => {
        if (!isPlaying) return;
        const names = beatNotes;
        requestAnimationFrame(() => mark(x, `${page}.${bar}.${beat}`, names));
      });
      // A new layout (size, zoom, notation, part, another song) moves every note: start again.
      for (const name of ["onCanvasSizeChanged", "onScoreLoaded", "onPlayablePartsChanged", "onScoreLoadingStarted"])
        if (typeof m[name] === "function") wrap(m, name, clearMarks);
    } catch {}
  }

  // UG's notation canvas: the biggest one on the page.
  const playerCanvas = () => [...document.querySelectorAll("canvas")].sort((a, b) => b.width - a.width)[0] || null;

  // The red playback line near x: its x and its top on the canvas, in CSS pixels. Only a strip around x is read.
  const strip = document.createElement("canvas");
  function findLine(cv, x) {
    const k = cv.width / cv.getBoundingClientRect().width;
    const sx = Math.max(0, Math.round((x - 40) * k));
    const w = Math.min(Math.round(80 * k), cv.width - sx);
    const h = cv.height;
    if (w <= 0) return null;
    strip.width = w;
    strip.height = h;
    const c = strip.getContext("2d", { willReadFrequently: true });
    c.drawImage(cv, sx, 0, w, h, 0, 0, w, h);
    const d = c.getImageData(0, 0, w, h).data;
    let best = null;
    for (let px = 0; px < w; px++) {
      let top = -1;
      let bottom = -1;
      for (let y = 0; y < h; y++) {
        const i = (y * w + px) * 4;
        if (d[i + 3] > 200 && d[i] > 150 && d[i] - d[i + 1] > 80 && d[i] - d[i + 2] > 80) {
          if (top < 0) top = y;
          bottom = y;
        }
      }
      if (top >= 0 && bottom - top > 20 * k && (!best || bottom - top > best.h)) best = { x: (sx + px) / k, top: top / k, h: bottom - top };
    }
    return best;
  }

  // The marks live in the score's own box (the tall element the canvas sticks inside), so they scroll with the notes.
  const marks = new Map(); // "page.bar.beat" → the mark
  function scoreBox(cv) {
    let el = cv.parentElement;
    while (el && el.getBoundingClientRect().height <= cv.getBoundingClientRect().height + 1) el = el.parentElement;
    return el;
  }
  function placeLayer() {
    const cv = playerCanvas();
    const box = cv && scoreBox(cv);
    if (!box) return;
    const r = box.getBoundingClientRect();
    Object.assign($("marks").style, { left: `${r.left + scrollX}px`, top: `${r.top + scrollY}px`, width: `${r.width}px`, height: `${r.height}px` });
  }
  function clearMarks() {
    marks.clear();
    $("marks").replaceChildren();
  }

  function mark(x, id, names) {
    const cv = playerCanvas();
    const line = cv && findLine(cv, x);
    const box = line && scoreBox(cv);
    if (!box) return showBox(names);
    $("now").hidden = true;
    if (!names.length) return; // a rest
    placeLayer();
    const c = cv.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    let el = marks.get(id);
    if (!el) {
      el = document.createElement("div");
      el.className = "mark";
      marks.set(id, el);
      $("marks").append(el);
    }
    el.style.left = `${c.left - b.left + line.x}px`;
    el.style.top = `${c.top - b.top + line.top}px`;
    el.textContent = names.slice().reverse().join("\n"); // high notes on top, as on the staff
  }

  function showBox(names) {
    const box = $("now");
    box.hidden = false;
    box.classList.toggle("rest", !names.length); // a rest: the last notes stay, faded
    if (names.length) $("nowNotes").textContent = names.join("  ");
  }

  // ---------------------------------------------------------------- start

  let lastUrl = "";
  function refresh() {
    const s = readSong();
    if (!s) return;
    if (location.href !== lastUrl || !song || (song.needsChordsView && !s.needsChordsView)) {
      lastUrl = location.href;
      song = s;
      shift = 0;
    }
    shift = currentShift();
    analysis = render();
    $("readerBtn").hidden = !song.content;
    $("pill").textContent = analysis.shapes
      ? `Theory · ${analysis.sounding ? analysis.sounding.name : analysis.shapes.name}`
      : "Theory";
    badge(analysis);
  }

  function start() {
    if (!readSong()) return; // not a tab page
    document.head.append(badgeCss);
    document.body.append(host);
    setTheme(prefs.theme);
    document.documentElement.classList.toggle("mk-badges", prefs.badges);
    $("pill").onclick = toggle;
    $("readerBtn").onclick = () => setReader($("reader").hidden);
    $("scroll").onclick = () => setScrolling(!scrolling);
    $("slower").onclick = () => setSpeed(-1);
    $("faster").onclick = () => setSpeed(1);
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || $("reader").hidden) return;
      if ($("mcfg") && !$("mcfg").hidden) showCfg(false);
      else setReader(false);
    });
    if (prefs.open) toggle();
    refresh();
    // UG starts its player after the page loads, and starts it again on another tab page: look for it every 2 s.
    setInterval(() => { if (song?.player) hookPlayer(); }, 2000);
    let placing = 0;
    const follow = () => { if (marks.size && !placing) placing = requestAnimationFrame(() => { placing = 0; placeLayer(); }); };
    addEventListener("scroll", follow, { capture: true, passive: true });
    addEventListener("resize", follow);
    if (prefs.reader && song?.content) setReader(true);
    // UG draws the chords of the lines near the screen as you scroll, redraws the tab when you transpose or
    // simplify, and changes page without a reload.
    let t = 0;
    new MutationObserver(() => {
      clearTimeout(t);
      t = setTimeout(() => {
        if (location.href !== lastUrl) {
          song = null;
          $("now").hidden = true;
          clearMarks();
          if (!$("reader").hidden) setReader(false);
        }
        const before = shift;
        if (!song || song.needsChordsView || currentShift() !== before) refresh();
        else badge(analysis);
      }, 250);
    }).observe(document.body, { childList: true, subtree: true });
  }

  // UG fills its store while it loads: wait for it for up to 10 s.
  let tries = 0;
  const wait = setInterval(() => {
    if (readSong() || ++tries > 40) {
      clearInterval(wait);
      start();
    }
  }, 250);
})();
