// attunr on a UG tab page: keeps Reader view's notes in Chrome's sync storage for overlay.js, which runs in UG's page
// and can't reach the extension's storage. It answers the overlay's window messages, and reads, writes or removes
// only one song's notes at a time (keys "note:" and the tab's id). Chrome syncs them to your other computers when
// Chrome sync is on.
// It also passes on Reader view's ask for your liked songs to background.js, which loads them from your My tabs page,
// and hands the list back. Your playlists, and when you last opened each song, stay in Chrome's local storage on this
// computer (keys "playlists" and "opened"). And it draws the "Opening Reader view" screen, since it runs first.
// It also passes on Reader view's tuner's three asks about the microphone. Any script in UG's
// page can post these messages, so none of them can allow the microphone: "state" reads the setting, "ask" has Chrome
// ask each time, and "options" opens attunr's own page (only right after a press), where you can keep it allowed.
//
// Source: musickit scripts/ug-theory/store.js. `npm run ug-theory` copies it into the attunr extension.
(() => {
  // ---------------------------------------------------------------- opening Reader view

  // With Reader view on, a song's page shows this from the start until overlay.js opens Reader view and takes it away
  // (dropLoading there). It also goes by itself: after 12 s, on Escape, and when the page comes back from Chrome's
  // back/forward cache. Its colours are the theme's background, soft text and accent, as overlay.js sets them.
  const LOADING_MS = 12000;
  const COVER = {
    light: ["oklch(98.4% 0.003 247.858)", "oklch(55.4% 0.046 257.417)", "oklch(68.5% 0.169 237.323)"],
    dark: ["oklch(12.9% 0.042 264.695)", "oklch(75.4% 0.04 256.788)", "oklch(68.5% 0.169 237.323)"],
    sandstorm: ["oklch(99.3% 0.022 82)", "oklch(38% 0.048 146.8)", "oklch(58.8% 0.166 35)"],
    metal: ["oklch(12.9% 0 0)", "oklch(75.4% 0 0)", "oklch(68.5% 0.228 25)"],
    funk: ["oklch(12.5% 0.11 305)", "oklch(78% 0.054 305)", "oklch(65.6% 0.241 354.308)"],
    jazz: ["oklch(12.9% 0.05 262)", "oklch(75.4% 0.041 155.8)", "oklch(68.5% 0.115 85)"],
  };
  function showLoading() {
    let prefs = null;
    try { prefs = JSON.parse(localStorage.getItem("mk-overlay")); } catch {}
    if (!prefs?.reader || !document.documentElement) return;
    const [bg, soft, accent] = COVER[prefs.theme] || COVER[matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"];
    const el = document.createElement("div");
    el.id = "mk-loading";
    el.attachShadow({ mode: "open" }).innerHTML = `<style>
      :host { all: initial; position: fixed; inset: 0; z-index: 2147482000; display: grid; place-items: center; background: ${bg}; }
      p { display: flex; align-items: center; gap: 10px; margin: 0; color: ${soft}; font: 15px/1.5 system-ui, -apple-system, sans-serif; }
      i { width: 16px; height: 16px; box-sizing: border-box; border: 2px solid color-mix(in oklab, ${soft} 30%, transparent); border-top-color: ${accent};
        border-radius: 50%; animation: turn .8s linear infinite; }
      @keyframes turn { to { transform: rotate(1turn); } }
      @media (prefers-reduced-motion: reduce) { i { display: none; } }
    </style><p role="status"><i></i>Opening Reader view…</p>`;
    document.documentElement.append(el);
    const drop = () => { el.remove(); clearTimeout(timer); removeEventListener("keydown", onKey, true); removeEventListener("pageshow", onShow); };
    const timer = setTimeout(drop, LOADING_MS);
    const onKey = (e) => { if (e.key === "Escape") drop(); };
    const onShow = (e) => { if (e.persisted) drop(); };
    addEventListener("keydown", onKey, true);
    addEventListener("pageshow", onShow);
  }
  showLoading();

  // ---------------------------------------------------------------- playlists and last opened

  // Any script in UG's page can post these messages, so each asks for one small change and every value in it is checked
  // here. Nothing here writes to your Ultimate Guitar account.
  const MAX_LISTS = 100, MAX_SONGS = 500, MAX_NAME = 60, MAX_OPENED = 2000;
  const isId = (v) => typeof v === "string" && /^\d{1,15}$/.test(v);
  const isListId = (v) => typeof v === "string" && /^[\w-]{1,40}$/.test(v);
  const text = (v, max = 200) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
  const fail = (code) => { throw new Error(code); };

  function cleanSong(t) {
    let url = null;
    try { url = new URL(t.url); } catch {}
    if (!isId(t?.id) || url?.origin !== "https://tabs.ultimate-guitar.com" || !url.pathname.startsWith("/tab/") || url.pathname.length > 400) fail("bad-song");
    return { id: t.id, song: text(t.song), artist: text(t.artist), type: text(t.type, 40), version: Math.min(9999, Math.max(1, Math.trunc(Number(t.version)) || 1)),
      url: url.origin + url.pathname };
  }
  function cleanName(name, lists, own) {
    const n = text(name, MAX_NAME);
    if (!n) fail("name-empty");
    if (lists.some((l) => l !== own && l.name.toLowerCase() === n.toLowerCase())) fail("name-taken");
    return n;
  }

  async function library(d) {
    const s = chrome.storage.local;
    const kept = await s.get(["playlists", "opened"]);
    const lists = Array.isArray(kept.playlists) ? kept.playlists : [];
    const opened = kept.opened && typeof kept.opened === "object" ? kept.opened : {};
    const value = { playlists: lists, opened };
    if (d.op === "get") return value;
    if (d.op === "opened") {
      if (!isId(d.song)) fail("bad-song");
      opened[d.song] = Date.now();
      const all = Object.entries(opened);
      if (all.length > MAX_OPENED) value.opened = Object.fromEntries(all.sort((a, b) => b[1] - a[1]).slice(0, MAX_OPENED));
      await s.set({ opened: value.opened });
      return value;
    }
    if (d.op === "create") {
      if (lists.length >= MAX_LISTS) fail("lists-full");
      lists.push({ id: crypto.randomUUID(), name: cleanName(d.name, lists), songs: d.song ? [cleanSong(d.song)] : [] });
    } else {
      const list = isListId(d.list) && lists.find((l) => l.id === d.list);
      if (!list) fail("gone");
      if (d.op === "rename") list.name = cleanName(d.name, lists, list);
      else if (d.op === "delete") lists.splice(lists.indexOf(list), 1);
      else if (d.op === "add") {
        const t = cleanSong(d.song);
        if (list.songs.some((x) => x.id === t.id)) return value;
        if (list.songs.length >= MAX_SONGS) fail("songs-full");
        list.songs.splice(Number.isInteger(d.at) && d.at >= 0 ? d.at : list.songs.length, 0, t); // "at" puts a removed song back in its place
      } else if (d.op === "drop") {
        if (!isId(d.song)) fail("bad-song");
        list.songs = list.songs.filter((x) => x.id !== d.song);
      } else fail("bad-op");
    }
    await s.set({ playlists: lists });
    return value;
  }

  addEventListener("message", async (e) => {
    const d = e.data;
    if (e.source === window && d?.mk === "mk-library") {
      let r;
      try {
        // One change at a time, across your open tabs, so two can't undo each other.
        r = { ok: true, value: await navigator.locks.request("mk-library", () => library(d)) };
      } catch (err) {
        r = { ok: false, error: String(err?.message || err) };
      }
      postMessage({ mk: "mk-library-reply", id: d.id, ...r }, location.origin);
      return;
    }
    if (e.source === window && d?.mk === "mk-liked") {
      let r;
      try {
        r = await chrome.runtime.sendMessage({ type: "mk-liked", fresh: !!d.fresh });
      } catch (err) {
        r = { ok: false, error: String(err?.message || err) };
      }
      postMessage({ mk: "mk-liked-reply", id: d.id, ok: !!r?.ok, value: r?.value ?? null, error: r?.error }, location.origin);
      return;
    }
    if (e.source === window && d?.mk === "mk-mic") {
      if (!["state", "ask", "options"].includes(d.op) || (d.op === "options" && !navigator.userActivation?.isActive)) return;
      let r;
      try {
        r = await chrome.runtime.sendMessage({ type: "mk-mic", op: d.op });
      } catch {} // the extension was updated or removed while this page was open
      postMessage({ mk: "mk-mic-reply", id: d.id, ok: !!r?.ok, can: !!r?.can, keep: !!r?.keep, blocked: !!r?.blocked }, location.origin);
      return;
    }
    if (e.source !== window || d?.mk !== "mk-notes" || typeof d.key !== "string" || !/^note:[\w-]{1,40}$/.test(d.key)) return;
    const reply = (r) => postMessage({ mk: "mk-notes-reply", id: d.id, ...r }, location.origin);
    try {
      const s = chrome.storage.sync;
      if (d.op === "get") reply({ ok: true, value: (await s.get(d.key))[d.key] ?? null });
      else if (d.op === "set") {
        await s.set({ [d.key]: d.value });
        reply({ ok: true });
      } else if (d.op === "remove") {
        await s.remove(d.key);
        reply({ ok: true });
      }
    } catch (err) {
      reply({ ok: false, error: String(err?.message || err) });
    }
  });
})();
