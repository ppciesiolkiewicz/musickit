// attunr's tuner in the toolbar button's popover (tuner.html?popup), or on a page of its own. Same meter as the one in Reader view
// (the app's YIN pitch code from theory.js, read 30 times a second and smoothed), listening only while it runs and shows.
// tuner.html?mic is another page: Reader view's microphone setting, at the end of this file.
//
// Source: musickit scripts/ug-theory/tuner.js. `npm run ug-theory` copies it into the attunr extension.
(() => {
  if (new URLSearchParams(location.search).has("popup")) document.documentElement.classList.add("popup");
  const T = window.MusickitTheory;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const TM = { green: "oklch(76.5% 0.177 163.223)", amber: "oklch(82.8% 0.189 84.429)", rose: "oklch(71.2% 0.194 13.428)", grey: "oklch(44.6% 0.043 257.281)" };
  const KEY = "attunr.tuner";
  let choice = T.DEFAULT_CHOICE;
  try { choice = T.sanitiseChoice(JSON.parse(localStorage.getItem(KEY))) || choice; } catch {}
  let tuner = null;
  let attempt = 0;
  let paused = false; // turned off because the page was hidden
  const needle = { pos: 0, target: 0, last: 0 };
  const strings = () => T.resolveChoice(choice).tuning?.strings ?? [];
  const save = (c) => { choice = c; try { localStorage.setItem(KEY, JSON.stringify(c)); } catch {} };
  const colour = (read) => (!read ? TM.grey : Math.abs(read.cents) < 5 ? TM.green : Math.abs(read.cents) < 20 ? TM.amber : TM.rose);
  const signed = (c) => `${Math.round(c) > 0 ? "+" : ""}${Math.round(c) || 0}`;

  $("tMeter").innerHTML = Array.from({ length: 21 }, (_, k) => {
    const c = (k - 10) * 5, major = c % 25 === 0;
    return `<line x1="${c * 2}" x2="${c * 2}" y1="${c === 0 ? 4 : major ? 8 : 12}" y2="${c === 0 ? 28 : major ? 24 : 20}" stroke="${c === 0 ? TM.green : TM.grey}" stroke-width="${c === 0 ? 1.5 : major ? 1 : 0.6}" stroke-linecap="round"/>`;
  }).join("") + `<rect id="tZone" x="-10" y="4" width="20" height="24" rx="3" fill="${TM.green}" opacity=".1"/>
    <polygon id="tNeedle" points="-5,-4 5,-4 0,8" fill="${TM.grey}" style="opacity:0;transition:opacity .2s,fill .2s"/>`;
  $("tInst").innerHTML = T.TUNER_INSTRUMENTS.map((i) => `<option value="${i.id}">${esc(i.name)}</option>`).join("");

  function drawTuning() {
    const { instrument, tuning } = T.resolveChoice(choice);
    $("tInst").value = instrument.id;
    $("tTun").innerHTML = instrument.tunings.map((t) => `<option value="${t.id}" ${t.id === tuning?.id ? "selected" : ""}>${esc(t.name)}</option>`).join("");
    $("tTun").hidden = instrument.tunings.length < 2;
    $("tStr").innerHTML = strings().map((x, k) =>
      `<button type="button" data-str="${k}" title="Hear ${x.name}${x.octave}" aria-label="Hear ${x.name}${x.octave}">${x.name.replace("#", "♯")}<small>${x.octave}</small></button>`).join("");
    for (const b of $("tStr").querySelectorAll("[data-str]")) b.onclick = () => playTone(strings()[Number(b.dataset.str)].midi);
  }

  function draw(hz) {
    const read = hz === null ? null : T.readHz(hz, choice);
    const col = colour(read), inTune = read && Math.abs(read.cents) < 5;
    $("tNote").innerHTML = read ? `<span><b style="color:${col}">${esc(read.name.replace("#", "♯"))}</b><sub>${read.octave}</sub></span>`
      : `<span class="idle">${tuner?.stream ? "Play a string" : paused ? "Paused" : "Ready to tune"}</span>`;
    $("tInfo").innerHTML = read ? `<span style="color:${col};font-weight:600">${signed(read.cents)} cents${inTune ? " · In tune" : read.cents > 0 ? " · Tune down" : " · Tune up"}</span> · ${hz.toFixed(1)} Hz` : "";
    $("tNeedle").setAttribute("fill", col);
    $("tNeedle").style.opacity = read ? 1 : 0;
    $("tZone").setAttribute("opacity", inTune ? 0.25 : 0.1);
    needle.target = read ? Math.max(-50, Math.min(50, read.cents)) : 0;
    for (const b of $("tStr").querySelectorAll("[data-str]")) {
      const near = read?.string === Number(b.dataset.str);
      b.classList.toggle("near", near);
      b.classList.toggle("ok", near && !!inTune);
    }
  }

  function glide(now) {
    if (!tuner) return;
    needle.pos += (needle.target - needle.pos) * (1 - Math.exp(-(now - (needle.last || now)) / 30));
    needle.last = now;
    $("tNeedle").setAttribute("transform", `translate(${(needle.pos * 2).toFixed(2)} 0)`);
    tuner.raf = requestAnimationFrame(glide);
  }

  function stop() {
    attempt++;
    const t = tuner;
    tuner = null;
    if (!t) return;
    clearInterval(t.timer);
    cancelAnimationFrame(t.raf);
    t.stream.getTracks().forEach((x) => x.stop());
    t.ctx.close();
  }

  // The microphone is off: the button offers Start, and the line under it says why.
  function off(why = "") {
    $("tGo").textContent = "Start tuner";
    $("tGo").setAttribute("aria-pressed", "false");
    if (why) say(why, true);
    draw(null);
  }
  function pause() {
    stop();
    paused = true;
    off("The microphone is off while this page is hidden.");
  }

  async function start() {
    stop();
    paused = false;
    const n = attempt;
    $("tErr").hidden = true;
    $("tGo").textContent = "Starting…";
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      if (n !== attempt) { stream.getTracks().forEach((x) => x.stop()); return; }
      if (document.hidden) { stream.getTracks().forEach((x) => x.stop()); pause(); return; }
      // Chrome ends the sound itself when the permission is taken away or the microphone is unplugged.
      stream.getAudioTracks()[0].onended = () => { if (n === attempt) { stop(); off("The microphone was turned off. Press Start tuner to go on."); } };
      const ctx = new AudioContext();
      const an = ctx.createAnalyser();
      an.fftSize = 4096;
      ctx.createMediaStreamSource(stream).connect(an);
      const buf = new Float32Array(an.fftSize);
      const smooth = T.createSmoother();
      let quiet = 0;
      const timer = setInterval(() => {
        an.getFloatTimeDomainData(buf);
        const p = T.detectPitch(buf, ctx.sampleRate, { minHz: T.resolveChoice(choice).instrument.minHz, maxHz: 1000 });
        if (p && p.clarity > 0.85) { quiet = 0; draw(smooth.push(p)); }
        else if (++quiet === 16) { smooth.reset(); draw(null); }
      }, 1000 / 30);
      tuner = { stream, ctx, timer, raf: 0 };
      tuner.raf = requestAnimationFrame(glide);
      $("tGo").textContent = "Stop";
      $("tGo").setAttribute("aria-pressed", "true");
      draw(null);
      showKept();
    } catch (e) {
      if (n !== attempt) return;
      $("tGo").textContent = "Start tuner";
      const blocked = e?.name === "NotAllowedError" || e?.name === "SecurityError";
      $("tErr").textContent = blocked
        ? "The microphone could not be opened. Chrome may have blocked it for attunr. Open the settings below, set Microphone to Allow, then press Start tuner."
        : "The microphone could not be opened. Check that one is connected, then press Start tuner.";
      $("tErr").classList.remove("note");
      $("tErr").hidden = false;
      if (blocked) showSettings();
    }
  }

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

  $("tInst").onchange = (e) => { save(T.withInstrument(choice, e.target.value)); drawTuning(); draw(null); };
  $("tTun").onchange = (e) => { save({ ...choice, tuning: e.target.value }); drawTuning(); draw(null); };
  drawTuning();

  const params = new URLSearchParams(location.search);
  if (params.has("mic")) return micPage();

  // Microphone permission. Chrome can't show its microphone prompt in the toolbar popover (a prompt there is
  // dismissed at once, and three dismissals make Chrome block the microphone for the extension), so the popover never
  // asks: it never calls getUserMedia unless the permission is already granted, and it never opens a tab by itself.
  // Only when you press Start tuner without the permission does it offer one clearly labelled step: a full page that
  // asks once. Chrome's "Allow this time" ends when that page closes, so it suits tuning on that page; the popover needs
  // the lasting choice. An extension can't change the microphone setting of its own pages (Chrome refuses the rule), so
  // attunr can't take that lasting choice back when the popover closes: it says so, and links to Chrome's setting.
  const inPopup = params.has("popup");
  const micState = () => navigator.permissions.query({ name: "microphone" }).then((x) => x.state, () => "prompt");
  const say = (text, note) => { $("tErr").textContent = text; $("tErr").classList.toggle("note", !!note); $("tErr").hidden = false; };
  // Chrome's own settings page for this extension, where Microphone can be set to Allow, Ask or Block.
  function openSettings() {
    chrome.tabs.create({ url: siteSettings(location.origin) });
    if (inPopup) close();
  }
  function showSettings() {
    $("tAllow").textContent = "Open microphone settings";
    $("tAllow").onclick = openSettings;
    $("tAllow").hidden = false;
  }
  $("tSet").onclick = openSettings;
  async function showKept() {
    $("tKept").hidden = (await micState()) !== "granted";
  }
  async function needAccess() {
    const state = await micState();
    if (state === "granted") return false;
    $("tGo").hidden = true; // the one step takes its place
    if (state === "denied") {
      say("The microphone is blocked for attunr. Open its settings, set Microphone to Allow, then open the tuner again.");
      showSettings();
    } else {
      say("Chrome can only ask for the microphone on a full page, which opens in a new tab. Choose \u201cAllow while visiting the site\u201d and the tuner works here from then on. Choose \u201cAllow this time\u201d to tune in that tab only.", true);
      $("tAllow").textContent = "Allow microphone (opens a tab)";
      $("tAllow").onclick = () => { chrome.tabs.create({ url: chrome.runtime.getURL("tuner.html?setup") }); close(); };
      $("tAllow").hidden = false;
    }
    return true;
  }

  $("tGo").onclick = async () => {
    if (tuner) { stop(); off(); return; }
    if (inPopup && (await needAccess())) return;
    start();
  };

  // A hidden page never listens. Shown again, the tuner goes on by itself where Chrome won't ask, else it waits for Start.
  document.addEventListener("visibilitychange", async () => {
    if (document.hidden) { if (tuner) pause(); return; }
    if (!paused) return;
    const state = await micState();
    if (!paused || document.hidden) return;
    if (state === "granted") start();
    else off("The microphone turned off while this page was hidden. Press Start tuner to go on.");
  });

  (async () => {
    if (inPopup) {
      // Granted already: listen straight away. Otherwise wait for Start tuner; the string tones work without it.
      if ((await micState()) === "granted") start();
      return;
    }
    const started = start(); // its first step clears the message line, so the setup note goes in after it
    if (!params.has("setup")) return;
    const done = () => say("Done. If you chose \u201cAllow while visiting the site\u201d, the tuner in the toolbar button now listens straight away. You can close this tab.", true);
    if ((await micState()) === "granted") { await started; if (!$("tErr").hidden) return; done(); return; }
    say("Chrome will ask for the microphone. Choose \u201cAllow while visiting the site\u201d so the toolbar tuner can use it from then on, or \u201cAllow this time\u201d to tune on this page only.", true);
    const status = await navigator.permissions.query({ name: "microphone" }).catch(() => null);
    if (status) status.onchange = () => { if (status.state === "granted") done(); };
  })();

  function siteSettings(origin) {
    return `chrome://settings/content/siteDetails?site=${encodeURIComponent(origin)}`;
  }

  // Reader view's microphone setting (tuner.html?mic). Reader view's tuner runs in Ultimate Guitar's page, where any script
  // of that page could press its buttons, so what keeps the microphone allowed is chosen here, on attunr's own page.
  // It never opens the microphone itself. Asking for the contentSettings permission needs a press on an extension page too.
  function micPage() {
    document.documentElement.classList.add("mic");
    document.title = "Microphone in Reader view \u00b7 attunr";
    document.querySelector("h1 span").textContent = "Microphone";
    const page = $("micPage");
    page.hidden = false;
    page.innerHTML = `<h2>The microphone in Reader view</h2>
      <p>The microphone turns off when you close the tuner. What Chrome does the next time is up to you.</p>
      <div id="mOn" hidden><label><input type="checkbox" id="mKeep"> Keep the microphone allowed on Ultimate Guitar</label>
        <p id="mState" role="status"></p></div>
      <div id="mOff" hidden><p>Now, Chrome keeps the microphone allowed on Ultimate Guitar once you allow it. attunr can have Chrome ask each time you start the tuner instead.</p>
        <p>For this, attunr needs Chrome's permission to change website settings. Chrome's question names more settings than the microphone. attunr changes only one: the microphone on tabs.ultimate-guitar.com.</p>
        <button type="button" class="tgo" id="mAsk">Ask me each time</button>
        <p id="mNo" role="status" hidden>Nothing changed. The microphone still turns off when you close the tuner, and Chrome keeps it allowed on Ultimate Guitar. To remove it by hand, open the settings below and set Microphone to Ask.</p>
        <button type="button" class="tallow" id="mSite">Open microphone settings</button></div>
      <p>This is for the tuner in Reader view. The tuner in Chrome's toolbar has its own permission, which only Chrome's settings can change.</p>`;
    const send = async (op) => {
      const r = await chrome.runtime.sendMessage({ type: "mk-mic", op });
      if (!r?.ok) return;
      $("mOn").hidden = !r.can;
      $("mOff").hidden = r.can;
      $("mKeep").checked = r.keep;
      $("mState").textContent = r.keep ? "Chrome doesn't ask again after you allow it."
        : "Chrome asks each time you start the tuner. You can close this tab.";
    };
    $("mKeep").onchange = (e) => send(e.target.checked ? "keep" : "ask");
    $("mSite").onclick = () => chrome.tabs.create({ url: siteSettings("https://tabs.ultimate-guitar.com") });
    $("mAsk").onclick = async () => {
      const yes = await chrome.permissions.request({ permissions: ["contentSettings"] }).catch(() => false);
      $("mNo").hidden = yes;
      if (yes) send("ask");
    };
    send("state");
  }
})();
