import { ClickTrack, DEFAULT_CLICK, DEFAULT_CLICK_STYLE, beatIndexAt, beatOf, clampClick, clampClickStyle, resizeBeats, restsAt, type ClickParams, type ClickStyle } from "../click/click";
import { clampDrone, type DroneParams } from "../drone/drone";
import { findGroove, grooveBassCells, grooveBeats, grooveDrumCells, type GrooveId } from "../sequencer/grooves";
import { BASS, DRONE_ID, DRUMS, Sequencer, type SequencerState } from "../sequencer/sequencer";
import { clampTempo, nextBeat } from "./clock";

export const JAM_PARTS = ["drone", "drums", "bass"] as const;
export type JamPart = (typeof JAM_PARTS)[number];
/** the beats in a bar until a person picks another number */
export const BEATS_PER_BAR = 4;

/** The bar the drums and bass are written in. */
export type BandMeter = 3 | 4;
/** The drums' and bass's bar under a click of `beats`: 6 is two bars of 3, 2 is half a bar of 4, and 5 and 7 have none, so they stay out. */
export const bandMeterFor = (beats: number): BandMeter | null => (beats === 3 || beats === 6 ? 3 : beats === 2 || beats === 4 ? 4 : null);

type PatternPart = Pick<SequencerState, "cells" | "bars" | "swing">;
/** the drums and bass of one meter, kept while the other plays */
export interface PatternSet { drums: PatternPart; bass: PatternPart; groove: GrooveId | null }

export interface JamPartView {
  state: SequencerState;
  /** sounding now (it may be on its way out: `stopping`) */
  running: boolean;
  stopping: boolean;
  steps: number;
  /** the part's own level: 0 to 1, and muted (the volume is kept) */
  volume: number;
  muted: boolean;
}
export interface PartLevel { volume: number; muted: boolean }
export const DEFAULT_LEVEL: PartLevel = { volume: 1, muted: false };
/** A saved level, repaired: volume 0 to 1, muted a boolean. */
export function clampLevel(l: Partial<PartLevel> | null | undefined): PartLevel {
  const v = Number(l?.volume);
  return { volume: Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : DEFAULT_LEVEL.volume, muted: l?.muted === true };
}
export interface JamSnapshot {
  bpm: number;
  parts: Record<JamPart, JamPartView>;
  /** the groove last set with `setGroove`; null once a step, preset, clear or bar count of the drums or bass changed it (Custom) */
  groove: GrooveId | null;
  /** a follower (a loop) holds sound or records: the tempo stays as it is */
  tempoLocked: boolean;
  /** a follower is on: a loop plays or is about to, or records (a Stop all stops it) */
  followersOn: boolean;
  /**
   * the metronome click on the same grid: `on` is its own play (`setClick`); `running` is clicking now, which with `followClick` is
   * also whenever another part or a follower plays; `muted` silences it and keeps it going
   */
  click: { on: boolean; running: boolean; volume: number; muted: boolean; style: ClickStyle };
  /** one swing for the click, the drums and the bass: 0 straight, 1 full triplet swing */
  swing: number;
  /** the bar the drums' and bass's patterns are in, and whether they can play under the click's beats (not in 5 or 7) */
  bandMeter: BandMeter;
  bandPlays: boolean;
  /** the volume of everything the rig plays, click included: 0 to 1 */
  master: number;
}
/** The rig's save. A page that hosts a follower writes its settings beside these (the jam page's `loops`, `jam/page.ts`). */
export interface JamSaved { bpm: number; parts: Partial<Record<JamPart, Partial<SequencerState>>>; click?: { volume?: number; muted?: boolean; style?: Partial<ClickStyle> }; levels?: Partial<Record<JamPart, Partial<PartLevel>>>; groove?: GrooveId | null; master?: number; bandMeter?: BandMeter; patterns?: Partial<Record<BandMeter, PatternSet>> }

/** The rig's grid, as a follower sees it (handed over in `JamRig.follow`). */
export interface GridHost {
  /** something keeps the grid: a part, the click or a follower sounds (or a take is on its way) */
  busy(): boolean;
  /** the running grid's beat 1, or a new grid `lead` seconds from now (every follower hears it in `onGrid`) */
  grid(lead?: number): number;
}

