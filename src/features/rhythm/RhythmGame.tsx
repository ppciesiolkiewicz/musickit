"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { getAudioContext, getOutputBus, wakeAudio } from "@/features/sound";
import { Button, Chip, ChipRow, DropdownSection, NumberField, Slider } from "@/components/ui";
import { ToolSettings } from "@/features/settings";
import { useToolKeys } from "@/components/practice/toolKeys";
import { useBringIntoView } from "@/components/practice/bringIntoView";
import { MAX_BARS, MAX_BPM, MIN_BPM, PATTERNS, buildRound, patternById, type Round } from "./patterns";
import { createJudge, type Grade, type Judge, type Judged, type Summary } from "./judge";
import { DEFAULT_RISE_DB } from "./onset";
import { heardAt, heardNow } from "./clock";
import { listenForStrums, type StrumListener } from "./mic";
import { GameChoice, SetupTag, Stage, Stat, btnBig } from "@/components/practice/shared";
import Icon from "@/components/Icon";
import InputChip, { micStatusMessage } from "@/components/InputChip";
import { TempoControl } from "@/features/exercises/play-along/PlayerParts";
import type { MicStatus } from "@/components/practice/useMicPitch";

/** What a round listens to: Space or a tap, or the microphone. */
export type RhythmInput = "keys" | "mic";
type Input = RhythmInput;
type Click = "on" | "count-in";

interface Settings { bpm: number; pattern: string; bars: number; input: Input; click: Record<Input, Click>; offset: Record<Input, number>; riseDb: number }

const STORE = "musickit.rhythm";
const DEFAULTS: Settings = { bpm: 90, pattern: "quarters", bars: 8, input: "keys", click: { keys: "on", mic: "count-in" }, offset: { keys: 0, mic: 0 }, riseDb: DEFAULT_RISE_DB };
const BAR_CHOICES = [4, 8, 16];
const OFFSET_LIMIT = 0.25;
const AHEAD_BARS = 2; // how much of what is coming the lane shows (one bar on a narrow lane, where two would crowd the notes)
const HIT_AT = 0.18; // the hit line, as a share of the lane's width

const stopBtn = btnBig.replace("border-sky-300/70 bg-sky-500/30", "border-rose-400/70 bg-rose-500/20").replace("text-sky-50 shadow-lg shadow-sky-500/20", "text-rose-50 shadow-lg shadow-rose-500/20").replace("hover:bg-sky-500/45", "hover:bg-rose-500/35");

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function load(): Settings {
  try {
    const raw = JSON.parse(window.localStorage.getItem(STORE) ?? "null") as Partial<Settings> | null;
    if (!raw) return DEFAULTS;
    const num = (v: unknown, d: number, lo: number, hi: number) => (typeof v === "number" && Number.isFinite(v) ? clamp(v, lo, hi) : d);
    const click = (v: unknown, d: Click): Click => (v === "on" || v === "count-in" ? v : d);
    return {
      bpm: Math.round(num(raw.bpm, DEFAULTS.bpm, MIN_BPM, MAX_BPM)),
      pattern: patternById(String(raw.pattern)).id,
      bars: BAR_CHOICES.includes(raw.bars as number) ? (raw.bars as number) : DEFAULTS.bars,
      input: raw.input === "mic" ? "mic" : "keys",
      click: { keys: click(raw.click?.keys, "on"), mic: click(raw.click?.mic, "count-in") },
      offset: { keys: num(raw.offset?.keys, 0, -OFFSET_LIMIT, OFFSET_LIMIT), mic: num(raw.offset?.mic, 0, -OFFSET_LIMIT, OFFSET_LIMIT) },
      riseDb: num(raw.riseDb, DEFAULT_RISE_DB, 4, 16),
    };
  } catch { return DEFAULTS; }
}

/** A metronome blip on the app's output: higher on beat 1. Returns the node so a stopped round can silence what is still to come. */
function click(ctx: AudioContext, time: number, accent: boolean) {
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.frequency.value = accent ? 1760 : 1175;
  env.gain.setValueAtTime(0, time);
  env.gain.linearRampToValueAtTime(accent ? 0.5 : 0.32, time + 0.002);
  env.gain.exponentialRampToValueAtTime(0.0001, time + 0.05);
  osc.connect(env).connect(getOutputBus());
  osc.start(time);
  osc.stop(time + 0.06);
  return osc;
}

