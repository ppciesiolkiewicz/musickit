// The toolbar button's page (tuner.html): its two tabs, Tuner and Metronome, and the metronome itself, the same one as in Reader
// view (metro.ts, in theory.js). It plays while this page is open: Chrome closes the popover at a click anywhere else, so the
// popover offers the same page in a tab, which keeps playing.
//
// Source: musickit scripts/ug-theory/metronome.js. `npm run ug-theory` copies it into the attunr extension.
(() => {
  const T = window.MusickitTheory;
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const TAB = "attunr.tab", KEY = "attunr.metronome";
  const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const write = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

  // ---- tabs. The setup page is there to allow the microphone, so it always shows the tuner.
  const tabs = [...document.querySelectorAll("[role=tab]")];
  function show(tab, focus) {
    for (const b of tabs) {
      const on = b.dataset.tab === tab;
      b.setAttribute("aria-selected", String(on));
      b.tabIndex = on ? 0 : -1;
      $(b.getAttribute("aria-controls")).hidden = !on;
      if (on && focus) b.focus();
    }
    document.documentElement.classList.toggle("metro", tab === "metronome"); // wide enough for its settings in two columns
    document.title = tab === "tuner" ? "Tuner · attunr" : "Metronome · attunr";
    dispatchEvent(new CustomEvent("attunr-tab", { detail: tab })); // tuner.js turns the microphone off and on with its tab
  }
  const pick = (tab, focus) => { write(TAB, tab); show(tab, focus); };
  for (const b of tabs) {
    b.onclick = () => pick(b.dataset.tab);
    b.onkeydown = (e) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      pick(tabs[(tabs.indexOf(b) + 1) % tabs.length].dataset.tab, true); // two tabs, so either arrow goes to the other
    };
  }
  const asked = params.has("setup") ? "tuner" : params.get("tab") || read(TAB);

  // ---- metronome
  let prefs = {};
  try { prefs = JSON.parse(read(KEY)) || {}; } catch {}
  const save = () => write(KEY, JSON.stringify({ ...prefs, bpm: metro.bpm }));
  const metro = new T.Metro(prefs, () => save());
  metro.setBpm(Number(prefs.bpm) || 90);
  let ctx = null;

  const css = document.createElement("style");
  css.textContent = T.METRO_CSS;
  document.head.append(css);

  function draw() {
    $("mBpm").value = metro.bpm;
    $("mSlide").value = metro.bpm;
    $("mDown").disabled = metro.bpm === T.METRO_MIN_BPM;
    $("mUp").disabled = metro.bpm === T.METRO_MAX_BPM;
    $("mGo").textContent = metro.playing ? "Stop" : metro.drumming ? "Start drums" : "Start metronome";
    $("mGo").setAttribute("aria-pressed", String(metro.playing));
  }
  const drawDots = () => { $("mDots").innerHTML = T.metroDots(metro); };
  function setBpm(v) { metro.setBpm(v); save(); draw(); }
  function light() {
    if (!metro.playing) return;
    T.lightDots($("mDots"), metro);
    requestAnimationFrame(light);
  }
  for (const id of ["mBpm", "mSlide"]) { $(id).min = T.METRO_MIN_BPM; $(id).max = T.METRO_MAX_BPM; }
  $("mSlide").oninput = (e) => setBpm(Number(e.target.value));
  $("mBpm").onchange = (e) => setBpm(Number(e.target.value) || metro.bpm);
  $("mDown").onclick = () => setBpm(metro.bpm - 1);
  $("mUp").onclick = () => setBpm(metro.bpm + 1);
  $("mGo").onclick = () => {
    if (metro.playing) { metro.stop(); drawDots(); $("mDots").classList.remove("rest", "count"); }
    else {
      ctx ??= new AudioContext();
      ctx.resume();
      metro.start(ctx, ctx.destination);
      requestAnimationFrame(light);
    }
    draw();
  };
  $("mTab").onclick = () => { chrome.tabs.create({ url: chrome.runtime.getURL("tuner.html?tab=metronome") }); close(); };
  T.mountMetroPanel($("mSet"), metro, { changed: () => { save(); draw(); drawDots(); } });
  draw();
  drawDots();
  show(asked === "metronome" ? "metronome" : "tuner");
})();