/**
 * Something that plays on a rig's clock without being one of its parts: the `LoopDeck`. The rig tells it where the grid is and the tempo,
 * starts and stops it with the parts when asked (`start`/`stop` with `withFollowers`), and asks it whether it keeps the grid and whether
 * it locks the tempo. `follow` sets `changed` (call it whenever the follower's state changes) and `host`; `unfollow` clears both.
 */
export interface GridFollower {
  /** it sounds, or a take is on its way: it keeps the grid and the following click */
  busy(): boolean;
  /** wanted on: it plays or starts on the next beat, or a take is on its way (`busy` when not given) */
  on?(): boolean;
  /** it holds sound recorded at this tempo, in this many beats to a bar */
  locksTempo(): boolean;
  /** the grid's beat 1 moved here (AudioContext time) */
  onGrid(anchor: number, beatSeconds: number): void;
  /** Play all: start on this beat */
  startAt(at: number): void;
  /** Stop all: stop on this beat */
  stopAt(at: number): void;
  onTempo(bpm: number, beatsPerBar: number): void;
  changed?: () => void;
  host?: GridHost | null;
}

/**
 * Drone, drums and bass on one clock, for a page: what the `full` PracticeBand shows. No React. The first part to start sets the grid;
 * the others join on its next beat, and stop on the next beat too. The bass plays in the drone's key. Audio is made only after
 * `attach` (call it from a person's click).
 */
export class JamRig {
  private seqs!: Record<JamPart, Sequencer>;
  private bpm = clampTempo(NaN);
  private anchor: number | null = null;
  private ctx: AudioContext | null = null;
  private listeners = new Set<() => void>();
  private snap: JamSnapshot;
  private followers: GridFollower[] = [];
  private clickTrack: ClickTrack | null = null;
  private clickOn = false;
  private clickVolume = DEFAULT_CLICK.volume;
  private clickMuted: boolean;
  private clickStyle: ClickStyle = DEFAULT_CLICK_STYLE;
  /** the bar the drums and bass now hold patterns for, and the other bar's, kept for when it comes back */
  private bandMeter: BandMeter = BEATS_PER_BAR;
  private patterns: Partial<Record<BandMeter, PatternSet>> = {};
  /** the swing was set by hand, so a preset (written straight) leaves it */
  private ownSwing = false;
  /** the click also plays whenever another part or a follower does (the drone page), muted until a person wants it */
  private readonly followClick: boolean;
  private groove: GrooveId | null = null;
  private levels: Record<JamPart, PartLevel> = { drone: DEFAULT_LEVEL, drums: DEFAULT_LEVEL, bass: DEFAULT_LEVEL };
  private master = 1;
  /** every part and the click go through it on their way to `out` */
  private masterGain: GainNode | null = null;

  constructor({ followClick = false }: { followClick?: boolean } = {}) {
    this.followClick = followClick;
    this.clickMuted = followClick;
    const timing = () => ({ beatSeconds: this.beat, beatsPerBar: this.bandMeter });
    const make = (id: JamPart, instrument: string) => {
      const q = new Sequencer(id, timing, () => this.changed());
      q.setInstrument(instrument);
      return q;
    };
    this.seqs = { drone: make("drone", DRONE_ID), drums: make("drums", DRUMS.id), bass: make("bass", BASS.id) };
    this.snap = this.build();
  }

  private get beat() {
    return 60 / this.bpm;
  }

  private build(): JamSnapshot {
    const view = (q: Sequencer): JamPartView => ({ state: q.state, running: q.running, stopping: q.stopping, steps: q.steps, ...this.levels[q.id as JamPart] });
    return {
      bpm: this.bpm,
      parts: { drone: view(this.seqs.drone), drums: view(this.seqs.drums), bass: view(this.seqs.bass) },
      groove: this.groove,
      tempoLocked: this.tempoLocked,
      followersOn: this.followers.some((f) => (f.on ? f.on() : f.busy())),
      click: { on: this.clickOn, running: !!this.clickTrack?.playing && !this.clickTrack.ending, volume: this.clickVolume, muted: this.clickMuted, style: this.clickStyle },
      swing: this.swing,
      bandMeter: this.bandMeter,
      bandPlays: bandMeterFor(this.beats) !== null,
      master: this.master,
    };
  }

  /** beats in a bar */
  private get beats() {
    return this.clickStyle.beats.length;
  }

