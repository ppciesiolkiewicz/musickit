/**
 * Reader view's recorder: takes from the microphone, cut to the sample on the audio clock, so a take made over the metronome is
 * whole bars and loops in time. Takes are kept in memory only. Nothing is sent anywhere. Layers are the looper's job
 * (looper.attunr.app).
 */

export const MAX_TAKE_SECONDS = 300;

/** The metronome's bars while it plays: a bar line, a bar's length in seconds, the tempo and the beats in a bar. */
export interface BarGrid { line: number; bar: number; bpm: number; beats: number }

export interface Take {
  id: number;
  samples: Float32Array<ArrayBuffer>;
  rate: number;
  seconds: number;
  /** recorded over the metronome: so many whole bars at this tempo */
  bars: number | null;
  bpm: number | null;
  beats: number | null;
  /** the audio clock's time it ended, so its loop can carry on from there */
  end: number;
}

/** A block of sound: its channels added up, and how loud each of them got. */
export interface Chunk { frame: number; data: Float32Array; peaks?: number[] }

/** Louder than this, a channel has something on it. */
const SILENCE = 0.001;

/** What the added-up channels are turned down by: how many have sound, so an empty input doesn't make the others quieter. */
export function mixGain(chunks: readonly Chunk[]): number {
  const heard = new Set<number>();
  for (const { peaks } of chunks) peaks?.forEach((p, i) => { if (p >= SILENCE) heard.add(i); });
  return 1 / Math.max(1, heard.size);
}

/** What to ask the browser for: the sound as it is, on all the input's channels, from the chosen input or the default one. */
export const micAudio = (deviceId?: string): MediaTrackConstraints => ({
  echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: { ideal: 32 },
  ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
});

/** The samples from frame `from` up to `to`, silence where no chunk covers them. */
export function cut(chunks: readonly Chunk[], from: number, to: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.max(0, to - from));
  for (const { frame, data } of chunks) {
    const a = Math.max(from, frame), b = Math.min(to, frame + data.length);
    if (b > a) out.set(data.subarray(a - frame, b - frame), a - from);
  }
  return out;
}

/** The whole bars nearest to what was played, at least one. */
export const barsPlayed = (seconds: number, bar: number): number => Math.max(1, Math.round(seconds / bar));

export const isSilent = (samples: Float32Array): boolean => samples.every((v) => Math.abs(v) < SILENCE);

/** A 16-bit mono WAV file. */
export function wavOf(samples: Float32Array, rate: number): ArrayBuffer {
  const buf = new ArrayBuffer(44 + samples.length * 2), v = new DataView(buf);
  const text = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); v.setUint32(4, 36 + samples.length * 2, true); text(8, "WAVEfmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  text(36, "data"); v.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => v.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, s)) * 32767), true));
  return buf;
}

// Sends what it hears, all channels added up, in blocks marked with the audio clock's frame and each channel's peak.
const WORKLET = `registerProcessor("attunr-recorder", class extends AudioWorkletProcessor {
  constructor() { super(); this.data = new Float32Array(1024); this.n = 0; this.at = 0; this.peaks = []; }
  process([chans]) {
    const len = chans.length ? chans[0].length : 128;
    if (!this.n) this.at = currentFrame;
    chans.forEach((c, i) => {
      let p = this.peaks[i] || 0;
      for (let k = 0; k < len; k++) { this.data[this.n + k] += c[k]; p = Math.max(p, Math.abs(c[k])); }
      this.peaks[i] = p;
    });
    this.n += len;
    if (this.n >= 1024) { this.port.postMessage({ frame: this.at, data: this.data, peaks: this.peaks }, [this.data.buffer]); this.data = new Float32Array(1024); this.n = 0; this.peaks = []; }
    return true;
  }
});`;
const ready = new WeakMap<BaseAudioContext, Promise<void>>();
function addWorklet(ctx: AudioContext): Promise<void> {
  let p = ready.get(ctx);
  if (!p) {
    const url = URL.createObjectURL(new Blob([WORKLET], { type: "text/javascript" }));
    p = ctx.audioWorklet.addModule(url).finally(() => URL.revokeObjectURL(url));
    p.catch(() => ready.delete(ctx));
    ready.set(ctx, p);
  }
  return p;
}

/** "opening": the microphone isn't on yet. "waiting": for the next bar line. "ending": for the end of the last bar. */
export type RecorderPhase = "idle" | "opening" | "waiting" | "recording" | "ending";

export class Recorder {
  private attempt = 0;
  private live: { ctx: AudioContext; stream: MediaStream; nodes: AudioNode[]; from: number; to: number; late: number; grid: BarGrid | null; bars: number | null } | null = null;
  private opening = false;
  private chunks: Chunk[] = [];
  private made = 0;

  /** `grid` gives the metronome's bars while it plays. `changed` runs when the phase may have changed, `took` with each new take. */
  constructor(private grid: () => BarGrid | null, private changed: () => void, private took: (t: Take) => void) {}

