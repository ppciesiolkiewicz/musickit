/**
 * The extension's metronome, in Reader view and in the toolbar popover: attunr's click (`features/instruments/click`) or a drum
 * groove on one grid, and the panel of its settings. Click and drums share the beats in a bar and the silent bars. No React:
 * the host gives it a place to keep the settings, a context and a node to play into.
 */
import {
  CLICK_SOUNDS, MAX_BAR_BEATS, MAX_PLAY_BARS, MAX_REST_BARS, MIN_BAR_BEATS, SUBDIVISIONS,
  clampClickStyle, clickOffsets, nextTone, resizeBeats, restsAt, tapTempo, toneAt, toneClickAt,
  type BeatTone, type ClickSound, type ClickStyle, type Subdivision,
} from "../../src/features/instruments/click/click";
import { DRUM_LANE_IDS, groovesIn, type DrumLane, type Groove } from "../../src/features/instruments/sequencer/grooves";
import { bandMeterFor } from "../../src/features/instruments/jam/rig";
import { DRUMS } from "../../src/features/instruments/sequencer/sequencer";

export const METRO_MIN_BPM = 40;
export const METRO_MAX_BPM = 220;
const LOOKAHEAD = 0.12;
const TICK_MS = 25;
/** a groove's accent, normal hit and ghost note */
const HIT: Record<string, number> = { X: 1, x: 0.6, o: 0.3 };

/** A drum pattern of the player's own, made by changing a groove. */
export interface OwnPattern { drums: Partial<Record<DrumLane, string>>; swing: number }

/** The settings, as the host keeps them. `groove` and `custom` are the 4/4 ones, `groove3` and `custom3` the 3/4 ones. */
export interface MetroPrefs {
  sound?: "click" | "drums";
  click?: ClickStyle;
  clickVol?: number;
  clickSwing?: number;
  groove?: string;
  custom?: OwnPattern | null;
  groove3?: string;
  custom3?: OwnPattern | null;
  drumVol?: number;
  /** a bar counted before the first one */
  countIn?: boolean;
}

const unit = (v: unknown, fb: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : fb);

/** The beats to click for a tab's time signature: 12/8 is two bars of 6, 9/8 three of 3, and so on, at the same pace. */
export function barBeatsFor(top: number): number {
  if (top >= MIN_BAR_BEATS && top <= MAX_BAR_BEATS) return top;
  return ({ 8: 4, 9: 3, 10: 5, 12: 6 } as Record<number, number>)[top] ?? 4;
}

export class Metro {
  private tempo = 90;
  private ctx: AudioContext | null = null;
  private out: AudioNode | null = null;
  private noise: AudioBuffer | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  /** beat 1 of the grid, and the click due next: beat `next` from it (below 0 in the count-in), and which of its parts */
  private anchor = 0;
  private next = 0;
  private part = 0;
  /** beats scheduled and not yet heard */
  private lit: { t: number; beat: number; rest: boolean; count: boolean }[] = [];
  private taps: number[] = [];

  constructor(readonly prefs: MetroPrefs, private save: () => void = () => {}) {
    prefs.sound = prefs.sound === "drums" ? "drums" : "click";
    prefs.click = clampClickStyle(prefs.click);
    prefs.clickVol = unit(prefs.clickVol, 1);
    prefs.clickSwing = unit(prefs.clickSwing, 0);
    prefs.drumVol = unit(prefs.drumVol, 1);
    prefs.countIn = prefs.countIn === true;
  }

  get style(): ClickStyle { return this.prefs.click!; }
  get beats(): number { return this.style.beats.length; }
  get playing(): boolean { return this.timer !== null; }
  get bpm(): number { return this.tempo; }
  private get period(): number { return 60 / this.tempo; }
  get barSeconds(): number { return this.beats * this.period; }

  /** The bar the drums are written in under this many beats; null in 5 and 7, where the click plays instead. */
  get drumMeter(): 3 | 4 | null { return bandMeterFor(this.beats); }
  get drumming(): boolean { return this.prefs.sound === "drums" && this.drumMeter !== null; }
  private get three(): boolean { return this.drumMeter === 3; }
  get grooves(): Groove[] { return groovesIn(this.three ? 3 : 4); }
  get named(): Groove {
    const id = this.three ? this.prefs.groove3 : this.prefs.groove;
    return this.grooves.find((g) => g.id === id) ?? this.grooves[0];
  }
  get own(): OwnPattern | null { return (this.three ? this.prefs.custom3 : this.prefs.custom) ?? null; }
  /** what the drums play: the player's own pattern, else the groove */
  get pattern(): OwnPattern { return this.own ?? { drums: this.named.drums, swing: this.named.swing }; }
  get swing(): number { return this.drumming ? unit(this.pattern.swing, 0) : this.prefs.clickSwing!; }

