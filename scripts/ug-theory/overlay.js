// attunr on a UG tab page: the key, capo and tuning, each chord's number in the key, the scales that fit, a reader
// view built from the tab's own data, autoscroll, and the names of the notes as UG's player plays an official or Pro tab.
// Runs in the page (MAIN world) so it can read UG's data store, after theory.js (built from musickit) has set
// window.MusickitTheory. Everything stays in this page: nothing is sent anywhere. Reader view's Liked songs asks the
// extension (store.js, then background.js) for the list on your UG My tabs page; store.js also keeps when you last opened each song.
//
// Source: musickit scripts/ug-theory/overlay.js. `npm run ug-theory` copies it into the attunr extension. It runs once
// a page: the first run sets window.__mkOverlay and any second copy stops.
(() => {
  const T = window.MusickitTheory;
  if (!T || window.__mkOverlay) return;
  window.__mkOverlay = true;

  const PREF = "mk-overlay";
  const prefs = (() => { try { return JSON.parse(localStorage.getItem(PREF)) || {}; } catch { return {}; } })();
  const savePrefs = () => { try { localStorage.setItem(PREF, JSON.stringify(prefs)); } catch {} };
  delete prefs.likedQ; // the Liked search was kept between openings; now it starts empty
  delete prefs.badges; // chord numbers are always shown; this was their on/off setting
  const DEFAULT_SIZE = 18;
  prefs.size ??= DEFAULT_SIZE;
  prefs.speed ??= 3;
  prefs.theme ??= "auto"; // "auto" follows the system; "light", "dark" or one of MORE_THEMES holds it
  prefs.twoRows ??= false; // Reader view: lyric lines two to a row
  delete prefs.inline; // the old setting, which folded chords into the lyrics
  prefs.bpm ??= 90; // the Metronome's tempo when the tab gives none
  prefs.pillMin ??= false; // the buttons at the page's corner folded to one round arrow
  prefs.barMin ??= false; // Reader view's toolbar folded to a slim strip
  prefs.bar ??= "left"; // Reader view's toolbar sits at the "top", "left" or "right"
  prefs.muted ??= false; // the Metronome keeps the beat on its dots but makes no sound
  prefs.recLoop ??= true; // the recorder plays a take round and round
  prefs.keys ??= {}; // the key you chose for a song, by UG tab id: the chord shapes' key as parseKey reads it ("A", "C#m", "D dorian")
  prefs.shapes ??= {}; // the shape you picked for a chord, in every song, by the chord's name: its frets, low E first ("x,3,2,0,1,0")

  const SIZES = [14, 16, 18, 20, 22, 25, 28, 32];
  const LEARN = "https://attunr.app/learn/";
  const SPEEDS = [6, 9, 13, 18, 25, 34, 46, 62, 84]; // px a second
  const BPM_MIN = T.METRO_MIN_BPM, BPM_MAX = T.METRO_MAX_BPM;
  const mod12 = (n) => ((n % 12) + 12) % 12;
  const moveKey = (k, by) => (mod12(by) ? { ...k, flat: false, pc: mod12(k.pc + by) } : k); // the key some semitones up, in the same scale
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

  // The tempo UG draws in its "Strumming pattern" section ("Whole song 74 bpm"). An official tab's store has no
  // strummings: UG fetches them for its Chords view and only draws them there. 0 when there's none on the page.
  function readPageBpm() {
    for (const h of document.querySelectorAll("h1, h2, h3, h4, h5, h6")) {
      if (!/strumming/i.test(h.textContent)) continue;
      let box = h.parentElement;
      for (let i = 0; box && i < 4; i++, box = box.parentElement) {
        const m = box.textContent.match(/(\d{2,3})\s*bpm/i);
        if (m) return Number(m[1]);
      }
    }
    return 0;
  }

  function readSong() {
    const d = window.UGAPP?.store?.page?.data;
    if (!d?.tab) return null;
    const official = d.tab.type === "Official";
    const player = official || d.tab.type === "Pro"; // drawn by UG's player, which reports the notes as it plays them
    const content = d.tab_view?.wiki_tab?.content ?? (official ? readSheet() : null);
    if (typeof content !== "string" && !player) return null;
    const meta = d.tab_view?.meta || {};
    const wiki = d.tab_view?.wiki_tab;
    return {
      id: String(d.tab.id),
      // UG's "Last update": the text's revision and its date (seconds). An official tab has no text of its own: the tab's.
      rev: String(wiki?.revision_id ?? d.tab.date_update ?? ""),
      updated: Number(wiki?.date || d.tab.date_update) || 0,
      title: `${d.tab.artist_name || ""} – ${d.tab.song_name || ""}`,
      name: d.tab.song_name || "",
      artist: d.tab.artist_name || "",
      tonality: meta.tonality || d.tab.tonality_name || "",
      capo: Number(meta.capo) || 0,
      tuning: meta.tuning || null,
      kind: String(d.tab.type || ""), // "Chords", "Ukulele Chords", "Bass Tabs": says which instrument's standard tuning to assume
      // the tempo of its strumming patterns, from the store or, for an official tab, from its Chords view
      bpm: (d.tab_view?.strummings || []).map((s) => Number(s?.bpm)).find((b) => b > 0) || readPageBpm(),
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

  // Icons from Lucide (https://lucide.dev, ISC licence), the set the app draws with (musickit src/components/Icon.tsx).
  const ICONS = {
    "book-open": '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
    "chevrons-down": '<path d="m7 6 5 5 5-5"/><path d="m7 13 5 5 5-5"/>',
    pause: '<rect x="14" y="3" width="5" height="18" rx="1"/><rect x="5" y="3" width="5" height="18" rx="1"/>',
    play: '<path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"/>',
    "volume-2": '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/>',
    "volume-x": '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/>',
    pencil: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
    "sticky-note": '<path d="M16 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8Z"/><path d="M15 3v4a2 2 0 0 0 2 2h4"/>',
    square: '<rect width="18" height="18" x="3" y="3" rx="2"/>',
    music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    heart: '<path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"/>',
    search: '<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
    "refresh-cw": '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',

    "external-link": '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    minus: '<path d="M5 12h14"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    monitor: '<rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    "a-arrow-down": '<path d="M3.5 13h6"/><path d="m2 16 4.5-9 4.5 9"/><path d="M18 7v9"/><path d="m14 12 4 4 4-4"/>',
    "a-arrow-up": '<path d="M3.5 13h6"/><path d="m2 16 4.5-9 4.5 9"/><path d="M18 16V7"/><path d="m14 11 4-4 4 4"/>',
    "rotate-ccw": '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    "panel-right": '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M15 3v18"/>',
    "chevron-left": '<path d="m15 18-6-6 6-6"/>',
    "chevron-right": '<path d="m9 18 6-6-6-6"/>',
    "chevron-up": '<path d="m18 15-6-6-6 6"/>',
    "chevron-down": '<path d="m6 9 6 6 6-6"/>',
    "panel-top": '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/>',
    "panel-left": '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>',
    mic: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/>',
    download: '<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/>',
    "trash-2": '<path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    metronome: '<path d="M12 11.4V9.1"/><path d="m12 17 6.59-6.59"/><path d="m15.05 5.7-.218-.691a3 3 0 0 0-5.663 0L4.418 19.695A1 1 0 0 0 5.37 21h13.253a1 1 0 0 0 .951-1.31L18.45 16.2"/><circle cx="20" cy="9" r="2"/>',
    palette: '<path d="M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z"/><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    settings: '<path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/><circle cx="12" cy="12" r="3"/>',
  };
  const icon = (name, size = 16) =>
    `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

  const host = document.createElement("div");
  host.id = "mk-overlay";
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `
  <style>
    :host { all: initial; }
    /* Colours for the panel, the Playing box and the reader. Theme (prefs.theme) sets data-theme on the host:
       none follows the system, "light", "dark" or a More themes id holds it. */
    /* The app's theme tokens (musickit src/app/themes.css, the default style): slate is the neutral, sky the accent,
       emerald a chord in the key and rose one with a note outside it. Light is the same scales read the other way. */
    :host { --bg: oklch(98.4% 0.003 247.858); --ink: oklch(27.9% 0.041 260.031); --head: oklch(20.8% 0.042 265.755);
      --soft: oklch(55.4% 0.046 257.417); --line: oklch(92.9% 0.013 255.508); --row: oklch(96.8% 0.007 247.896);
      --chord: oklch(50% 0.134 242.749); --hi: oklch(50% 0.134 242.749); --rn: oklch(50.8% 0.118 165.612); --out: oklch(58.6% 0.253 17.585);
      --link: oklch(50% 0.134 242.749); --tool: #fff; --notes: oklch(44.6% 0.043 257.281);
      --btn: #fff; --btn-line: oklch(86.9% 0.022 252.894); --btn-hover: oklch(96.8% 0.007 247.896); --on: oklch(50% 0.134 242.749);
      --warn: oklch(55.4% 0.135 66.442);
      --sky: oklch(68.5% 0.169 237.323); --ring: oklch(74.6% 0.16 232.661); } /* the accent: a pressed button's tint, the focus ring */
    @media (prefers-color-scheme: dark) {
      :host(:not([data-theme="light"])) { --bg: oklch(12.9% 0.042 264.695); --ink: oklch(92.9% 0.013 255.508); --head: oklch(98.4% 0.003 247.858);
        --soft: oklch(75.4% 0.04 256.788); --line: oklch(31.4% 0.041 260.031); --row: oklch(27.9% 0.041 260.031);
        --chord: oklch(82.8% 0.111 230.318); --hi: oklch(82.8% 0.111 230.318); --rn: oklch(84.5% 0.143 164.978); --out: oklch(81% 0.117 11.638);
        --link: oklch(74.6% 0.16 232.661); --tool: oklch(20.8% 0.042 265.755); --notes: oklch(86.9% 0.022 252.894);
        --btn: oklch(20.8% 0.042 265.755); --btn-line: oklch(43.2% 0.044 257.287 / .8); --btn-hover: oklch(27.9% 0.041 260.031); --on: oklch(95.1% 0.026 236.824);
        --warn: oklch(90.5% 0.182 98.111); }
    }
    :host([data-theme="dark"]) { --bg: oklch(12.9% 0.042 264.695); --ink: oklch(92.9% 0.013 255.508); --head: oklch(98.4% 0.003 247.858);
      --soft: oklch(75.4% 0.04 256.788); --line: oklch(31.4% 0.041 260.031); --row: oklch(27.9% 0.041 260.031);
      --chord: oklch(82.8% 0.111 230.318); --hi: oklch(82.8% 0.111 230.318); --rn: oklch(84.5% 0.143 164.978); --out: oklch(81% 0.117 11.638);
      --link: oklch(74.6% 0.16 232.661); --tool: oklch(20.8% 0.042 265.755); --notes: oklch(86.9% 0.022 252.894);
      --btn: oklch(20.8% 0.042 265.755); --btn-line: oklch(43.2% 0.044 257.287 / .8); --btn-hover: oklch(27.9% 0.041 260.031); --on: oklch(95.1% 0.026 236.824);
        --warn: oklch(90.5% 0.182 98.111); }
    /* The app's chrome on a control (src/app/decor.css .metal-btn): a light top edge and a faint sheen down its face. */
    :host { --chrome-hi: color-mix(in oklab, white 80%, oklch(90.1% 0.058 230.902)); --chrome-lo: color-mix(in oklab, oklch(12.9% 0.042 264.695) 70%, oklch(39.1% 0.09 240.876)); }
    /* More themes: four of the app's music styles (src/app/themes.css). Each gives the stops of its own scales (--n neutral
       for slate, --a accent for sky, --g for emerald, --r for rose, --y for amber), and the block after them reads every
       theme the way the dark theme reads the default palette. Sandstorm is the app's "surf" style: its scales run the other
       way (950 the lightest), so the same reading makes it a light theme. Metal and Jazz keep the default emerald and rose. */
    :host([data-theme="sandstorm"]) { --n50: oklch(15% 0.05 190); --n200: oklch(28% 0.049 168.4); --n300: oklch(34% 0.049 157.6); --n400: oklch(38% 0.048 146.8);
      --n700: oklch(78% 0.046 114.4); --n800: oklch(90% 0.04 103.6); --n900: oklch(97.6% 0.03 92.8); --n950: oklch(99.3% 0.022 82);
      --a100: oklch(39.1% 0.095 35); --a300: oklch(44.3% 0.116 35); --a400: oklch(50% 0.141 35); --a500: oklch(58.8% 0.166 35);
      --g300: oklch(43.2% 0.095 166.913); --r300: oklch(45.5% 0.188 13.697); --y300: oklch(47.3% 0.137 46.201);
      --chrome-hi: white; --chrome-lo: oklch(48% 0.047 125.2); }
    :host([data-theme="metal"]) { --n50: oklch(98.4% 0 0); --n200: oklch(92.9% 0 0); --n300: oklch(86.9% 0 0); --n400: oklch(75.4% 0 0);
      --n700: oklch(43.2% 0 0); --n800: oklch(31.4% 0 0); --n900: oklch(20.8% 0 0); --n950: oklch(12.9% 0 0);
      --a100: oklch(95.1% 0.035 25); --a300: oklch(82.8% 0.15 25); --a400: oklch(74.6% 0.216 25); --a500: oklch(68.5% 0.228 25);
      --g300: oklch(84.5% 0.143 164.978); --r300: oklch(81% 0.117 11.638); --y300: oklch(87.9% 0.169 91.605);
      --chrome-hi: color-mix(in oklab, white 80%, oklch(90.1% 0.078 25)); --chrome-lo: color-mix(in oklab, oklch(12.9% 0 0) 70%, oklch(39.1% 0.121 25)); }
    :host([data-theme="funk"]) { --n50: oklch(97% 0.017 305); --n200: oklch(90% 0.035 305); --n300: oklch(84% 0.045 305); --n400: oklch(78% 0.054 305);
      --n700: oklch(43% 0.082 305); --n800: oklch(30.5% 0.091 305); --n900: oklch(19.5% 0.101 305); --n950: oklch(12.5% 0.11 305);
      --a100: oklch(94.8% 0.028 342.258); --a300: oklch(82.3% 0.12 346.018); --a400: oklch(71.8% 0.202 349.761); --a500: oklch(65.6% 0.241 354.308);
      --g300: oklch(89.7% 0.196 126.665); --r300: oklch(83.7% 0.128 66.29); --y300: oklch(90.5% 0.182 98.111);
      --chrome-hi: color-mix(in oklab, white 80%, oklch(89.9% 0.061 343.231)); --chrome-lo: color-mix(in oklab, oklch(12.5% 0.11 305) 70%, oklch(40.8% 0.153 2.432)); }
    :host([data-theme="jazz"]) { --n50: oklch(98.4% 0.035 85); --n200: oklch(92.9% 0.038 120.4); --n300: oklch(86.9% 0.04 138.1); --n400: oklch(75.4% 0.041 155.8);
      --n700: oklch(43.2% 0.045 208.9); --n800: oklch(31.4% 0.047 226.6); --n900: oklch(20.8% 0.049 244.3); --n950: oklch(12.9% 0.05 262);
      --a100: oklch(95.1% 0.018 85); --a300: oklch(82.8% 0.075 85); --a400: oklch(74.6% 0.109 85); --a500: oklch(68.5% 0.115 85);
      --g300: oklch(84.5% 0.143 164.978); --r300: oklch(81% 0.117 11.638); --y300: oklch(87.9% 0.169 91.605);
      --chrome-hi: color-mix(in oklab, white 80%, oklch(90.1% 0.039 85)); --chrome-lo: color-mix(in oklab, oklch(12.9% 0.05 262) 70%, oklch(39.1% 0.061 85)); }
    :host([data-theme="sandstorm"]), :host([data-theme="metal"]), :host([data-theme="funk"]), :host([data-theme="jazz"]) {
      --bg: var(--n950); --ink: var(--n200); --head: var(--n50); --soft: var(--n400); --line: var(--n800); --row: color-mix(in oklab, var(--n800), var(--n900));
      --chord: var(--a300); --hi: var(--a300); --rn: var(--g300); --out: var(--r300); --link: var(--a400); --tool: var(--n900); --notes: var(--n300);
      --btn: var(--n900); --btn-line: color-mix(in oklab, var(--n700) 80%, transparent); --btn-hover: color-mix(in oklab, var(--n800), var(--n900)); --on: var(--a100);
      --warn: var(--y300); --sky: var(--a500); --ring: var(--a400); }
    /* The page's bar (Reader view, Autoscroll, Theory) is the app's button in the theme: --b-hi is the app's white, dark in Sandstorm. */
    :host([data-theme="sandstorm"]) .bar, :host([data-theme="metal"]) .bar, :host([data-theme="funk"]) .bar, :host([data-theme="jazz"]) .bar {
      --b-bg: var(--n900); --b-hover: color-mix(in oklab, var(--n800), var(--n900)); --b-line: color-mix(in oklab, var(--n700) 80%, transparent);
      --b-ink: var(--n200); --b-soft: var(--n400); --b-hi: var(--n50); --b-on: var(--a100); --b-ic: var(--a300); }
    .chrome { background-image: linear-gradient(180deg, color-mix(in oklab, var(--chrome-hi) 10%, transparent), transparent 55%, color-mix(in oklab, var(--chrome-lo) 18%, transparent));
      box-shadow: inset 0 1px 0 color-mix(in oklab, var(--chrome-hi) 16%, transparent), inset 0 -1px 0 color-mix(in oklab, var(--chrome-lo) 30%, transparent), 0 1px 2px rgb(0 0 0 / .18); }
    .ic { flex: none; display: block; }
    * { box-sizing: border-box; }
    /* bottom: clear of the strip UG's player draws along the foot of the page (its sections and the time) */
    .wrap { position: fixed; z-index: 2147483000; right: 16px; bottom: 44px; left: 16px; pointer-events: none;
      font: 13px/1.45 system-ui, -apple-system, sans-serif; color: var(--ink); display: flex; flex-direction: column; align-items: flex-end; gap: 8px; }
    .wrap > * { pointer-events: auto; }
    kbd { margin-left: 2px; padding: 1px 5px; border: 1px solid currentColor; border-radius: 5px; opacity: .6;
      font: 600 10px/1.3 system-ui, sans-serif; }
    .scrolling .lnote { cursor: default; }
    .picking .sheet [data-row] { cursor: pointer; border-radius: 4px; }
    .picking .sheet [data-row]:hover { background: var(--row); }
    .bar { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 6px; }
    /* The bar is the app's own button (src/components/ui Button): slate-900 with a slate-700 edge and the chrome, sky when on. */
    .bar { --b-bg: oklch(20.8% 0.042 265.755); --b-hover: oklch(27.9% 0.041 260.031); --b-line: oklch(43.2% 0.044 257.287 / .8);
      --b-ink: oklch(92.9% 0.013 255.508); --b-soft: oklch(75.4% 0.04 256.788); --b-hi: #fff; --b-on: oklch(95.1% 0.026 236.824); --b-ic: oklch(82.8% 0.111 230.318); }
    .bar .fold { display: inline-grid; place-items: center; width: 34px; height: 34px; padding: 0; border-radius: 50%; border: 1px solid var(--b-line);
      background-color: var(--b-bg); color: var(--b-soft); cursor: pointer; box-shadow: 0 4px 16px rgb(0 0 0 / .3); transition: background-color .15s, color .15s; }
    .bar .fold:hover { background-color: var(--b-hover); color: var(--b-hi); }
    .bar .fold svg { display: block; }
    .bar[data-min="true"] > :not(.fold) { display: none !important; }
    .group { display: flex; align-items: center; gap: 2px; padding-right: 2px; background: var(--b-bg); border: 1px solid var(--b-line); border-radius: 10px;
      box-shadow: 0 4px 16px rgb(0 0 0 / .3); }
    .pill, .step { display: inline-flex; align-items: center; gap: 6px; border: 1px solid var(--b-line); border-radius: 10px; padding: 0 12px; height: 34px;
      background-color: var(--b-bg); color: var(--b-ink); font: 600 13px/1 system-ui, -apple-system, sans-serif; cursor: pointer;
      transition: background-color .15s, border-color .15s, color .15s, transform .15s; }
    .pill { box-shadow: 0 4px 16px rgb(0 0 0 / .3); }
    .pill:hover, .step:hover { background-color: var(--b-hover); color: var(--b-hi); }
    .pill:active, .step:active { transform: scale(.96); }
    .group .pill { border: 0; box-shadow: none; }
    .pill[aria-pressed="true"] { background-color: color-mix(in oklab, var(--sky) 22%, var(--b-bg));
      border-color: color-mix(in oklab, var(--sky) 60%, transparent); color: var(--b-on); }
    .pill .ic { color: var(--b-soft); }
    .pill[aria-pressed="true"] .ic { color: var(--b-ic); }
    .step { border: 0; padding: 0; width: 28px; height: 28px; justify-content: center; }
    .speed { color: var(--b-soft); font: 600 12px/1 system-ui, sans-serif; padding: 0 2px; font-variant-numeric: tabular-nums; }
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
    button:focus-visible, a:focus-visible, input:focus-visible, td.sym span:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; }
    .panel { width: min(380px, calc(100vw - 32px)); max-height: min(70vh, 640px); overflow: auto; background: var(--tool); border: 1px solid var(--line);
      border-radius: 12px; padding: 14px 16px; box-shadow: 0 10px 40px rgb(0 0 0 / .4); }
    h2 { font: 650 15px/1.3 system-ui, sans-serif; margin: 0 0 2px; color: var(--head); }
    h3 { font: 600 11px/1.3 system-ui, sans-serif; text-transform: uppercase; letter-spacing: .08em; color: var(--soft); margin: 14px 0 6px; }
    p { margin: 0 0 6px; }
    .muted { color: var(--soft); }
    .key { font-size: 15px; color: var(--head); }
    .key b { color: var(--hi); }
    /* Where a value comes from: the tab, a guess, or your choice. */
    .src { display: inline-block; margin-left: 6px; padding: 0 5px; border: 1px solid var(--line); border-radius: 4px; color: var(--soft);
      font: 600 10px/1.5 system-ui, sans-serif; text-transform: uppercase; letter-spacing: .06em; vertical-align: 2px; white-space: nowrap; }
    .src.guess, .src.mine { border-color: color-mix(in oklab, var(--warn) 60%, transparent); color: var(--warn); }
    .kcount { display: flex; flex-wrap: wrap; align-items: center; gap: 0 5px; }
    .kcount button { display: grid; place-items: center; width: 28px; height: 28px; padding: 0; border: 0; border-radius: 6px; background: none; color: var(--soft); cursor: pointer; }
    .kcount button:hover { color: var(--ink); background: var(--btn-hover); }
    .kpick { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; margin: 4px 0 8px; }
    .kpick select, .kpick button { height: 28px; border: 1px solid var(--btn-line); border-radius: 6px; background: var(--btn); color: var(--ink);
      font: 13px system-ui, sans-serif; padding: 0 6px; cursor: pointer; }
    .kpick #keyScale { flex: 1 1 120px; min-width: 0; max-width: 190px; }
    .kpick button:hover { background: var(--btn-hover); }
    .kpick button[aria-pressed="true"] { border-color: color-mix(in oklab, var(--sky) 60%, transparent); background: color-mix(in oklab, var(--sky) 15%, var(--btn)); color: var(--on); }
    .kpick .fit { flex-basis: 100%; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
    .kpick .fit button { height: 24px; font-size: 12px; }
    .kpick p { flex-basis: 100%; margin: 0; }
    table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
    td { padding: 5px 6px 5px 0; border-top: 1px solid var(--row); vertical-align: top; }
    td.sym { font: 700 13px ui-monospace, Menlo, monospace; color: var(--hi); white-space: nowrap; }
    /* A chord in the panel's table: point at it for the chord popover, click it to play it, as in the reader. */
    td.sym span { cursor: pointer; padding: 2px 4px; margin: -2px -4px; border-radius: 4px; }
    td.sym span.on { background: color-mix(in oklab, var(--chord) 14%, transparent); }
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
    span.seg button { display: inline-grid; place-items: center; border: 0; border-left: 1px solid var(--line); border-radius: 0; background: var(--btn);
      color: var(--soft); height: 30px; min-width: 0; padding: 0 9px; cursor: pointer; }
    span.seg button:hover { color: var(--ink); }
    span.seg button:first-child { border-left: 0; }
    span.seg button[aria-pressed="true"], span.seg button[data-on="true"] { background: color-mix(in oklab, var(--sky) 18%, var(--btn)); color: var(--on); }
    /* More themes: the palette button at the end of the Theme buttons, and its menu of the app's music styles under it. */
    .tm-wrap { display: inline-flex; }
    .tmenu { position: fixed; z-index: 2147483200; min-width: 180px; box-sizing: border-box; display: grid; gap: 2px; padding: 6px;
      background: var(--tool); color: var(--ink); border: 1px solid var(--line); border-radius: 12px; box-shadow: 0 8px 28px rgb(0 0 0 / .25);
      font: 13px/1.4 system-ui, -apple-system, sans-serif; }
    .tmenu button { display: flex; align-items: center; gap: 10px; height: 34px; padding: 0 10px; border: 0; border-radius: 8px; background: none;
      color: var(--ink); font: 600 13px/1 system-ui, -apple-system, sans-serif; text-align: left; cursor: pointer; }
    .tmenu button:hover { background: var(--btn-hover); }
    .tmenu button[aria-pressed="true"] { background: color-mix(in oklab, var(--sky) 18%, var(--tool)); color: var(--on); }
    .tmenu button .ic { margin-left: auto; visibility: hidden; }
    .tmenu button[aria-pressed="true"] .ic { visibility: visible; }
    .tmenu .sw { flex: none; width: 18px; height: 18px; border-radius: 50%; background: linear-gradient(135deg, var(--sw-bg) 50%, var(--sw-a) 50%);
      box-shadow: inset 0 0 0 1px rgb(128 128 128 / .45); }
    .x { border: 0; background: none; color: var(--soft); cursor: pointer; padding: 2px; border-radius: 6px; }
    .x:hover { color: var(--ink); background: var(--row); }

    /* Reader view: the tab drawn again from UG's data, big and calm. */
    .reader, .sheet { outline: none; } /* scrollers Chrome makes focusable: no ring when clicked */
    .reader { position: fixed; inset: 0; z-index: 2147482000; overflow: auto; background: var(--bg); color: var(--ink);
      font: 15px/1.5 system-ui, -apple-system, sans-serif; overscroll-behavior: contain; }
    .tools { position: sticky; top: 0; z-index: 1; background: var(--tool); border-bottom: 1px solid var(--line); padding: 10px 16px; }
    /* The toolbar: the song and its key on the left, Theme and close in the corner, the song's controls in a row under them. */
    .tools-in { max-width: 1100px; margin: 0 auto; display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 10px 16px; }
    .title { min-width: 0; }
    .corner { display: flex; align-items: center; gap: 10px; }
    .ctls { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: stretch; gap: 14px 8px; padding-top: 4px; }
    /* attunr's wordmark with its seven dots, one per scale degree (musickit src/components/Wordmark.tsx): small, above the song.
       Not .mark: that's the chord labels over UG's tab, absolutely placed. */
    .title .brand { display: inline-flex; align-items: center; gap: .3em; margin-bottom: 4px; font: 600 13px/1 system-ui, sans-serif; letter-spacing: -0.025em; color: var(--soft); text-decoration: none; }
    .title .brand:hover { color: var(--ink); }
    .title .brand i { display: flex; gap: .12em; margin-top: .12em; }
    .title .brand i b { width: .3em; height: .3em; border-radius: 50%; }
    .title h1 { font: 650 17px/1.3 system-ui, sans-serif; margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .title p { margin: 0; color: var(--soft); font-size: 13px; }
    .title b { color: var(--ink); font-weight: 600; }
    /* On a narrow screen the toolbar on top would fill it: the tuning shows under the song's name. */
    @media (max-width: 700px) { .reader[data-bar="top"] .title p:has(.tuneBtn) { display: none; } }
    .capoLine { max-width: 980px; margin: 0 auto; padding: 16px 16px 0 44px; box-sizing: border-box; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; color: var(--soft); font-size: 15px; }
    .capoLine:empty { display: none; }
    .capoLine b { color: var(--ink); font-weight: 600; }
    .capoLine button { border: 1px solid var(--btn-line); background-color: var(--btn); color: var(--ink); border-radius: 6px;
      height: 26px; padding: 0 9px; font: 600 12px/1 system-ui, sans-serif; cursor: pointer; }
    .capoLine button:hover { background-color: var(--btn-hover); }
    .keyWarn button { margin-left: 10px; vertical-align: middle; border: 1px solid var(--btn-line); background-color: var(--btn); color: var(--ink); border-radius: 6px;
      height: 24px; padding: 0 9px; font: 600 12px/1 system-ui, sans-serif; cursor: pointer; }
    .keyWarn button:hover { background-color: var(--btn-hover); }
    .tflag { position: relative; margin-left: 8px; vertical-align: middle; display: inline-grid; place-items: center; width: 20px; height: 20px; border-radius: 5px;
      font: 700 12px/1 system-ui, sans-serif; color: #3b2f00; background: #facc15; border: 1px solid #ca8a04; cursor: help; }
    /* At the top of the song when the tab's key is likely wrong: the same yellow as the flag beside the key. */
    .keyWarn { max-width: 980px; margin: 0 auto; padding: 14px 16px 0 44px; box-sizing: border-box; display: flex; flex-wrap: wrap; gap: 8px; }
    .keyWarn span { display: inline-block; padding: 7px 11px; border-radius: 8px; font-size: 14px; color: var(--ink);
      background: color-mix(in oklab, #facc15 14%, transparent); border: 1px solid color-mix(in oklab, #facc15 55%, transparent); }
    .ctl { display: flex; align-items: center; gap: 4px; color: var(--soft); font-size: 13px; }
    .ctl button, .close, .lkb { display: inline-grid; grid-auto-flow: column; place-items: center; gap: 5px; border: 1px solid var(--btn-line);
      background-color: var(--btn); color: var(--ink); border-radius: 8px; min-width: 32px; height: 32px; padding: 0 8px;
      font: 600 13px/1 system-ui, sans-serif; cursor: pointer; transition: background-color .15s, transform .15s; }
    .ctl button:hover, .close:hover, .lkb:hover { background-color: var(--btn-hover); }
    .ctl button:active, .close:active, .lkb:active { transform: scale(.96); }
    .ctl button[aria-pressed="true"] { border-color: color-mix(in oklab, var(--sky) 60%, transparent); background-color: color-mix(in oklab, var(--sky) 15%, var(--btn)); color: var(--on); }
    .ctl .lbl { display: inline-flex; align-items: center; gap: 5px; }
    /* The toolbar's sections: each a rounded box with its name set in the top border, so the name takes no room in the row. */
    /* Each section has its own colour (Tailwind 500s, as in the app), mixed toward the text colour so it reads in light and dark:
       on the name and its icon, and a tint in the border, so the panel isn't one flat grey. */
    .grp { --acc: oklch(70.4% 0.04 256.788); position: relative; gap: 6px; border: 1px solid color-mix(in oklab, var(--acc) 38%, var(--line)); border-radius: 12px; padding: 7px 8px 5px;
      background: color-mix(in oklab, var(--acc) 4%, transparent); }
    .g-view { --acc: oklch(58.5% 0.233 277.117); display: flex; align-items: center; gap: 8px; } /* indigo */
    .g-tp { --acc: oklch(68.5% 0.169 237.323); }    /* sky */
    .g-tune { --acc: oklch(69.6% 0.17 162.48); }    /* emerald */
    .g-notes { --acc: oklch(76.9% 0.188 70.08); }   /* amber */
    .g-text { --acc: oklch(60.6% 0.25 292.717); }   /* violet */
    .g-metro { --acc: oklch(64.5% 0.246 16.439); }  /* rose */
    .g-rec { --acc: oklch(63.7% 0.237 25.331); }    /* red */
    .glbl { position: absolute; top: 0; left: 9px; transform: translateY(-50%); display: inline-flex; align-items: center; gap: 4px;
      padding: 0 5px; background: var(--tool); color: color-mix(in oklab, var(--acc) 70%, var(--ink)); font-weight: 600; font-size: 11px; line-height: 1; white-space: nowrap; }
    .grp .chk { display: inline-flex; align-items: center; gap: 6px; margin: 0 4px 0 6px; cursor: pointer; }
    /* A warning for the section, set in its bottom border the way the name sits in the top one. */
    .grp .hint { position: absolute; bottom: 0; left: 9px; transform: translateY(50%); padding: 0 5px;
      background: var(--tool); color: var(--warn); font-weight: 600; font-size: 11px; line-height: 1; white-space: nowrap; }
    .grp:has(> .hint:not([hidden])) { padding-bottom: 8px; }
    .ctl output .bpmIn { width: 56px; height: 26px; border: 1px solid var(--btn-line); border-radius: 6px; background: var(--bg); color: var(--ink);
      font: 600 13px/1 system-ui, sans-serif; text-align: center; font-variant-numeric: tabular-nums; }
    .ctl output#bpm { cursor: text; }
    .ctl output { min-width: 26px; white-space: nowrap; text-align: center; color: var(--ink); font-variant-numeric: tabular-nums; }
    .close { width: 32px; padding: 0; color: var(--soft); }
    /* Toolbar position: "left" and "right" turn the toolbar into a side panel that stays put while the song scrolls. */
    .reader[data-bar="left"], .reader[data-bar="right"] { display: grid; grid-template-columns: minmax(0, 1fr) 320px; align-items: start; }
    .reader[data-bar="left"] { grid-template-columns: 320px minmax(0, 1fr); }
    .reader[data-bar="left"] > .tools, .reader[data-bar="right"] > .tools { grid-row: 1; position: sticky; top: 0; height: 100vh; overflow-y: auto;
      box-sizing: border-box; border-bottom: 0; }
    .reader[data-bar="left"] > .tools { grid-column: 1; border-right: 1px solid var(--line); }
    .reader[data-bar="right"] > .tools { grid-column: 2; border-left: 1px solid var(--line); }
    .reader[data-bar="left"] > :not(.tools) { grid-column: 2; width: 100%; box-sizing: border-box; }
    .reader[data-bar="right"] > :not(.tools) { grid-column: 1; width: 100%; box-sizing: border-box; }
    .reader[data-bar="left"] .tools-in, .reader[data-bar="right"] .tools-in { grid-template-columns: minmax(0, 1fr); gap: 10px; }

    .reader[data-bar="left"] .ctls, .reader[data-bar="right"] .ctls { gap: 14px; }
    .reader[data-bar="left"] .ctl output, .reader[data-bar="right"] .ctl output { min-width: 0; padding: 0 4px; }
    .reader[data-bar="left"] .ctls, .reader[data-bar="right"] .ctls { flex-direction: column; align-items: stretch; gap: 16px; padding-top: 10px; }
    /* In the side panel the corner wraps: Theme, the toolbar's position and its fold arrow in a row, Liked songs under them, full width. */
    .reader[data-bar="left"] .corner, .reader[data-bar="right"] .corner { flex-wrap: wrap; gap: 8px; }
    .reader[data-bar="left"] .corner .lkb, .reader[data-bar="right"] .corner .lkb { order: 9; flex: 1 1 100%; display: inline-flex; justify-content: center; }
    .reader[data-bar="left"] .corner .g-view + .seg, .reader[data-bar="right"] .corner .g-view + .seg { margin-left: auto; }
    /* Narrower buttons there, so the View group (with More themes) and the fold arrow still share a row in the 320px panel. */
    .reader[data-bar="left"] .corner span.seg button, .reader[data-bar="right"] .corner span.seg button { padding: 0 7px; }
    .reader[data-bar="left"] .ctls, .reader[data-bar="right"] .ctls { gap: 14px; }
    .reader[data-bar="left"] .ctl output, .reader[data-bar="right"] .ctl output { min-width: 0; padding: 0 4px; }
    .ctl.grp { flex-wrap: wrap; }
    /* Close sits in the opposite corner of the screen to the toolbar (top right when the toolbar is on top or left). */
    #rClose { position: fixed; z-index: 3; top: 10px; right: 22px; background-color: var(--tool); }
    .reader[data-bar="right"] #rClose { right: auto; left: 12px; }
    .reader[data-bar="top"] .tools-in { padding-right: 44px; }
    .seg button svg { display: block; }
    /* Folded: a slim strip with the arrow that opens it. */
    .reader[data-min="true"] .ctls, .reader[data-min="true"] .nerr, .reader[data-min="true"] .corner > :not(:has(#barMin), #rClose) { display: none; }
    .reader[data-min="true"][data-bar="left"] .title, .reader[data-min="true"][data-bar="right"] .title { display: none; }
    .reader[data-min="true"][data-bar="left"] { grid-template-columns: 52px minmax(0, 1fr); }
    .reader[data-min="true"][data-bar="right"] { grid-template-columns: minmax(0, 1fr) 52px; }
    .reader[data-min="true"][data-bar="left"] > .tools, .reader[data-min="true"][data-bar="right"] > .tools { padding: 10px 8px; }
    .reader[data-min="true"] .tools-in { gap: 0; }
    .reader[data-min="true"][data-bar="top"] .tools-in { grid-template-columns: minmax(0, 1fr) auto; }
    /* Tuner popover: attunr's tuner meter (the note heard, a needle on a cents scale, the strings to tap) beside the toolbar button. */
    .tpop { position: fixed; z-index: 2147483200; width: 300px; max-width: calc(100vw - 16px); box-sizing: border-box; padding: 12px 14px 14px;
      background: var(--tool); color: var(--ink); border: 1px solid var(--line); border-radius: 14px; box-shadow: 0 10px 30px rgb(0 0 0 / .35);
      font: 13px/1.4 system-ui, -apple-system, sans-serif; display: flex; flex-direction: column; align-items: center; gap: 8px; }
    .tpop .tsel #tTun { flex-grow: 1.9; } /* room for "This song: C standard" */
    .tpop { max-height: calc(100vh - 16px); overflow-y: auto; }
    .tpop[hidden] { display: none; }
    .tpop .th { align-self: stretch; display: flex; align-items: center; justify-content: space-between; font-weight: 650; font-size: 14px; }
    .tpop .th button { border: 0; background: none; color: var(--soft); cursor: pointer; padding: 2px; border-radius: 6px; display: grid; }
    .tpop .th button:hover { color: var(--ink); background: var(--btn-hover); }
    .tpop .tsel { align-self: stretch; display: flex; gap: 6px; }
    .tpop .tsel select { flex: 1; min-width: 0; height: 30px; border: 1px solid var(--btn-line); border-radius: 8px; background: var(--btn); color: var(--ink);
      font: 13px system-ui, sans-serif; padding: 0 6px; }
    .tpop .tnote { height: 64px; display: flex; flex-direction: column; align-items: center; justify-content: center; font-variant-numeric: tabular-nums; }
    .tpop .tnote b { font: 300 54px/1 system-ui, sans-serif; transition: color .2s; }
    .tpop .tnote sub { font-size: 16px; color: var(--soft); vertical-align: baseline; margin-left: 2px; }
    .tpop .tnote .idle { font-size: 15px; color: var(--soft); }
    .tpop svg.tm { width: 100%; }
    .tpop .tsc { align-self: stretch; display: grid; grid-template-columns: repeat(5, 1fr); font-size: 10px; color: var(--soft); font-variant-numeric: tabular-nums; }
    .tpop .tsc span:nth-child(n+2):nth-child(-n+4) { text-align: center; }
    .tpop .tsc span:last-child { text-align: right; }
    .tpop .tinfo { height: 18px; margin: 0; font-size: 12px; color: var(--soft); font-variant-numeric: tabular-nums; text-align: center; }
    .tpop .tstr { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; }
    .tpop .tstr button { width: 38px; height: 38px; border-radius: 50%; border: 1px solid var(--btn-line); background: var(--btn); color: var(--ink);
      font: 600 14px/1 system-ui, sans-serif; cursor: pointer; display: grid; place-items: center; transition: border-color .15s, background-color .15s; }
    .tpop .tstr button small { font-size: 9px; font-weight: 400; color: var(--soft); }
    .tpop .tstr button:hover { border-color: var(--soft); }
    .tpop .tstr button.near { border-color: var(--sky); }
    .tpop .tstr button.near.ok { border-color: oklch(76.5% 0.177 163.223); background: color-mix(in oklab, oklch(76.5% 0.177 163.223) 16%, var(--btn)); }
    .tpop .tgo { min-width: 160px; height: 34px; border-radius: 999px; border: 1px solid oklch(76.5% 0.177 163.223 / .7); cursor: pointer;
      background: color-mix(in oklab, oklch(76.5% 0.177 163.223) 15%, var(--btn)); color: var(--ink); font: 600 13px/1 system-ui, sans-serif; }
    .tpop .tgo[aria-pressed="true"] { border-color: oklch(71.2% 0.194 13.428 / .7); background: color-mix(in oklab, oklch(71.2% 0.194 13.428) 15%, var(--btn)); }
    .tpop .terr { margin: 0; color: var(--out); font-size: 12px; text-align: center; }
    .tpop .terr.note { color: var(--ink); }
    /* Under the meter: what happens to the sound and to Chrome's microphone permission. */
    .tpop .tmic { align-self: stretch; margin: 0; padding-top: 8px; border-top: 1px solid var(--line); color: var(--soft); font-size: 12px; line-height: 1.4; }
    /* The recorder's popover, in the tuner's frame. */
    .ctl button.recOn { border-color: var(--out); color: var(--out); font-variant-numeric: tabular-nums; }
    /* Takes: a modal dialog. Recording itself happens from the toolbar, with the song in sight. */
    .rpop { width: 520px; max-width: calc(100vw - 32px); max-height: calc(100vh - 32px); box-sizing: border-box; padding: 0; overflow-y: auto; background: var(--tool); color: var(--ink);
      border: 1px solid var(--line); border-radius: 16px; box-shadow: 0 20px 60px rgb(0 0 0 / .5); font: 14px/1.4 system-ui, -apple-system, sans-serif; }
    .rpop::backdrop { background: rgb(0 0 0 / .5); }
    .rpop > div { display: grid; gap: 14px; padding: 18px 20px 20px; }
    .rpop .th { display: flex; align-items: center; justify-content: space-between; }
    .rpop h2 { margin: 0; font: 650 17px/1.3 system-ui, sans-serif; }
    .rpop p { margin: 0; color: var(--soft); font-size: 13px; }
    .rpop p.terr { color: var(--out); }
    .rpop a { color: var(--link); }
    .rpop .thb { display: flex; gap: 4px; }
    .rpop .thb button { display: grid; place-items: center; width: 32px; height: 32px; padding: 0; border: 0; border-radius: 8px; background: none; color: var(--soft); cursor: pointer; }
    .rpop .thb button:hover { color: var(--ink); background: var(--btn-hover); }
    .rpop .thb button[aria-expanded="true"] { color: var(--sky); }
    .rpop dl { margin: 0; padding: 10px 12px; border: 1px solid var(--line); border-radius: 8px; color: var(--soft); font-size: 13px; }
    .rpop dl[hidden] { display: none; }
    .rpop dt { color: var(--ink); font-weight: 600; }
    .rpop dd { margin: 0 0 8px; }
    .rpop dd:last-child { margin: 0; }
    .rpop .rin select { flex: 1; min-width: 0; height: 30px; border: 1px solid var(--btn-line); border-radius: 8px; background: var(--btn); color: var(--ink); font: 600 13px/1 system-ui, sans-serif; padding: 0 6px; }
    .rpop .rgo { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 18px; }
    .rpop .tgo { min-width: 150px; height: 38px; border-radius: 999px; border: 1px solid var(--out); cursor: pointer; background: color-mix(in oklab, var(--out) 15%, var(--btn)); color: var(--ink); font: 600 14px/1 system-ui, sans-serif; }
    .rpop .tgo:hover { background: color-mix(in oklab, var(--out) 25%, var(--btn)); }
    .rpop button:focus-visible, .rpop select:focus-visible, .rpop a:focus-visible { outline: 2px solid var(--sky); outline-offset: 2px; }
    .rpop button:disabled, .rpop select:disabled { opacity: .45; cursor: default; }
    .rpop .empty { padding: 20px; border: 1px dashed var(--btn-line); border-radius: 10px; text-align: center; }
    .rpop ul { display: grid; gap: 12px; margin: 0; padding: 0; list-style: none; }
    .rpop li { display: flex; align-items: center; gap: 8px; }
    .rpop .tk { flex: 1; min-width: 0; }
    .rpop .tk b { font-weight: 600; }
    .rpop .wave { position: relative; display: block; height: 30px; margin-top: 2px; color: var(--soft); }
    .rpop .wave svg { display: block; width: 100%; height: 100%; }
    .rpop .on .wave { color: var(--sky); }
    .rpop .wave i { position: absolute; top: 0; bottom: 0; width: 2px; background: var(--ink); }
    .rpop li small { margin-left: 8px; color: var(--soft); font-size: 12px; font-variant-numeric: tabular-nums; }
    .rpop li button { display: inline-grid; place-items: center; width: 36px; height: 36px; padding: 0; border: 1px solid var(--btn-line); border-radius: 8px; background: var(--btn); color: var(--ink); cursor: pointer; }
    .rpop li button:hover { background: var(--btn-hover); }
    .rpop li.on button[data-r^="play"] { border-color: var(--sky); }
    .rpop label { display: flex; align-items: center; gap: 6px; cursor: pointer; }

    /* The song's tuning, in the toolbar and under the song's name: point at it, focus it or press it for its strings. */
    .tuneBtn { padding: 0; border: 0; background: none; color: var(--ink); font: inherit; font-weight: 600; text-align: left; cursor: pointer;
      text-decoration: underline dotted; text-underline-offset: 3px; border-radius: 4px; }
    .tuneBtn:hover, .tuneBtn[aria-expanded="true"] { color: var(--link); }
    .tunepop { position: fixed; z-index: 2147483200; width: 336px; max-width: calc(100vw - 16px); max-height: calc(100vh - 16px); overflow-y: auto; box-sizing: border-box;
      padding: 12px 14px 14px; background: var(--tool); color: var(--ink); border: 1px solid var(--line); border-radius: 12px; box-shadow: 0 10px 30px rgb(0 0 0 / .35);
      font: 13px/1.45 system-ui, -apple-system, sans-serif; }
    .tunepop h2 span { color: var(--soft); font-weight: 400; }
    .tunepop table { margin: 8px 0 12px; }
    .tunepop td, .tunepop th { white-space: nowrap; }
    .tunepop th { padding: 0 6px 4px 0; color: var(--soft); font: 600 11px/1.3 system-ui, sans-serif; text-align: left; }
    .tunepop td:nth-child(2) { font-weight: 700; color: var(--hi); }
    .tunepop tr.same td:nth-child(2) { color: inherit; font-weight: 400; }
    .tunepop tr.same td { color: var(--soft); }
    .tunepop button { display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 12px; border: 1px solid var(--btn-line); border-radius: 8px;
      background-color: var(--btn); color: var(--ink); font: 600 13px/1 system-ui, sans-serif; cursor: pointer; }
    .tunepop button:hover { background-color: var(--btn-hover); }
    .close:hover { color: var(--ink); }
    .sheet { max-width: 980px; margin: 0 auto; padding: 20px 16px 50vh; overflow-x: auto;
      font-family: ui-monospace, "Roboto Mono", "SF Mono", Menlo, monospace; white-space: pre; line-height: 1.5; }
    .ln { min-height: 1.5em; }
    .cl { color: var(--chord); font-weight: 700; }
    .cl { padding-top: .8em; }
    .c { position: relative; }
    .c::before { content: attr(data-rn); position: absolute; left: 0; bottom: 100%; margin-bottom: -.1em;
      font: 650 .68em/1 system-ui, -apple-system, sans-serif; color: var(--rn); white-space: nowrap; }
    .c.out::before { color: var(--out); }
    .sec { font: 650 .75em/1 system-ui, sans-serif; text-transform: uppercase; letter-spacing: .08em; color: var(--soft);
      margin: 1.4em 0 .5em; }
    .sec:first-child { margin-top: 0; }
    /* Two rows per line: lyric lines (each with its chord line) two to a row, the second column lined up. */
    .sheet.two { max-width: 100%; width: fit-content; }
    .duo { display: grid; grid-template-columns: max-content max-content; column-gap: 3em; }
    /* a chord is a letter or two wide: a bigger target around it, which moves nothing */
    .sheet .c { cursor: pointer; padding: .35em .3em; margin: -.35em -.3em; border-radius: 4px; }
    .sheet .c::before { left: .3em; bottom: calc(100% - .35em); }
    .sheet .c.on { background: color-mix(in oklab, var(--chord) 14%, transparent); }
    /* Notes: the song's note above the sheet, a line's note under its line. */
    .sheet { padding-left: 44px; }
    .ln, .pair, .sec { position: relative; }
    .lnote { display: block; width: fit-content; max-width: min(60ch, 100%); margin: .15em 0 .5em; padding: 2px 8px;
      border-left: 3px solid var(--chord); border-radius: 0 6px 6px 0; background: var(--row); color: var(--ink);
      font: 400 .8em/1.4 system-ui, -apple-system, sans-serif; white-space: pre-wrap; text-transform: none; letter-spacing: 0; cursor: text; }
    .lnote-ed, .snote textarea { display: block; field-sizing: content; box-sizing: border-box; border: 1px solid var(--btn-line);
      border-radius: 8px; background: var(--bg); color: var(--ink); font: 400 14px/1.45 system-ui, -apple-system, sans-serif; padding: 6px 8px; resize: none; }
    .lnote-ed { width: min(60ch, 100%); min-height: 2.4em; margin: .15em 0 .5em; font-size: .8em; text-transform: none; letter-spacing: 0; }
    /* The song's name and its artist, above the song note and the sheet. */
    .songhead { max-width: 980px; margin: 24px auto 0; padding: 0 16px 0 44px; box-sizing: border-box; }
    .songhead h2 { margin: 0; color: var(--head); font: 700 26px/1.2 system-ui, -apple-system, sans-serif; letter-spacing: -.01em; }
    .songhead p { margin: 4px 0 0; color: var(--soft); font-size: 15px; }
    .snote { max-width: 980px; margin: 16px auto 0; padding: 0 16px 0 44px; box-sizing: border-box; display: grid; gap: 8px; }
    .snote textarea { width: 100%; min-height: 4.5em; }
    .snote .stale, .snote .lost { margin: 0; padding: 8px 10px; border: 1px solid var(--line); border-radius: 8px; color: var(--soft); font-size: 13px; }
    .snote .stale { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }
    .snote .lost ul { margin: 4px 0 0; padding-left: 18px; }
    .snote .lost q { color: var(--ink); font-family: ui-monospace, Menlo, monospace; }
    .snote button { border: 1px solid var(--btn-line); background: var(--btn); color: var(--ink); border-radius: 8px; height: 28px; padding: 0 10px;
      font: 600 12px/1 system-ui, sans-serif; cursor: pointer; }
    .nerr { grid-column: 1 / -1; margin: 0; color: var(--out); font-size: 13px; }
    /* The chord popover: a chord's number in the key and its notes with theirs, on hover or tap in the reader. */
    .pop { position: fixed; z-index: 2147483050; width: max-content; max-width: min(360px, calc(100vw - 16px)); background: var(--tool); color: var(--ink);
      border: 1px solid var(--line); border-radius: 12px; padding: 10px 12px; box-shadow: 0 10px 30px -8px rgb(0 0 0 / .45);
      font: 13px/1.45 system-ui, -apple-system, sans-serif; }
    .pop .head { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; }
    .pop .strum { display: inline-grid; grid-auto-flow: column; place-items: center; gap: 5px; height: 28px; padding: 0 10px;
      border: 1px solid var(--btn-line); border-radius: 8px; background-color: var(--btn); color: var(--ink); font: 600 12px/1 system-ui, sans-serif; cursor: pointer; }
    .pop .strum:hover { background-color: var(--btn-hover); }
    .pop .strum:active { transform: scale(.96); }
    .pop .sym { font: 700 16px ui-monospace, Menlo, monospace; color: var(--chord); }
    .pop .rn { font: 700 16px/1 system-ui, sans-serif; color: var(--rn); }
    .pop.out .rn { color: var(--out); }
    .pop .in { color: var(--soft); }
    .pop .body { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 4px 12px; align-items: start; }
    .pop .body.nobox { grid-template-columns: minmax(0, 1fr); }
    .pop .box { color: var(--ink); display: block; }
    /* Under the shape, the way to its other shapes: as wide as the box, whichever shape it shows, so nothing moves. */
    .pop .vars { display: grid; grid-template-columns: 32px 1fr 32px; align-items: center; width: 103px; margin-top: 4px; }
    .pop .vars button { display: grid; place-items: center; height: 28px; padding: 0; border: 1px solid var(--btn-line); border-radius: 8px;
      background-color: var(--btn); color: var(--ink); cursor: pointer; touch-action: manipulation; }
    .pop .vars button:hover { background-color: var(--btn-hover); }
    .pop .vars output { text-align: center; color: var(--soft); font-size: 12px; font-variant-numeric: tabular-nums; }
    @media (pointer: coarse) { .pop .vars button { height: 40px; } .pop .strum { height: 40px; } }
    .pop p { margin: 0 0 4px; }
    .pop .notes { margin-top: 6px; color: var(--notes); }
    ${T.METRO_CSS}
    .mdots { margin-left: 6px; }
    .cfg-wrap { position: relative; display: inline-flex; }
    .ctl button.cog { display: inline-grid; place-items: center; padding: 0; color: var(--soft); }
    .ctl button.cog[aria-expanded="true"], .ctl button.cog:hover { color: var(--ink); }
    .mcfg { position: fixed; z-index: 2147483200; width: 420px; max-width: calc(100vw - 16px); max-height: calc(100vh - 16px); overflow-y: auto; box-sizing: border-box; display: grid; gap: 12px;
      background: var(--tool); border: 1px solid var(--line); border-radius: 12px; padding: 16px; box-shadow: 0 8px 28px rgb(0 0 0 / .25); }
    .mcfg.wide { width: 720px; }
    .pop i { font-style: normal; color: var(--soft); font-size: 11px; }
    /* A note's number when the note is outside the key: rose, and pointing at it (or focusing it) says why. */
    :is(td.notes, .pop) i.off { color: var(--out); text-decoration: underline dotted; text-underline-offset: 2px; cursor: help; }
    .tip { position: fixed; z-index: 2147483060; max-width: min(280px, calc(100vw - 16px)); background: var(--tool); color: var(--ink);
      border: 1px solid var(--out); border-radius: 8px; padding: 6px 9px; box-shadow: 0 8px 24px -8px rgb(0 0 0 / .45);
      font: 12px/1.45 system-ui, -apple-system, sans-serif; pointer-events: none; }
    .tip p { margin: 0; }
    .tip p + p { margin-top: 3px; }
    .tip b { color: var(--out); }
    /* A yellow flag's words (transposed, key likely wrong): fixed like every tip, so the side panel's scroll box never cuts it off. */
    .tip.flag { background: #facc15; color: #3b2f00; border-color: #ca8a04; font-weight: 600; }
    /* Liked songs: a search box in the middle of the screen, spotlight style, your UG liked songs under it. */
    .lkb[aria-expanded="true"] { border-color: color-mix(in oklab, var(--sky) 60%, transparent); color: var(--on);
      background-color: color-mix(in oklab, var(--sky) 15%, var(--btn)); }
    .liked { position: fixed; inset: 0; z-index: 2147483100; display: flex; justify-content: center; align-items: flex-start; padding: 12vh 16px 16px;
      box-sizing: border-box; background: rgb(0 0 0 / .45); backdrop-filter: blur(2px); font: 14px/1.4 system-ui, -apple-system, sans-serif; }
    .liked[hidden] { display: none; }
    .lk-box { width: min(620px, 100%); max-height: 70vh; display: flex; flex-direction: column; overflow: hidden; background: var(--tool); color: var(--ink);
      border: 1px solid var(--line); border-radius: 14px; box-shadow: 0 24px 60px -12px rgb(0 0 0 / .55); }
    /* Only the list gives way when the box is full: the rows above it keep their height. */
    .lk-box > :not(.lk-list) { flex: none; }
    .lk-top { display: flex; align-items: center; gap: 8px; height: 44px; padding: 0 10px 0 8px; }
    .lk-tabs { flex: 1; display: flex; align-self: stretch; }
    .lk-tabs button { position: relative; border: 0; background: none; padding: 0 10px; color: var(--soft); font: 600 13px/1 system-ui, sans-serif; cursor: pointer; }
    .lk-tabs button:hover { color: var(--ink); }
    .lk-tabs button[aria-selected="true"] { color: var(--head); }
    .lk-tabs button[aria-selected="true"]::after { content: ""; position: absolute; left: 10px; right: 10px; bottom: 0; height: 2px; border-radius: 2px; background: var(--sky); }
    .lk-q { display: flex; align-items: center; gap: 10px; box-sizing: border-box; height: 56px; padding: 0 16px; border: solid var(--line); border-width: 1px 0; color: var(--soft); }
    .lk-q input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; color: var(--ink); font: 18px system-ui, sans-serif; }
    .lk-q input::-webkit-search-cancel-button { display: none; }
    .lk-head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; min-height: 47px; box-sizing: border-box; padding: 8px 10px 8px 16px; border-bottom: 1px solid var(--line); }
    .lk-head h2, .lk-head p { flex: 1; min-width: 0; margin: 0; font: 13px/1.4 system-ui, sans-serif; color: var(--soft); }
    .lk-head h2 { flex: 1 0 auto; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .lk-head h2:has(b) { flex: 1 1 180px; display: flex; gap: 8px; } /* in a narrow box the buttons go under the name */
    .lk-head h2 b { min-width: 0; overflow: hidden; text-overflow: ellipsis; color: var(--head); font-weight: 650; }
    .lk-head h2 span { flex: none; }
    .lk-head p { flex-basis: 260px; color: var(--ink); }
    .lk-head .seg button { height: 28px; font: 600 12px/1 system-ui, sans-serif; }
    .liked .close { width: 28px; height: 28px; min-width: 28px; }
    .lk-btn { display: inline-flex; align-items: center; justify-content: center; gap: 5px; height: 28px; padding: 0 10px; border: 1px solid var(--btn-line); border-radius: 8px;
      background-color: var(--btn); color: var(--ink); font: 600 12px/1 system-ui, sans-serif; text-decoration: none; cursor: pointer; white-space: nowrap; }
    .lk-btn:hover { background-color: var(--btn-hover); }
    .lk-btn:disabled { opacity: .6; background-color: transparent; cursor: default; }
    .lk-list { flex: 1; overflow: auto; margin: 0; padding: 6px 8px 24px; list-style: none; overscroll-behavior: contain; }
    .lk-list li { display: flex; align-items: center; margin: 0; border-radius: 8px; }
    .lk-go { flex: 1; min-width: 0; box-sizing: border-box; display: block; padding: 7px 8px; border: 0; border-radius: 8px; background: none; color: inherit;
      font: inherit; text-align: left; text-decoration: none; outline: 0; cursor: pointer; }
    .lk-list li:hover, .lk-list li:focus-within, .lk-list li:first-child:has(> .first) { background: var(--row); }
    .lk-go:focus-visible { outline: 0; box-shadow: inset 0 0 0 2px color-mix(in oklab, var(--sky) 70%, transparent); }
    .lk-list li:has(> [aria-current="page"]) { background: color-mix(in oklab, var(--sky) 14%, var(--tool)); }
    .lk-list .s { display: block; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .lk-list .a { display: block; color: var(--soft); font-size: 12.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .lk-list .ext { display: flex; align-items: center; gap: 8px; }
    .lk-list .ext .ic { flex: none; color: var(--soft); }
    .lk-list mark { background: color-mix(in oklab, var(--warn) 28%, transparent); color: inherit; border-radius: 2px; }
    /* The song that's opening, until its page comes. */
    .lk-wait { flex: none; display: flex; align-items: center; gap: 7px; padding: 0 12px; color: var(--soft); font-size: 12.5px; }
    .lk-wait i { width: 14px; height: 14px; box-sizing: border-box; border: 2px solid var(--btn-line); border-top-color: var(--sky); border-radius: 50%; animation: lk-turn .8s linear infinite; }
    @keyframes lk-turn { to { transform: rotate(1turn); } }
    @media (prefers-reduced-motion: reduce) { .lk-wait i { display: none; } }
    .lk-msg { margin: 0; padding: 16px 8px; color: var(--soft); }
    .lk-msg .ic { display: inline-block; vertical-align: -2px; }
    .lk-status { display: flex; align-items: center; gap: 10px; margin: 0; padding: 8px 16px; border-top: 1px solid var(--line); color: var(--ink); font-size: 13px; }
    .lk-status:empty { display: none; }
    .lk-status span { min-width: 0; overflow-wrap: anywhere; }
    /* The menu of Add this song: a search, New playlist, and your liked songs and playlists, ticked where the song is in one. */
    .lk-menu { position: fixed; width: 280px; max-width: calc(100vw - 16px); max-height: min(320px, calc(100vh - 16px)); box-sizing: border-box; display: flex; flex-direction: column;
      gap: 2px; padding: 6px; background: var(--tool); color: var(--ink); border: 1px solid var(--line); border-radius: 12px; box-shadow: 0 8px 28px rgb(0 0 0 / .3); }
    .lk-menu h3 { margin: 4px 8px 6px; font: 600 12px/1.3 system-ui, sans-serif; text-transform: none; letter-spacing: 0; color: var(--soft); overflow-wrap: anywhere; }
    .lk-menu .pls { min-height: 0; overflow: auto; display: grid; gap: 2px; }
    .lk-menu .it { display: flex; align-items: center; gap: 8px; min-height: 36px; padding: 0 8px; border: 0; border-radius: 8px; background: none; color: var(--ink);
      font: 600 13px/1.2 system-ui, sans-serif; text-align: left; cursor: pointer; }
    .lk-menu .it:disabled { cursor: default; }
    .lk-menu .it[aria-busy="true"] { opacity: .5; }
    .lk-menu .it:not(:disabled):hover { background: var(--btn-hover); }
    .lk-menu .it:focus-visible { outline-offset: -2px; }
    .lk-menu .it span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .lk-menu .it .ic { flex: none; }
    .lk-menu .it[aria-pressed="false"] .ic { visibility: hidden; }
    .lk-menu .find { flex: none; display: flex; align-items: center; gap: 8px; height: 36px; box-sizing: border-box; margin: 0 2px 4px; padding: 0 10px; border: 1px solid var(--btn-line);
      border-radius: 8px; background: var(--bg); color: var(--soft); }
    .lk-menu .find:focus-within { border-color: var(--sky); }
    .lk-menu .find input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; color: var(--ink); font: 14px system-ui, sans-serif; }
    .lk-menu .it.new { color: var(--sky); }
    .lk-menu .lk-name { display: flex; gap: 6px; padding: 0 2px 4px; }
    .lk-menu .lk-name input { flex: 1; min-width: 0; height: 36px; box-sizing: border-box; border: 1px solid var(--btn-line); border-radius: 8px; background: var(--bg); color: var(--ink);
      font: 14px system-ui, sans-serif; padding: 0 10px; }
    .lk-menu .lk-name .lk-btn { height: 36px; }
    .lk-menu .none { margin: 0; padding: 8px; color: var(--soft); font-size: 13px; }
    .lk-menu .note { flex: none; margin: 4px 2px 0; padding: 8px 6px 4px; border-top: 1px solid var(--line); color: var(--soft); font-size: 12px; line-height: 1.4; }
    .lk-menu .err { margin: 0; padding: 2px 8px 6px; color: var(--out); font-size: 12px; }
    .box .dot { fill: var(--chord); }
    .box .fn { fill: var(--tool); font: 700 8px system-ui, sans-serif; }
    .box .mk { fill: none; stroke: var(--soft); stroke-width: 1.2; }
    .box .fr { fill: var(--soft); font: 600 9px system-ui, sans-serif; }
    .box .ln2 { stroke: var(--soft); stroke-width: 1; }
    .box .nut { stroke: var(--ink); stroke-width: 3; }
  </style>
  <div class="marks" id="marks"></div>
  <div class="reader" id="reader" tabindex="-1" hidden></div>
  <div class="pop" id="pop" role="group" aria-label="Chord" hidden></div>
  <div class="tip" id="tip" role="tooltip" hidden></div>
  <div class="liked" id="liked" role="dialog" aria-label="Your songs" hidden></div>
  <div class="tpop" id="tpop" role="dialog" aria-label="Tuner" hidden></div>
  <dialog class="rpop" id="rpop" aria-labelledby="recTitle"><div></div></dialog>
  <div class="tunepop" id="tunepop" role="dialog" aria-label="Tuning" hidden></div>
  <div class="wrap">
    <div class="panel" id="panel" hidden></div>
    <div class="now" id="now" hidden><span class="lbl">Playing</span><output id="nowNotes"></output></div>
    <div class="bar">
      <button class="pill chrome" id="readerBtn" type="button" aria-pressed="false" aria-keyshortcuts="R" title="Reader view (R)">${icon("book-open")}<span>Reader view</span><kbd>R</kbd></button>
      <div class="group">
        <button class="pill" id="scroll" type="button" aria-pressed="false">${icon("chevrons-down")}<span>Autoscroll</span></button>
        <span id="speedCtl" style="display:flex;align-items:center">
          <button class="step" id="slower" type="button" aria-label="Scroll slower" title="Scroll slower (−)">${icon("minus", 14)}</button>
          <span class="speed" id="speed"></span>
          <button class="step" id="faster" type="button" aria-label="Scroll faster" title="Scroll faster (+)">${icon("plus", 14)}</button>
        </span>
      </div>
      <button class="pill chrome" id="pill" type="button" aria-expanded="false">${icon("music")}<span>Theory</span></button>
      <button class="fold" id="pillFold" type="button"></button>
    </div>
  </div>`;
  const $ = (id) => root.getElementById(id);

  // Numbers over the chords in UG's own tab. Set as an attribute and drawn by CSS, so UG's chord text and spacing
  // are left alone. (UG works out which lines to draw from its own line sizes, so its text can't be made bigger.)
  const badgeCss = document.createElement("style");
  badgeCss.textContent = `
    :is(.js-tab-text, code) pre span[data-mk-rn] { position: relative; }
    :is(.js-tab-text, code) pre span[data-mk-rn]::before { all: initial; content: attr(data-mk-rn); position: absolute;
      left: calc(100% - 7px); top: -2px; font: 700 10px/1 system-ui, -apple-system, sans-serif; color: #0b5f8a;
      pointer-events: none; white-space: nowrap; opacity: 1; z-index: 1; }
    :is(.js-tab-text, code) pre span[data-mk-out]::before { color: #c2410c; }`;

  let song = null;
  let shift = 0; // semitones UG's Transpose has moved the chords
  let analysis = null;

  function currentShift() {
    if (!song?.chords.length) return 0;
    return T.findShift(song.chords, shownSpans().map((s) => s.dataset.name), shift) ?? shift;
  }

  // ---------------------------------------------------------------- notes outside the key

  // A chord's notes, each with its number in the key. A note outside the key gets a rose number that explains itself
  // when pointed at: which note of the key it moves, and the nearest numbers that are in the key. Its number follows
  // its letter (F♯ in C is ♯4, not ♭5), so it names the note of the key it moves.
  function noteList(notes, outside, key) {
    return notes
      .map((x) => {
        if (!outside.includes(x.name)) return `${esc(x.name)} <i>${esc(x.degree)}</i>`;
        const o = offKey(x, key);
        return `${esc(x.name)} <i class="off" tabindex="0" data-tip="${esc(JSON.stringify(o.lines))}">${esc(o.deg)}</i>`;
      })
      .join("&nbsp; ");
  }

  const LETTERS = "CDEFGAB";
  const LETTER_PCS = [0, 2, 4, 5, 7, 9, 11];
  const MAJOR = [0, 2, 4, 5, 7, 9, 11];
  const ORD = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th"];
  const accs = (n) => (n < 0 ? "♭".repeat(-n) : "♯".repeat(n));

  // The key's seven notes, spelled one letter each, with their numbers counted from the major scale like the chords'.
  function keyScale(key) {
    const first = LETTERS.indexOf(T.keyLabelOf(key)[0]);
    return T.keySteps(key).map((st, d) => {
      const letter = (first + d) % 7, pc = mod12(key.pc + st);
      return { d, pc, letter, name: LETTERS[letter] + accs(((pc - LETTER_PCS[letter] + 18) % 12) - 6), deg: accs(st - MAJOR[d]) + (d + 1) };
    });
  }

  // Why a note is outside the key, and the closest numbers in it: the note of the key with the same letter first
  // (the one this note moves a half step), then the other one a half step away.
  function offKey(note, key) {
    const label = T.keyLabelOf(key);
    const pc = T.notePc(note.name);
    const scale = keyScale(key);
    const letter = LETTERS.indexOf(note.name[0]);
    let deg = note.degree;
    if (pc != null && letter >= 0) {
      const d = (letter - LETTERS.indexOf(label[0]) + 7) % 7;
      const by = mod12(pc - key.pc - MAJOR[d] + 6) - 6;
      if (Math.abs(by) < 2) deg = accs(by) + (d + 1); // the note and the key spelled apart (B♯ in D♭ minor) keep the plain number
    }
    const lines = [`<b>${esc(note.name)} (${esc(deg)})</b> is not in ${esc(label)}.`];
    if (pc == null) return { deg, lines };
    const same = scale.find((s) => s.letter === letter);
    const by = same ? ((pc - same.pc + 18) % 12) - 6 : 0;
    const near = scale
      .filter((s) => mod12(s.pc - pc) === 1 || mod12(s.pc - pc) === 11)
      .sort((x, y) => (y === same) - (x === same));
    if (Math.abs(by) === 1)
      lines.push(`The key's ${ORD[same.d]} note is ${esc(same.name)} (${esc(same.deg)}). ${esc(note.name)} is a half step ${by > 0 ? "above" : "below"} it, so it isn't one of the key's seven notes.`);
    else if (near.length === 2) {
      const [lo, hi] = [...near].sort((x, y) => mod12(x.pc - pc) === 11 ? -1 : 1);
      lines.push(`The key goes from ${esc(lo.name)} straight to ${esc(hi.name)}, a whole step, and ${esc(note.name)} falls between them.`);
    }
    if (near.length)
      lines.push(`Closest in the key: ${near.map((s) => `<b>${esc(s.deg)}</b> (${esc(s.name)}), a half step ${mod12(s.pc - pc) === 1 ? "up" : "down"}`).join(", or ")}.`);
    return { deg, lines };
  }

  // One tooltip for every number outside the key, placed under it (or above, near the bottom of the window).
  function showTip(el) {
    const tip = $("tip");
    const flag = el.classList.contains("tflag");
    tip.classList.toggle("flag", flag);
    tip.innerHTML = flag ? `<p>${el.dataset.tip}</p>` : JSON.parse(el.dataset.tip).map((l) => `<p>${l}</p>`).join("");
    tip.hidden = false;
    const b = el.getBoundingClientRect();
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, b.left + b.width / 2 - w / 2)) + "px";
    tip.style.top = (b.bottom + h + 10 > innerHeight ? b.top - h - 6 : b.bottom + 6) + "px";
  }
  const hideTip = () => { $("tip").hidden = true; };
  const tipOf = (e) => e.target.closest?.("i.off[data-tip], .tflag[data-tip]");
  root.addEventListener("pointerover", (e) => { const el = tipOf(e); if (el) showTip(el); });
  root.addEventListener("pointerout", (e) => { if (tipOf(e)) hideTip(); });
  root.addEventListener("focusin", (e) => { const el = tipOf(e); if (el) showTip(el); });
  root.addEventListener("focusout", (e) => { if (tipOf(e)) hideTip(); });

  // ---------------------------------------------------------------- the theory panel

  function render() {
    if (song.needsChordsView) {
      $("panel").innerHTML = `<div class="row"><h2>${esc(song.title)}</h2><button class="x" id="x" aria-label="Close">${icon("x")}</button></div>
        <p class="muted">This is an official tab. Press the Chords button above the tab to see the key and the chord numbers.</p>`;
      $("x").onclick = toggle;
      return {};
    }
    const a = T.analyse({ tonality: song.tonality, capo: song.capo, tuning: song.tuning?.value, chords: song.chords, key: prefs.keys[song.id] });
    if (!a.shapes) {
      $("panel").innerHTML = `<div class="row"><h2>${esc(song.title)}</h2><button class="x" id="x" aria-label="Close">${icon("x")}</button></div>
        <p class="muted">No chords found in this tab, so there is no key to show.</p>`;
      $("x").onclick = toggle;
      return a;
    }
    const autoFrom = a.auto?.from === "guess" ? `The tab gives no key. The guess is ${a.auto.name}.` : a.auto ? `The tab's key is ${a.auto.name}.` : "";
    const from = {
      ug: "Key from the tab.",
      "ug-shapes": "Key from the tab. It names the chord shapes, so it is the key under the capo.",
      guess: "The tab gives no key, so this is a guess: the key the chords fit best. If it sounds wrong, pick another.",
      user: `You chose this key. ${autoFrom}`,
    }[a.keyFrom] || "";
    const keyLine = a.sounding
      ? `<p class="key">Sounds in <b>${esc(a.sounding.name)}</b>${srcTag(a.keyFrom)}</p>
         <p>With ${moveWords(a)}, you play shapes in <b>${esc(a.shapes.name)}</b>. The numbers count from ${esc(a.shapes.name.split(" ")[0])}.</p>`
      : `<p class="key">Key <b>${esc(a.shapes.name)}</b>${srcTag(a.keyFrom)}</p>`;
    const st = songTune();
    const tuning = `<p>Tuning: ${esc(tuningLabel(st))}${st.assumed ? ASSUMED : srcTag("ug")}</p>${st.assumed ? `<p class="muted">The tab doesn't say, so standard tuning is assumed.</p>` : ""}`;
    const capo = song.capo ? `<p>Capo: fret ${song.capo}${srcTag("ug")}</p>` : `<p>Capo: none in the tab</p>`;
    const rows = a.chords
      .map((c) => `<tr class="${c.outside.length ? "out" : ""}"><td class="sym"><span data-sym="${esc(c.sym)}" tabindex="0" role="button">${esc(c.sym)}</span></td><td class="rn">${esc(c.roman)}</td>
        <td class="notes">${noteList(c.notes, c.outside, a.shapes)}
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
      <div class="row"><h2>${esc(song.title)}</h2><button class="x" id="x" aria-label="Close">${icon("x")}</button></div>
      ${keyLine}
      ${a.likely ? `<p class="keyWarn" style="padding:4px 0 6px"><span>${likelyKeyWords(a)}</span></p>` : ""}
      <p class="muted">${esc(from)}${shift ? ` The page is transposed by ${shift > 6 ? shift - 12 : shift}; the table shows the tab as written.` : ""}</p>
      ${keyPicker(a)}
      ${tuning}
      ${capo}
      ${a.tuningShift === null ? `<p class="muted">This tuning isn't standard, so the chord names may be the shapes you play or the notes that sound. The key and the numbers can be off.</p>` : ""}
      <h3>Chords</h3>
      <p class="muted">The numbers and the notes outside the key are worked out from the key above. They aren't in the tab.</p>
      <table>${rows}</table>
      <p class="muted" style="margin-top:6px">New to these numbers? Read about <a href="${LEARN}chords-in-a-key" target="_blank" rel="noopener">chord numbers</a>
        and <a href="${LEARN}intervals-and-solfege" target="_blank" rel="noopener">note numbers</a>.</p>
      ${a.unread.length ? `<p class="muted">Not read: ${esc(a.unread.join(", "))}</p>` : ""}
      <h3>Scales</h3>
      ${scales}
      ${solo}`;
    $("x").onclick = toggle;
    $("keyEdit").onclick = () => { keyOpen = !keyOpen; render(); $("keyEdit").focus(); };
    if (keyOpen) for (const id of ["keyPick", "keyScale"]) $(id).onchange = () => setSongKey(keyValue(Number($("keyPick").value), $("keyScale").value), id);
    for (const b of $("panel").querySelectorAll("[data-key]")) b.onclick = () => setSongKey(b.dataset.key);
    if ($("keyBack")) $("keyBack").onclick = () => setSongKey(null);
    bindPanelChords(a.shapes);
    return a;
  }

  // Where the key came from, as a small tag beside it: "from the tab", "guessed", "your choice".
  function srcTag(from) {
    if (from === "guess") return `<span class="src guess" title="The tab gives no key: attunr worked this one out from the chords">guessed</span>`;
    if (from === "user") return `<span class="src mine" title="You chose this key">your choice</span>`;
    return from === "ug" || from === "ug-shapes" ? `<span class="src">from the tab</span>` : "";
  }

  // The key the numbers count from, with a pencil that opens the picker: what it means, the keys the chords fit best as buttons, then any home note with any scale. A key is the chord
  // shapes' key, as the tab is written; with a capo or a tuning, each says what it sounds as. Your choice is kept for this tab.
  const KEY_NAMES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "G#", "A", "Bb", "B"];
  // A key as prefs.keys holds it: "A", "C#m", "D dorian". `scale` is an id from T.KEY_SCALES.
  const keyValue = (pc, scale) => KEY_NAMES[mod12(pc)] + ({ major: "", minor: "m" }[scale] ?? ` ${scale}`);
  const scaleOf = (k) => k.mode || (k.minor ? "minor" : "major");
  let keyOpen = false; // the picker is open: the pencil beside the key opens and closes it
  function keyPicker(a) {
    const move = mod12((song.capo || 0) + (a.tuningShift || 0));
    const tonic = (pc) => T.keyLabelOf({ ...a.shapes, flat: a.shapes.flat && !mod12(pc - a.shapes.pc), pc: mod12(pc) }).split(" ")[0];
    const notes = KEY_NAMES.map((_, pc) =>
      `<option value="${pc}" ${pc === a.shapes.pc ? "selected" : ""}>${esc(tonic(pc))}${move ? ` (sounds in ${esc(tonic(pc + move))})` : ""}</option>`).join("");
    const scales = T.KEY_SCALES.map((g) => `<optgroup label="${esc(g.group)}">${g.scales.map((s) =>
      `<option value="${s.id}" ${s.id === scaleOf(a.shapes) ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</optgroup>`).join("");
    const cur = keyValue(a.shapes.pc, scaleOf(a.shapes));
    const fit = a.candidates.map((k) => {
      const v = keyValue(k.pc, scaleOf(k));
      return `<button type="button" data-key="${v}" aria-pressed="${v === cur}"${move ? ` title="Sounds in ${esc(T.keyLabelOf(moveKey(k, move)))}"` : ""}>${esc(k.name)}</button>`;
    }).join("");
    const back = a.keyFrom === "user" && a.auto
      ? `<button type="button" id="keyBack">${a.auto.from === "guess" ? `Back to the guess, ${esc(a.auto.name)}` : `Back to the tab's key, ${esc(a.auto.name)}`}</button>`
      : "";
    const edit = `<p class="kcount">Key to count from: <b>${esc(a.shapes.name)}</b><button type="button" id="keyEdit" aria-expanded="${keyOpen}" aria-label="${keyOpen ? "Close the key picker" : "Change the key to count from"}" title="${keyOpen ? "Close" : "Change the key to count from"}">${icon(keyOpen ? "x" : "pencil", 13)}</button></p>`;
    if (!keyOpen) return edit;
    return `${edit}<div class="kpick" role="group" aria-label="Key to count from" aria-describedby="keyNote">
      <p class="muted" id="keyNote">The home note of this key is number 1, and every chord is numbered from it. In C major, C is I, F is IV and G is V. The notes and scales below come from this key too. If the key sounds wrong, pick another. It only changes what attunr explains: the song's chords stay the same.</p>
      <select id="keyPick" aria-label="Home note of the key">${notes}</select>
      <select id="keyScale" aria-label="Scale of the key">${scales}</select>
      <div class="fit"><span class="muted">Best fits</span>${fit}</div>${back}</div>`;
  }

  // Choose a key for this song (null: back to the tab's or the guess), then number everything again: the panel, the
  // badges over UG's tab and Reader view. `from` is the control that chose it, which keeps the focus.
  function setSongKey(v, from = "keyPick") {
    if (v) prefs.keys[song.id] = v;
    else delete prefs.keys[song.id];
    const ids = Object.keys(prefs.keys);
    for (const id of ids.slice(0, Math.max(0, ids.length - 300))) delete prefs.keys[id]; // keep the last 300 songs
    savePrefs();
    refresh();
    if (!$("reader").hidden) transposeTo(readerSteps);
    ($(from) || $("keyEdit"))?.focus();
  }

  // The table's chords open the same popover as the reader's, in the key the table counts in (the tab as written):
  // point at one to see it, click or tap it to play it.
  function bindPanelChords(key) {
    const panel = $("panel");
    const at = (e) => e.target.closest?.("td.sym span");
    panel.onpointerover = (e) => {
      const c = at(e);
      if (!c) return;
      clearTimeout(popSwitchT);
      if ($("pop").hidden || c === popEl) showPop(c, key);
      else popSwitchT = setTimeout(() => showPop(c, key), 150);
    };
    panel.onpointerout = (e) => {
      if (!at(e) || e.pointerType === "touch") return;
      clearTimeout(popSwitchT);
      hidePopSoon();
    };
    panel.onclick = (e) => {
      const c = at(e);
      if (!c) return popEl && panel.contains(popEl) && hidePop();
      showPop(c, key);
      const shape = chordBoxFor(c.dataset.sym);
      if (shape) strum(shape);
    };
    // With the keyboard: Tab to a chord to see it, Enter or Space to play it, left and right for its other shapes.
    for (const c of panel.querySelectorAll("td.sym span")) {
      c.onfocus = () => showPop(c, key);
      c.onblur = (e) => { if (c === popEl && !$("pop").contains(e.relatedTarget)) hidePop(); };
      c.onkeydown = (e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) c.click();
      };
    }
    // Tab can scroll the panel to the chord it reaches: its popover goes along.
    panel.onscroll = () => popEl && panel.contains(popEl) && (popEl === root.activeElement ? placePop() : hidePop());
  }

  // "the capo on fret 2", "the guitar tuned a half step down", or both: what moves the shapes to the sound.
  function moveWords(a) {
    const t = a.tuningShift || 0;
    const steps = { 1: "a half step", 2: "a whole step" }[Math.abs(t)] || `${Math.abs(t)} semitones`;
    return [song.capo && `the capo on fret ${song.capo}`, t && `the guitar tuned ${steps} ${t < 0 ? "down" : "up"}`].filter(Boolean).join(" and ");
  }

  // Number the chords as shown, in the key moved by the same amount as the page's Transpose.
  function badge(a) {
    if (!a?.shapes) return;
    const key = moveKey(a.shapes, shift);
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

  const THEMES = [["auto", "monitor", "Auto: match your system"], ["light", "sun", "Light"], ["dark", "moon", "Dark"]];
  // More themes: the app's music styles (musickit src/app/themes.css; Sandstorm is its "surf"). The swatch is the
  // theme's page colour and its accent.
  const MORE_THEMES = [["sandstorm", "Sandstorm", "oklch(99.3% 0.022 82)", "oklch(58.8% 0.166 35)"], ["metal", "Metal", "oklch(12.9% 0 0)", "oklch(68.5% 0.228 25)"],
    ["funk", "Funk", "oklch(12.5% 0.11 305)", "oklch(65.6% 0.241 354.308)"], ["jazz", "Jazz", "oklch(12.9% 0.05 262)", "oklch(68.5% 0.115 85)"]];
  const isMoreTheme = (v) => MORE_THEMES.some(([id]) => id === v);
  const themeHtml = () => `<span class="tm-wrap"><span class="seg" role="group" aria-label="Theme">${THEMES.map(([v, ic, label]) =>
    `<button type="button" data-theme="${v}" aria-label="${label}" title="${label}" aria-pressed="${prefs.theme === v}">${icon(ic, 15)}</button>`).join("")}<button type="button" id="themeMore"
      aria-label="More themes" title="More themes" aria-haspopup="true" aria-expanded="false" aria-controls="tmenu" data-on="${isMoreTheme(prefs.theme)}">${icon("palette", 15)}</button></span>
    <div class="tmenu" id="tmenu" role="group" aria-label="More themes" hidden>${MORE_THEMES.map(([v, label, bg, a]) =>
      `<button type="button" data-theme="${v}" aria-pressed="${prefs.theme === v}"><span class="sw" style="--sw-bg:${bg};--sw-a:${a}" aria-hidden="true"></span>${label}${icon("check", 14)}</button>`).join("")}</div></span>`;
  const bindTheme = (el) => {
    for (const b of el.querySelectorAll("button[data-theme]")) b.onclick = () => setTheme(b.dataset.theme);
    $("themeMore").onclick = () => showThemes($("tmenu").hidden);
  };

  // The menu sits under its button, kept on the screen. It stays open while you try the themes: a press outside it,
  // the button again or Escape closes it.
  function placeThemes() {
    const m = $("tmenu"), b = $("themeMore").getBoundingClientRect();
    m.style.left = Math.max(8, Math.min(innerWidth - m.offsetWidth - 8, b.left)) + "px";
    m.style.top = Math.max(8, Math.min(innerHeight - m.offsetHeight - 8, b.bottom + 6)) + "px";
  }
  function showThemes(open) {
    const m = $("tmenu");
    if (!m) return;
    m.hidden = !open;
    $("themeMore").setAttribute("aria-expanded", String(open));
    if (open) {
      placeThemes();
      (m.querySelector('[aria-pressed="true"]') || m.querySelector("button")).focus();
    }
  }

  function setTheme(v) {
    prefs.theme = v;
    savePrefs();
    if (v === "auto") delete host.dataset.theme;
    else host.dataset.theme = v;
    for (const b of root.querySelectorAll("button[data-theme]")) b.setAttribute("aria-pressed", String(b.dataset.theme === v));
    $("themeMore")?.setAttribute("data-on", String(isMoreTheme(v)));
  }

  function toggle() {
    const open = $("panel").hidden;
    $("panel").hidden = !open;
    if (!open && popEl && $("panel").contains(popEl)) hidePop();
    hideTip();
    $("pill").setAttribute("aria-expanded", String(open));
    prefs.open = open;
    savePrefs();
  }

  // ---------------------------------------------------------------- reader view

  let readerShift = 0; // the reader's own transpose, starting from the page's (0 to 11)
  let readerSteps = 0; // the same, counted on past 6 either way (-7, -8 ...), as the Transpose number shows it
  let startSteps = 0; // where readerSteps began, for Reset

  function sheetHtml() {
    const key = analysis?.shapes ? moveKey(analysis.shapes, readerShift) : null;
    const nums = analysis?.shapes ? T.numberChords(song.chords, analysis.shapes) : {};
    const chord = (sym) => {
      const n = nums[sym];
      const shown = T.transposeChord(sym, readerShift, key);
      return n
        ? `<span class="c${n.inKey ? "" : " out"}" data-rn="${esc(n.roman)}">${esc(shown)}</span>`
        : `<span class="c">${esc(shown)}</span>`;
    };
    const rows = sheetRows();
    const placed = placeNotes(rows);
    lostNotes = placed.lost;
    // A piece of the sheet as the row it starts on, its note under it.
    const row = (cls, inner, i) => {
      const n = placed.at.get(i);
      const note = n ? `<span class="lnote" title="Edit the note">${esc(n.note)}</span>` : "";
      return `<div class="${cls}" data-row="${i}">${inner}${note}</div>`;
    };
    // Each piece of the sheet, and whether it's a lyric line (with its chord line above it, if it has one): with
    // Two rows per line on, lyric lines that follow each other sit two to a row.
    const out = [];
    const put = (html, lyricLine = false) => out.push({ html, lyricLine });
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (r.sec) { put(row("sec", esc(r.sec), i)); continue; }
      if (r.mixed) {
        let html = "";
        let at = 0;
        for (const m of r.mixed.matchAll(/\[ch\](.*?)\[\/ch\]/g)) {
          html += esc(r.mixed.slice(at, m.index)) + chord(m[1].trim());
          at = m.index + m[0].length;
        }
        put(row("ln cl", html + esc(r.mixed.slice(at).replace(/\s+$/, "")), i));
        continue;
      }
      const isLyric = (x) => x && !x.sec && !x.chords && !x.mixed && x.text.trim() && !/\|-|-\|/.test(x.text);
      if (!r.chords) { put(row("ln", esc(r.text), i), !!isLyric(r)); continue; }
      const lyric = isLyric(rows[i + 1]) ? rows[i + 1] : null;
      let html = "";
      let at = 0;
      for (const c of r.chords) {
        html += esc(" ".repeat(Math.max(0, c.at - at))) + chord(c.sym);
        at = Math.max(at, c.at) + c.sym.length;
      }
      if (lyric) {
        put(row("pair", `<div class="ln cl">${html}</div><div class="ln">${esc(lyric.text)}</div>`, i), true);
        i++;
      } else put(row("ln cl", html, i));
    }
    if (!prefs.twoRows) return out.map((p) => p.html).join("");
    // A run of lyric lines goes in a two-column grid, so the second line of each row starts in the same column.
    let html = "";
    for (let i = 0; i < out.length; ) {
      if (!out[i].lyricLine) { html += out[i++].html; continue; }
      let run = "";
      while (i < out.length && out[i].lyricLine) run += out[i++].html;
      html += `<div class="duo">${run}</div>`;
    }
    return html;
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

  // When the chords fit another key better than the tab's, one sentence saying so, both keys moved by `by` semitones
  // (the reader's Transpose), as HTML. "" when the tab's key fits.
  function likelyKeyWords(a, by = 0, b = (t) => `<b>${t}</b>`) {
    if (!a?.likely || !a.shapes) return "";
    const name = (k) => esc(T.keyLabelOf(moveKey(k, by)));
    return `The chords fit ${b(name(a.likely))} better than ${b(name(a.shapes))}, so the tab's key is likely wrong.`;
  }

  // Whether the reader's Transpose has moved the chords up by the capo's frets, so they're played with no capo.
  const isNoCapo = () => !!song.capo && mod12(readerShift - shift) === mod12(song.capo);
  // Semitones from the tab's shapes key to the key that sounds in the reader: its Transpose, the capo while it's on, the tuning.
  const soundBy = () => readerShift + (isNoCapo() ? 0 : song.capo || 0) + (analysis?.tuningShift || 0);

  // The key that sounds, as the Theory pill and panel name it: the shapes on the screen, plus the capo while it's on,
  // plus the tuning. With the capo on, the key of the shapes follows it.
  function readerKeyLine() {
    if (!analysis?.shapes) return "";
    const label = (by) => esc(T.keyLabelOf(moveKey(analysis.shapes, by)));
    const moved = readerShift !== shift;
    const noCapo = isNoCapo();
    const capo = !song.capo ? "" : noCapo ? " · No capo" : ` · Capo ${song.capo}, shapes in ${label(readerShift)}`;
    const flag = moved ? `<span class="tflag" data-tip="This song has been transposed" role="img" aria-label="This song has been transposed">T</span>` : "";
    const tip = likelyKeyWords(analysis, soundBy(), (t) => t);
    const kflag = tip ? `<span class="tflag" data-tip="${tip}" role="img" aria-label="${tip}">?</span>` : "";
    return `Key <b>${label(soundBy())}</b>${analysis.keyFrom === "guess" || analysis.keyFrom === "user" ? srcTag(analysis.keyFrom) : ""}${kflag}${capo}${flag}`;
  }

  // The song's tuning, in the toolbar and under the song's name.
  const ASSUMED = `<span class="src guess" title="The tab doesn't give a tuning">assumed</span>`;
  const songTune = () => T.songTuning(song?.tuning, song?.kind);
  const tuningLabel = (st) => `${st.name} (${st.notes})`;
  function tuningLine() {
    const st = songTune();
    return `Tuning <button type="button" class="tuneBtn" aria-haspopup="dialog" aria-expanded="false" aria-controls="tunepop">${esc(tuningLabel(st))}</button>${st.assumed ? ASSUMED : ""}`;
  }

  // At the top of the song: the capo. Transpose to no capo and Reset are in the toolbar's Transpose group.
  function readerCapoLine() {
    if (!analysis?.shapes || !song.capo) return "";
    return `<b class="capo">${isNoCapo() ? "No capo" : `Capo ${song.capo}`}</b>`;
  }

  // At the top of the song, the same words as the yellow flags beside the key: transposed, and the tab's key likely wrong.
  function songNotices() {
    const notes = [readerShift !== shift && "This song has been transposed.", likelyKeyWords(analysis, soundBy())].filter(Boolean);
    return notes.length ? `<p class="keyWarn">${notes.map((t) => `<span>${t}</span>`).join("")}</p>` : "";
  }

  function drawReader() {
    const r = $("reader");
    const t = readerSteps;
    r.dataset.bar = prefs.bar;
    r.dataset.min = String(!!prefs.barMin);
    r.innerHTML = `
      <div class="tools"><div class="tools-in">
        <div class="title"><a class="brand" href="https://attunr.app" target="_blank" rel="noopener" title="attunr.app: more tools, lessons and practice plans">attunr<i aria-hidden="true"><b style="background:#ef4444"></b><b style="background:#f97316"></b><b style="background:#eab308"></b><b style="background:#22c55e"></b><b style="background:#3b82f6"></b><b style="background:#6366f1"></b><b style="background:#a855f7"></b></i></a><h1>${esc(song.title)}</h1><p id="rKey">${readerKeyLine()}</p><p>${tuningLine()}</p></div>
        <div class="corner"><button type="button" class="lkb" id="likedBtn" aria-expanded="${!$("liked").hidden}" aria-controls="liked"
          aria-keyshortcuts="L" title="Your liked songs, playlists and song search (L)">${icon("heart", 15)}<span>Liked songs</span><kbd>L</kbd></button>
          <div class="grp g-view" role="group" aria-label="View"><span class="glbl">View</span>${themeHtml()}
          <span class="seg" role="group" aria-label="Toolbar position">${[["left", "panel-left", "left"], ["top", "panel-top", "top"], ["right", "panel-right", "right"]].map(([v, ic, w]) =>
            `<button type="button" data-bar="${v}" aria-pressed="${prefs.bar === v}" aria-label="Toolbar on the ${w}" title="Toolbar on the ${w}">${icon(ic, 15)}</button>`).join("")}</span></div>
          <span class="seg" role="group" aria-label="Fold the toolbar"><button type="button" id="barMin" ${barMinAttrs()}>${icon(barMinIcon(), 15)}</button></span>
          <button type="button" class="close" id="rClose" aria-label="Close reader view" title="Close (R)">${icon("x", 18)}</button></div>
        <div class="ctls">
        <div class="ctl grp g-tp" role="group" aria-label="Transpose"><span class="glbl">Transpose</span>
          <button type="button" id="tDown" aria-label="Transpose down a semitone">${icon("minus", 14)}</button>
          <output id="tVal">${t > 0 ? "+" + t : t}</output>
          <button type="button" id="tUp" aria-label="Transpose up a semitone">${icon("plus", 14)}</button>
          ${analysis?.shapes && song.capo && !isNoCapo() ? `<button type="button" id="rNoCapo">Transpose to no capo</button>` : ""}
          ${readerShift !== shift ? `<button type="button" id="rCapoReset">Reset</button>` : ""}</div>
        <div class="ctl grp g-tune" role="group" aria-label="Tuner"><span class="glbl">${icon("mic", 12)}Tuner</span>
          <button type="button" id="tune" aria-pressed="${tunerOpen}" aria-expanded="${tunerOpen}" aria-controls="tpop">${icon("mic", 14)}<span>Open tuner</span></button></div>
        <div class="ctl grp g-notes" role="group" aria-label="Notes"><span class="glbl">Notes</span>
          <button type="button" id="pickBtn" aria-pressed="false">${icon("pencil", 14)}<span>Add a note</span></button>
          <button type="button" id="snoteBtn" aria-pressed="false" aria-controls="snote">${icon("sticky-note", 14)}<span>Song note</span></button></div>
        <div class="ctl grp g-text" role="group" aria-label="Text"><span class="glbl">Text</span>
          <button type="button" id="aDown" aria-label="Smaller text" title="Smaller text">${icon("a-arrow-down")}</button>
          <button type="button" id="aUp" aria-label="Larger text" title="Larger text">${icon("a-arrow-up")}</button>
          <button type="button" id="aReset" aria-label="Reset text size" title="Reset text size">${icon("rotate-ccw", 14)}</button>
          <label class="chk"><input type="checkbox" id="rTwoRows" ${prefs.twoRows ? "checked" : ""}> Two rows per line</label></div>
        <div class="ctl grp g-metro" role="group" aria-label="Metronome/drums"><span class="glbl">${icon("metronome", 12)}Metronome/drums</span>${song.bpm ? `<span class="hint" id="bpmHint" hidden>Tempo in this tab: ${song.bpm} bpm</span>` : `<span class="hint" title="This tab doesn't give a tempo, so set your own.">No tempo in this tab</span>`}
          <button type="button" id="metro" aria-pressed="${metro.playing}">${metroLabel(metro.playing)}</button>
          <button type="button" id="bpmDown" aria-label="Metronome slower">${icon("minus", 14)}</button>
          <output id="bpm" title="Double-click to type a tempo"></output>
          <button type="button" id="bpmUp" aria-label="Metronome faster">${icon("plus", 14)}</button>
          <button type="button" id="mute" aria-pressed="${prefs.muted}">${muteLabel()}</button>
          <span class="mdots" id="dots" aria-hidden="true">${T.metroDots(metro)}</span>
          <span class="cfg-wrap">
            <button type="button" id="metroCfg" class="cog" aria-label="Metronome settings" aria-expanded="false" aria-controls="mcfg">${icon("settings")}</button>
            <div class="mcfg" id="mcfg" hidden><div id="metroSet"></div></div>
          </span></div>
        <div class="ctl grp g-rec" role="group" aria-label="Record"><span class="glbl">${icon("mic", 12)}Record</span>
          <button type="button" id="rec"></button>
          <button type="button" id="recTakes" aria-haspopup="dialog"></button>
          <button type="button" id="recStop" hidden></button></div>
        </div>
        <p class="nerr" id="nErr" role="alert" hidden></p>
      </div></div>
      <div class="rbody">
      <header class="songhead">${song.name ? `<h2>${esc(song.name)}</h2>` : ""}${song.artist ? `<p>${esc(song.artist)}</p>` : ""}<p>${tuningLine()}</p></header>
      ${songNotices()}
      <div class="capoLine">${readerCapoLine()}</div>
      <div class="snote" id="snote" hidden></div>
      <div class="sheet" id="sheet" tabindex="-1"></div>
      </div>`;
    hideTune();
    drawSheet();
    drawSongNote();
    r.classList.toggle("scrolling", scrolling);
    $("snoteBtn").onclick = () => showSongNote($("snote").hidden, true);
    $("pickBtn").onclick = () => setPicking(!picking);
    setPicking(false);
    $("tDown").onclick = () => transpose(-1);
    if ($("rNoCapo")) $("rNoCapo").onclick = () => transposeTo(readerSteps + mod12(shift + song.capo - readerShift));
    if ($("rCapoReset")) $("rCapoReset").onclick = () => transposeTo(startSteps);
    // Nothing in Reader view takes a Tab stop, so Space never presses a button: it only starts and stops Autoscroll.
    for (const el of r.querySelectorAll("button, input, select")) el.tabIndex = -1;
    for (const el of r.querySelectorAll(".tuneBtn")) bindTuneBtn(el);
    $("tUp").onclick = () => transpose(1);
    $("aDown").onclick = () => textSize(-1);
    $("aUp").onclick = () => textSize(1);
    $("aReset").onclick = () => textSize(0, DEFAULT_SIZE);
    $("rClose").onclick = () => setReader(false);
    $("likedBtn").onclick = () => showLiked($("liked").hidden);
    $("rTwoRows").onchange = (e) => setLayout({ twoRows: e.target.checked });
    bindTheme(r);
    $("metro").onclick = () => setMetronome(!metro.playing);
    $("tune").onclick = () => { if (!tunerOpen) forSong = false; setTuner(!tunerOpen); }; // your own tuning, not the song's
    $("barMin").onclick = () => setBarMin(!prefs.barMin);
    for (const b of r.querySelectorAll("[data-bar]")) b.onclick = () => setBar(b.dataset.bar);
    $("bpmDown").onclick = () => setBpm(-1);
    $("bpmUp").onclick = () => setBpm(1);
    $("bpm").ondblclick = editBpm;
    $("mute").onclick = () => setMuted(!prefs.muted);
    $("metroCfg").onclick = () => showCfg($("mcfg").hidden);
    r.onpointerdown = (e) => { // a press anywhere else closes the settings and the More themes menu
      if (!e.target.closest?.(".cfg-wrap")) showCfg(false);
      if (!e.target.closest?.(".tm-wrap")) showThemes(false);
    };
    redrawMetro = T.mountMetroPanel($("metroSet"), metro, { noTab: true, changed: metroChanged });
    $("rec").onclick = toggleRecord;
    $("recTakes").onclick = () => showTakes(true);
    $("recStop").onclick = stopTake;
    drawRec();
    drawBpm();
    const sheet = $("sheet");
    // With a popover open, another chord waits a moment: the pointer may only be crossing it on the way into the popover.
    sheet.onpointerover = (e) => {
      const c = e.target.closest?.(".c");
      if (!c) return;
      clearTimeout(popSwitchT);
      if ($("pop").hidden || c === popEl) showPop(c);
      else popSwitchT = setTimeout(() => showPop(c), 150);
    };
    sheet.onpointerout = (e) => {
      if (!e.target.closest?.(".c") || e.pointerType === "touch") return;
      clearTimeout(popSwitchT);
      hidePopSoon();
    };
    sheet.onclick = (e) => {
      const at = picking && e.target.closest?.("[data-row]");
      if (at) { setPicking(false); hidePop(); editLine(Number(at.dataset.row)); return; }
      const n = e.target.closest?.(".lnote");
      if (n) { hidePop(); editLine(Number(n.closest("[data-row]").dataset.row)); return; }
      const c = e.target.closest?.(".c");
      if (c) {
        showPop(c);
        const shape = chordBoxFor(c.textContent); // a click plays the chord
        if (shape) strum(shape);
      } else hidePop();
    };
    r.onscroll = () => { followPop(); if (tuneEl?.closest(".songhead")) hideTune(); };
    r.onpointermove = (e) => { pointerAt = e.pointerType === "touch" ? null : { x: e.clientX, y: e.clientY }; };
  }

  // The popover follows its chord while the reader scrolls (Autoscroll moves the sheet under a still pointer), takes
  // the chord that comes under the pointer, and goes when its chord leaves the screen. With the pointer in it, it stays
  // where it is, so its buttons don't move away while you use them.
  let popEl = null, pointerAt = null, popHideT = 0, popSwitchT = 0;
  let popHeld = false; // the pointer is in the popover
  let popStep = null; // shows the next (1) or previous (-1) shape of the open popover's chord; null when it has one or none
  function followPop() {
    const pop = $("pop");
    if (popHeld && !pop.hidden) return;
    if (pointerAt) {
      const under = root.elementFromPoint(pointerAt.x, pointerAt.y);
      const c = under && !pop.contains(under) && under.closest?.(".c");
      if (c && c !== popEl) return showPop(c);
    }
    if (pop.hidden || !popEl) return;
    const b = popEl.getBoundingClientRect(), bar = $("reader").querySelector(".tools")?.getBoundingClientRect();
    const top = bar && bar.right > b.left && bar.left < b.right ? bar.bottom : 0; // a toolbar at the side covers no chords
    if (!popEl.isConnected || b.bottom < top || b.top > innerHeight) return hidePop();
    placePop();
  }
  function placePop() {
    const pop = $("pop");
    if (!popEl || pop.hidden) return;
    const b = popEl.getBoundingClientRect();
    const w = pop.offsetWidth, h = pop.offsetHeight;
    pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, b.left)) + "px";
    pop.style.top = (b.bottom + h + 8 > innerHeight ? b.top - h - 4 : b.bottom + 4) + "px";
  }
  // Leaving a chord waits a moment, so the pointer can cross into the popover (and press Play) without losing it.
  function hidePopSoon() {
    clearTimeout(popHideT);
    popHideT = setTimeout(hidePop, 100);
  }

  // The chord popover: the chord as shown (after the reader's Transpose), its box, its number in the key and what the
  // number says, and each of its notes with its number in the key, all in the transposed key so the names match the sheet.
  // The Theory panel passes its own key (the tab as written) and names the chord in data-sym.
  function showPop(el, inKey) {
    const pop = $("pop");
    if (!inKey && !analysis?.shapes) return;
    const key = inKey || moveKey(analysis.shapes, readerShift);
    const sym = el.dataset.sym || el.textContent;
    const n = T.explainChord(sym, key);
    if (!n) return hidePop();
    clearTimeout(popHideT);
    if (popEl === el && !pop.hidden) return placePop();
    popEl?.classList.remove("on");
    popEl = el;
    el.classList.add("on");
    const shapes = shapesFor(sym);
    let at = pickedShape(sym, shapes);
    const box = boxSvg(shapes[at]);
    const count = () => `<output aria-label="Shape ${at + 1} of ${shapes.length}">${at + 1}/${shapes.length}</output>`;
    const vars = shapes.length > 1
      ? `<div class="vars" role="group" aria-label="Chord shapes"><button type="button" data-step="-1" aria-label="Previous shape" title="Previous shape (←)">${icon("chevron-left", 14)}</button>${count()}<button type="button" data-step="1" aria-label="Next shape" title="Next shape (→)">${icon("chevron-right", 14)}</button></div>`
      : "";
    pop.className = `pop${n.inKey ? "" : " out"}`;
    pop.innerHTML = `<div class="head">${box ? `<button type="button" class="strum" title="Play this chord">${icon("play", 12)}<span>Play</span></button>` : ""}
        <span class="sym">${esc(sym)}</span><span class="rn">${esc(n.roman)}</span>
        <span class="in">in ${esc(T.keyLabelOf(key))}</span></div>
      <div class="body${box ? "" : " nobox"}">${box && `<div>${box}${vars}</div>`}<div>
        ${n.lines.map((l) => `<p>${esc(l)}</p>`).join("")}
        <div class="notes">${noteList(n.notes, n.outside, key)}</div>
        ${n.outside.length ? `<div class="out-note">${esc(n.outside.join(", "))} ${n.outside.length > 1 ? "are" : "is"} outside the key</div>` : ""}
      </div></div>`;
    pop.hidden = false;
    // Held only once the pointer moves in it: Autoscroll can bring the popover under a still pointer, and then it goes on.
    pop.onpointermove = (e) => { popHeld = e.pointerType !== "touch"; };
    pop.onpointerenter = () => { clearTimeout(popHideT); clearTimeout(popSwitchT); };
    pop.onpointerleave = (e) => {
      popHeld = false;
      if (e.pointerType === "touch") return;
      pointerAt = { x: e.clientX, y: e.clientY };
      hidePopSoon();
    };
    const play = pop.querySelector(".strum");
    if (play) play.onclick = () => strum(shapes[at]);
    // Another shape: only the drawing and the count change, so the buttons stay under the pointer.
    popStep = shapes.length > 1 ? (d) => {
      at = (at + d + shapes.length) % shapes.length;
      pickShape(sym, shapes[at]);
      pop.querySelector(".box").outerHTML = boxSvg(shapes[at]);
      const n = pop.querySelector(".vars output");
      n.textContent = `${at + 1}/${shapes.length}`;
      n.setAttribute("aria-label", `Shape ${at + 1} of ${shapes.length}`);
    } : null;
    for (const b of pop.querySelectorAll("[data-step]")) b.onclick = () => popStep(Number(b.dataset.step));
    placePop();
  }

  // Play: the shape strummed low string to high, at the pitch it sounds with the capo and the tuning. Its own path to
  // the speakers, so the Metronome's Mute doesn't silence it.
  const OPEN = [40, 45, 50, 55, 59, 64]; // standard tuning, low E first, as MIDI notes
  let strumOut = null;
  function strum(shape) {
    if (!audio) startAudio();
    audio.resume();
    if (!strumOut) { strumOut = audio.createGain(); strumOut.gain.value = 0.5; strumOut.connect(audio.destination); }
    const move = song.capo + (analysis?.tuningShift || 0);
    const t0 = audio.currentTime + 0.03;
    shape.frets.forEach((f, i) => {
      if (f == null || f < 0) return;
      const t = t0 + i * 0.035;
      const hz = 440 * 2 ** ((OPEN[i] + f + move - 69) / 12);
      const g = audio.createGain();
      const lp = audio.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(hz * 6, t);
      lp.frequency.exponentialRampToValueAtTime(hz * 1.5, t + 1.2);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.22, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
      for (const [type, det] of [["sawtooth", 0], ["triangle", 3]]) {
        const o = audio.createOscillator();
        o.type = type;
        o.frequency.value = hz;
        o.detune.value = det;
        o.connect(lp);
        o.start(t);
        o.stop(t + 2.3);
      }
      lp.connect(g).connect(strumOut);
    });
  }

  // Every shape for a chord: UG's own for that chord name when the page has them (UG's applicature, high e first, -1 for
  // a string not played, its barres in listCapos), then the app's (MusickitTheory.chordBoxes), each set of frets once.
  // A shape of UG's that can't be read is left out.
  function shapesFor(sym) {
    const ug = window.UGAPP?.store?.page?.data?.tab_view?.applicature?.[sym];
    const six = (a) => Array.isArray(a) && a.length === 6 && a.every((n) => Number.isInteger(n));
    const own = (Array.isArray(ug) ? ug : []).filter((v) => six(v?.frets) && v.frets.some((f) => f >= 0)).map((v) => ({
      frets: v.frets.map((f) => (f < 0 ? null : f)).reverse(),
      fingers: six(v.fingers) ? v.fingers.map((g, i) => (v.frets[i] < 0 ? null : g)).reverse() : null,
      barres: (Array.isArray(v.listCapos) ? v.listCapos : [])
        .filter((c) => [c?.fret, c?.startString, c?.lastString].every(Number.isInteger))
        .map((c) => ({ fret: c.fret, from: 5 - c.lastString, to: 5 - c.startString, finger: c.finger })),
    }));
    // the app's shapes have no barre list: a finger on two or more strings at one fret is one
    const app = T.chordBoxes(sym).map((box) => {
      const barres = [];
      if (box.fingers)
        for (const g of new Set(box.fingers.filter((x) => x > 0))) {
          const at = box.frets.map((f, i) => (box.fingers[i] === g ? i : -1)).filter((i) => i >= 0);
          if (at.length > 1 && at.every((i) => box.frets[i] === box.frets[at[0]])) barres.push({ fret: box.frets[at[0]], from: at[0], to: at[at.length - 1], finger: g });
        }
      return { ...box, barres };
    });
    const seen = new Set();
    return [...own, ...app].filter((s) => !seen.has(shapeId(s)) && seen.add(shapeId(s)));
  }
  const shapeId = (s) => s.frets.map((f) => f ?? "x").join();

  // The shape to show and play for a chord: the one you picked, else the first. Your pick holds for that chord in every
  // song, and is kept by its frets because another song's page can list its shapes in another order.
  const pickedShape = (sym, shapes) => Math.max(0, shapes.findIndex((s) => shapeId(s) === prefs.shapes[sym]));
  function chordBoxFor(sym) {
    const shapes = shapesFor(sym);
    return shapes[pickedShape(sym, shapes)] || null;
  }
  function pickShape(sym, shape) {
    delete prefs.shapes[sym]; // the newest pick goes last
    prefs.shapes[sym] = shapeId(shape);
    const syms = Object.keys(prefs.shapes);
    for (const s of syms.slice(0, Math.max(0, syms.length - 300))) delete prefs.shapes[s]; // keep the last 300 chords
    savePrefs();
  }

  // The box drawn as the app draws one: six strings, low E on the left, five frets, the nut when it starts at fret 1,
  // a dot for each fretted note with its finger, a bar for a barre, × over a string not played and ○ over an open one.
  function boxSvg(box) {
    if (!box) return "";
    const X0 = 14, DX = 13, Y0 = 18, DY = 16, ROWS = 5;
    const fretted = box.frets.filter((f) => f > 0);
    const top = fretted.length && Math.max(...fretted) > ROWS ? Math.min(...fretted) : 1;
    const x = (i) => X0 + i * DX, y = (f) => Y0 + (f - top + 0.5) * DY;
    let g = "";
    for (let i = 0; i < 6; i++) g += `<line class="ln2" x1="${x(i)}" y1="${Y0}" x2="${x(i)}" y2="${Y0 + ROWS * DY}"/>`;
    for (let r = 0; r <= ROWS; r++) g += `<line class="${r === 0 && top === 1 ? "nut" : "ln2"}" x1="${x(0)}" y1="${Y0 + r * DY}" x2="${x(5)}" y2="${Y0 + r * DY}"/>`;
    if (top > 1) g += `<text class="fr" x="${x(5) + 6}" y="${Y0 + DY * 0.5 + 3}">${top}fr</text>`;
    for (const b of box.barres || []) {
      if (b.fret < top || b.fret >= top + ROWS) continue;
      g += `<rect class="dot" x="${x(b.from) - 5.5}" y="${y(b.fret) - 5.5}" width="${x(b.to) - x(b.from) + 11}" height="11" rx="5.5"/>`;
    }
    box.frets.forEach((f, i) => {
      if (f === null) g += `<path class="mk" d="M${x(i) - 3} ${Y0 - 10}l6 6m0 -6l-6 6"/>`;
      else if (f === 0) g += `<circle class="mk" cx="${x(i)}" cy="${Y0 - 7}" r="3.2"/>`;
      else if (f >= top && f < top + ROWS) {
        g += `<circle class="dot" cx="${x(i)}" cy="${y(f)}" r="5.5"/>`;
        const fg = box.fingers?.[i];
        if (fg > 0) g += `<text class="fn" x="${x(i)}" y="${y(f) + 3}" text-anchor="middle">${fg}</text>`;
      }
    });
    return `<svg class="box" width="${x(5) + 24}" height="${Y0 + ROWS * DY + 4}" viewBox="0 0 ${x(5) + 24} ${Y0 + ROWS * DY + 4}" aria-hidden="true">${g}</svg>`;
  }
  const hidePop = () => {
    clearTimeout(popHideT);
    clearTimeout(popSwitchT);
    $("pop").hidden = true;
    popHeld = false;
    popStep = null;
    hideTip();
    popEl?.classList.remove("on");
    popEl = null;
  };

  function drawSheet() {
    const s = $("sheet");
    s.innerHTML = sheetHtml();
    hidePop();
    s.className = `sheet${prefs.twoRows ? " two" : ""}`;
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
    transposeTo(readerSteps + d);
  }

  function transposeTo(steps) {
    readerSteps = steps;
    readerShift = mod12(steps);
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
      readerSteps = startSteps = shift > 6 ? shift - 12 : shift;
      metro.setBpm(song.bpm || prefs.bpm);
      metro.setBeats(T.barBeatsFor(song.beats));
      r.hidden = false;
      drawReader();
      pageOverflow = document.documentElement.style.overflow;
      document.documentElement.style.overflow = "hidden";
      pausePlayer();
      loadNotes();
      if (prefs.liked) getLiked(); // used before: have the list ready for the menu
      r.focus?.();
    } else {
      if (notesDirty) saveNotes();
      showLiked(false);
      r.hidden = true;
      setMetronome(false);
      setTuner(false);
      recorder.stop();
      recorder.finish(); // closing Reader view turns the microphone off at once
      stopTake();
      showTakes(false);
      hideTune();
      r.innerHTML = "";
      hidePop();
      document.documentElement.style.overflow = pageOverflow;
    }
    $("readerBtn").setAttribute("aria-pressed", String(on));
    drawScrollBtn();
    prefs.reader = on;
    savePrefs();
  }

  // ---------------------------------------------------------------- notes

  // Notes in Reader view: one for the whole song, and one on any line. The extension keeps them in Chrome's sync
  // storage (store.js answers this page's messages), under the tab's id, so they follow you to Chrome on your other
  // computers when Chrome sync is on. A line note keeps its line's text: if UG's tab changes, the note finds its line
  // again by that text, and one whose line is gone shows under the song note. Notes keep the revision of the tab they
  // were written on, so when UG updates the tab later, Reader view says so until you've checked them.
  let notes = null; // { song, lines: [{ row, text, note }], rev } for the open song; null until loaded, or if it failed
  let notesFor = null; // the tab id they belong to
  let lostNotes = []; // line notes whose line is gone
  let notesDirty = false;
  let notesTimer = 0;
  let asked = 0;
  const waiting = new Map();

  addEventListener("message", (e) => {
    if (e.source !== window || e.data?.mk !== "mk-notes-reply") return;
    const w = waiting.get(e.data.id);
    if (!w) return;
    waiting.delete(e.data.id);
    clearTimeout(w.timer);
    if (e.data.ok) w.ok(e.data.value);
    else w.no(new Error(e.data.error || "no answer"));
  });

  function store(op, key, value) {
    return new Promise((ok, no) => {
      const id = ++asked;
      const timer = setTimeout(() => { waiting.delete(id); no(new Error("timeout")); }, 4000);
      waiting.set(id, { ok, no, timer });
      postMessage({ mk: "mk-notes", id, op, key, value }, location.origin);
    });
  }

  // ---------------------------------------------------------------- toolbar position and tuner

  // The toolbar sits at the top, left or right, and folds to a slim strip: the arrow points the way it folds.
  // The three buttons at the page's corner fold away to one round arrow, which unfolds them.
  function drawPillFold() {
    const t = prefs.pillMin ? "Show the buttons" : "Fold the buttons";
    const b = $("pillFold");
    b.closest(".bar").dataset.min = String(!!prefs.pillMin);
    b.innerHTML = icon(prefs.pillMin ? "chevron-left" : "chevron-right", 16);
    b.setAttribute("aria-label", t);
    b.title = t;
    b.setAttribute("aria-pressed", String(!!prefs.pillMin));
  }

  const barMinIcon = () => (prefs.bar === "top" ? (prefs.barMin ? "chevron-down" : "chevron-up")
    : (prefs.bar === "left") === !prefs.barMin ? "chevron-left" : "chevron-right");
  const barMinAttrs = () => { const t = prefs.barMin ? "Show the toolbar" : "Fold the toolbar"; return `aria-label="${t}" title="${t}" aria-pressed="${!!prefs.barMin}"`; };

  function drawBar() {
    const r = $("reader");
    r.dataset.bar = prefs.bar;
    r.dataset.min = String(!!prefs.barMin);
    for (const b of r.querySelectorAll("[data-bar]")) b.setAttribute("aria-pressed", String(b.dataset.bar === prefs.bar));
    const m = $("barMin");
    if (m) {
      m.innerHTML = icon(barMinIcon(), 15);
      const t = prefs.barMin ? "Show the toolbar" : "Fold the toolbar";
      m.setAttribute("aria-label", t);
      m.title = t;
      m.setAttribute("aria-pressed", String(!!prefs.barMin));
    }
    if (tunerOpen) placeTuner();
    if (!$("mcfg").hidden) placeCfg();
  }

  function setBar(v) {
    prefs.bar = v;
    savePrefs();
    hideTune();
    drawBar();
  }

  function setBarMin(on) {
    prefs.barMin = on;
    savePrefs();
    hideTune();
    if (on) { setTuner(false); showCfg(false); showTakes(false); }
    drawBar();
  }

  // The song's tuning explained: what each string is tuned to and how far that is from standard tuning. It shows while
  // you point at the tuning or have it focused, and stays when you press it, until you press elsewhere or Escape.
  let tuneEl = null, tuneHideT = 0, tunePinned = false;
  const stepWords = (n) => ({ 1: "a half step", 2: "a whole step" }[Math.abs(n)] || `${Math.abs(n)} semitones`);
  const ordinal = (n) => n + (["", "st", "nd", "rd"][n] || "th");
  function tuneWords(st) {
    if (!st.strings.length) return "attunr can't match these notes to a guitar, bass or ukulele, so the tuner opens in your own tuning.";
    const moved = st.strings.filter((x) => x.move);
    if (!moved.length) return st.assumed ? "The tab doesn't give a tuning, so attunr assumes standard." : "This is standard tuning.";
    const than = (n) => `${stepWords(n)} ${n < 0 ? "lower" : "higher"} than in standard tuning`;
    if (moved.length === st.strings.length && moved.every((x) => x.move === moved[0].move)) return `Every string is ${than(moved[0].move)}.`;
    if (moved.length === 1) return `Only the ${ordinal(moved[0].number)} string changes. It is ${than(moved[0].move)}.`;
    return `${moved.length} of the ${st.strings.length} strings are different from standard tuning.`;
  }
  function showTune(el, pin = false) {
    clearTimeout(tuneHideT);
    const pop = $("tunepop");
    if (pin) tunePinned = true;
    if (tuneEl === el && !pop.hidden) return;
    if (tuneEl !== el) tuneEl?.setAttribute("aria-expanded", "false");
    tuneEl = el;
    el.setAttribute("aria-expanded", "true");
    const st = songTune();
    const flat = st.tuning && st.strings.findIndex((x) => x.note.includes("♭"));
    pop.innerHTML = `<h2>${esc(st.name)} <span>${esc(st.notes)}</span></h2><p>${esc(tuneWords(st))}</p>
      ${st.strings.length ? `<table><tr><th>String</th><th>Tune to</th><th>Standard</th><th>Change</th></tr>${st.strings.map((x, i) =>
        `<tr class="${x.move ? "" : "same"}"><td>${x.number}${i === 0 ? " (thickest)" : ""}</td><td>${esc(x.note)}</td><td>${esc(x.standard)}</td><td>${x.move ? `${stepWords(x.move).replace(/^a /, "")} ${x.move < 0 ? "down" : "up"}` : "none"}</td></tr>`).join("")}</table>` : ""}
      ${flat >= 0 && flat !== null ? `<p class="muted">The tuner writes ${esc(st.strings[flat].note)} as ${esc(st.tuning.strings[flat].name.replace("#", "♯"))}. It is the same note.</p>` : ""}
      <button type="button" id="tuneOpen" title="${st.tuning ? "Opens the tuner set to this tuning" : "Opens the tuner"}">${icon("mic", 14)}<span>Open tuner</span></button>`;
    pop.hidden = false;
    pop.onpointerenter = () => clearTimeout(tuneHideT);
    pop.onpointerleave = (e) => { if (e.pointerType !== "touch") hideTuneSoon(); };
    pop.onfocusout = (e) => { if (!pop.contains(e.relatedTarget)) hideTuneSoon(); };
    $("tuneOpen").onclick = () => {
      hideTune();
      forSong = !!st.tuning;
      if (tunerOpen) { drawTuning(); drawTuner(null); } else setTuner(true);
    };
    // Under the tuning, else above it, else beside it, so it doesn't cover what you're pointing at.
    const b = el.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
    const under = b.bottom + h + 14 <= innerHeight, over = b.top - h - 14 >= 0;
    const left = under || over || b.right + w + 16 > innerWidth ? b.left : b.right + 8;
    pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, left)) + "px";
    pop.style.top = (under ? b.bottom + 6 : over ? b.top - h - 6 : Math.max(8, innerHeight - h - 8)) + "px";
  }
  function hideTune() {
    clearTimeout(tuneHideT);
    $("tunepop").hidden = true;
    tuneEl?.setAttribute("aria-expanded", "false");
    tuneEl = null;
    tunePinned = false;
  }
  // Leaving waits a moment, so the pointer can cross into the popover and press Open tuner.
  function hideTuneSoon() {
    clearTimeout(tuneHideT);
    if (!tunePinned) tuneHideT = setTimeout(hideTune, 200);
  }
  function bindTuneBtn(el) {
    el.tabIndex = 0; // the one Tab stop in Reader view: Enter opens it, and Space stays with Autoscroll
    el.onpointerenter = (e) => { if (e.pointerType !== "touch" && !tunePinned) showTune(el); };
    el.onpointerleave = (e) => { if (e.pointerType !== "touch") hideTuneSoon(); };
    el.onfocus = () => { if (el.matches(":focus-visible")) showTune(el); };
    el.onblur = () => hideTuneSoon();
    el.onclick = (e) => {
      if (tunePinned && tuneEl === el) return hideTune();
      showTune(el, true);
      if (e.detail === 0) $("tuneOpen").focus(); // opened with Enter
    };
  }
  root.addEventListener("pointerdown", (e) => { if (!e.target.closest?.(".tunepop, .tuneBtn")) hideTune(); });

  // The tuner: a popover beside its toolbar button, drawn like attunr's tuner (the note heard, a needle on a cents scale,
  // the open strings to tap) and reading the microphone through the page's own permission (the browser asks the first
  // time). The sound stays in this page. The pitch code is the app's own (YIN), read 30 times a second and smoothed.
  // Opening it starts listening; closing it (X, Escape, the button, or closing Reader view) turns the microphone off,
  // and so does hiding the tab. Whether Chrome then keeps the microphone allowed on this site is up to background.js.
  const TM = { green: "oklch(76.5% 0.177 163.223)", amber: "oklch(82.8% 0.189 84.429)", rose: "oklch(71.2% 0.194 13.428)", grey: "oklch(44.6% 0.043 257.281)" };
  let tuner = null; // { stream, ctx, timer, raf } while listening
  let tunerOpen = false;
  let tuneAttempt = 0;
  let needle = { pos: 0, target: 0, last: 0 };
  let choice = T.sanitiseChoice(prefs.tuneChoice) || T.DEFAULT_CHOICE;
  // Set to the song's tuning, from its popover or the tuner's list. It isn't saved: your own choice stays as it was.
  let forSong = false;
  const tunedTo = () => {
    const st = forSong ? songTune() : null;
    return st?.tuning ? { ...choice, instrument: st.instrument, tuning: "song", song: st.tuning } : choice;
  };
  const tunerStrings = () => T.resolveChoice(tunedTo()).tuning?.strings ?? [];
  const setChoice = (c) => { choice = c; prefs.tuneChoice = c; savePrefs(); };
  const tuneColour = (read) => (!read ? TM.grey : Math.abs(read.cents) < 5 ? TM.green : Math.abs(read.cents) < 20 ? TM.amber : TM.rose);
  const signed = (c) => `${Math.round(c) > 0 ? "+" : ""}${Math.round(c) || 0}`;

  function tunerHtml() {
    const ticks = Array.from({ length: 21 }, (_, k) => {
      const c = (k - 10) * 5, major = c % 25 === 0;
      return `<line x1="${c * 2}" x2="${c * 2}" y1="${c === 0 ? 4 : major ? 8 : 12}" y2="${c === 0 ? 28 : major ? 24 : 20}" stroke="${c === 0 ? TM.green : TM.grey}" stroke-width="${c === 0 ? 1.5 : major ? 1 : 0.6}" stroke-linecap="round"/>`;
    }).join("");
    return `<div class="th"><span>Tuner</span><button type="button" id="tX" aria-label="Close tuner">${icon("x", 16)}</button></div>
      <div class="tsel"><select id="tInst" aria-label="Instrument">${T.TUNER_INSTRUMENTS.map((i) =>
        `<option value="${i.id}">${esc(i.name)}</option>`).join("")}</select>
        <select id="tTun" aria-label="Tuning"></select></div>
      <div class="tnote" id="tNote" aria-live="polite"><span class="idle">Ready to tune</span></div>
      <svg class="tm" viewBox="-110 -10 220 40" role="img" aria-label="Tuning meter">
        <rect id="tZone" x="-10" y="4" width="20" height="24" rx="3" fill="${TM.green}" opacity=".1"/>${ticks}
        <polygon id="tNeedle" points="-5,-4 5,-4 0,8" fill="${TM.grey}" style="opacity:0;transition:opacity .2s,fill .2s"/></svg>
      <div class="tsc"><span>−50 flat</span><span>−25</span><span>0</span><span>+25</span><span>sharp +50</span></div>
      <p class="tinfo" id="tInfo"></p>
      <div class="tstr" id="tStr" role="group" aria-label="Strings: tap one to hear it"></div>
      <button type="button" class="tgo" id="tGo" aria-pressed="false">Start tuner</button>
      <p class="terr" id="tErr" role="alert" hidden></p>
      <p class="tmic">The microphone stops every time the tuner is closed or minimized. Your sound is analysed on this computer. It is never recorded or uploaded.</p>`;
  }

  // The tuning list and the strings follow the instrument and tuning chosen.
  function drawTuning() {
    const { instrument, tuning } = T.resolveChoice(tunedTo());
    const st = songTune();
    const ofSong = st.tuning && st.instrument === instrument.id;
    $("tInst").value = instrument.id;
    $("tTun").innerHTML = (ofSong ? `<option value="song" ${forSong ? "selected" : ""}>This song: ${esc(st.name)}</option>` : "") + instrument.tunings.map((t) =>
      `<option value="${t.id}" ${!(forSong && ofSong) && t.id === tuning?.id ? "selected" : ""}>${esc(t.name)}</option>`).join("");
    $("tTun").hidden = $("tTun").options.length < 2;
    $("tStr").innerHTML = tunerStrings().map((x, k) =>
      `<button type="button" data-str="${k}" title="Hear ${x.name}${x.octave}" aria-label="Hear ${x.name}${x.octave}">${x.name.replace("#", "♯")}<small>${x.octave}</small></button>`).join("");
    for (const x of $("tStr").querySelectorAll("[data-str]")) x.onclick = () => playTone(tunerStrings()[Number(x.dataset.str)].midi);
    placeTuner();
  }

  const placeTuner = () => placeBeside($("tpop"), $("tune"));
  // A popover beside its toolbar button: to the right of a left toolbar, to the left of a right one, under a top one.
  function placeBeside(pop, btn) {
    let b = btn?.getBoundingClientRect();
    if (!b) return;
    if (!b.width) b = $("reader").querySelector(".songhead .tuneBtn")?.getBoundingClientRect() ?? b; // the toolbar is folded
    const w = pop.offsetWidth, h = pop.offsetHeight;
    let left = prefs.bar === "right" ? b.left - w - 8 : prefs.bar === "left" ? b.right + 8 : b.left;
    let top = prefs.bar === "top" ? b.bottom + 8 : b.top;
    left = Math.max(8, Math.min(innerWidth - w - 8, left));
    top = Math.max(8, Math.min(innerHeight - h - 8, top));
    pop.style.left = left + "px";
    pop.style.top = top + "px";
  }

  function drawTuner(hz) {
    const read = hz === null ? null : T.readHz(hz, tunedTo());
    const col = tuneColour(read), inTune = read && Math.abs(read.cents) < 5;
    $("tNote").innerHTML = read ? `<span><b style="color:${col}">${esc(read.name.replace("#", "♯"))}</b><sub>${read.octave}</sub></span>`
      : `<span class="idle">${tuner?.stream ? "Play a string" : micPaused ? "Paused" : "Ready to tune"}</span>`;
    $("tInfo").innerHTML = read ? `<span style="color:${col};font-weight:600">${signed(read.cents)} cents${inTune ? " · In tune" : read.cents > 0 ? " · Tune down" : " · Tune up"}</span> · ${hz.toFixed(1)} Hz` : "";
    $("tNeedle").setAttribute("fill", col);
    $("tNeedle").style.opacity = read ? 1 : 0;
    $("tZone").setAttribute("opacity", inTune ? 0.25 : 0.1);
    needle.target = read ? Math.max(-50, Math.min(50, read.cents)) : 0;
    for (const b of $("tpop").querySelectorAll("[data-str]")) {
      const near = read?.string === Number(b.dataset.str);
      b.classList.toggle("near", near);
      b.classList.toggle("ok", near && !!inTune);
    }
  }

  // The needle eases toward each reading every display frame, so it moves smoothly between readings.
  function glide(now) {
    if (!tuner) return;
    needle.pos += (needle.target - needle.pos) * (1 - Math.exp(-(now - (needle.last || now)) / 30));
    needle.last = now;
    $("tNeedle")?.setAttribute("transform", `translate(${(needle.pos * 2).toFixed(2)} 0)`);
    tuner.raf = requestAnimationFrame(glide);
  }

  function stopMic() {
    tuneAttempt++;
    const t = tuner;
    tuner = null;
    if (!t) return;
    clearInterval(t.timer);
    cancelAnimationFrame(t.raf);
    t.stream?.getTracks().forEach((x) => x.stop());
    t.ctx?.close();
  }

  // The microphone is off and the tuner still open: the button offers Start, and the line under it says why.
  function micOff(why = "") {
    $("tGo").textContent = "Start tuner";
    $("tGo").setAttribute("aria-pressed", "false");
    $("tErr").textContent = why;
    $("tErr").classList.add("note");
    $("tErr").hidden = !why;
    drawTuner(null);
    placeTuner(); // the line makes the popover taller
  }

  const micGranted = () => navigator.permissions.query({ name: "microphone" }).then((x) => x.state, () => "prompt");

  // A hidden tab never listens. Back on the tab, the tuner goes on by itself where Chrome won't ask; where it would,
  // it waits for Start tuner, so switching tabs doesn't bring up a question.
  let micPaused = false;
  function pauseMic() {
    stopMic();
    micPaused = true;
    micOff("The microphone is off while this tab is hidden.");
  }
  document.addEventListener("visibilitychange", async () => {
    if (!tunerOpen) return;
    if (document.hidden) { if (tuner) pauseMic(); return; }
    if (!micPaused) return;
    const state = await micGranted();
    if (!tunerOpen || !micPaused || document.hidden) return;
    if (state === "granted") startMic();
    else micOff("The microphone turned off while this tab was hidden. Press Start tuner to go on.");
  });

  async function startMic() {
    stopMic();
    micPaused = false;
    const n = tuneAttempt;
    $("tErr").hidden = true;
    $("tErr").classList.remove("note");
    $("tGo").textContent = "Starting…";
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      if (n !== tuneAttempt || !tunerOpen) { stream.getTracks().forEach((x) => x.stop()); return; }
      if (document.hidden) { stream.getTracks().forEach((x) => x.stop()); pauseMic(); return; }
      // Chrome ends the sound itself when the permission changes or the microphone is unplugged.
      stream.getAudioTracks()[0].onended = () => { if (n === tuneAttempt) { stopMic(); micOff("The microphone was turned off. Press Start tuner to go on."); } };
      const ctx = new AudioContext();
      const an = ctx.createAnalyser();
      an.fftSize = 4096;
      ctx.createMediaStreamSource(stream).connect(an);
      const buf = new Float32Array(an.fftSize);
      const smooth = T.createSmoother();
      let quiet = 0;
      const timer = setInterval(() => {
        an.getFloatTimeDomainData(buf);
        const p = T.detectPitch(buf, ctx.sampleRate, { minHz: T.resolveChoice(tunedTo()).instrument.minHz, maxHz: 1000 });
        if (p && p.clarity > 0.85) { quiet = 0; drawTuner(smooth.push(p)); }
        else if (++quiet === 16) { smooth.reset(); drawTuner(null); }
      }, 1000 / 30);
      tuner = { stream, ctx, timer, raf: 0 };
      tuner.raf = requestAnimationFrame(glide);
      $("tGo").textContent = "Stop";
      $("tGo").setAttribute("aria-pressed", "true");
      drawTuner(null);
    } catch (e) {
      if (n !== tuneAttempt) return;
      const refused = e?.name === "NotAllowedError" || e?.name === "SecurityError";
      const blocked = refused && (await micGranted()) === "denied";
      if (n !== tuneAttempt) return;
      micOff(blocked ? "Chrome is blocking the microphone on this site. Press the icon to the left of the web address, turn Microphone on, then press Start tuner."
        : refused ? "The tuner needs the microphone. Press Start tuner, then choose Allow when Chrome asks."
        : "The microphone could not be opened. Check that one is connected, then press Start tuner.");
      $("tErr").classList.remove("note");
    }
  }

  function setTuner(open) {
    if (open === tunerOpen) return;
    tunerOpen = open;
    const pop = $("tpop"), b = $("tune");
    b?.setAttribute("aria-pressed", String(open));
    b?.setAttribute("aria-expanded", String(open));
    if (!open) { stopMic(); micPaused = false; pop.hidden = true; return; }
    showTakes(false);
    pop.innerHTML = tunerHtml();
    pop.hidden = false;
    placeTuner();
    $("tX").onclick = () => setTuner(false);
    $("tGo").onclick = () => { if (tuner) { stopMic(); micOff(); } else startMic(); };
    drawTuning();
    $("tInst").onchange = (e) => { forSong = false; setChoice(T.withInstrument(choice, e.target.value)); drawTuning(); drawTuner(null); };
    $("tTun").onchange = (e) => {
      forSong = e.target.value === "song";
      if (!forSong) setChoice({ ...choice, instrument: $("tInst").value, tuning: e.target.value });
      drawTuning();
      drawTuner(null);
    };
    startMic(); // opened by a click, so the browser may ask for the microphone now
  }

  // Hear a string: a soft tone of a few harmonics at the exact pitch (not a sample, which would sit off A 440).
  let toneCtx = null;
  function playTone(midi) {
    toneCtx ??= new AudioContext();
    toneCtx.resume();
    const t = toneCtx.currentTime, hz = 440 * 2 ** ((midi - 69) / 12);
    const out = toneCtx.createGain();
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(0.25, t + 0.02);
    out.gain.setTargetAtTime(0, t + 1.2, 0.12);
    out.connect(toneCtx.destination);
    [1, 2, 3].forEach((h, k) => {
      const o = toneCtx.createOscillator(), g = toneCtx.createGain();
      o.frequency.value = hz * h;
      g.gain.value = [1, 0.4, 0.2][k];
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + 1.6);
    });
  }

  function noteError(text) {
    const p = $("nErr");
    if (!p) return;
    p.textContent = text;
    p.hidden = !text;
  }

  const rowText = (r) => (!r ? "" : r.sec ? `[${r.sec}]` : r.text);
  // A line note's anchor: its line and the next, so a chord line that comes back in every verse is told apart.
  const anchorText = (rows, i) => `${rowText(rows[i])}\n${rowText(rows[i + 1])}`;
  const anchorLabel = (text) => text.split("\n").find((l) => l.trim())?.trim() || "an empty line";

  // Where each line note goes: its own row if the text there is still its line's, else the nearest row with that text.
  function placeNotes(rows) {
    const at = new Map();
    const lost = [];
    for (const n of notes?.lines || []) {
      let i = anchorText(rows, n.row) === n.text && !at.has(n.row) ? n.row : -1;
      if (i < 0)
        rows.forEach((_, j) => {
          if (anchorText(rows, j) === n.text && !at.has(j) && (i < 0 || Math.abs(j - n.row) < Math.abs(i - n.row))) i = j;
        });
      if (i < 0) lost.push(n);
      else at.set(i, n);
    }
    return { at, lost };
  }

  async function loadNotes() {
    const id = song.id;
    notesFor = id;
    notes = null;
    notesDirty = false;
    try {
      const v = await store("get", `note:${id}`);
      if (notesFor !== id) return;
      notes = {
        song: typeof v?.song === "string" ? v.song : "",
        lines: Array.isArray(v?.lines) ? v.lines.filter((n) => n && typeof n.note === "string" && typeof n.text === "string") : [],
        rev: typeof v?.rev === "string" ? v.rev : song.rev,
      };
      noteError("");
    } catch {
      if (notesFor !== id) return;
      noteError("Notes didn't load, so they can't be changed now. Reload the page to try again.");
    }
    if ($("reader").hidden) return;
    redrawSheet();
    drawSongNote();
  }

  function saveSoon() {
    notesDirty = true;
    clearTimeout(notesTimer);
    notesTimer = setTimeout(saveNotes, 1000);
  }

  async function saveNotes() {
    clearTimeout(notesTimer);
    notesDirty = false;
    const id = notesFor;
    const v = notes;
    if (!v) return;
    const empty = !v.song.trim() && !v.lines.length;
    if (empty) v.rev = song.rev; // the next note is written on the tab as it is now
    try {
      if (empty) await store("remove", `note:${id}`);
      else await store("set", `note:${id}`, { song: v.song, lines: v.lines, rev: v.rev, title: song?.title || "" });
      noteError("");
    } catch (err) {
      noteError(/quota/i.test(err.message)
        ? (/per_item/i.test(err.message)
          ? "Your last change isn't saved: Chrome keeps at most about 8,000 characters of notes for one song. Shorten this song's notes."
          : "Your last change isn't saved: Chrome has no room left for notes. Shorten this song's notes, or delete notes on other songs.")
        : "Your last change isn't saved. Reload the page and try again.");
    }
  }

  function redrawSheet() {
    const r = $("reader");
    const top = r.scrollTop;
    drawSheet();
    r.scrollTop = top;
  }

  const dateOf = (secs) => new Date(secs * 1000).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

  // The song note, the notice when UG updated the tab after the notes, and the line notes whose line is gone.
  function drawSongNote() {
    const box = $("snote");
    if (!box) return;
    const stale = notes && notes.rev !== song.rev && (notes.song.trim() || notes.lines.length);
    box.innerHTML = `
      ${stale ? `<p class="stale" role="status"><span>UG updated this tab${song.updated ? ` on ${esc(dateOf(song.updated))}` : ""}, after your notes. Check that each line note is still on its line.</span>
        <button type="button" id="staleOk">Done</button></p>` : ""}
      <textarea id="snoteText" aria-label="Song note" placeholder="A note for this song: the strumming, a hard change, what to try next" ${notes ? "" : "disabled"}>${esc(notes?.song || "")}</textarea>
      ${lostNotes.length ? `<div class="lost">Notes on lines that aren't in the tab any more:<ul>${lostNotes.map((n, k) =>
        `<li><q>${esc(anchorLabel(n.text))}</q>: ${esc(n.note)} <button type="button" data-lost="${k}">Delete</button></li>`).join("")}</ul></div>` : ""}`;
    const t = $("snoteText");
    t.readOnly = scrolling;
    t.oninput = () => { if (notes) { notes.song = t.value; saveSoon(); } };
    t.onblur = () => { if (notesDirty) saveNotes(); };
    t.onkeydown = (e) => { if (e.key === "Escape") { e.stopPropagation(); t.blur(); } }; // Escape leaves the note, not Reader view
    // Done: each line note takes the row it was found on in the updated tab, and the notes count as checked.
    if ($("staleOk")) $("staleOk").onclick = () => {
      for (const [i, n] of placeNotes(sheetRows()).at) n.row = i;
      notes.rev = song.rev;
      saveNotes();
      drawSongNote();
    };
    for (const b of box.querySelectorAll("[data-lost]"))
      b.onclick = () => {
        const n = lostNotes[Number(b.dataset.lost)];
        notes.lines = notes.lines.filter((x) => x !== n);
        saveNotes();
        redrawSheet();
        drawSongNote();
      };
    showSongNote(!!(notes?.song.trim() || stale || lostNotes.length) || !box.hidden && !!notes);
  }

  // Add a note: the next click on any word of the sheet opens a note under that word's line. Escape, a second press,
  // or Autoscroll starting leaves it.
  let picking = false;
  function setPicking(on) {
    picking = on && !!notes && !scrolling;
    const b = $("pickBtn");
    if (!b) return;
    $("reader").classList.toggle("picking", picking);
    b.setAttribute("aria-pressed", String(picking));
    b.innerHTML = `${icon(picking ? "x" : "pencil", 14)}<span>${picking ? "Click any word…" : "Add a note"}</span>`;
    b.title = picking ? "Click a word in the tab to put a note under its line. Press again or Escape to cancel." : "";
  }

  function showSongNote(open, focus = false) {
    $("snote").hidden = !open;
    $("snoteBtn").setAttribute("aria-pressed", String(open));
    if (open && focus) $("snoteText").focus();
  }

  // Write or change a line's note in place: Enter keeps it, Shift+Enter starts a new line in it, Escape leaves it
  // as it was. An empty note is deleted.
  function editLine(i) {
    if (!notes || scrolling) return;
    const el = $("sheet").querySelector(`[data-row="${i}"]`);
    if (!el) return;
    const rows = sheetRows();
    const n = placeNotes(rows).at.get(i);
    el.querySelector(".lnote")?.remove();
    const ed = document.createElement("textarea");
    ed.className = "lnote-ed";
    ed.setAttribute("aria-label", "Note for this line");
    ed.placeholder = "A note for this line";
    ed.value = n?.note || "";
    el.append(ed);
    ed.focus();
    let done = false;
    const finish = (keep) => {
      if (done) return;
      done = true;
      const text = ed.value.trim();
      if (keep && text !== (n?.note || "")) {
        notes.lines = notes.lines.filter((x) => x !== n);
        if (text) notes.lines.push({ row: i, text: anchorText(rows, i), note: text });
        saveNotes();
      }
      redrawSheet();
    };
    ed.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); finish(true); }
      else if (e.key === "Escape") { e.preventDefault(); finish(false); }
    };
    ed.onblur = () => finish(true);
  }

  // ---------------------------------------------------------------- liked songs and playlists

  // Your liked songs on UG, all of them in one list with a search, in a box over Reader view. The extension loads
  // your My tabs page once (store.js asks background.js, which keeps the list for 10 minutes) and reads the list in it;
  // the songs themselves load only when you open one. Opening one goes to its page, where Reader view opens again.
  // Beside them: the playlists you make in attunr, which it keeps on this computer, your UG playlists, to read only,
  // and Search songs, which opens UG's own search.
  let liked = null; // { items, at } once loaded
  let likedLoading = null;
  let likedError = "";
  let likedAsked = 0;
  const likedWaiting = new Map();

  addEventListener("message", (e) => {
    if (e.source !== window || e.data?.mk !== "mk-liked-reply") return;
    const w = likedWaiting.get(e.data.id);
    if (!w) return;
    likedWaiting.delete(e.data.id);
    clearTimeout(w.timer);
    if (e.data.ok && Array.isArray(e.data.value?.items)) w.ok(e.data.value);
    else w.no(new Error(e.data.error || "no answer"));
  });

  // Asks for one of your lists on UG: your liked songs, your playlists ("lists"), or one playlist's songs ("list").
  function askUg(fields) {
    return new Promise((ok, no) => {
      const id = ++likedAsked;
      const timer = setTimeout(() => { likedWaiting.delete(id); no(new Error("Couldn't reach Ultimate Guitar")); }, 20000);
      likedWaiting.set(id, { ok, no, timer });
      postMessage({ mk: "mk-liked", id, ...fields }, location.origin);
    });
  }

  function getLiked(fresh = false) {
    if (likedLoading) return likedLoading;
    likedLoading = askUg({ fresh })
      .then((v) => { liked = v; likedError = ""; })
      .catch((err) => { likedError = err.message; })
      .finally(() => { likedLoading = null; if (!$("liked").hidden && tab === "liked") drawSongs(); });
    return likedLoading;
  }

  // Your playlists on UG: [{ id, name, count, songs, loading, error }], where songs come when you open one. Their ids
  // begin with "ug:".
  let ugLists = null;
  let ugLoading = null;
  let ugError = "";
  const ugById = (id) => ugLists?.find((l) => l.id === id);
  const drawLists = () => {
    if ($("liked").hidden) return;
    if (tab === "lists") drawSongs();
    if (menu) drawMenu();
  };
  function getUgLists(fresh = false) {
    if (ugLoading) return;
    ugError = "";
    ugLoading = askUg({ what: "lists", fresh })
      .then((v) => { ugLists = v.items.map((l) => ({ ...l, id: `ug:${l.id}`, songs: null, loading: false, error: "" })); })
      .catch((err) => { ugError = err.message; })
      .finally(() => { ugLoading = null; drawLists(); });
  }
  function getUgSongs(l, fresh = false) {
    if (l.loading) return;
    l.loading = true;
    l.error = "";
    askUg({ what: "list", list: l.id.slice(3), fresh })
      .then((v) => { l.songs = v.items; l.count = v.items.length; })
      .catch((err) => { l.error = err.message; })
      .finally(() => { l.loading = false; if (openList === l.id) drawLists(); });
  }

  let tab = "liked"; // the box's tab: "liked", "lists" (Playlists) or "find" (Search songs)
  let openList = null; // the id of the playlist that's open in Playlists
  const queries = { liked: "", lists: "", find: "" }; // what's typed in each tab, until the box closes

  // When you last opened each song: { opened: { tab id: time } }, which store.js keeps.
  let library = null;
  let libraryAsked = 0;
  const libraryWaiting = new Map();

  addEventListener("message", (e) => {
    if (e.source !== window || e.data?.mk !== "mk-library-reply") return;
    const w = libraryWaiting.get(e.data.id);
    if (!w) return;
    libraryWaiting.delete(e.data.id);
    clearTimeout(w.timer);
    if (e.data.ok && e.data.value?.opened) w.ok((library = e.data.value));
    else w.no(new Error(e.data.error || "no answer"));
  });

  function askLibrary(op, fields = {}) {
    return new Promise((ok, no) => {
      const id = ++libraryAsked;
      const timer = setTimeout(() => { libraryWaiting.delete(id); no(new Error("timeout")); }, 4000);
      libraryWaiting.set(id, { ok, no, timer });
      postMessage({ mk: "mk-library", id, op, ...fields }, location.origin);
    });
  }

  async function getLibrary() {
    await askLibrary("get").catch(() => {});
    if (!$("liked").hidden && tab === "liked" && prefs.likedOrder === "opened") drawSongs();
  }

  const songCount = (n) => `${n} ${n === 1 ? "song" : "songs"}`;

  // The song that's open now, as your lists on UG give it.
  function songHere() {
    const t = window.UGAPP?.store?.page?.data?.tab;
    return { id: song.id, song: song.name, artist: song.artist, type: String(t?.type || ""), version: Number(t?.version) || 1, url: location.origin + location.pathname };
  }

  // A line at the bottom of the box: what just happened.
  function say(words) {
    if ($("lkStatus")) $("lkStatus").innerHTML = words ? `<span>${esc(words)}</span>` : "";
  }

  const TABS = [["liked", "Liked"], ["lists", "Playlists"], ["find", "Search songs"]];

  function showLiked(open, back = false) {
    const p = $("liked");
    if (open === !p.hidden) return;
    p.hidden = !open;
    $("likedBtn")?.setAttribute("aria-expanded", String(open));
    hideMenu();
    if (!open) {
      p.innerHTML = "";
      if (back) $("likedBtn")?.focus();
      return;
    }
    hidePop();
    if (!prefs.liked) { prefs.liked = true; savePrefs(); }
    openList = null;
    queries.liked = queries.lists = queries.find = "";
    p.innerHTML = `<div class="lk-box">
      <div class="lk-top"><div class="lk-tabs" role="tablist" aria-label="Your songs">${TABS.map(([v, label]) =>
        `<button type="button" role="tab" data-tab="${v}" id="lkTab-${v}" aria-controls="lkList">${label}</button>`).join("")}</div>
        <button type="button" class="close" id="lkClose" aria-label="Close your songs" title="Close (Esc)">${icon("x", 16)}</button></div>
      <label class="lk-q">${icon("search", 20)}<input type="search" id="lkQ" autocomplete="off" spellcheck="false"><kbd>Esc</kbd></label>
      <div class="lk-head" id="lkHead"></div>
      <ul class="lk-list" id="lkList"></ul>
      <p class="lk-status" id="lkStatus" role="status"></p></div>`;
    p.onclick = (e) => { if (e.target === p) showLiked(false, true); }; // a click outside the box closes it
    $("lkClose").onclick = () => showLiked(false, true);
    for (const b of p.querySelectorAll("[data-tab]")) b.onclick = () => { setTab(b.dataset.tab); $("lkQ").focus(); };
    p.querySelector(".lk-tabs").onkeydown = (e) => {
      const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!by) return;
      e.preventDefault();
      const next = TABS[(TABS.findIndex(([v]) => v === tab) + by + TABS.length) % TABS.length][0];
      setTab(next);
      $(`lkTab-${next}`).focus();
    };
    const q = $("lkQ");
    q.oninput = () => { queries[tab] = q.value; drawSongs(); };
    q.onkeydown = (e) => {
      const first = $("lkList").querySelector(".lk-go");
      if (e.key === "ArrowDown" && first) { e.preventDefault(); first.focus(); }
      else if (e.key === "Enter" && first) { e.preventDefault(); first.click(); }
      // Esc stops a song that's opening, then clears the search, then closes the box. (Keys typed here don't reach the page's own Esc.)
      else if (e.key === "Escape") {
        e.preventDefault();
        if (opening) stopOpening(true);
        else if (q.value) { q.value = ""; q.oninput(); }
        else showLiked(false, true);
      }
    };
    // Up and down move through the list, and up from the first row goes back to the search.
    $("lkList").onkeydown = (e) => {
      const li = e.target.closest?.("li");
      if (e.key === "Escape" && opening) { e.preventDefault(); e.stopPropagation(); stopOpening(true); return; }
      if (!li || !/^Arrow/.test(e.key)) return;
      e.preventDefault();
      if (e.key === "ArrowDown" || e.key === "ArrowUp") (((e.key === "ArrowDown" ? li.nextElementSibling : li.previousElementSibling)?.querySelector(".lk-go")) || (e.key === "ArrowUp" ? q : e.target)).focus();
    };
    // A plain click opens the song here, after any unsaved note is saved; Cmd/Ctrl-click opens a new tab as usual.
    $("lkList").onclick = (e) => {
      const el = e.target.closest?.("a, button");
      if (!el) return;
      if (el.dataset.list) return showList(el.dataset.list);
      if (el.target === "_blank" || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      openLiked(el.href);
    };
    $("lkList").onscroll = () => hideMenu();
    setTab("liked");
    q.focus();
    q.select();
    if (!liked) getLiked();
    getLibrary();
  }

  function setTab(v) {
    tab = v;
    openList = null;
    if (v === "lists" && !ugLists) getUgLists();
    showTab();
  }
  function showList(id) {
    openList = id;
    queries.lists = "";
    const onUg = ugById(id);
    if (onUg && !onUg.songs) getUgSongs(onUg);
    showTab();
    $("lkQ").focus();
  }
  function showTab() {
    hideMenu();
    say("");
    for (const b of root.querySelectorAll(".lk-tabs [data-tab]")) {
      b.setAttribute("aria-selected", String(b.dataset.tab === tab));
      b.tabIndex = b.dataset.tab === tab ? 0 : -1;
    }
    const q = $("lkQ");
    q.placeholder = tab === "liked" ? "Search your liked songs" : tab === "find" ? "Song or artist" : openList ? "Search this playlist" : "Search your playlists";
    q.setAttribute("aria-label", q.placeholder);
    q.value = queries[tab];
    drawHead();
    drawSongs();
    $("lkList").scrollTop = 0;
  }

  // ---- opening a song

  // The song's row says so as soon as you press it, since its page can take seconds to come. Chrome doesn't tell this
  // page when that fails or you stop it, so the row goes back to normal by itself after 15 s, on Escape, and when you
  // come back to this page.
  let opening = ""; // the address of the song that's opening
  let openingTimer = 0;
  function stopOpening(cancel = false) {
    clearTimeout(openingTimer);
    if (!opening) return;
    opening = "";
    if (cancel) stop();
    drawOpening();
  }
  function drawOpening() {
    for (const li of $("lkList")?.querySelectorAll("li[data-song]") || []) {
      const a = li.querySelector(".lk-go"), on = !!opening && a.href === opening;
      a.toggleAttribute("aria-busy", on);
      if (on) a.setAttribute("aria-busy", "true");
      const w = li.querySelector(".lk-wait");
      if (on && !w) {
        li.insertAdjacentHTML("beforeend", `<span class="lk-wait" role="status"><i></i>Opening…</span>`);
        li.scrollIntoView({ block: "nearest" });
      } else if (!on) w?.remove();
    }
  }
  addEventListener("pagehide", () => clearTimeout(openingTimer));
  addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    stopOpening();
    if (song) askLibrary("opened", { song: song.id }).catch(() => {});
  });

  async function openLiked(url) {
    if (new URL(url).pathname === location.pathname) return showLiked(false, true); // it's the song that's open now
    clearTimeout(openingTimer);
    opening = url;
    drawOpening();
    openingTimer = setTimeout(stopOpening, 15000);
    if (notesDirty) await saveNotes();
    if (opening === url) location.href = url; // unless you pressed Escape while the note was saving
  }

  // ---- adding the open song to your lists on UG

  // The row under the search: what's listed and what you can do with it.
  function drawHead() {
    const h = $("lkHead");
    if (!h) return;
    const addBtn = `<button type="button" class="lk-btn" id="plAdd" aria-haspopup="dialog" aria-expanded="false" title="Add the song that's open now to your liked songs or playlists on Ultimate Guitar">${icon("plus", 13)}Add this song</button>`;
    h.hidden = tab === "find";
    const onUg = tab === "lists" ? ugById(openList) : null;
    if (openList && !onUg && ugLists) openList = null; // deleted on UG
    if (tab === "liked") {
      h.innerHTML = `<h2 id="lkCount"></h2>
        <span class="seg" role="group" aria-label="Order">${[["recent", "Last liked", "The songs you liked last come first"], ["opened", "Last opened", "The songs you opened last come first"], ["az", "A–Z", "By artist, then song"]].map(([v, label, t]) =>
          `<button type="button" data-order="${v}" aria-pressed="${(prefs.likedOrder || "recent") === v}" title="${t}">${label}</button>`).join("")}</span>
        ${addBtn}
        <button type="button" class="close" id="lkFresh" aria-label="Load the list again" title="Load the list again">${icon("refresh-cw", 14)}</button>`;
      $("plAdd").onclick = showMenu;
      $("lkFresh").onclick = () => { liked = null; getLiked(true); drawSongs(); };
      for (const b of h.querySelectorAll("[data-order]")) b.onclick = () => {
        prefs.likedOrder = b.dataset.order;
        savePrefs();
        for (const x of h.querySelectorAll("[data-order]")) x.setAttribute("aria-pressed", String(x === b));
        drawSongs();
        $("lkList").scrollTop = 0;
      };
    } else if (onUg) {
      h.innerHTML = `<button type="button" class="close" id="plBack" aria-label="Back to your playlists" title="Back to your playlists">${icon("chevron-left", 16)}</button>
        <h2 title="${esc(onUg.name)}"><b>${esc(onUg.name)}</b><span id="lkCount"></span></h2>
        ${addBtn}
        <button type="button" class="close" id="lkFresh" aria-label="Load the playlist again" title="Load the playlist again">${icon("refresh-cw", 14)}</button>`;
      $("plBack").onclick = () => { setTab("lists"); $("lkQ").focus(); };
      $("plAdd").onclick = showMenu;
      $("lkFresh").onclick = () => { onUg.songs = null; getUgSongs(onUg, true); drawSongs(); };
    } else if (tab === "lists") {
      h.innerHTML = `<h2 id="lkCount"></h2>${addBtn}
        <button type="button" class="close" id="lkFresh" aria-label="Load your Ultimate Guitar playlists again" title="Load your Ultimate Guitar playlists again">${icon("refresh-cw", 14)}</button>`;
      $("lkFresh").onclick = () => { ugLists = null; getUgLists(true); drawSongs(); };
      $("plAdd").onclick = showMenu;
    }
  }

  // UG has no other way in: attunr works the Save button on UG's own page, behind Reader view, as you would. Its menu lists
  // your playlists as options, each with the playlist's id and whether the song is in it. On a song you haven't saved, the
  // button first saves it to My tabs, your liked songs. It's found by its heart, so UG's language doesn't matter.
  const ugHeart = (b) => b.querySelector("path")?.getAttribute("d") || "";
  const ugSave = () => [...document.querySelectorAll("button[aria-expanded]")].find((b) => /^M(2\.61 9\.7|14 2c2\.485)/.test(ugHeart(b)));
  const ugSaved = () => { const b = ugSave(); return !!b && ugHeart(b).startsWith("M2.61"); };
  const ugOptions = () => [...document.querySelectorAll('[role="dialog"] [role="option"][data-key]')];
  const ugOption = (key) => ugOptions().find((o) => o.dataset.key === key);
  const ugOpen = () => ugSave()?.getAttribute("aria-expanded") === "true";
  // UG's open menu: the dialog with a heart in it.
  const ugMenu = () => [...document.querySelectorAll('[role="dialog"]')].find((d) => [...d.querySelectorAll("button")].some((b) => /^M(2\.61|14 2c2)/.test(ugHeart(b))));
  const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
  async function until(test) {
    for (const end = Date.now() + 6000; !test(); await pause(50)) if (Date.now() > end) throw new Error("timeout");
  }
  // One piece of work on UG's page at a time. UG's menu takes the focus when it opens and closes when it loses it, so
  // until the work is done only attunr's own parts can take the focus: you keep typing here, and the menu stays open.
  let ugTurn = Promise.resolve();
  function onUgPage(work) {
    const turn = ugTurn.then(async () => {
      if (!ugSave()) throw new Error("no button");
      const focus = HTMLElement.prototype.focus;
      HTMLElement.prototype.focus = function (...how) { if (this === host || this.getRootNode() === root) focus.apply(this, how); };
      try {
        return await work();
      } finally {
        if (ugOpen()) ugSave().click();
        await pause(300); // UG gives the focus back a moment after its menu closes
        HTMLElement.prototype.focus = focus;
      }
    });
    ugTurn = turn.catch(() => {});
    return turn;
  }
  // Opens UG's menu and does the work in it. A press or a scroll can close the menu halfway: then it starts again, up to
  // 3 times, so the work must look at what's there before it changes it.
  const inUgMenu = (work) => onUgPage(async () => {
    for (let go = 1; ; go++) {
      try {
        if (!ugOpen()) ugSave().click();
        await until(ugOpen);
        await until(() => still() && (ugLists?.length ? ugOptions().length : ugMenu()));
        return await work();
      } catch (err) {
        if (err.message !== "closed" || go === 3) throw err;
      }
    }
  });
  function still() {
    if (!ugOpen()) throw new Error("closed");
    return true;
  }
  // Puts the open song in a playlist or takes it out.
  const tickOnUg = (key, on) => inUgMenu(async () => {
    const is = () => ugOption(key)?.getAttribute("aria-selected") === String(on);
    await until(() => still() && ugOption(key));
    await pause(100);
    if (is()) return;
    ugOption(key).click();
    await until(() => is() || !still());
    await pause(300);
  });
  // Fills in UG's Create playlist form. It's sent once: nothing here tries again.
  const createOnUg = (name) => inUgMenu(async () => {
    const buttons = [...ugMenu().querySelectorAll("button")];
    (buttons.find((b) => ugHeart(b).startsWith("M10 18a8 8")) || buttons.at(-1)).click();
    const field = () => document.querySelector('[role="dialog"] form input[name="name"]');
    await until(field);
    const box = field().closest('[role="dialog"]'), send = box.querySelector('[type="submit"]');
    try {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(field(), name);
      field().dispatchEvent(new Event("input", { bubbles: true }));
      await until(() => !send.disabled);
      send.click();
      await until(() => !field());
    } catch (err) {
      if (field()) box.querySelector('button[type="button"]')?.click(); // closes the form
      throw err;
    }
  });

  // The menu of Add this song: New playlist, your liked songs and your playlists on UG. They're the ones the box has already
  // loaded, so they show at once; the ticks where the open song is in one come from UG's menu a moment later. A press on a
  // playlist adds the song or takes it out, and the menu stays open so the song can go in several. Its field finds a
  // playlist. Escape or a press anywhere else closes it.
  let menu = null; // { song, reading: until the ticks are known, naming: a new playlist's name is being typed, busy: the row that's changing, error }
  let ticks = null; // { song: its id, in: the ids of the playlists it's in }, as last read
  const isIn = (id) => ticks?.song === song.id && ticks.in.has(id);
  function showMenu() {
    if (menu) return hideMenu();
    const t = songHere(), mine = (menu = { song: t, reading: null, naming: false, busy: "", error: "" });
    const m = document.createElement("div");
    m.className = "lk-menu";
    m.id = "lkMenu";
    m.setAttribute("role", "dialog");
    m.setAttribute("aria-label", `Add ${t.song} to a playlist`);
    m.innerHTML = `<h3></h3>
      <label class="find">${icon("search", 15)}<input autocomplete="off" spellcheck="false" aria-label="Find a playlist" placeholder="Find a playlist"></label>
      <form class="lk-name" hidden><input maxlength="60" autocomplete="off" aria-label="Playlist name" placeholder="Playlist name"><button class="lk-btn">Create</button></form>
      <div class="pls"></div><p class="err" role="alert" hidden></p>
      <p class="note" hidden>Adding it to a playlist also saves it to your liked songs.</p>`;
    $("liked").append(m);
    const input = m.querySelector(".find input");
    input.oninput = () => { drawMenu(); m.querySelector(".pls").scrollTop = 0; };
    m.querySelector("form").onsubmit = (e) => { e.preventDefault(); if (!menu.busy) createList(m.querySelector("form input").value); };
    m.onkeydown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        return menu.naming && !menu.busy ? nameList(false) : hideMenu(true);
      }
      if (menu.naming) return;
      const all = [...m.querySelectorAll(".it:not(:disabled)")], i = all.indexOf(root.activeElement);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (!all.length) return;
        e.preventDefault();
        if (e.key === "ArrowUp" && i <= 0) input.focus();
        else all[Math.min(all.length - 1, i + (e.key === "ArrowDown" ? 1 : -1))].focus();
      } else if (e.key === "Enter" && e.target === input && !e.isComposing) {
        e.preventDefault();
        if (!input.value.trim() || !all.length) return;
        const first = all.find((b) => b.dataset.pl !== "new") || all[0]; // New playlist only when nothing matches
        if (first.getAttribute("aria-pressed") === "true") first.focus(); // it's in there already: Enter doesn't take it out
        else first.click();
      }
    };
    // Opening UG's menu on a song that isn't saved would save it, so there it waits for your press.
    if (ugSaved()) mine.reading = readTicks().finally(() => { mine.reading = null; if (menu === mine) drawMenu(); });
    if (!ugLists) getUgLists();
    drawMenu();
    input.focus();
  }
  // Without an answer the lists still work: a press then adds the song.
  const readTicks = () => inUgMenu(() => ugOptions().filter((o) => o.getAttribute("aria-selected") === "true").map((o) => `ug:${o.dataset.key}`))
    .then((ids) => { ticks = { song: song.id, in: new Set(ids) }; }, () => {});
  // Turns the list into the field for a new playlist's name, and back.
  function nameList(on) {
    const m = $("lkMenu"), [find, name] = m.querySelectorAll("input");
    menu.naming = on;
    menu.error = "";
    if (on) name.value = find.value.trim();
    drawMenu();
    (on ? name : find).focus();
  }
  function hideMenu(back = false) {
    if (!menu) return;
    menu = null;
    $("lkMenu")?.remove();
    $("plAdd")?.setAttribute("aria-expanded", "false");
    if (back) ($("plAdd") || $("lkQ"))?.focus();
  }
  function placeMenu() {
    const m = $("lkMenu"), b = $("plAdd")?.getBoundingClientRect();
    if (!m || !b) return;
    m.style.left = Math.max(8, Math.min(innerWidth - m.offsetWidth - 8, b.right - m.offsetWidth)) + "px";
    m.style.top = Math.max(8, b.bottom + 4 + m.offsetHeight > innerHeight - 8 ? b.top - m.offsetHeight - 4 : b.bottom + 4) + "px";
  }
  const markIn = (id, on) => {
    if (ticks?.song !== song.id) ticks = { song: song.id, in: new Set() };
    ticks.in[on ? "add" : "delete"](id);
  };
  // Shows what came of a change in the menu, the list behind it and the line at the bottom of the box.
  function changed(mine, wasSaved, bad, words, focus) {
    mine.busy = "";
    mine.error = bad;
    if (!wasSaved && ugSaved()) { liked = null; getLiked(true); }
    if ($("liked").hidden) return;
    if (tab === "lists") { drawHead(); drawSongs(); }
    if (words) say(words);
    if (menu === mine) drawMenu(focus);
  }
  // Adds the open song to a playlist or takes it out, or saves it to your liked songs (id "liked").
  async function changeUg(id) {
    const mine = menu, t = mine.song, wasSaved = ugSaved(), l = ugById(id);
    mine.busy = id;
    mine.error = "";
    drawMenu();
    let add = !isIn(id);
    if (mine.reading) { // pressed before the ticks came: it was a press to add
      await mine.reading;
      if (add && isIn(id)) return changed(mine, wasSaved, "", `“${t.song}” is already in “${l.name}”.`, id);
    }
    try {
      if (l) await tickOnUg(id.slice(3), add);
      else await onUgPage(async () => { // the press on Save is what saves it
        if (!ugSaved()) ugSave().click();
        await until(ugSaved);
        await pause(300);
      });
    } catch {
      return changed(mine, wasSaved, "Ultimate Guitar didn't take that change. Try again, or use Save on its page.", "", id);
    }
    if (l) {
      markIn(id, add);
      const now = ugById(id); // the lists may have loaded again meanwhile
      if (now) {
        now.count = Math.max(0, now.count + (add ? 1 : -1));
        if (now.songs) now.songs = add ? [...now.songs.filter((x) => x.id !== t.id), t] : now.songs.filter((x) => x.id !== t.id);
      }
      askUg({ what: "lists", fresh: true }).catch(() => {}); // so the next song's page doesn't get the old lists
    }
    changed(mine, wasSaved, "", !l ? `Saved “${t.song}” to your liked songs.` : add ? `Added “${t.song}” to “${l.name}”.` : `Removed “${t.song}” from “${l.name}”.`, id);
  }
  // Makes a playlist on UG, then puts the open song in it.
  async function createList(typed) {
    const mine = menu, t = mine.song, wasSaved = ugSaved(), name = typed.replace(/\s+/g, " ").trim();
    const wrong = !name ? "Type a name for the playlist." : ugLists.some((l) => l.name.toLowerCase() === name.toLowerCase()) ? "You already have a playlist with that name." : "";
    mine.error = wrong;
    if (!wrong) mine.busy = "new";
    drawMenu();
    if (wrong) return;
    const before = new Set(ugLists.map((l) => l.id));
    let made = null;
    try {
      await createOnUg(name);
      for (let go = 0; !made && go < 4; go++) {
        await pause(500);
        const now = (await askUg({ what: "lists", fresh: true })).items;
        ugLists = now.map((l) => ({ songs: null, loading: false, error: "", ...ugById(`ug:${l.id}`), ...l, id: `ug:${l.id}` }));
        made = ugLists.find((l) => l.name === name && !before.has(l.id));
      }
      if (!made) throw new Error("not listed");
      mine.naming = false;
      await tickOnUg(made.id.slice(3), true);
    } catch {
      return changed(mine, wasSaved, made ? `Made “${name}”, but the song isn't in it yet. Press it to add the song.` : "Ultimate Guitar didn't confirm the new playlist. Check your playlists there before you try again.", "", made?.id);
    }
    markIn(made.id, true);
    made.count = Math.max(1, made.count);
    if (menu === mine) $("lkMenu").querySelector(".find input").value = "";
    changed(mine, wasSaved, "", `Made “${name}” with “${t.song}” in it.`, made.id);
  }
  function drawMenu(focus = root.activeElement?.dataset?.pl) {
    const m = $("lkMenu"), pls = m.querySelector(".pls"), err = m.querySelector(".err"), form = m.querySelector("form"), saved = ugSaved();
    $("plAdd")?.setAttribute("aria-expanded", "true");
    err.textContent = menu.error;
    err.hidden = !menu.error;
    m.querySelector("h3").textContent = menu.naming ? `New playlist with “${menu.song.song}”` : `Add “${menu.song.song}” to`;
    const problem = !ugLists && ugError === "signed-out" ? "Sign in to Ultimate Guitar to add this song."
      : !ugSave() ? "Ultimate Guitar's Save button isn't on this page, so attunr can't add this song."
      : !ugLists && ugError ? `Your playlists didn't load: ${ugError}.`
      : !ugLists ? "Loading your playlists…" : "";
    m.querySelector(".note").hidden = saved || !!problem;
    m.querySelector(".find").hidden = pls.hidden = menu.naming;
    form.hidden = !menu.naming;
    form.querySelector("button").disabled = menu.busy === "new";
    form.querySelector("button").textContent = menu.busy === "new" ? "Creating…" : "Create";
    if (problem) pls.innerHTML = `<p class="none">${esc(problem)}</p>`;
    else if (!menu.naming) {
      const words = fold(m.querySelector(".find input").value).split(/\s+/).filter(Boolean);
      // The playlist that's open comes first.
      const lists = [{ id: "liked", name: "Liked songs" }, ...ugLists.slice().sort((a, b) => (b.id === openList) - (a.id === openList))];
      const shown = lists.filter((l) => words.every((w) => fold(l.name).includes(w)));
      pls.innerHTML = `<button type="button" class="it new" data-pl="new">${icon("plus", 15)}<span>New playlist</span></button>` + (shown.map((l) => {
        const on = l.id === "liked" ? saved : isIn(l.id);
        return `<button type="button" class="it" data-pl="${esc(l.id)}" aria-pressed="${on}"${menu.busy === l.id ? ' aria-busy="true"' : ""}${
          l.id === "liked" && on ? ' disabled title="To take it out, use Saved on Ultimate Guitar\'s page"' : ""}><span>${marked(l.name, words)}</span>${icon("check", 15)}</button>`;
      }).join("") || `<p class="none">No playlist matches.</p>`);
      for (const b of pls.querySelectorAll("[data-pl]")) b.onclick = () => {
        if (menu.busy) return;
        if (b.dataset.pl === "new") nameList(true);
        else changeUg(b.dataset.pl);
      };
      if (focus) (pls.querySelector(`[data-pl="${CSS.escape(focus)}"]:not(:disabled)`) || m.querySelector(".find input")).focus();
    }
    placeMenu();
  }
  // With the menu open, a press outside it only closes it.
  $("liked").addEventListener("click", (e) => {
    if (!menu || e.target.closest?.("#lkMenu, #plAdd") || !e.target.isConnected) return;
    e.preventDefault();
    e.stopPropagation();
    hideMenu(true);
  }, true);
  addEventListener("resize", placeMenu);

  // Lower case and without accents, so "beyonce" finds Beyoncé.
  const fold = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

  // The song's name with the searched words marked.
  function marked(text, words) {
    if (!words.length) return esc(text);
    const f = fold(text);
    const hit = new Array(text.length).fill(false);
    for (const w of words) for (let i = f.indexOf(w); i >= 0; i = f.indexOf(w, i + 1)) hit.fill(true, i, i + w.length);
    // fold() keeps one character for each of the name's (accents go, letters stay), except for rare letters that
    // decompose into two: then mark nothing rather than the wrong letters.
    if (f.length !== text.length) return esc(text);
    let out = "", on = false;
    for (let i = 0; i < text.length; i++) {
      if (hit[i] !== on) { out += on ? "</mark>" : "<mark>"; on = hit[i]; }
      out += esc(text[i]);
    }
    return out + (on ? "</mark>" : "");
  }

  // The box's list: your liked songs, your playlists, one playlist's songs, or the way to UG's search.
  function drawSongs() {
    const list = $("lkList");
    if (!list) return;
    const at = root.activeElement?.closest?.("#lkList li[data-song]")?.dataset.song; // the row with the focus keeps it
    list.setAttribute("aria-label", tab === "liked" ? "Your liked songs" : tab === "find" ? "Search Ultimate Guitar" : ugById(openList)?.name || "Your playlists");
    const count = (t) => { if ($("lkCount")) $("lkCount").textContent = t; };
    const msg = (html) => { list.innerHTML = `<li><p class="lk-msg">${html}</p></li>`; count(""); };
    const typed = queries[tab].trim();
    if (tab === "find") {
      // UG's own search page, in a new tab. attunr doesn't load it or read what it finds.
      if (!typed) return msg("Type a song or an artist and press Enter. Results open on Ultimate Guitar in a new tab.");
      const url = `https://www.ultimate-guitar.com/search.php?search_type=title&value=${encodeURIComponent(typed.toWellFormed?.() ?? typed)}`;
      list.innerHTML = `<li><a class="lk-go first ext" href="${esc(url)}" target="_blank" rel="noopener"><span style="flex:1;min-width:0"><span class="s">Search Ultimate Guitar for “${esc(typed)}”</span>
        <span class="a">Opens in a new tab</span></span>${icon("external-link", 16)}</a></li>`;
      return;
    }
    const words = fold(typed).split(/\s+/).filter(Boolean);
    const matching = (all, of) => (words.length ? all.filter((t) => { const h = fold(of(t)); return words.every((w) => h.includes(w)); }) : all.slice());
    if (tab === "lists" && !ugById(openList)) {
      const all = ugLists || [], shown = matching(all, (l) => l.name);
      const row = root.activeElement?.closest?.("#lkList [data-list]")?.dataset.list; // the row with the focus keeps it
      const note = ugLoading ? "Loading your Ultimate Guitar playlists…"
        : ugError === "signed-out" ? `Sign in to Ultimate Guitar to see your playlists there, then press ${icon("refresh-cw", 13)} above.`
        : ugError ? `Your Ultimate Guitar playlists didn't load: ${esc(ugError)}. Press ${icon("refresh-cw", 13)} above to try again.` : "";
      if (!all.length && note) return msg(note);
      if (!all.length) return msg("You have no playlists on Ultimate Guitar yet. Make one there, under Save on a song's page.");
      if (!shown.length) msg(`No playlist matches “${esc(typed)}”.`);
      else list.innerHTML = shown.map((l) => `<li><button type="button" class="lk-go${words.length ? " first" : ""}" data-list="${esc(l.id)}"><span class="s">${marked(l.name, words)}</span>
        <span class="a">${songCount(l.count)}</span></button></li>`).join("") + (note ? `<li><p class="lk-msg">${note}</p></li>` : "");
      if (row) list.querySelector(`[data-list="${CSS.escape(row)}"]`)?.focus();
      count(`${words.length ? `${shown.length} of ` : ""}${all.length} ${all.length === 1 ? "playlist" : "playlists"}`);
      return;
    }
    const own = tab === "lists" ? ugById(openList) : null; // the playlist that's open
    if (own && !own.songs) return msg(own.loading || !own.error ? "Loading this playlist…"
      : own.error === "signed-out" ? `Sign in to Ultimate Guitar to see this playlist, then press ${icon("refresh-cw", 13)} above.`
      : `This playlist didn't load: ${esc(own.error)}. Press ${icon("refresh-cw", 13)} above to try again.`);
    if (!own && !liked) {
      if (likedLoading || !likedError) return msg("Loading your liked songs…");
      return msg(likedError === "signed-out"
        ? `Sign in to Ultimate Guitar to see your liked songs, then press ${icon("refresh-cw", 13)} above.`
        : `Your liked songs didn't load: ${esc(likedError)}. Press ${icon("refresh-cw", 13)} above to try again.`);
    }
    const all = own ? own.songs : liked.items;
    const shown = matching(all, (t) => `${t.song} ${t.artist} ${t.type}`);
    if (!own && prefs.likedOrder === "az")
      shown.sort((a, b) => a.artist.localeCompare(b.artist, undefined, { sensitivity: "base" }) || a.song.localeCompare(b.song, undefined, { sensitivity: "base" }));
    // Songs you haven't opened since attunr began to note it come after the others, the last liked first.
    if (!own && prefs.likedOrder === "opened") shown.sort((a, b) => (library?.opened?.[b.id] || 0) - (library?.opened?.[a.id] || 0));
    if (!all.length) {
      msg(own ? "This playlist is empty. Press Add this song above to add the song that's open now."
        : "You haven't liked any songs on Ultimate Guitar yet. Press Add this song above to save the song that's open now.");
      return count(songCount(0));
    }
    if (!shown.length) {
      msg(`No ${own ? "song in this playlist" : "liked song"} matches “${esc(typed)}”.`);
      return count(`0 of ${songCount(all.length)}`);
    }
    count(`${words.length ? `${shown.length} of ` : ""}${songCount(all.length)}`);
    list.innerHTML = shown.map((t) => {
      const here = t.id === song?.id;
      const kind = [t.type, t.version > 1 ? `ver ${t.version}` : ""].filter(Boolean).join(" · ");
      return `<li data-song="${esc(t.id)}"><a class="lk-go${words.length ? " first" : ""}" href="${esc(t.url)}"${here ? ' aria-current="page"' : ""}><span class="s">${marked(t.song, words)}</span>
        <span class="a">${marked(t.artist, words)}${kind ? ` · ${esc(kind)}` : ""}</span></a></li>`;
    }).join("");
    if (opening) drawOpening();
    if (at) list.querySelector(`li[data-song="${CSS.escape(at)}"] .lk-go`)?.focus();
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

  // In Reader view the button shows its key, Space.
  function drawScrollBtn() {
    const key = $("reader").hidden ? "" : `<kbd>Space</kbd>`;
    $("scroll").innerHTML = `${icon(scrolling ? "pause" : "chevrons-down")}<span>${scrolling ? "Pause" : "Autoscroll"}</span>${key}`;
  }

  function setScrolling(on) {
    scrolling = on;
    last = 0;
    carry = 0;
    drawScrollBtn();
    $("reader").classList.toggle("scrolling", on); // no notes are added or changed while it scrolls
    if (on) setPicking(false);
    if ($("snoteText")) $("snoteText").readOnly = on;
    $("scroll").setAttribute("aria-pressed", String(on));
    if (on) requestAnimationFrame(tick);
  }

  function setSpeed(d) {
    prefs.speed += d;
    drawSpeed();
    savePrefs();
  }

  // ---------------------------------------------------------------- metronome

  // In Reader view: attunr's click or a drum groove (metro.ts, in theory.js), scheduled a little ahead on the audio clock so
  // the beat stays even when the page is busy. It starts at the tab's own tempo and beats in a bar; a tab with no tempo
  // starts at the last one set.
  const metro = new T.Metro(prefs, savePrefs);
  let audio = null; // the metronome's and the recorder's, so takes sit on the beat
  let out = null; // what the metronome plays into
  let redrawMetro = () => {}; // the settings' panel, when one of them changes elsewhere

  const metroLabel = (on) => `${icon(on ? "square" : "play", 13)}<span>${on ? "Stop" : "Start"}</span>`;
  const muteLabel = () => `${icon(prefs.muted ? "volume-x" : "volume-2", 14)}<span>Mute</span>`;

  function startAudio() {
    if (!audio) {
      audio = new AudioContext();
      out = audio.createGain();
      out.gain.value = prefs.muted ? 0 : 0.8;
      out.connect(audio.destination);
    }
    audio.resume();
  }

  // The settings' popover sits beside its cog, like the tuner's: to the right of a left toolbar, to the left of a right one, under a top one.
  function placeCfg() {
    const pop = $("mcfg"), b = $("metroCfg").getBoundingClientRect();
    const bar = $("readerBtn")?.closest(".bar")?.getBoundingClientRect();
    let left, floor;
    const fit = (wide) => {
      pop.classList.toggle("wide", wide);
      $("metroSet").classList.toggle("two", wide);
      const w = pop.offsetWidth;
      left = prefs.bar === "right" ? b.left - w - 8 : prefs.bar === "left" ? b.right + 8 : b.left;
      left = Math.max(8, Math.min(innerWidth - w - 8, left));
      // Above the page's bar at the bottom (Reader view, Autoscroll, Theory), which sits over Reader view.
      floor = bar?.height && bar.left < left + w && bar.right > left ? bar.top : innerHeight;
      pop.style.maxHeight = Math.max(120, floor - 16) + "px";
      return pop.scrollHeight <= pop.clientHeight;
    };
    // Two columns where one would scroll, if the window has the width for them.
    if (!fit(false) && innerWidth >= 640) fit(true);
    const h = pop.offsetHeight;
    const top = prefs.bar === "top" ? b.bottom + 8 : b.top;
    pop.style.left = left + "px";
    pop.style.top = Math.max(8, Math.min(floor - h - 8, top)) + "px";
  }


  // Kept beside its cog and on the screen when the window changes size or the side panel scrolls while it's open.
  const keepCfg = (e) => {
    if ($("mcfg") && !$("mcfg").hidden && !(e.target instanceof Node && $("mcfg").contains(e.target))) placeCfg();
    if ($("tmenu") && !$("tmenu").hidden) placeThemes();
  };
  addEventListener("resize", keepCfg);
  root.addEventListener("scroll", keepCfg, true);

  function showCfg(open) {
    $("mcfg").hidden = !open;
    if (open) placeCfg();
    $("metroCfg").setAttribute("aria-expanded", String(open));
  }

  // The settings changed: the bar may have other beats, and Tap tempo another tempo.
  function metroChanged() {
    $("dots").innerHTML = T.metroDots(metro);
    if (metro.bpm !== Number.parseInt($("bpm").textContent, 10)) setBpm(0, metro.bpm);
    if (!$("mcfg").hidden) placeCfg(); // click and drums have panels of different heights
  }

  function drawDots() {
    if (!metro.playing) return;
    T.lightDots($("dots"), metro);
    requestAnimationFrame(drawDots);
  }

  function drawBpm() {
    const { bpm } = metro;
    $("bpm").textContent = `${bpm} bpm`;
    // Once the tempo is changed, the tab's own stays in sight in the section's bottom border.
    if ($("bpmHint")) $("bpmHint").hidden = bpm === song.bpm;
    $("bpmDown").disabled = bpm === BPM_MIN;
    $("bpmUp").disabled = bpm === BPM_MAX;
  }

  function setMetronome(on) {
    if (on) {
      startAudio();
      metro.start(audio, out, takeLine());
      requestAnimationFrame(drawDots);
    } else metro.stop();
    const b = $("metro");
    if (b) {
      b.innerHTML = metroLabel(on);
      b.setAttribute("aria-pressed", String(on));
    }
    $("dots")?.classList.remove("rest", "count");
    $("dots")?.querySelectorAll("i").forEach((d) => d.classList.remove("on"));
    drawRec(); // it says how a take will start
  }

  // Mute: no sound, but the beat goes on, on the dots.
  function setMuted(on) {
    prefs.muted = on;
    savePrefs();
    if (out) out.gain.setValueAtTime(on ? 0 : 0.8, audio.currentTime);
    $("mute").innerHTML = muteLabel();
    $("mute").setAttribute("aria-pressed", String(on));
  }

  // Double-click the tempo to type one: Enter or a click elsewhere keeps it, Escape leaves it as it was.
  function editBpm() {
    const o = $("bpm");
    if (o.querySelector("input")) return;
    o.innerHTML = `<input type="number" class="bpmIn" min="${BPM_MIN}" max="${BPM_MAX}" value="${metro.bpm}" aria-label="Tempo in bpm">`;
    const i = o.querySelector("input");
    let done = false;
    const end = (keep) => {
      if (done) return;
      done = true;
      const v = Number(i.value);
      if (keep && i.value !== "" && Number.isFinite(v)) setBpm(0, v);
      else drawBpm();
    };
    i.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === "Enter") end(true);
      else if (e.key === "Escape") end(false);
    };
    i.onblur = () => end(true);
    i.focus();
    i.select();
  }

  // One bpm up or down, or straight to `to` (typed in after a double-click on the tempo).
  function setBpm(d, to) {
    metro.setBpm(to ?? metro.bpm + d);
    drawBpm();
    if (!song?.bpm) {
      prefs.bpm = metro.bpm;
      savePrefs();
    }
  }

  // ---------------------------------------------------------------- recorder

  // Takes from the microphone, played back once or round and round. Over the metronome a take starts on a bar line and is
  // whole bars, so it loops in time. The takes stay in this page until you close or reload it: nothing is uploaded. The
  // microphone is on only while a take is being made.
  let takes = []; // { ...T.Take, name, saved }
  let playingTake = null; // { take, source, at } while one plays
  let recError = "";
  let recTick = 0;
  const recorder = new T.Recorder(
    () => (metro.playing ? { line: metro.nextBar(audio.currentTime), bar: metro.barSeconds, bpm: metro.bpm, beats: metro.beats } : null),
    () => {
      clearInterval(recTick);
      if (recorder.phase !== "idle") recTick = setInterval(drawRec, 250);
      drawRec();
    },
    (t) => {
      const silent = T.isSilent(t.samples), take = { ...t, name: `Take ${t.id}`, saved: false };
      if (silent) recError = "This take is silent. Check the input, and that it isn't muted.";
      takes.push(take);
      listInputs(); // Chrome gives the inputs' names once the microphone is allowed
      if (!$("reader").hidden && !prefs.barMin) {
        if (silent) showTakes(true);
        // Like a loop pedal: the loop carries on from where the take ended. Only where the toolbar's Stop loop is in sight.
        else if (prefs.recLoop && !document.hidden) playTake(take, take.end);
      }
      drawRec();
    },
  );

  // The inputs to record from. The one you choose is kept; if it is unplugged, it stays chosen and says so.
  let inputs = []; // { id, name }
  async function listInputs() {
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      inputs = all.filter((d) => d.kind === "audioinput" && d.label && d.deviceId && d.deviceId !== "default" && d.deviceId !== "communications")
        .map((d) => ({ id: d.deviceId, name: d.label }));
    } catch { inputs = []; }
    // Chrome can give an input a new id: then it's known by its name.
    const mine = prefs.recInput;
    const same = mine && !inputs.some((d) => d.id === mine.id) && inputs.find((d) => d.name === mine.name);
    if (same) { prefs.recInput = same; savePrefs(); }
    drawRec();
  }
  navigator.mediaDevices?.addEventListener("devicechange", () => { if ($("rpop").open) listInputs(); });
  function inputOptions() {
    const mine = prefs.recInput, gone = mine && !inputs.some((d) => d.id === mine.id);
    return `<option value="">Default input</option>${inputs.map((d) => `<option value="${esc(d.id)}" ${d.id === mine?.id ? "selected" : ""}>${esc(d.name)}</option>`).join("")}${
      gone ? `<option value="${esc(mine.id)}" selected>${esc(mine.name)}${inputs.length ? " (not connected)" : ""}</option>` : ""}`;
  }
  const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

  // As in attunr's looper: Record with the metronome stopped and Count-in ticked starts it, and the take begins on beat 1 after
  // the count. With the metronome already playing there is no count: the take begins on the next bar.
  let counted = false; // this take's count-in started the metronome
  function stopRecord() {
    const called = counted && recorder.phase === "waiting"; // stopped in the count: the metronome goes too
    counted = false;
    recorder.stop();
    if (called) setMetronome(false);
  }
  async function toggleRecord() {
    if (recorder.phase !== "idle") return stopRecord();
    counted = false;
    recError = "";
    showTakes(false); // the song in sight while you play
    stopTake(); // or the microphone would record it too
    startAudio();
    try {
      if (prefs.recInput) await listInputs();
      await recorder.start(audio, prefs.recInput?.id, () => {
        if (!metro.prefs.countIn || metro.playing) return;
        setMetronome(true);
        counted = true;
      });
    } catch (e) {
      const refused = e?.name === "NotAllowedError" || e?.name === "SecurityError";
      recError = refused && (await micGranted()) === "denied" ? "Chrome is blocking the microphone on this site. Press the icon to the left of the web address, turn Microphone on, then press Record."
        : refused ? "Recording needs the microphone. Press Record, then choose Allow when Chrome asks."
        : prefs.recInput ? `${prefs.recInput.name} could not be opened. Connect it or choose another input, then press Record.`
        : "The microphone could not be opened. Check that one is connected, then press Record.";
      showTakes(true);
    }
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden) stopRecord(); }); // a hidden tab doesn't record

  // While a take made at this tempo loops, the metronome starts on its next bar line.
  function takeLine() {
    const p = playingTake;
    if (!p?.take.bars || p.take.bpm !== metro.bpm || p.take.beats !== metro.beats) return undefined;
    const bar = p.take.seconds / p.take.bars, soon = audio.currentTime + 0.05;
    return p.at + Math.max(0, Math.ceil((soon - p.at) / bar)) * bar;
  }
  function stopTake() {
    const p = playingTake;
    playingTake = null;
    if (p) { p.source.onended = null; p.source.stop(); }
    drawRec();
  }
  // `from`: the time its loop counts from, when it carries on from the end of its own recording.
  function playTake(take, from) {
    stopTake();
    startAudio();
    const buf = audio.createBuffer(1, take.samples.length, take.rate);
    buf.copyToChannel(take.samples, 0);
    const source = audio.createBufferSource();
    source.buffer = buf;
    source.loop = prefs.recLoop;
    source.connect(audio.destination);
    const soon = audio.currentTime + 0.05;
    const at = from ?? (metro.playing && take.bars && take.bpm === metro.bpm && take.beats === metro.beats ? metro.nextBar(soon) : soon);
    source.start(Math.max(at, soon), Math.max(0, soon - at) % buf.duration);
    source.onended = () => { if (playingTake?.source === source) { playingTake = null; drawRec(); } };
    playingTake = { take, source, at };
    drawRec();
  }
  function saveTake(take) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([T.wavOf(take.samples, take.rate)], { type: "audio/wav" }));
    a.download = `${[song?.name, take.name].filter(Boolean).join(" - ").replace(/[\\/:*?"<>|]+/g, " ")}.wav`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    take.saved = true;
  }
  // Chrome asks before the page goes while it holds a take you haven't downloaded.
  addEventListener("beforeunload", (e) => { if (recorder.phase !== "idle" || takes.some((t) => !t.saved)) e.preventDefault(); });

  function showTakes(open) {
    const pop = $("rpop");
    if (!open) return pop.close();
    setTuner(false); // it has the microphone
    drawTakes();
    if (!pop.open) pop.showModal();
    requestAnimationFrame(drawHead);
    listInputs();
  }

  // The toolbar's Record button, and the popover while it's open.
  let takesDrawn = "";
  function drawRec() {
    const b = $("rec");
    if (!b) return;
    const ph = recorder.phase, on = ph !== "idle";
    b.innerHTML = `${icon(on ? "square" : "mic", 13)}<span>${{ idle: "Record", opening: "Starting…", waiting: "Get ready…", recording: `Stop ${clock(recorder.seconds)}`, ending: "To the bar's end…" }[ph]}</span>`;
    b.classList.toggle("recOn", on);
    b.title = on ? "Stop recording" : "Record from your microphone";
    $("recTakes").textContent = takes.length ? `Takes (${takes.length})` : "Takes";
    $("recStop").hidden = !playingTake;
    if (playingTake) $("recStop").innerHTML = `${icon("square", 13)}<span>${prefs.recLoop ? "Stop loop" : "Stop take"}</span>`;
    for (const x of [b, $("recTakes"), $("recStop")]) x.tabIndex = -1;
    if ($("rpop").open && takesKey() !== takesDrawn) drawTakes();
  }
  const takesKey = () => JSON.stringify([takes.map((t) => t.id), playingTake?.take.id, prefs.recLoop, recError, recorder.phase, metro.playing, metro.bpm, prefs.countIn, recInfo, inputs, prefs.recInput]);
  let recInfo = false; // the (i) is open
  // A take's sound as bars, the loudest one full height.
  function waveOf(take) {
    if (take.wave) return take.wave;
    const n = 100, size = take.samples.length / n, tops = [];
    for (let i = 0; i < n; i++) {
      let top = 0;
      for (let k = Math.floor(i * size); k < Math.floor((i + 1) * size); k++) top = Math.max(top, Math.abs(take.samples[k]));
      tops.push(top);
    }
    const max = Math.max(...tops, 0.001);
    return (take.wave = `<svg viewBox="0 0 ${n * 3} 30" preserveAspectRatio="none" fill="currentColor" aria-hidden="true">${tops.map((t, i) => {
      const h = Math.max(1.5, (t / max) * 30);
      return `<rect x="${i * 3}" y="${((30 - h) / 2).toFixed(1)}" width="2" height="${h.toFixed(1)}"/>`;
    }).join("")}</svg>`);
  }
  // The line that runs over the playing take.
  function drawHead() {
    if (!$("rpop").open) return;
    const head = $("rpop").querySelector(".wave i"), p = playingTake;
    if (head && p) head.style.left = `${(Math.max(0, audio.currentTime - (audio.outputLatency || 0) - p.at) / p.source.buffer.duration % 1) * 100}%`;
    requestAnimationFrame(drawHead);
  }
  function drawTakes() {
    const pop = $("rpop").firstElementChild, ph = recorder.phase, on = ph !== "idle", had = root.activeElement?.closest?.("#rpop") && root.activeElement.dataset.r;
    takesDrawn = takesKey();
    const hint = { idle: metro.playing ? "Starts on the next bar and ends on a whole bar."
        : prefs.countIn ? "Starts after one bar of count-in and ends on a whole bar. The metronome starts with it."
        : "Starts right away. Turn the metronome or Count-in on to get whole bars.",
      opening: "Opening the input…", waiting: "Get ready: starts on the next bar", recording: prefs.recLoop ? "Recording. Stop to hear it loop" : "Recording", ending: "Recording to the end of the bar…" }[ph];
    pop.innerHTML = `<div class="th"><h2 id="recTitle">Takes</h2><span class="thb">
        <button type="button" data-r="info" aria-label="About the recorder" title="About the recorder" aria-expanded="${recInfo}" aria-controls="recInfo">${icon("info", 16)}</button>
        <button type="button" data-r="x" aria-label="Close">${icon("x", 16)}</button></span></div>
      <dl id="recInfo" ${recInfo ? "" : "hidden"}>
        <dt>Loop</dt><dd>Press Stop and the take repeats straight away, until you press Stop loop in the toolbar. Untick Loop to play takes once.</dd>
        <dt>In time</dt><dd>Turn the metronome or Count-in on before you record, and the take is cut to whole bars. It stays in time with the metronome at the same tempo and beats.</dd>
        <dt>Input</dt><dd>Every channel of the input is recorded, mixed into one. Use headphones, or a microphone picks up the metronome too.</dd>
        <dt>Your takes</dt><dd>They are gone when you close or reload this page, so download the ones you want. Nothing is uploaded.</dd>
        <dt>Layers</dt><dd>To play loops on top of each other, use the free <a href="https://looper.attunr.app" target="_blank" rel="noopener">attunr looper</a>.</dd>
      </dl>
      <div class="rgo"><button type="button" class="tgo" data-r="rec" aria-pressed="${on}">${{ idle: "Record", opening: "Cancel", waiting: "Cancel", recording: "Stop", ending: "Finishing…" }[ph]}</button>
        <label><input type="checkbox" data-r="loop" ${prefs.recLoop ? "checked" : ""}> Loop</label>
        <label><input type="checkbox" data-r="metro" ${metro.playing ? "checked" : ""}> Metronome (${metro.bpm} bpm)</label>
        <label><input type="checkbox" data-r="count" ${prefs.countIn ? "checked" : ""}> Count-in</label></div>
      <p>${hint}</p>
      <label class="rin"><span>Input</span><select data-r="input" ${on ? "disabled" : ""}>${inputOptions()}</select></label>
      ${recError ? `<p class="terr" role="alert">${esc(recError)}</p>` : ""}
      ${takes.length ? `<ul>${takes.map((t) => {
        const playing = playingTake?.take === t;
        return `<li class="${playing ? "on" : ""}"><button type="button" data-r="play:${t.id}" aria-label="${playing ? "Stop" : prefs.recLoop ? "Loop" : "Play"} ${t.name}" title="${playing ? "Stop" : prefs.recLoop ? "Loop" : "Play"}" ${on ? "disabled" : ""}>${icon(playing ? "square" : "play", 14)}</button>
          <div class="tk"><b>${t.name}</b><small>${playing ? (prefs.recLoop ? "Looping · " : "Playing · ") : ""}${clock(t.seconds)}${t.bars ? ` · ${t.bars} ${t.bars === 1 ? "bar" : "bars"} at ${t.bpm} bpm` : ""}</small><span class="wave">${waveOf(t)}${playing ? "<i></i>" : ""}</span></div>
          <button type="button" data-r="save:${t.id}" aria-label="Download ${t.name}" title="Download (WAV)">${icon("download", 14)}</button>
          <button type="button" data-r="del:${t.id}" aria-label="Delete ${t.name}" title="Delete">${icon("trash-2", 14)}</button></li>`;
      }).join("")}</ul>` : on ? "" : `<p class="empty">No takes yet. Press Record and play. This window closes so you can see the song, and Stop is in the toolbar.</p>`}`;
    if (had) pop.querySelector(`[data-r="${had}"]`)?.focus();
  }
  $("rpop").addEventListener("click", (e) => {
    if (e.target === $("rpop")) return showTakes(false); // beside the window
    const [key, id] = (e.target.closest("button[data-r]")?.dataset.r || "").split(":");
    const take = takes.find((t) => t.id === Number(id));
    if (key === "x") showTakes(false);
    else if (key === "info") { recInfo = !recInfo; drawTakes(); }
    else if (key === "rec") toggleRecord();
    else if (key === "play") (playingTake?.take === take ? stopTake() : playTake(take));
    else if (key === "save") saveTake(take);
    else if (key === "del") {
      if (playingTake?.take === take) stopTake();
      takes = takes.filter((t) => t !== take);
      drawRec();
    }
  });
  $("rpop").addEventListener("change", (e) => {
    if (e.target.dataset.r === "input") {
      prefs.recInput = inputs.find((d) => d.id === e.target.value) || (e.target.value ? prefs.recInput : null);
      recError = "";
    } else if (e.target.dataset.r === "metro") return setMetronome(e.target.checked);
    else if (e.target.dataset.r === "count") { metro.set({ countIn: e.target.checked }); redrawMetro(); }
    else if (e.target.dataset.r === "loop") {
      prefs.recLoop = e.target.checked;
      if (playingTake) playingTake.source.loop = prefs.recLoop; // unticked, it plays to its end and stops
    } else return;
    savePrefs();
    drawRec();
  });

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
        else if (!$("reader").hidden) setTimeout(pausePlayer); // Reader view only scrolls: nothing plays behind it
      });
      wrap(m, "onPlayingNotesInfo", (json) => {
        const sounding = (JSON.parse(json).fretboardInformation || []).filter((n) => n.active);
        // The notation and the tab staffs report the same notes: one name a pitch.
        const pitches = [...new Set(sounding.map((n) => n.pitch))].sort((a, b) => a - b);
        // these notes sound, so the key you chose moves with the capo and the tuning
        const key = analysis?.keyFrom === "user" ? analysis.sounding || analysis.shapes : T.parseKey(song?.tonality);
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

  // Pause UG's player (its own Pause, so its buttons follow). Reader view only scrolls.
  function pausePlayer() {
    try {
      if (song?.player) hookPlayer();
      if (isPlaying) hookedPlayer?._Pause?.();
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
      if (s.id !== song?.id) askLibrary("opened", { song: s.id }).catch(() => {}); // for the Last opened order
      song = s;
      shift = 0;
    }
    shift = currentShift();
    analysis = render();
    $("readerBtn").hidden = !song.content;
    $("pill").innerHTML = `${icon("music")}<span>${esc(analysis.shapes
      ? `Theory · ${analysis.sounding ? analysis.sounding.name : analysis.shapes.name}${{ guess: " (guessed)", user: " (your choice)" }[analysis.keyFrom] || ""}`
      : "Theory")}</span>`;
    badge(analysis);
  }

  // UG sometimes opens a "Rate this tab" popup over the page, which covers the overlay and takes its clicks. It's
  // hidden as soon as it shows: the outermost fixed box around that text (its backdrop with it), or the modal dialog
  // holding it. UG's dialogs also make everything else inert: holdFocus takes that off the overlay.
  function guardUgPopups() {
    const RATE = /rate\s*this\s*tab/i; // textContent runs words of adjacent elements together
    const hide = (el) => {
      el.style.setProperty("display", "none", "important");
      if (document.body.style.overflow === "hidden") document.body.style.overflow = ""; // the popup's scroll lock
    };
    const check = () => {
      queued = false;
      for (const d of document.querySelectorAll("dialog[open]")) if (RATE.test(d.textContent)) { d.close(); hide(d); }
      // The text in the tab's own "Please, rate this tab" at the end of the page sits in no fixed box, so it stays.
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let t; (t = walk.nextNode());) {
        if (!/rate/i.test(t.data)) continue; // the rest of the words may sit in their own elements
        let top = null; // the outermost fixed box, so the backdrop goes with the popup
        for (let p = t.parentElement; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).position === "fixed") top = p;
        if (top && top.style.display !== "none" && RATE.test(top.textContent)) hide(top);
      }
    };
    let queued = false;
    new MutationObserver(() => { if (!queued) { queued = true; setTimeout(check, 200); } })
      .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["open", "class", "style"] });
    check();
  }

  // While one of UG's dialogs is open it keeps the focus to itself: it makes the rest of the page inert, and takes the
  // focus back when it goes elsewhere. Reader view covers the dialog, so the search looked fine and couldn't be typed in.
  // The overlay stays usable, UG's dialogs don't hear of the focus moving into it, and the songs box, once open, keeps it.
  function holdFocus() {
    const keep = () => { // the focus went to the page behind the open songs box: back to its search, or its menu's
      if (!$("liked").hidden && document.activeElement !== host) ([...($("lkMenu")?.querySelectorAll("input") || [])].find((i) => i.offsetWidth) || $("lkQ"))?.focus();
    };
    const usable = () => {
      let was = false;
      for (let el = host; el; el = el.parentElement) if (el.inert) { el.inert = false; was = true; }
      if (was) keep();
    };
    const seen = new MutationObserver(usable);
    for (let el = host; el; el = el.parentElement) seen.observe(el, { attributes: true, attributeFilter: ["inert"] });
    usable();
    addEventListener("focusout", (e) => { if (e.relatedTarget === host) e.stopImmediatePropagation(); }, { capture: true });
    host.addEventListener("focusin", (e) => e.stopPropagation());
    // A dialog that opens under the songs box takes the focus. Given back at most 5 times a second, in case UG insists.
    let last = 0;
    addEventListener("focusin", (e) => {
      if (e.target === host || $("liked").hidden || e.timeStamp - last < 200) return;
      last = e.timeStamp;
      setTimeout(keep);
    }, { capture: true });
  }

  function start() {
    if (!readSong()) return dropLoading(); // not a tab page
    document.head.append(badgeCss);
    document.body.append(host);
    holdFocus();
    guardUgPopups();
    setTheme(prefs.theme);
    $("pill").onclick = toggle;
    $("readerBtn").onclick = () => setReader($("reader").hidden);
    drawPillFold();
    $("pillFold").onclick = () => { prefs.pillMin = !prefs.pillMin; savePrefs(); drawPillFold(); };
    $("scroll").onclick = () => setScrolling(!scrolling);
    drawSpeed(); // the speed shows all the time, so it can be set before Autoscroll starts
    $("slower").onclick = () => setSpeed(-1);
    $("faster").onclick = () => setSpeed(1);
    // Escape closes what's open inside Reader view (More themes, Liked songs, the metronome settings, Add a note), never Reader
    // view itself: R opens and closes it.
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || $("reader").hidden) return;
      if (!$("tunepop").hidden) { const el = tuneEl; if ($("tunepop").contains(root.activeElement)) el.focus(); hideTune(); }
      else if ($("tmenu") && !$("tmenu").hidden) { showThemes(false); $("themeMore").focus(); }
      else if (tunerOpen) setTuner(false);
      else if ($("rpop").open) showTakes(false);
      else if (!$("liked").hidden) showLiked(false, true);
      else if ($("mcfg") && !$("mcfg").hidden) showCfg(false);
      else if (picking) setPicking(false);
    });
    // Keys pressed in a box or a menu don't reach the page (below), so the tuner's own close it here: the microphone goes off too.
    root.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || !tunerOpen || !e.target.closest?.("#tpop")) return;
      e.preventDefault();
      e.stopPropagation();
      setTuner(false);
    });
    // R opens and closes Reader view, and L Liked songs (opening Reader view first), unless you're typing or it's part of a shortcut.
    addEventListener("keydown", (e) => {
      const k = e.key.toLowerCase();
      if (k === "l" && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat && song?.content) {
        const el = e.composedPath()[0];
        if (el?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el?.tagName)) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if ($("reader").hidden) setReader(true);
        showTakes(false);
        showLiked($("liked").hidden);
        return;
      }
      if (k !== "r" || e.ctrlKey || e.metaKey || e.altKey || e.repeat || !song?.content) return;
      const el = e.composedPath()[0];
      if (el?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el?.tagName)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      setReader($("reader").hidden);
    }, { capture: true });
    // Left and right show the open chord popover's other shapes, unless you're typing or in a menu.
    addEventListener("keydown", (e) => {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!step || !popStep || $("pop").hidden || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      const el = e.composedPath()[0];
      if (el?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el?.tagName)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      popStep(step);
    }, { capture: true });
    // In Reader view, Space starts and stops Autoscroll. It's caught before
    // UG's page sees it, where it would start UG's player on an official or Pro tab. Typing in a field is left alone.
    // + and - set Autoscroll's speed.
    // In the songs box and the takes window, Space presses the button that has the focus, as usual.
    const inSongs = (e) => e.composedPath().includes($("liked")) || $("rpop").open;
    const space = (e) => {
      const play = e.key === " " || e.code === "Space";
      const step = { "+": 1, "=": 1, "-": -1, "_": -1 }[e.key] || 0;
      if ($("reader").hidden || !(play || step) || e.ctrlKey || e.metaKey || e.altKey || inSongs(e)) return;
      const el = e.composedPath()[0];
      if (el?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el?.tagName)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.type !== "keydown") return;
      if (step) return setSpeed(step);
      if (e.repeat) return;
      setScrolling(!scrolling);
    };
    for (const type of ["keydown", "keypress", "keyup"]) {
      addEventListener(type, space, { capture: true });
      // Typing in a note: the keys stay in the overlay, so UG's page doesn't take them (its Space would block the space).
      host.addEventListener(type, (e) => {
        const el = e.composedPath()[0];
        if (el?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el?.tagName) || (e.key === " " && inSongs(e))) e.stopPropagation();
      });
    }
    if (prefs.open) toggle();
    refresh();
    // UG starts its player after the page loads, and starts it again on another tab page: look for it every 2 s.
    setInterval(() => { if (song?.player) hookPlayer(); }, 2000);
    let placing = 0;
    const follow = () => { if (marks.size && !placing) placing = requestAnimationFrame(() => { placing = 0; placeLayer(); }); };
    addEventListener("scroll", follow, { capture: true, passive: true });
    addEventListener("resize", follow);
    if (prefs.reader && song?.content) setReader(true);
    dropLoading();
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
        if (song && !song.bpm) song.bpm = readPageBpm(); // UG may draw the strumming after the chord sheet
        const before = shift;
        if (!song || song.needsChordsView || currentShift() !== before) refresh();
        else badge(analysis);
      }, 250);
    }).observe(document.body, { childList: true, subtree: true });
  }

  // store.js covers the page with "Opening Reader view" from the start when Reader view was on. It goes once Reader view
  // is open or can't be, and soon after a page has loaded with no song in it: a second when UG's store says so, three when
  // there's no store (an error page, a check that you're human).
  const dropLoading = () => document.getElementById("mk-loading")?.remove();

  // UG fills its store while it loads: wait for it for up to 10 s.
  let tries = 0, noSong = 0;
  const wait = setInterval(() => {
    const d = window.UGAPP?.store?.page?.data;
    if (document.readyState === "complete" && !d?.tab && ++noSong >= (d ? 4 : 12)) dropLoading();
    if (readSong() || ++tries > 40) {
      clearInterval(wait);
      start();
    }
  }, 250);
})();
