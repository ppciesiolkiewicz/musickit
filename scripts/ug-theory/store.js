// attunr on a UG tab page: keeps Reader view's notes in Chrome's sync storage for overlay.js, which runs in UG's page
// and can't reach the extension's storage. It answers the overlay's window messages, and reads, writes or removes
// only one song's notes at a time (keys "note:" and the tab's id). Chrome syncs them to your other computers when
// Chrome sync is on.
//
// Source: musickit scripts/ug-theory/store.js. `npm run ug-theory` copies it into the attunr extension.
(() => {
  addEventListener("message", async (e) => {
    const d = e.data;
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