/** How lit the hit line is: fully at a hit, fading out over 150 ms. */
const flashFor = (now: number, at: number | undefined) => (at === undefined ? 0 : clamp(1 - (now - at) / 0.15, 0, 1));

const ms = (s: number) => `${Math.abs(Math.round(s * 1000))} ms`;
const early = (s: number) => (Math.round(s * 1000) === 0 ? "on the beat" : `${ms(s)} ${s < 0 ? "early" : "late"}`);

const GRADE_LABEL: Record<Grade, string> = { perfect: "Perfect", good: "Good", ok: "OK", miss: "Miss" };
const GRADE_TOKEN: Record<Grade, string> = { perfect: "--color-emerald-400", good: "--color-sky-300", ok: "--color-amber-400", miss: "--color-rose-500" };

type Palette = Record<Grade | "pending" | "line" | "beat" | "bar" | "text" | "dim", string>;

function readPalette(): Palette {
  const css = getComputedStyle(document.documentElement);
  const v = (t: string, d: string) => css.getPropertyValue(t).trim() || d;
  return {
    perfect: v(GRADE_TOKEN.perfect, "#34d399"), good: v(GRADE_TOKEN.good, "#7dd3fc"), ok: v(GRADE_TOKEN.ok, "#fbbf24"), miss: v(GRADE_TOKEN.miss, "#f43f5e"),
    pending: v("--color-sky-400", "#38bdf8"), line: v("--color-slate-200", "#e2e8f0"), beat: v("--color-slate-800", "#1e293b"),
    bar: v("--color-slate-600", "#475569"), text: v("--color-slate-100", "#f1f5f9"), dim: v("--color-slate-500", "#64748b"),
  };
}

interface Live {
  round: Round;
  judge: Judge;
  hits: { t: number; grade: Grade | null }[]; // every tap or strum, for the ticks on the lane
  last: { judged: Judged | null; at: number } | null; // the latest feedback, and when (heard time) it came
  nodes: OscillatorNode[];
}

