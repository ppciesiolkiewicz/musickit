/**
 * A small metronome for the pages: a click scheduled ahead on the AudioContext clock, so it never drifts, with an accent on beat 1.
 * `ClickStyle` says how it clicks: each beat's tone, the clicks between the beats, the sound, and bars left silent.
 * The looper keeps its own (`src/lib/looper/metronome.ts`, tied to its transport); this one is the page's, like the Drone voice it sits
 * beside. Pure Web Audio, imports nothing.
 */

export interface ClickParams {
  bpm: number;
  beatsPerBar: number;
  /** 0 to 1 */
  volume: number;
  /** how it clicks; without it, a high beat 1 and one click a beat */
  style?: ClickStyle;
  /** 0 straight, 1 full triplet swing: the off-beat eighth moves late, as in the step sequencer */
  swing?: number;
}

/** How one beat of the bar clicks. "high" and "bell" are the two accents. */
export const BEAT_TONES = ["normal", "high", "bell", "silent"] as const;
export type BeatTone = (typeof BEAT_TONES)[number];
export const CLICK_SOUNDS = ["click", "wood", "hat"] as const;
export type ClickSound = (typeof CLICK_SOUNDS)[number];
/** clicks in a beat: quarter notes, eighths, triplets, sixteenths */
export const SUBDIVISIONS = [1, 2, 3, 4] as const;
export type Subdivision = (typeof SUBDIVISIONS)[number];
export const MIN_BAR_BEATS = 2;
export const MAX_BAR_BEATS = 7;
export const MAX_PLAY_BARS = 8;
export const MAX_REST_BARS = 4;

export interface ClickStyle {
  /** one tone per beat, so its length is the beats in a bar */
  beats: BeatTone[];
  subdivision: Subdivision;
  sound: ClickSound;
  /** `playBars` heard, then `restBars` silent, round and round; `restBars` 0 is never silent */
  playBars: number;
  restBars: number;
}

export const DEFAULT_CLICK_STYLE: ClickStyle = { beats: ["high", "normal", "normal", "normal"], subdivision: 1, sound: "click", playBars: 3, restBars: 0 };

export const DEFAULT_CLICK: ClickParams = { bpm: 80, beatsPerBar: 4, volume: 0.6 };
export const CLICK_MIN_BPM = 30;
export const CLICK_MAX_BPM = 260;
export const CLICK_MAX_BEATS = 12;
const LOOKAHEAD = 0.12;
const TICK_MS = 25;

const num = (v: unknown, lo: number, hi: number, fb: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fb);

/** Check every field of a (possibly saved) value; anything wrong falls back to the default. */
export function clampClick(p: Partial<ClickParams> | null | undefined): ClickParams {
  return {
    bpm: Math.round(num(p?.bpm, CLICK_MIN_BPM, CLICK_MAX_BPM, DEFAULT_CLICK.bpm)),
    beatsPerBar: Math.round(num(p?.beatsPerBar, 1, CLICK_MAX_BEATS, DEFAULT_CLICK.beatsPerBar)),
    volume: num(p?.volume, 0, 1, DEFAULT_CLICK.volume),
  };
}

const oneOf = <T,>(all: readonly T[], v: unknown, fb: T): T => (all.includes(v as T) ? (v as T) : fb);

/** Check every field of a (possibly saved) style; anything wrong falls back to the default. */
export function clampClickStyle(s: Partial<ClickStyle> | null | undefined): ClickStyle {
  const d = DEFAULT_CLICK_STYLE;
  const ok = Array.isArray(s?.beats) && s.beats.length >= MIN_BAR_BEATS && s.beats.length <= MAX_BAR_BEATS;
  return {
    beats: ok ? s!.beats!.map((b) => oneOf(BEAT_TONES, b, "normal")) : [...d.beats],
    subdivision: oneOf(SUBDIVISIONS, s?.subdivision, d.subdivision),
    sound: oneOf(CLICK_SOUNDS, s?.sound, d.sound),
    playBars: Math.round(num(s?.playBars, 1, MAX_PLAY_BARS, d.playBars)),
    restBars: Math.round(num(s?.restBars, 0, MAX_REST_BARS, d.restBars)),
  };
}

/** The beats of a bar made `n` long: the tones it had stay, new beats are normal. */
export const resizeBeats = (beats: readonly BeatTone[], n: number): BeatTone[] => Array.from({ length: n }, (_, i) => beats[i] ?? "normal");

/** The tone after this one, as a press on a beat steps through them. */
export const nextTone = (t: BeatTone): BeatTone => BEAT_TONES[(BEAT_TONES.indexOf(t) + 1) % BEAT_TONES.length];