  /** The count-in is one click a beat, whatever plays after it. */
  private get counting(): boolean { return this.next < 0; }
  private offsets(): number[] { return this.counting ? [0] : clickOffsets(this.drumming ? 4 : this.style.subdivision, this.swing); }

  setBpm(bpm: number) {
    const to = Math.round(Math.min(METRO_MAX_BPM, Math.max(METRO_MIN_BPM, bpm)));
    if (!Number.isFinite(to) || to === this.tempo) return;
    // the beat that's due next stays where it is, and the rest are spaced anew
    const due = this.anchor + this.next * this.period;
    this.tempo = to;
    this.anchor = due - this.next * this.period;
  }

  /** A press in time with the others sets the tempo. True once it has. */
  tap(now = performance.now() / 1000): boolean {
    this.taps = [...this.taps.filter((t) => now - t < 10), now].slice(-5);
    const bpm = tapTempo(this.taps);
    if (bpm) this.setBpm(bpm);
    return bpm !== null;
  }

  /** Changes the settings. What's playing takes them from the next beat, which starts a new bar when the bar itself changed. */
  set(change: MetroPrefs) {
    const beats = this.beats, drumming = this.drumming, parts = this.offsets().length;
    Object.assign(this.prefs, change);
    this.prefs.click = clampClickStyle(this.prefs.click);
    this.save();
    if (!this.playing) return;
    const newBar = this.beats !== beats || this.drumming !== drumming;
    if ((newBar || this.offsets().length !== parts) && this.part > 0) { this.part = 0; this.next++; }
    if (newBar) {
      const due = this.anchor + this.next * this.period;
      if (this.counting && this.beats === beats) return; // click or drums: the count goes on
      this.countFrom(due, this.counting); // other beats in the middle of the count: count again
    }
  }
  /** Puts beat 1 at context time `at`, or after a count-in that begins there. */
  private countFrom(at: number, countIn: boolean) {
    const beats = countIn && this.prefs.countIn ? this.beats : 0;
    this.anchor = at + beats * this.period;
    this.next = 0 - beats;
  }
  setStyle(change: Partial<ClickStyle>) { this.set({ click: { ...this.style, ...change } }); }
  setBeats(n: number) { if (n !== this.beats) this.setStyle({ beats: resizeBeats(this.style.beats, n) }); }
  setGroove(id: string) { this.set(this.three ? { groove3: id, custom3: null } : { groove: id, custom: null }); }
  /** Changes the pattern that plays, which makes it the player's own. */
  edit(change: (p: OwnPattern) => void) {
    const p = { drums: { ...this.pattern.drums }, swing: this.pattern.swing };
    change(p);
    this.set(this.three ? { custom3: p } : { custom: p });
  }
  /** A step goes from off to on, to an accent, to off. */
  step(lane: DrumLane, k: number) {
    this.edit((p) => {
      const row = (p.drums[lane] ?? "").padEnd((this.drumMeter ?? 4) * 4, ".").split("");
      row[k] = row[k] === "x" || row[k] === "o" ? "X" : row[k] === "X" ? "." : "x";
      p.drums[lane] = row.join("");
    });
  }