  /** the drums' swing is the band's */
  private get swing() {
    return this.seqs.drums.state.swing;
  }

  private get tempoLocked() {
    return this.followers.some((f) => f.locksTempo());
  }

  private changed() {
    if (!this.seqs || !this.followers) return; // while the constructor makes them
    this.seqs.bass.key = this.seqs.drone.state.drone.root;
    this.snap = this.build();
    this.listeners.forEach((f) => f());
  }

  subscribe = (f: () => void) => {
    this.listeners.add(f);
    return () => this.listeners.delete(f);
  };
  snapshot = () => this.snap;

  /**
   * Play `f` on this rig's clock: it hears the grid and the tempo, keeps the grid while busy, can lock the tempo, and starts and stops
   * with the parts when asked. Returns the unfollow.
   */
  follow(f: GridFollower): () => void {
    if (this.followers.includes(f)) return () => this.unfollow(f);
    this.followers = [...this.followers, f];
    f.host = this.host;
    f.changed = () => {
      this.syncClick();
      this.changed();
    };
    f.onTempo(this.bpm, this.beats);
    if (this.anchor !== null) f.onGrid(this.anchor, this.beat);
    this.changed();
    return () => this.unfollow(f);
  }

  private unfollow(f: GridFollower) {
    if (!this.followers.includes(f)) return;
    this.followers = this.followers.filter((x) => x !== f);
    f.changed = undefined;
    f.host = null;
    this.syncClick();
    this.changed();
  }

  private readonly host: GridHost = { busy: () => this.busy(), grid: (lead) => this.grid(lead) };

  /** The grid's beat 1 moved: every follower hears it. */
  private setAnchor(a: number) {
    this.anchor = a;
    this.followers.forEach((f) => f.onGrid(a, this.beat));
  }

  /** Load what `save` gave, checking every field. */
  load(saved: Partial<JamSaved> | null | undefined) {
    if (!saved) return;
    this.bpm = clampTempo(Number(saved.bpm));
    this.clickStyle = clampClickStyle(saved.click?.style);
    this.bandMeter = bandMeterFor(this.beats) ?? (saved.bandMeter === 3 ? 3 : 4);
    this.patterns = {};
    for (const m of [3, 4] as const) {
      const set = saved.patterns?.[m];
      if (m !== this.bandMeter && set?.drums && set.bass) this.patterns[m] = set;
    }
    for (const p of JAM_PARTS) {
      const s = saved.parts?.[p];
      if (s && s.instrumentId === this.seqs[p].state.instrumentId) this.seqs[p].load(s);
    }
    // the saved cells win: a groove id is only the name they were made from
    this.groove = typeof saved.groove === "string" && findGroove(saved.groove) ? (saved.groove as GrooveId) : null;
    for (const p of JAM_PARTS) this.setLevel(p, clampLevel(saved.levels?.[p]), false);
    if (saved.click) {
      this.clickVolume = clampClick({ volume: saved.click.volume }).volume;
      if (typeof saved.click.muted === "boolean") this.clickMuted = saved.click.muted;
    }
    this.setMaster(saved.master ?? 1, false);
    this.followers.forEach((f) => f.onTempo(this.bpm, this.beats));
    this.clickTrack?.set(this.clickParams);
    this.changed();
  }

  /** An older save of the drone alone. */
  loadDrone(p: Partial<DroneParams>) {
    this.seqs.drone.setDrone(clampDrone(p));
  }

  save(): JamSaved {
    return { bpm: this.bpm, parts: { drone: this.seqs.drone.serialize(), drums: this.seqs.drums.serialize(), bass: this.seqs.bass.serialize() }, click: { volume: this.clickVolume, muted: this.clickMuted, style: this.clickStyle }, bandMeter: this.bandMeter, patterns: this.patterns, levels: { ...this.levels }, groove: this.groove, master: this.master };
  }

  /** Make the sound: every part into `out`. Call from a person's click, once the context is running. */
  attach(ctx: AudioContext, out: AudioNode) {
    if (this.ctx) return;
    this.ctx = ctx;
    const master = (this.masterGain = ctx.createGain());
    master.gain.value = this.master;
    master.connect(out);
    for (const p of JAM_PARTS) {
      this.seqs[p].attach(ctx);
      this.seqs[p].toSpeakers!.connect(master);
      this.applyLevel(p);
    }
    this.clickTrack = new ClickTrack(ctx, master);
  }