/** Where a beat's clicks fall, in beats from its start. Swing moves only the off-beat eighth, so the click stays with swung drums. */
export function clickOffsets(subdivision: Subdivision, swing = 0): number[] {
  return Array.from({ length: subdivision }, (_, i) => i / subdivision + (subdivision !== 3 && i > 0 && i / subdivision === 0.5 ? swing / 6 : 0));
}

/** Whether the bar that beat `index` falls in is one of the silent ones. */
export function restsAt(style: ClickStyle, index: number): boolean {
  if (!style.restBars) return false;
  return beatOf(Math.floor(index / style.beats.length), style.playBars + style.restBars) >= style.playBars;
}

/** The tone of the beat at `index` from the anchor, its silent bars counted. */
export const toneAt = (style: ClickStyle, index: number): BeatTone => (restsAt(style, index) ? "silent" : style.beats[beatOf(index, style.beats.length)]);

/** The beat of the bar (0 = the downbeat) that the click at `index` falls on; negative indexes count back from the anchor. */
export const beatOf = (index: number, beatsPerBar: number): number => ((index % beatsPerBar) + beatsPerBar) % beatsPerBar;

/** Index of the beat sounding at `now` on the grid with beat 0 at `anchor`, or -1 before the anchor. */
export const beatIndexAt = (now: number, anchor: number, bpm: number): number => (now < anchor ? -1 : Math.floor(((now - anchor) * bpm) / 60 + 1e-9));

/** Tap tempo: the tempo from the gaps between recent taps (seconds), or null with fewer than two taps. Taps more than 2 s apart start over. */
export function tapTempo(taps: number[]): number | null {
  const recent: number[] = [];
  for (let i = taps.length - 1; i >= 0; i--) {
    if (recent.length && recent[0] - taps[i] > 2) break;
    recent.unshift(taps[i]);
    if (recent.length === 5) break;
  }
  if (recent.length < 2) return null;
  const gap = (recent[recent.length - 1] - recent[0]) / (recent.length - 1);
  return Math.round(Math.min(CLICK_MAX_BPM, Math.max(CLICK_MIN_BPM, 60 / gap)));
}

/** One click at context time `t` into `out`: higher and louder on an accent (beat 1). For a host that keeps its own clock. */
export function clickAt(ctx: BaseAudioContext, out: AudioNode, t: number, accent: boolean) {
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = "square";
  osc.frequency.value = accent ? 1760 : 1175;
  env.gain.setValueAtTime(accent ? 0.5 : 0.3, t);
  env.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
  osc.connect(env).connect(out);
  osc.start(t);
  osc.stop(t + 0.045);
}

const noises = new WeakMap<BaseAudioContext, AudioBuffer>();
function noiseOf(ctx: BaseAudioContext): AudioBuffer {
  let buf = noises.get(ctx);
  if (!buf) {
    buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.1), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noises.set(ctx, buf);
  }
  return buf;
}

/** A sine or square that dies away over `decay` seconds. */
function ping(ctx: BaseAudioContext, out: AudioNode, t: number, type: OscillatorType, hz: number, peak: number, decay: number) {
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.value = hz;
  env.gain.setValueAtTime(peak, t);
  env.gain.exponentialRampToValueAtTime(0.001, t + decay);
  osc.connect(env).connect(out);
  osc.start(t);
  osc.stop(t + decay + 0.01);
}

/** One click of a style at context time `t`: a beat's tone, or "between" for the quieter clicks inside a beat. The bell is the same in every sound. */
export function toneClickAt(ctx: BaseAudioContext, out: AudioNode, t: number, tone: "normal" | "high" | "bell" | "between", sound: ClickSound) {
  if (tone === "bell") {
    ping(ctx, out, t, "sine", 2093, 0.55, 0.4);
    ping(ctx, out, t, "sine", 5650, 0.18, 0.18);
    return;
  }
  if (sound === "hat") {
    const src = ctx.createBufferSource();
    const hp = ctx.createBiquadFilter();
    const env = ctx.createGain();
    const decay = tone === "high" ? 0.09 : 0.04;
    src.buffer = noiseOf(ctx);
    hp.type = "highpass";
    hp.frequency.value = tone === "high" ? 5000 : 8000;
    env.gain.setValueAtTime(tone === "high" ? 0.8 : tone === "normal" ? 0.5 : 0.2, t);
    env.gain.exponentialRampToValueAtTime(0.001, t + decay);
    src.connect(hp).connect(env).connect(out);
    src.start(t, 0, decay);
    return;
  }
  if (sound === "wood") return ping(ctx, out, t, "sine", tone === "high" ? 1250 : tone === "normal" ? 830 : 700, tone === "high" ? 1 : tone === "normal" ? 0.7 : 0.28, 0.06);
  if (tone === "between") return ping(ctx, out, t, "square", 880, 0.1, 0.025);
  clickAt(ctx, out, t, tone === "high");
}