  /** Starts at context time `at` or in a moment: on beat 1, or with the count-in when it's on. */
  start(ctx: AudioContext, out: AudioNode, at = ctx.currentTime + 0.05) {
    this.stop();
    if (this.ctx !== ctx) {
      this.ctx = ctx;
      this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    this.out = out;
    this.part = 0;
    this.countFrom(at, true);
    this.timer = setInterval(() => this.schedule(), TICK_MS);
    this.schedule();
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.lit = [];
  }

  /** The first bar line at or after context time `t`. In the count-in, that's where the first bar starts. */
  nextBar(t: number): number {
    return this.anchor + Math.max(this.counting ? 0 : -Infinity, Math.ceil((t - this.anchor) / this.barSeconds - 1e-6)) * this.barSeconds;
  }

  /** The beat that began since the last call, as heard: its place in the bar, whether its bar is a silent one, and whether it's in the count-in. */
  heard(): { beat: number; rest: boolean; count: boolean } | null {
    if (!this.ctx) return null;
    const now = this.ctx.currentTime - (this.ctx.outputLatency || 0);
    let last = null;
    while (this.lit.length && this.lit[0].t <= now) last = this.lit.shift()!;
    return last;
  }

  private schedule() {
    const ctx = this.ctx!, out = this.out!;
    for (;;) {
      const offsets = this.offsets();
      if (this.part >= offsets.length) { this.part = 0; this.next++; }
      const t = this.anchor + (this.next + offsets[this.part]) * this.period;
      if (t >= ctx.currentTime + LOOKAHEAD) return;
      const count = this.counting, beat = ((this.next % this.beats) + this.beats) % this.beats;
      const rest = !count && restsAt(this.style, this.next);
      if (this.part === 0) this.lit.push({ t, beat, rest, count });
      if (t >= ctx.currentTime - 0.05) { // later than that, the page was held up: leave it out
        if (count) { // in another sound than the click's own, so you hear when the count ends
          toneClickAt(ctx, this.clickOut(ctx, out), t, beat ? "normal" : "high", !this.drumming && this.style.sound === "wood" ? "click" : "wood");
        } else if (this.drumming) {
          const at = (this.next % this.drumMeter!) * 4 + this.part;
          const { drums } = this.pattern;
          if (!rest) DRUM_LANE_IDS.forEach((lane, i) => {
            const v = HIT[drums[lane]?.[at] ?? ""];
            if (v && this.prefs.drumVol) DRUMS.trigger(ctx, out, i, t, v * this.prefs.drumVol, this.noise!, 0);
          });
        } else {
          const tone = toneAt(this.style, this.next); // a silent beat is silent all through
          if (tone !== "silent") toneClickAt(ctx, this.clickOut(ctx, out), t, this.part ? "between" : tone, this.style.sound);
        }
      }
      this.part++;
    }
  }

  private clickGain: GainNode | null = null;
  private clickOut(ctx: AudioContext, out: AudioNode): AudioNode {
    if (this.clickGain?.context !== ctx) {
      this.clickGain = ctx.createGain();
      this.clickGain.connect(out);
    }
    this.clickGain!.gain.value = this.drumming ? this.prefs.drumVol! : this.prefs.clickVol!; // drums have it for their count-in
    return this.clickGain!;
  }
}

// ---------------------------------------------------------------- the panel

const FIRST: [BeatTone, string][] = [["normal", "Off"], ["high", "High"], ["bell", "Bell"]];
const NOTES: Record<Subdivision, string> = { 1: "Quarter notes", 2: "Eighth notes", 3: "Triplets", 4: "Sixteenth notes" };
const SOUNDS: Record<ClickSound, string> = { click: "Click", wood: "Wood", hat: "Hi-hat" };
const TONES: Record<BeatTone, string> = { normal: "normal click", high: "high click", bell: "bell", silent: "silent" };
const LANES = ["Kick", "Snare", "Clap", "Hat", "Open hat", "Tom"];
const bars = (n: number) => `${n} ${n === 1 ? "bar" : "bars"}`;

/** The note values in one beat, drawn as in the app's NoteIcon. */
function noteIcon(n: Subdivision): string {
  const gap = 9, w = 10 + (n - 1) * gap, stem = (i: number) => 8 + i * gap;
  return `<svg aria-hidden="true" width="${w * 0.8}" height="19" viewBox="0 0 ${w} 24" fill="currentColor">${Array.from({ length: n }, (_, i) =>
    `<ellipse cx="${stem(i) - 3}" cy="20" rx="3.4" ry="2.5" transform="rotate(-20 ${stem(i) - 3} 20)"/><rect x="${stem(i) - 0.9}" y="8" width="1.2" height="11.5"/>`).join("")}${
    n > 1 ? `<rect x="${stem(0) - 0.9}" y="7.5" width="${(n - 1) * gap + 1.2}" height="2.4"/>` : ""}${
    n === 4 ? `<rect x="${stem(0) - 0.9}" y="11.2" width="${(n - 1) * gap + 1.2}" height="2.4"/>` : ""}${
    n === 3 ? `<text x="${stem(1) - 0.3}" y="6" font-size="7.5" font-weight="600" text-anchor="middle">3</text>` : ""}</svg>`;
}

/** The panel's and the dots' looks, on the host's own colours (--ink, --soft, --line, --btn, --btn-line, --bg, --sky). */
export const METRO_CSS = `
  .mset, .mset .half { display: grid; gap: 10px; align-content: start; }
  .mset.two { grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 24px; } /* half the height, where one column would scroll */
  .mset { font: 13px/1.4 system-ui, -apple-system, sans-serif; color: var(--soft); text-align: left; }
  .mset .r { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; }
  .mset .l { flex: 0 0 76px; }
  .mset .n { flex: 1 0 100%; margin: 0; font-size: 12px; }
  .mset .b { display: inline-flex; align-items: center; justify-content: center; gap: 5px; box-sizing: border-box; min-width: 30px; width: auto; height: 30px; margin: 0; padding: 0 8px;
    border: 1px solid var(--btn-line); border-radius: 8px; background: var(--btn); color: var(--ink); font: 600 12px/1 system-ui, sans-serif; cursor: pointer; }
  .mset .b:hover { border-color: var(--soft); }
  .mset .b[aria-pressed="true"] { border-color: var(--sky); background: color-mix(in oklab, var(--sky) 20%, var(--btn)); }
  .mset .b:disabled { opacity: .45; cursor: default; }
  .mset .fill { flex: 1; }
  .mset.two .both { grid-column: 1 / -1; grid-template-columns: subgrid; }
  .mset .t { flex: 1; color: var(--ink); font-weight: 600; }
  .mset .both { display: grid; gap: 10px 24px; align-items: start; padding-top: 10px; border-top: 1px solid var(--line); }
  /* Metronome or Drums: what plays, and whose settings are below */
  .mset .seg { grid-column: 1 / -1; display: grid; grid-template-columns: 1fr 1fr; gap: 3px; padding: 3px; border: 1px solid var(--btn-line); border-radius: 10px; background: var(--bg); }
  .mset .seg .b { height: 32px; border-color: transparent; border-radius: 7px; background: none; color: var(--soft); font-size: 13px; }
  .mset .seg .b:hover { color: var(--ink); }
  .mset .seg .b[aria-pressed="true"] { border-color: var(--sky); background: color-mix(in oklab, var(--sky) 20%, var(--btn)); color: var(--ink); }
  .mset input[type="range"] { flex: 1; min-width: 90px; margin: 0; accent-color: var(--sky); }
  .mset input[type="range"]:disabled { opacity: .45; }
  .mset .v { width: 38px; text-align: right; font-variant-numeric: tabular-nums; }
  .mset .c { min-width: 42px; text-align: center; color: var(--ink); font-variant-numeric: tabular-nums; }
  .mset select { flex: 1; min-width: 0; height: 30px; border: 1px solid var(--btn-line); border-radius: 8px; background: var(--btn); color: var(--ink); font: 600 13px/1 system-ui, sans-serif; padding: 0 6px; }
  .mset .grid { display: grid; gap: 4px; }
  .mset .lane { display: flex; align-items: center; gap: 2px; }
  .mset .lane span { flex: 0 0 58px; font-size: 12px; }
  .mset .lane button { flex: 1 1 0; min-width: 0; width: auto; height: 22px; margin: 0; padding: 0; border: 1px solid var(--btn-line); border-radius: 3px; background: var(--bg); cursor: pointer; }
  .mset .lane button:nth-child(4n+2):not(:nth-child(2)) { margin-left: 4px; } /* a gap before each beat */
  .mset .lane button[data-v="x"] { background: var(--sky); border-color: var(--sky); }
  .mset .lane button[data-v="X"] { background: #fbbf24; border-color: #fbbf24; }
  .mset button:focus-visible, .mset select:focus-visible { outline: 2px solid var(--sky); outline-offset: 2px; }
  .mset .tone, .mdots i { display: inline-block; flex: none; box-sizing: border-box; width: 10px; height: 10px; border-radius: 50%; background: #38bdf8; }
  .mset .tone[data-t="high"], .mdots i[data-t="high"] { background: #fbbf24; }
  .mset .tone[data-t="bell"], .mdots i[data-t="bell"] { background: #a78bfa; }
  .mset .tone[data-t="silent"], .mdots i[data-t="silent"] { background: none; border: 1.5px solid var(--soft); }
  .mdots { display: inline-flex; align-items: center; gap: 6px; }
  .mdots i { opacity: .3; }
  .mdots i.on { opacity: 1; transform: scale(1.3); }
  .mdots.rest i { opacity: .15; }
  .mdots.count i.on { background: none; border: 2px solid var(--ink); }
  .mset .chk { display: inline-flex; align-items: center; gap: 6px; color: var(--ink); font-weight: 600; cursor: pointer; }
  .mset .chk input { margin: 0; accent-color: var(--sky); }
`;

/** One dot for each beat in its tone's colour; drums have their accent on beat 1. */
export const metroDots = (m: Metro): string =>
  m.style.beats.map((t, i) => `<i data-t="${m.drumming ? (i ? "normal" : "high") : t}"></i>`).join("");

/** Lights the beat that sounds now. Call it every frame while the metronome plays. */
export function lightDots(el: HTMLElement | null, m: Metro) {
  const now = m.heard();
  if (!now || !el) return;
  el.classList.toggle("rest", now.rest);
  el.classList.toggle("count", now.count);
  el.querySelectorAll("i").forEach((d, i) => d.classList.toggle("on", !now.rest && i === now.beat));
}

export interface PanelOptions {
  /** after any change, the panel redrawn: the dots and the tempo may be new */
  changed?: () => void;
  /** the host's controls take no Tab stop (Reader view keeps Space for Autoscroll) */
  noTab?: boolean;
}

/** Draws the settings into `el` and keeps them in step with `m`. Gives back a redraw for when the host changes `m` itself. */
export function mountMetroPanel(el: HTMLElement, m: Metro, { changed, noTab }: PanelOptions = {}): () => void {
  el.classList.add("mset");
  const row = (label: string, html: string) => `<div class="r" role="group" aria-label="${label}"><span class="l">${label}</span>${html}</div>`;
  const chip = (key: string, on: boolean, html: string, title = "") =>
    `<button type="button" class="b" data-m="${key}" aria-pressed="${on}"${title ? ` title="${title}" aria-label="${title}"` : ""}>${html}</button>`;
  const slider = (key: string, label: string, v: number, off = false) =>
    row(label, `<input type="range" data-m="${key}" min="0" max="1" step="0.01" value="${v}" aria-label="${label}"${off ? " disabled" : ""}><span class="v">${Math.round(v * 100)}%</span>`);
  const stepper = (key: string, label: string, value: string, less: boolean, more: boolean) =>
    `<button type="button" class="b" data-m="${key}-" aria-label="${label}: fewer"${less ? "" : " disabled"}>−</button><span class="c">${value}</span><button type="button" class="b" data-m="${key}+" aria-label="${label}: more"${more ? "" : " disabled"}>+</button>`;

  function html(): string {
    const s = m.style, p = m.prefs, drums = p.sound === "drums";
    const steps = (m.drumMeter ?? 4) * 4;
    const nextHalf = `</div><div class="half">`; // the second column of .two
    return [
      `<div class="seg" role="group" aria-label="Play">${chip("play:click", !drums, "Metronome")}${chip("play:drums", drums, "Drums")}</div>`,
      `<div class="half">`,
      row("Tempo", `<button type="button" class="b fill" data-m="tap" title="Tap a few times in time to set the tempo">Tap tempo</button>`),
      row("Beats", Array.from({ length: MAX_BAR_BEATS - MIN_BAR_BEATS + 1 }, (_, i) => i + MIN_BAR_BEATS).map((n) => chip(`beats:${n}`, m.beats === n, String(n), `${n} beats in a bar`)).join("")
        + (drums && !m.drumming ? `<p class="n">Drums don't play in 5 or 7 beats, so you hear the click.</p>` : "")),
      ...(m.drumming ? [
        row("Groove", `<select data-m="groove" aria-label="Groove">${m.grooves.map((g) => `<option value="${g.id}"${!m.own && g.id === m.named.id ? " selected" : ""}>${g.name}</option>`).join("")}${m.own ? `<option value="" selected disabled>Custom</option>` : ""}</select>`),
        slider("drumVol", "Volume", p.drumVol!),
        slider("swing", "Swing", m.swing),
        nextHalf,
        `<div class="r"><span class="t">Pattern</span><button type="button" class="b" data-m="clear" aria-label="Clear pattern">Clear</button></div>`,
        `<div class="grid" role="group" aria-label="Drum pattern: press a step for on, again for an accent">${DRUM_LANE_IDS.map((lane, i) => `<div class="lane"><span>${LANES[i]}</span>${Array.from({ length: steps }, (_, k) => {
          const c = m.pattern.drums[lane]?.[k] ?? ".";
          const v = c === "X" ? "X" : HIT[c] ? "x" : "";
          return `<button type="button" data-m="step:${lane}:${k}" data-v="${v}" aria-label="${LANES[i]}, step ${k + 1}${v === "X" ? ", accent" : ""}" aria-pressed="${!!v}"></button>`;
        }).join("")}</div>`).join("")}</div>`,
      ] : [
        row("First beat", FIRST.map(([t, label]) => chip(`first:${t}`, s.beats[0] === t, label)).join("")),
        row("Notes", SUBDIVISIONS.map((n) => chip(`notes:${n}`, s.subdivision === n, noteIcon(n), NOTES[n])).join("")),
        nextHalf,
        row("Each beat", s.beats.map((t, i) => `<button type="button" class="b" data-m="beat:${i}" title="Beat ${i + 1}: ${TONES[t]}. Press to change it." aria-label="Beat ${i + 1}: ${TONES[t]}"><i class="tone" data-t="${t}"></i>${i + 1}</button>`).join("")
          + `<p class="n">Press a beat to make it high, a bell, silent or normal.</p>`),
        row("Sound", CLICK_SOUNDS.map((x) => chip(`sound:${x}`, s.sound === x, SOUNDS[x])).join("")),
        slider("clickVol", "Volume", p.clickVol!),
        slider("swing", "Swing", m.swing, s.subdivision % 2 === 1), // only eighths and sixteenths have an off-beat eighth to move
      ]),
      `</div><div class="both"><div class="r"><label class="chk"><input type="checkbox" data-m="count"${p.countIn ? " checked" : ""}> Count-in</label><p class="n">You hear one bar of clicks before the ${m.drumming ? "drums start" : "first bar"}.</p></div><div class="half">`,
      row("Silent bars", stepper("rest", "Silent bars", s.restBars ? bars(s.restBars) : "Off", s.restBars > 0, s.restBars < MAX_REST_BARS)
        + (s.restBars ? "" : `<p class="n">It goes silent and you keep the beat.</p>`)),
      s.restBars ? row("After", stepper("heard", "Bars you hear", bars(s.playBars), s.playBars > 1, s.playBars < MAX_PLAY_BARS)) : "",
      `</div></div>`,
    ].join("");
  }

  function draw() {
    const root = el.getRootNode() as Document | ShadowRoot;
    const had = root.activeElement && el.contains(root.activeElement) ? (root.activeElement as HTMLElement).dataset.m : undefined;
    el.innerHTML = html();
    if (noTab) for (const x of el.querySelectorAll<HTMLElement>("button, input, select")) x.tabIndex = -1;
    if (had) el.querySelector<HTMLElement>(`[data-m="${had}"]`)?.focus({ preventScroll: true });
  }
  const redraw = () => { draw(); changed?.(); };

  el.addEventListener("click", (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>("button[data-m]");
    if (!b || b.disabled) return;
    const [key, a, k] = b.dataset.m!.split(":");
    const s = m.style;
    if (key === "tap") { if (m.tap()) changed?.(); return; }
    if (key === "play") m.set({ sound: a as "click" | "drums" });
    else if (key === "beats") m.setBeats(Number(a));
    else if (key === "first") m.setStyle({ beats: [a as BeatTone, ...s.beats.slice(1)] });
    else if (key === "beat") m.setStyle({ beats: s.beats.map((t, i) => (i === Number(a) ? nextTone(t) : t)) });
    else if (key === "notes") m.setStyle({ subdivision: Number(a) as Subdivision });
    else if (key === "sound") m.setStyle({ sound: a as ClickSound });
    else if (key === "step") m.step(a as DrumLane, Number(k));
    else if (key === "clear") m.edit((p) => { p.drums = {}; });
    else if (key === "rest-" || key === "rest+") m.setStyle({ restBars: s.restBars + (key === "rest+" ? 1 : -1) });
    else if (key === "heard-" || key === "heard+") m.setStyle({ playBars: s.playBars + (key === "heard+" ? 1 : -1) });
    redraw();
  });
  el.addEventListener("input", (e) => {
    const i = e.target as HTMLInputElement;
    if (i.type !== "range") return;
    const v = Number(i.value);
    if (i.dataset.m === "drumVol") m.set({ drumVol: v });
    else if (i.dataset.m === "clickVol") m.set({ clickVol: v });
    else if (m.drumming) m.edit((p) => { p.swing = v; });
    else m.set({ clickSwing: v });
    i.nextElementSibling!.textContent = `${Math.round(v * 100)}%`;
  });
  el.addEventListener("change", (e) => {
    const i = e.target as HTMLInputElement | HTMLSelectElement;
    if (i.dataset.m === "groove") m.setGroove(i.value);
    else if (i.dataset.m === "count") m.set({ countIn: (i as HTMLInputElement).checked });
    redraw();
  });
  draw();
  return draw;
}