  get attached() {
    return this.ctx !== null;
  }

  private sounding = (p: JamPart) => this.seqs[p].running && !this.seqs[p].stopping;
  /** something keeps the grid: a part or a follower sounds, or a take is on its way */
  private busy = () => this.clickOn || JAM_PARTS.some(this.sounding) || this.followers.some((f) => f.busy());

  /** The grid to start on: the running one, or a new one from now on (every follower hears it). */
  private grid(lead = 0.06): number {
    const ctx = this.ctx!;
    if (this.anchor === null || !this.busy()) this.setAnchor(ctx.currentTime + lead);
    return this.anchor!;
  }

  /** Start parts, and with `withFollowers` every follower (each loop that holds sound). */
  start(parts: readonly JamPart[], withFollowers = false) {
    const ctx = this.ctx;
    if (!ctx) return;
    const anchor = this.grid();
    const at = nextBeat(ctx.currentTime + 0.02, anchor, this.beat);
    for (const p of parts) {
      if (p !== "drone" && bandMeterFor(this.beats) === null) continue; // no pattern in 5 or 7
      const q = this.seqs[p];
      q.setPlaying(true);
      if (q.stopping) q.cancelStop();
      else if (!q.running) q.start(anchor, at);
    }
    if (withFollowers) this.followers.forEach((f) => f.startAt(at));
    this.syncClick();
  }

  stop(parts: readonly JamPart[], withFollowers = false) {
    const ctx = this.ctx;
    const at = ctx && this.anchor !== null ? nextBeat(ctx.currentTime + 0.02, this.anchor, this.beat) : 0;
    for (const p of parts) {
      const q = this.seqs[p];
      q.setPlaying(false);
      if (ctx && q.running && this.anchor !== null) q.stopAt(at);
    }
    if (withFollowers) this.followers.forEach((f) => f.stopAt(at));
    this.syncClick();
  }

  /** A new tempo moves the grid: the parts that play (and the click) start again together on it. */
  setTempo(bpm: number) {
    // recorded loops are so many bars of the tempo they were taken at
    if (this.tempoLocked) return;
    this.bpm = clampTempo(bpm);
    this.followers.forEach((f) => f.onTempo(this.bpm, this.beats));
    this.regrid();
    this.changed();
  }

  /** What plays starts again together, on beat 1 of a new grid. */
  private regrid() {
    const going = JAM_PARTS.filter(this.sounding);
    const clicking = !!this.clickTrack?.playing && !this.clickTrack.ending;
    if (this.ctx && (going.length || clicking)) {
      const a = this.ctx.currentTime + 0.05;
      this.setAnchor(a);
      going.forEach((p) => this.seqs[p].start(a, a));
      if (clicking) this.clickTrack?.start(this.clickParams, a, a);
    }
  }

  /**
   * How the click sounds: any field. Another number of beats starts the bar over, brings the drums and bass their patterns for that
   * bar, and stops them in 5 and 7. Recorded loops hold the number of beats, as they hold the tempo.
   */
  setClickStyle(patch: Partial<ClickStyle>) {
    const was = this.beats;
    const next = clampClickStyle({ ...this.clickStyle, ...patch });
    if (next.beats.length !== was && this.tempoLocked) next.beats = this.clickStyle.beats;
    this.clickStyle = next;
    if (this.beats !== was) {
      const m = bandMeterFor(this.beats);
      if (m === null) {
        for (const p of ["drums", "bass"] as const) {
          this.seqs[p].setPlaying(false);
          if (this.seqs[p].running) this.seqs[p].stop();
        }
        this.syncClick();
      } else if (m !== this.bandMeter) this.swapBand(m);
      this.followers.forEach((f) => f.onTempo(this.bpm, this.beats));
      this.regrid();
    }
    this.clickTrack?.set(this.clickParams);
    this.changed();
  }

  /** Beats in a bar: the tones of the beats that stay are kept. */
  setBeats(n: number) {
    this.setClickStyle({ beats: resizeBeats(this.clickStyle.beats, n) });
  }

  /** The plain click in 4, keeping only its sound: for a host whose exercise is written in 4. */
  resetClickStyle() {
    this.setClickStyle({ ...DEFAULT_CLICK_STYLE, sound: this.clickStyle.sound });
  }