  get phase(): RecorderPhase {
    const l = this.live;
    if (!l) return this.opening ? "opening" : "idle";
    if (l.to !== Infinity) return "ending";
    return l.ctx.currentTime < l.from ? "waiting" : "recording";
  }
  /** how long it has recorded */
  get seconds(): number {
    return this.live ? Math.max(0, Math.min(this.live.ctx.currentTime, this.live.to) - this.live.from) : 0;
  }

  /**
   * Opens the microphone and records, from the next bar line while the metronome plays. `opened` runs once the microphone is on,
   * so a count-in started there isn't over before it. Throws what getUserMedia throws.
   */
  async start(ctx: AudioContext, deviceId?: string, opened?: () => void): Promise<void> {
    if (this.live || this.opening) return;
    const n = ++this.attempt;
    this.opening = true;
    this.changed();
    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: micAudio(deviceId) });
      await addWorklet(ctx);
      if (n !== this.attempt) return stream.getTracks().forEach((t) => t.stop());
      const source = ctx.createMediaStreamSource(stream);
      const node = new AudioWorkletNode(ctx, "attunr-recorder");
      const mute = ctx.createGain(); // the node runs only while it leads somewhere
      mute.gain.value = 0;
      source.connect(node).connect(mute).connect(ctx.destination);
      const track = stream.getAudioTracks()[0];
      opened?.();
      const grid = this.grid();
      const soon = ctx.currentTime + 0.05;
      const from = grid ? grid.line + Math.max(0, Math.ceil((soon + 60 / grid.bpm - grid.line) / grid.bar)) * grid.bar : soon; // at least a beat to get ready, and never in the metronome's count-in
      // What you play with the beat comes back late by the way out and the way in.
      const late = (ctx.outputLatency || 0) + ((track.getSettings() as { latency?: number }).latency || 0);
      this.chunks = [];
      this.live = { ctx, stream, nodes: [source, node, mute], from, to: Infinity, late, grid, bars: null };
      node.port.onmessage = (e: MessageEvent<Chunk>) => this.hear(e.data);
      track.onended = () => this.finish(); // unplugged, or the permission was taken away
      setTimeout(() => this.changed(), Math.max(0, from - ctx.currentTime) * 1000 + 20);
    } catch (err) {
      stream?.getTracks().forEach((t) => t.stop());
      if (n === this.attempt) throw err;
    } finally {
      if (n === this.attempt) { this.opening = false; this.changed(); }
    }
  }

  /** Ends the take: at once, or over the metronome at the nearest bar line. Before the take began, calls it off. */
  stop() {
    const l = this.live;
    if (!l) {
      if (this.opening) { this.attempt++; this.opening = false; this.changed(); }
      return;
    }
    if (l.to !== Infinity) return;
    const now = l.ctx.currentTime;
    if (now <= l.from) return this.close();
    const bar = this.barNow();
    if (bar) {
      l.bars = barsPlayed(now - l.from, bar);
      l.to = l.from + l.bars * bar;
    } else l.to = now;
    this.changed();
  }

  /** A bar's length. Null without the metronome, or once it stopped or changed: then the take is as long as it was played. */
  private barNow(): number | null {
    const was = this.live?.grid, g = was && this.grid();
    return g && g.bpm === was.bpm && g.beats === was.beats ? g.bar : null;
  }

  private hear(c: Chunk) {
    const l = this.live;
    if (!l) return;
    const rate = l.ctx.sampleRate, end = (c.frame + c.data.length) / rate - l.late;
    if (end < l.from) return;
    this.chunks.push(c);
    if (l.to === Infinity && end - l.from >= MAX_TAKE_SECONDS) {
      const bar = this.barNow();
      l.bars = bar && Math.floor(MAX_TAKE_SECONDS / bar);
      l.to = l.from + (bar ? l.bars! * bar : MAX_TAKE_SECONDS);
    }
    if (end >= l.to) this.finish();
  }

  /** Makes the take from what was heard and turns the microphone off. */
  finish() {
    const l = this.live;
    if (!l) return;
    const rate = l.ctx.sampleRate, last = this.chunks.at(-1);
    const from = Math.round((l.from + l.late) * rate);
    const whole = l.to !== Infinity ? from + Math.round((l.to - l.from) * rate) : Infinity;
    const heard = last ? last.frame + last.data.length : from;
    const full = heard >= whole;
    const samples = cut(this.chunks, from, full ? whole : heard);
    const gain = mixGain(this.chunks);
    if (gain < 1) samples.forEach((v, i) => { samples[i] = v * gain; });
    const bars = full ? l.bars : null;
    this.close();
    if (!samples.length) return;
    this.took({ id: ++this.made, samples, rate, seconds: samples.length / rate, end: l.from + samples.length / rate, bars, bpm: bars ? l.grid!.bpm : null, beats: bars ? l.grid!.beats : null });
  }

  private close() {
    const l = this.live;
    this.live = null;
    this.chunks = [];
    if (l) {
      l.stream.getTracks().forEach((t) => { t.onended = null; t.stop(); });
      l.nodes.forEach((n) => n.disconnect());
    }
    this.changed();
  }
}