/** The sounding click. Create it with the context and the node it plays into, then `start`, `set` and `stop`. */
export class ClickTrack {
  private params: ClickParams = DEFAULT_CLICK;
  private out: GainNode;
  private timer: ReturnType<typeof setInterval> | null = null;
  private anchor = 0;
  /** the click due next: beat `next` from the anchor, and which of its clicks (0 = on the beat) */
  private next = 0;
  private part = 0;
  private startAt = 0;
  /** no click at or after this time (`stopAt`) */
  private endAt = Infinity;

  constructor(private ctx: AudioContext, destination: AudioNode) {
    this.out = ctx.createGain();
    this.out.gain.value = this.params.volume;
    this.out.connect(destination);
  }

  get playing() {
    return this.timer !== null;
  }

  /** playing, with a stop on its way (`stopAt`) */
  get ending() {
    return this.playing && this.endAt !== Infinity;
  }

  private get period() {
    return 60 / this.params.bpm;
  }

  /**
   * The audio-clock time of the sound leaving the speakers now. `currentTime` runs ahead of them by the output latency (tens of
   * ms, a few hundred on Bluetooth), so a beat drawn on it leads the click you hear.
   */
  private heard(): number {
    const ts = this.ctx.getOutputTimestamp?.();
    if (ts?.contextTime !== undefined && ts.performanceTime) return ts.contextTime + (performance.now() - ts.performanceTime) / 1000;
    return this.ctx.currentTime - (this.ctx.outputLatency || 0) - (this.ctx.baseLatency || 0);
  }

  /** Index of the beat sounding now, as heard (0 = the first click), and how far into it (0 to 1), or null when stopped. */
  beat(): { beat: number; index: number; phase: number } | null {
    const now = this.heard();
    if (!this.playing || now < this.startAt) return null;
    const index = beatIndexAt(now, this.anchor, this.params.bpm);
    const phase = Math.min(1, Math.max(0, ((now - this.anchor) * this.params.bpm) / 60 - index));
    return index < 0 ? null : { beat: beatOf(index, this.params.beatsPerBar), index, phase };
  }

  /**
   * Start clicking with beat 1 at `anchor` (a moment from now when omitted), on another clock's grid when a host has one.
   * Clicks before `startAt` stay silent, so it can join a running grid on its next beat.
   */
  start(p: ClickParams, anchor?: number, startAt = 0) {
    this.stop();
    this.params = p;
    this.out.gain.value = p.volume;
    this.anchor = anchor ?? this.ctx.currentTime + 0.05;
    this.startAt = startAt;
    this.next = Math.ceil((this.ctx.currentTime - this.anchor) / this.period - 1e-9);
    this.part = 0;
    this.timer = setInterval(() => this.schedule(), TICK_MS);
    this.schedule();
  }

  /** Change the tempo, bar, volume or style. A new tempo keeps the beat that is due next where it is and spaces the rest anew. */
  set(p: ClickParams) {
    const old = this.params;
    this.params = p;
    this.out.gain.setTargetAtTime(p.volume, this.ctx.currentTime, 0.02);
    if (!this.playing || old.bpm === p.bpm) return;
    const due = this.anchor + (this.next * 60) / old.bpm;
    this.anchor = due - this.next * this.period;
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.endAt = Infinity;
  }

  /** Stop at context time `t` (a beat line): no click from there on. */
  stopAt(t: number) {
    if (this.playing) this.endAt = t;
  }

  /** Call off a `stopAt` and keep clicking. */
  cancelStop() {
    this.endAt = Infinity;
  }

  private schedule() {
    for (;;) {
      const { style, beatsPerBar, swing = 0 } = this.params;
      const offsets = clickOffsets(style?.subdivision ?? 1, swing);
      if (this.part >= offsets.length) {
        this.part = 0;
        this.next++;
      }
      const t = this.anchor + (this.next + offsets[this.part]) * this.period;
      if (t >= this.ctx.currentTime + LOOKAHEAD) return;
      if (t >= this.endAt - 1e-6) return this.stop();
      if (t >= this.ctx.currentTime - 0.005 && t >= this.startAt - 1e-6) {
        if (!style) clickAt(this.ctx, this.out, t, beatOf(this.next, beatsPerBar) === 0 && beatsPerBar > 1);
        else {
          // a silent beat is silent all through
          const tone = toneAt(style, this.next);
          if (tone !== "silent") toneClickAt(this.ctx, this.out, t, this.part ? "between" : tone, style.sound);
        }
      }
      this.part++;
    }
  }

  dispose() {
    this.stop();
    try {
      this.out.disconnect();
    } catch {
      /* already disconnected */
    }
  }
}