  /** Put the drums' and bass's patterns away and bring out the ones for the other bar (its first groove when there are none yet). */
  private swapBand(m: BandMeter) {
    const part = (p: "drums" | "bass"): PatternPart => {
      const { cells, bars, swing } = this.seqs[p].state;
      return { cells, bars, swing };
    };
    const back = this.patterns[m];
    this.patterns = { [this.bandMeter]: { drums: part("drums"), bass: part("bass"), groove: this.groove } };
    this.bandMeter = m;
    if (back) {
      this.groove = back.groove && findGroove(back.groove) ? back.groove : null;
      for (const p of ["drums", "bass"] as const) {
        this.seqs[p].setBars(back[p].bars === 2 ? 2 : 1);
        this.seqs[p].setSwing(Number(back[p].swing));
        if (Array.isArray(back[p].cells)) this.seqs[p].setCells(back[p].cells);
      }
    } else if (m === 3) this.setGroove("waltz");
    else {
      this.groove = null;
      for (const p of ["drums", "bass"] as const) {
        this.seqs[p].setBars(1);
        this.seqs[p].loadPreset(this.seqs[p].instrument.presets[0].id);
      }
      this.swingAll(0);
    }
  }

  /** One swing for the click, the drums and the bass. */
  setSwing(v: number) {
    this.ownSwing = true;
    this.swingAll(v);
  }

  private swingAll(v: number) {
    this.seqs.drums.setSwing(v);
    this.seqs.bass.setSwing(v);
    this.clickTrack?.set(this.clickParams);
  }

  private get clickParams(): ClickParams {
    return { bpm: this.bpm, beatsPerBar: this.beats, volume: this.clickMuted ? 0 : this.clickVolume, style: this.clickStyle, swing: this.swing };
  }

  /** another part or a follower is meant to play (or a take is on its way) */
  private othersOn = () => JAM_PARTS.some((p) => this.seqs[p].state.playing) || this.followers.some((f) => f.busy());

  /**
   * Click when wanted: its own play, or (with `followClick`) whenever another part or a follower plays. It joins the grid on its next beat;
   * it stops with the others on the next beat, or at once when its own play stops without `followClick`.
   */
  private syncClick() {
    const ct = this.clickTrack, ctx = this.ctx;
    if (!ct || !ctx) return;
    const want = this.clickOn || (this.followClick && this.othersOn());
    if (want) {
      if (ct.ending) ct.cancelStop();
      else if (!ct.playing) {
        const anchor = this.grid();
        ct.start(this.clickParams, anchor, nextBeat(ctx.currentTime + 0.02, anchor, this.beat));
      }
    } else if (ct.playing && !ct.ending) {
      if (this.followClick && this.anchor !== null) ct.stopAt(nextBeat(ctx.currentTime + 0.02, this.anchor, this.beat));
      else ct.stop();
    }
  }

  /** Start the metronome click on the grid (on its next beat when something plays), or stop it. */
  setClick(on: boolean) {
    this.clickOn = on && !!this.ctx;
    this.syncClick();
    this.changed();
  }

  setClickVolume(volume: number) {
    this.clickVolume = clampClick({ volume }).volume;
    this.clickTrack?.set(this.clickParams);
    this.changed();
  }

  /** Silence the click (it keeps time) or bring it back, at once. */
  setClickMuted(muted: boolean) {
    this.clickMuted = muted;
    this.clickTrack?.set(this.clickParams);
    this.changed();
  }

  /** When the grid's next beat sounds (AudioContext time) while anything keeps it, else null: for a host to play along on the click. */
  nextBeatAt(): number | null {
    if (!this.ctx || this.anchor === null || !this.busy()) return null;
    return nextBeat(this.ctx.currentTime + 0.02, this.anchor, this.beat);
  }

  /** Beats since the grid's beat 1 (fractional; below 0 before it sounds) while anything keeps the grid, else null: for a host's bar to ride the click. */
  gridBeats(): number | null {
    if (!this.ctx || this.anchor === null || !this.busy()) return null;
    return (this.ctx.currentTime - this.anchor) / this.beat;
  }