/** Draws the lane: beats and bar lines scrolling left into the hit line, the notes to play on them, and each hit where it landed. */
function draw(canvas: HTMLCanvasElement, pal: Palette, round: Round, now: number, live: Live | null, flash: number) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const g = canvas.getContext("2d");
  if (!g) return;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  const hitX = w * HIT_AT;
  const pps = (w - hitX) / (round.beat * 4 * (w < 600 ? 1 : AHEAD_BARS));
  const x = (t: number) => hitX + (t - now) * pps;
  const mid = h / 2;

  // beats; the count-in's are faint
  for (const c of round.clicks) {
    const cx = x(c.time);
    if (cx < -2 || cx > w + 2) continue;
    g.strokeStyle = c.accent ? pal.bar : pal.beat;
    g.globalAlpha = c.countIn ? 0.4 : 1;
    g.lineWidth = c.accent ? 2 : 1;
    g.beginPath();
    g.moveTo(cx, 14);
    g.lineTo(cx, h - 14);
    g.stroke();
  }
  g.globalAlpha = 1;

  // the hit line, brighter just after a hit
  g.strokeStyle = pal.line;
  g.globalAlpha = 0.5 + 0.5 * flash;
  g.lineWidth = 2 + 2 * flash;
  g.beginPath();
  g.moveTo(hitX, 6);
  g.lineTo(hitX, h - 6);
  g.stroke();
  g.globalAlpha = 1;

  // notes: coloured by how they went once judged
  const results = live?.judge.results() ?? [];
  // smaller where the notes sit close (sixteenths on a narrow lane), so two never run into one
  let gap = Infinity;
  for (let i = 1; i < Math.min(round.targets.length, 17); i++) gap = Math.min(gap, round.targets[i] - round.targets[i - 1]);
  const r = Math.min(clamp(h * 0.12, 7, 14), Math.max(3, gap * pps * 0.42));
  round.targets.forEach((t, i) => {
    const cx = x(t);
    if (cx < -r || cx > w + r) return;
    const res = results[i];
    g.fillStyle = res ? pal[res.grade] : pal.pending;
    g.globalAlpha = res?.grade === "miss" ? 0.45 : 1;
    g.beginPath();
    g.arc(cx, mid, res && res.grade !== "miss" ? r * 0.75 : r, 0, Math.PI * 2);
    g.fill();
  });
  g.globalAlpha = 1;

  // where each hit landed: a short tick, grey when it belonged to no note
  for (const hit of live?.hits ?? []) {
    const cx = x(hit.t);
    if (cx < 0 || cx > w) continue;
    g.strokeStyle = hit.grade ? pal[hit.grade] : pal.dim;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(cx, mid + r + 4);
    g.lineTo(cx, mid + r + 14);
    g.stroke();
  }

  // count-in numbers, then the latest grade over the hit line
  g.textAlign = "center";
  g.textBaseline = "middle";
  const first = round.targets.length ? round.clicks[4]?.time ?? round.end : round.end;
  if (live && now < first && now > round.clicks[0].time - round.beat) {
    const n = Math.floor((now - round.clicks[0].time) / round.beat) + 1;
    if (n >= 1) {
      g.fillStyle = pal.text;
      g.font = `300 ${Math.round(h * 0.4)}px var(--font-geist-sans), system-ui, sans-serif`;
      g.fillText(String(n), w / 2, mid);
    }
  } else if (live?.last && now - live.last.at < 0.6) {
    const j = live.last.judged;
    g.globalAlpha = clamp(1 - (now - live.last.at) / 0.6, 0, 1);
    g.fillStyle = j ? pal[j.grade] : pal.dim;
    g.font = `500 ${Math.round(clamp(h * 0.13, 12, 18))}px var(--font-geist-sans), system-ui, sans-serif`;
    g.fillText(j ? `${GRADE_LABEL[j.grade]}${j.offset !== null && j.grade !== "perfect" ? ` · ${j.offset < 0 ? "early" : "late"}` : ""}` : "Extra", hitX, 16);
    g.globalAlpha = 1;
  }
}

/** What a host sets on the game it draws (an exercise in the plan, `clap-along`). */
export interface RhythmGameProps {
  /** the host fixes the rhythm, the tempo it starts at and the bars: no picker and no setup panel, and none of the three is saved */
  bare?: boolean;
  /** a pattern id (patterns.ts); with `bare` */
  pattern?: string;
  /** with `bare`; the player can still nudge it for this view */
  bpm?: number;
  /** with `bare`: bars in a round, 1 to `MAX_BARS` */
  bars?: number;
  /** with `bare`: what the round listens to at first; the player can switch, for this view only */
  input?: Input;
}

/**
 * The rhythm game: a metronome counts in one bar, then notes scroll into the hit line and the player hits each one as it gets
 * there, with Space (or a tap on the lane) or by clapping or strumming a guitar into the microphone. Each hit is graded by how far it lands
 * from the beat; a round ends with a score and the average early/late, which can be kept as the player's offset (taking out the
 * delay of their speakers, keyboard or microphone).
 *
 * On its own page it keeps every setting in localStorage. `bare` (a plan's exercise) takes the rhythm, tempo and bars from
 * the host and saves none of them; the click, the offset and the sensitivity are the device's, so they stay saved and shared.
 * Space and Escape come through `useToolKeys`, so with two games on one page only one of them takes the key.
 */