  /**
   * Start the grid over `lead` seconds from now, the playing parts and the click with it: on beat 1, or `from` beats into it (the grid's
   * beat 1 then lies that far back, and nothing sounds before the restart). Returns when the restart sounds (AudioContext time).
   */
  restart(lead = 0.1, from = 0): number | null {
    const ctx = this.ctx;
    if (!ctx) return null;
    const a = ctx.currentTime + lead;
    const anchor = a - from * this.beat;
    this.setAnchor(anchor);
    JAM_PARTS.filter(this.sounding).forEach((p) => this.seqs[p].start(anchor, a));
    if (this.clickTrack?.playing && !this.clickTrack.ending) this.clickTrack.start(this.clickParams, anchor, a);
    this.changed();
    return a;
  }

  /** The beat of the bar sounding now (0 = beat 1) while anything keeps the grid, else null. */
  beatNow(): number | null {
    if (!this.ctx || this.anchor === null || !this.busy()) return null;
    const i = beatIndexAt(this.ctx.currentTime, this.anchor, this.bpm);
    return i < 0 ? null : beatOf(i, this.beats);
  }

  /** The bar sounding now is one the click leaves silent. */
  restingNow(): boolean {
    if (!this.ctx || this.anchor === null || !this.busy()) return false;
    return restsAt(this.clickStyle, beatIndexAt(this.ctx.currentTime, this.anchor, this.bpm));
  }

  /** The volume of everything the rig plays, click included (heard at once). */
  setMaster(volume: number, notify = true) {
    const v = Number(volume);
    this.master = Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 1;
    if (this.masterGain && this.ctx) this.masterGain.gain.setTargetAtTime(this.master, this.ctx.currentTime, 0.015);
    if (notify) this.changed();
  }

  /** A part's volume and mute (heard at once, without a click). */
  setLevel(p: JamPart, patch: Partial<PartLevel>, notify = true) {
    this.levels[p] = clampLevel({ ...this.levels[p], ...patch });
    this.applyLevel(p);
    if (notify) this.changed();
  }

  private applyLevel(p: JamPart) {
    const g = this.seqs[p].toSpeakers, ctx = this.ctx;
    if (!g || !ctx) return;
    const { volume, muted } = this.levels[p];
    g.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.015);
  }

  setDrone(patch: Partial<DroneParams>) {
    this.seqs.drone.setDrone(patch);
  }
  /** Drums and bass from a groove: one bar each, its swing on both and the click; a groove in the other meter brings its beats. The bass cells are degrees, so a key change keeps them. */
  setGroove(id: GrooveId) {
    const g = findGroove(id);
    if (!g) return;
    if (bandMeterFor(this.beats) !== grooveBeats(g)) this.setBeats(grooveBeats(g));
    if (this.bandMeter !== grooveBeats(g)) return; // recorded loops hold the beats
    this.groove = g.id;
    for (const [p, cells] of [["drums", grooveDrumCells(g)], ["bass", grooveBassCells(g)]] as const) {
      this.seqs[p].setBars(1);
      this.seqs[p].setCells(cells);
    }
    this.ownSwing = false;
    this.swingAll(g.swing);
  }
  /** a hand edit of the drums or bass leaves the groove behind */
  private edited(p: JamPart) {
    if (p !== "drone") this.groove = null;
  }
  loadPreset(p: JamPart, id: string) {
    this.edited(p);
    if (p !== "drone" && !this.ownSwing) this.swingAll(0);
    this.seqs[p].loadPreset(id);
  }
  setBars(p: JamPart, bars: number) {
    this.edited(p);
    this.seqs[p].setBars(bars);
  }
  clear(p: JamPart) {
    this.edited(p);
    this.seqs[p].clearPattern();
  }
  setStep(p: JamPart, lane: number, step: number, value: number) {
    this.edited(p);
    this.seqs[p].setStep(lane, step, value);
  }

  position(p: JamPart) {
    return this.seqs[p].position();
  }
  instrument(p: JamPart) {
    return this.seqs[p].instrument;
  }
  key() {
    return this.seqs.bass.key;
  }
  droneAnalyser() {
    return this.ctx ? this.seqs.drone.droneAnalyser() : null;
  }

  /** Silence and let go of the audio; `attach` can make it again. */
  dispose() {
    JAM_PARTS.forEach((p) => {
      this.seqs[p].setPlaying(false);
      this.seqs[p].dispose();
    });
    this.clickTrack?.dispose();
    this.clickTrack = null;
    this.clickOn = false;
    this.anchor = null;
    this.ctx = null;
  }
}