export default function RhythmGame({ bare = false, pattern: fixedPattern, bpm: fixedBpm, bars: fixedBars, input: fixedInput }: RhythmGameProps = {}) {
  const [saved, setS] = useState<Settings>(DEFAULTS);
  // what the player changed on a bare game, for this view only: the input, and the tempo (which goes back to the host's when the host's changes)
  const [picked, setPicked] = useState<Input | null>(null);
  const hostBpm = Math.round(clamp(fixedBpm ?? DEFAULTS.bpm, MIN_BPM, MAX_BPM));
  const [nudged, setNudged] = useState<{ from: number; bpm: number } | null>(null);
  const s: Settings = bare
    ? { ...saved, pattern: patternById(fixedPattern ?? "").id, bpm: nudged?.from === hostBpm ? nudged.bpm : hostBpm, bars: Math.round(clamp(fixedBars ?? 4, 1, MAX_BARS)), input: picked ?? fixedInput ?? "keys" }
    : saved;
  const [phase, setPhase] = useState<"idle" | "playing" | "done">("idle");
  const [summary, setSummary] = useState<Summary | null>(null);
  const [streak, setStreak] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [micStatus, setMicStatus] = useState<MicStatus>("off");
  const micOn = micStatus === "on";
  const canvas = useRef<HTMLCanvasElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const live = useRef<Live | null>(null);
  const mic = useRef<StrumListener | null>(null);
  const settings = useRef(s);
  const pal = useRef<Palette | null>(null);
  const idleFlash = useRef(-Infinity); // heard time of the latest hit while no round is on: the line still answers, so a strum shows the mic hears it

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restoring saved settings after hydration
    setS(load());
  }, []);
  useEffect(() => {
    settings.current = s;
  });

  const update = (patch: Partial<Settings>) => {
    let keep = patch;
    if (bare) {
      // the host's rhythm, tempo and bars and this view's input are never saved
      if (patch.input) setPicked(patch.input);
      if (patch.bpm !== undefined) setNudged({ from: hostBpm, bpm: patch.bpm });
      keep = { ...patch };
      for (const k of ["input", "bpm", "pattern", "bars"] as const) delete keep[k];
      if (!Object.keys(keep).length) return;
    }
    setS((prev) => {
      const next = { ...prev, ...keep };
      try { window.localStorage.setItem(STORE, JSON.stringify(next)); } catch { /* storage blocked */ }
      return next;
    });
  };

  const pattern = patternById(s.pattern);

  /** A tap or strum at heard time `t` (before the player's offset). */
  const hit = useCallback((t: number) => {
    const l = live.current;
    if (!l) { idleFlash.current = t; return; }
    const at = t - settings.current.offset[settings.current.input];
    const judged = l.judge.hit(at);
    l.hits.push({ t: at, grade: judged?.grade ?? null });
    l.last = { judged, at: heardNow(getAudioContext()) };
    setStreak(l.judge.streak);
  }, []);

  const finish = useCallback(() => {
    const l = live.current;
    if (!l) return;
    l.judge.expire(Infinity);
    setSummary(l.judge.summary());
    setPhase("done");
    live.current = null;
  }, []);

  const stop = useCallback(() => {
    live.current?.nodes.forEach((n) => { try { n.stop(); } catch { /* already done */ } });
    live.current = null;
    setPhase("idle");
  }, []);

  const closeMic = useCallback(() => {
    mic.current?.stop();
    mic.current = null;
    setMicStatus("off");
  }, []);

  useEffect(() => () => { stop(); closeMic(); }, [stop, closeMic]);

  const bringIntoView = useBringIntoView();
  const start = async () => {
    setError(null);
    // the lane at the foot of the screen, its Stop over it
    bringIntoView(canvas.current, "end");
    const ctx = getAudioContext();
    await wakeAudio();
    if (s.input === "mic" && !mic.current) {
      if (!navigator.mediaDevices?.getUserMedia) {
        setMicStatus("insecure");
        setError(`${micStatusMessage("insecure")} Or play with Space.`);
        return;
      }
      setMicStatus("asking");
      try {
        mic.current = await listenForStrums(ctx, (t) => hit(t), { riseDb: s.riseDb });
        setMicStatus("on");
      } catch (e) {
        const status: MicStatus = e instanceof DOMException && (e.name === "NotAllowedError" || e.name === "SecurityError") ? "denied" : "error";
        setMicStatus(status);
        setError(`${micStatusMessage(status)} Or play with Space.`);
        return;
      }
    }
    pal.current = readPalette();
    const round = buildRound(pattern, s.bpm, s.bars, ctx.currentTime + 0.4);
    const nodes = round.clicks.filter((c) => s.click[s.input] === "on" || c.countIn).map((c) => click(ctx, c.time, c.accent));
    live.current = { round, judge: createJudge(round.targets), hits: [], last: null, nodes };
    setSummary(null);
    setStreak(0);
    setPhase("playing");
  };

  // the mic follows the sensitivity
  useEffect(() => {
    mic.current?.setOptions({ riseDb: s.riseDb });
  }, [s.riseDb, micOn]);

  // Space hits in keys mode; Escape stops a round. Through the shared tool keys, not a listener of its own on the window:
  // with two games on one page (two exercises of a day) only the one last touched, or most on screen, takes the key.
  const { ref: keysRef } = useToolKeys((e, onControl) => {
    if (e.key === "Escape") {
      if (!live.current) return;
      stop();
      return true;
    }
    if (e.code !== "Space") return;
    const el = e.target instanceof Element ? e.target : null;
    if (el?.closest("input")) return;
    // between rounds Space belongs to whatever control has focus. Not the Start button: a player still tapping as a round ends must not start another
    if (!live.current && onControl && !el?.closest("[data-round-button]")) return;
    if (settings.current.input === "keys") hit(heardAt(getAudioContext(), e.timeStamp));
    return true;
  });

  // the lane: animated during a round, a still preview of the pattern otherwise
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    pal.current ??= readPalette();
    let raf = 0;
    const frame = () => {
      const l = live.current;
      if (l) {
        const ctx = getAudioContext();
        const now = heardNow(ctx);
        const missed = l.judge.expire(now);
        if (missed.length) setStreak(l.judge.streak);
        draw(el, pal.current!, l.round, now, l, flashFor(now, l.last?.at));
        if (now > l.round.end + 0.3) finish();
      } else {
        const preview = buildRound(pattern, s.bpm, AHEAD_BARS + 1, 0);
        draw(el, pal.current!, preview, preview.clicks[4].time - preview.beat * 0.5, null, Number.isFinite(idleFlash.current) ? flashFor(heardNow(getAudioContext()), idleFlash.current) : 0);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [pattern, s.bpm, phase, finish]);

  // the score is what the round was for: never leave it below the fold
  useEffect(() => {
    if (phase === "done") results.current?.scrollIntoView({ block: "nearest", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [phase]);

  const playing = phase === "playing";
  const offset = s.offset[s.input];
  const canKeep = summary && summary.meanOffset !== null && summary.perfect + summary.good + summary.ok >= 4 && Math.abs(summary.meanOffset) >= 0.005;

  const micHint = "Space or a tap is the quickest way to learn a rhythm. With the mic you clap, or you strum your guitar and practice with your real strumming hand.";
  const playWith = (
    <ChipRow label="Play with" info={micHint}>
      <Chip on={s.input === "keys"} onClick={() => { if (!playing) { closeMic(); setError(null); update({ input: "keys" }); } }}>Space / tap</Chip>
      <Chip on={s.input === "mic"} onClick={() => !playing && update({ input: "mic" })}>Clap or strum (mic)</Chip>
    </ChipRow>
  );
  // the device's rows: a row of the setup panel on the page, a section under the sliders button on a bare game
  const row = (label: string, info: string | undefined, controls: ReactNode) => bare
    ? <DropdownSection title={label} info={info}><div className="flex flex-wrap items-center gap-1.5">{controls}</div></DropdownSection>
    : <ChipRow label={label} info={info}>{controls}</ChipRow>;
  const clickRow = row("Click", s.input === "mic" ? "The microphone can hear the click from your speakers and take it for a hit. With headphones, keep the click on; on speakers, let it count you in and keep time yourself." : undefined, <>
    <Chip on={s.click[s.input] === "on"} onClick={() => update({ click: { ...s.click, [s.input]: "on" } })}>All the way</Chip>
    <Chip on={s.click[s.input] === "count-in"} onClick={() => update({ click: { ...s.click, [s.input]: "count-in" } })}>Count-in only</Chip>
  </>);
  const offsetRow = row("Offset", "Speakers, keyboards and microphones add a little delay, so a hit that feels on time can show as late. Play a round as steadily as you can and press Use as my offset, or set it here. Each input keeps its own.", <>
    <Slider aria-label="Offset" value={Math.round(offset * 1000)} min={-OFFSET_LIMIT * 1000} max={OFFSET_LIMIT * 1000} step={1} onChange={(v) => update({ offset: { ...s.offset, [s.input]: v / 1000 } })} className="w-48 max-w-full" />
    <span className="w-16 text-xs tabular-nums text-slate-300">{Math.round(offset * 1000)} ms</span>
    {offset !== 0 && <Button size="sm" onClick={() => update({ offset: { ...s.offset, [s.input]: 0 } })}>Reset</Button>}
  </>);
  const sensitivityRow = s.input === "mic" && row("Sensitivity", "How loud a clap or strum has to be, against what was ringing just before, to count. Raise it if you get hits you did not play; lower it if soft ones are missed.",
    <Slider aria-label="Sensitivity" value={20 - s.riseDb} min={4} max={16} step={0.5} onChange={(v) => update({ riseDb: 20 - v })} className="w-48 max-w-full" />);

  return (
    <div ref={keysRef} className="flex flex-col gap-4">
      {!bare && <div data-tour="rhythm-pick"><GameChoice label="Rhythm" options={PATTERNS.map((p) => ({ id: p.id, title: p.name, about: p.hint }))} value={s.pattern} onChange={(pattern) => update({ pattern })} tone="violet" disabled={playing} /></div>}
      {!bare && (
      <aside data-tour="rhythm-setup" aria-label="Setup" className="flex flex-col max-sm:order-last gap-3 metal-panel rounded-2xl border border-slate-800 bg-slate-900/40 p-4">
        <h2 className="text-xs font-medium uppercase tracking-[0.2em] text-slate-400">Set up the round</h2>
        {playing && <p className="text-xs text-slate-400">These stay as they are until the round ends. Offset and sensitivity still change as you play.</p>}
        <div inert={playing} className={`flex flex-col gap-3 transition-opacity ${playing ? "opacity-50" : ""}`}>
        {playWith}
        <ChipRow label="Tempo" info="How fast the beat goes, in beats per minute. Start slow enough to hit every note, then raise it a little.">
          <Slider aria-label="Tempo" value={s.bpm} min={MIN_BPM} max={MAX_BPM} step={1} disabled={playing} onChange={(bpm) => update({ bpm })} className="w-48 max-w-full" />
          <span className="flex w-20 items-baseline gap-1 whitespace-nowrap text-xs text-slate-300"><NumberField value={s.bpm} min={MIN_BPM} max={MAX_BPM} disabled={playing} onCommit={(bpm) => update({ bpm })} aria-label="Tempo in beats per minute" className="w-10 py-0.5" />BPM</span>
        </ChipRow>
        <ChipRow label="Bars" info="How long a round lasts. Short rounds suit a new rhythm. Long rounds show whether you can keep it steady.">
          {BAR_CHOICES.map((b) => <Chip key={b} on={b === s.bars} onClick={() => !playing && update({ bars: b })}>{b}</Chip>)}
        </ChipRow>
        {clickRow}
        </div>
        <div className="flex flex-col gap-3 border-t border-slate-800 pt-3">
        {offsetRow}
        {sensitivityRow}
        </div>
      </aside>
      )}
      <Stage tone="violet">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {bare && (
              <div className="mb-2 flex flex-wrap items-center gap-1.5" aria-label="Set up as">
                <SetupTag tone="violet">{s.bars} {s.bars === 1 ? "bar" : "bars"}</SetupTag>
              </div>
            )}
            <p className="text-2xl leading-snug text-slate-50 sm:text-3xl" style={{ fontFamily: "var(--font-display), serif", fontVariationSettings: '"SOFT" 100, "opsz" 96' }}>{pattern.name}</p>
            <p className="mt-1 text-sm text-slate-400">{pattern.hint}</p>
          </div>
          <div className="flex gap-2" aria-live="polite">
            <Stat label="bpm" value={s.bpm} tone="text-violet-300" />
            <Stat label="streak" value={playing ? streak : 0} tone="text-emerald-300" />
          </div>
        </div>
        <div data-tour="rhythm-start" className="flex flex-wrap items-center gap-3">
          <button type="button" data-round-button onClick={playing ? stop : start} className={playing ? `${stopBtn} min-w-40 justify-center` : `${btnBig} min-w-40 justify-center`}>
            {playing ? <span aria-hidden className="h-2.5 w-2.5 rounded-sm bg-rose-300" /> : <Icon name="play" size={16} />}
            {playing ? "Stop" : phase === "done" ? "Play again" : "Start"}
          </button>
          {s.input === "mic" && <InputChip status={micStatus} />}
          <span className="text-xs text-slate-400">
            {s.input === "keys" ? <><span className="pointer-coarse:hidden">Press Space (or tap the lane)</span><span className="hidden pointer-coarse:inline">Tap the lane</span> as each note reaches the line.</> : micOn ? "Listening. Clap or strum as each note reaches the line." : "Clap or strum as each note reaches the line. The mic opens on Start."}
          </span>
        </div>
        {bare && (
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
            <div data-tour="rhythm-input" inert={playing} className={`min-w-0 transition-opacity ${playing ? "opacity-50" : ""}`}>{playWith}</div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
              <span inert={playing} className={`transition-opacity ${playing ? "opacity-50" : ""}`}><TempoControl bpm={s.bpm} min={MIN_BPM} max={MAX_BPM} step={5} onChange={(bpm) => update({ bpm })} data-tour="rhythm-tempo" /></span>
              <ToolSettings more={<>{clickRow}{offsetRow}{sensitivityRow}</>} />
            </div>
          </div>
        )}
        {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
        <canvas
          data-tour="rhythm-lane"
          ref={canvas}
          role="img"
          aria-label={s.input === "keys" ? "Rhythm lane: press Space or tap here on each note" : "Rhythm lane: clap or strum on each note"}
          onPointerDown={(e) => { if (settings.current.input === "keys") hit(heardAt(getAudioContext(), e.timeStamp)); }}
          className="h-40 w-full scroll-mb-4 max-sm:scroll-mb-28 touch-none select-none rounded-2xl border border-slate-800 bg-slate-950/60 sm:h-48"
        />

        {summary && phase === "done" && (
          <div ref={results} className="flex scroll-mb-4 flex-col items-center gap-4 border-t border-slate-800 pt-4 text-sm">
            <div className="flex items-baseline gap-3">
              <span className="text-5xl font-light tabular-nums text-slate-50" style={{ fontFamily: "var(--font-display), serif" }}>{summary.score}%</span>
              <span className="text-slate-400">best streak {summary.bestStreak}</span>
            </div>
            <div className="grid w-full max-w-xl grid-cols-2 gap-2 sm:grid-cols-4">
              {([["Perfect", summary.perfect, "text-emerald-300 border-emerald-400/30 bg-emerald-400/10"], ["Good", summary.good, "text-sky-300 border-sky-400/30 bg-sky-400/10"], ["OK", summary.ok, "text-amber-300 border-amber-400/30 bg-amber-400/10"], ["Miss", summary.miss, "text-rose-300 border-rose-400/30 bg-rose-400/10"]] as const).map(([l, n, c]) => (
                <div key={l} className={`flex flex-col items-center rounded-xl border py-2 ${c}`}><span className="text-2xl font-semibold tabular-nums">{n}</span><span className="text-[10px] uppercase tracking-widest">{l}</span></div>
              ))}
            </div>
            {summary.extra > 0 && <span className="text-xs text-slate-400">Extra hits {summary.extra}</span>}
            {summary.meanOffset !== null && (
              <div className="flex flex-wrap items-center justify-center gap-2 text-slate-400">
                <span>On average {early(summary.meanOffset)}.</span>
                {canKeep && (
                  <Button size="sm" title="If you were steady but always early or late, that is likely the delay of your speakers, keyboard or microphone" onClick={() => update({ offset: { ...s.offset, [s.input]: clamp(offset + summary.meanOffset!, -OFFSET_LIMIT, OFFSET_LIMIT) } })}>
                    Use as my offset
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
      </Stage>
    </div>
  );
}
