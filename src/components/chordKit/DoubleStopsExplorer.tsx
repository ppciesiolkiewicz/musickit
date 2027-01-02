"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { SettingsPanel, SettingsRow, SettingsSection } from "@/components/ui";
import { KeyRow, LabelsRow, PocketSection, ScaleFacts, keyAndScaleName, usePocketStatus } from "@/features/settings";
import usePhone from "@/components/usePhone";
import NeckScroll, { type NeckSpan } from "./NeckScroll";
import { useHeardNote } from "./heardNote";
import { strum } from "@/lib/chordKit/playback";
import { DYAD_STEPS, dyadLadder, type Dyad, type DyadInterval } from "@/lib/chordKit/scaleChords";
import { SCALE_NECK_FRETS, scaleCells, type ScaleCell } from "@/lib/chordKit/scalePositions";
import { DEFAULT_KEY_PC, makeKeyContext, type KeyContext } from "@/features/theory/theory";
import { degreeColour, DOT_INK } from "@/features/theory/scales";
import { hoverLabel, noteLabel } from "@/features/theory/labels";
import { RootSelect, useLabelRoot, useLabelSystem } from "@/features/theory/useLabelSystem";
import { Chip, Info } from "@/components/ui";
import { Tier, useLevelAtLeast } from "@/features/guide/Tier";

/** the scales offered: major and minor. Other modes of the major scale use the same notes as a major key, so the same double stops */
const MODES = [
  { id: "major", label: "Major", modeIndex: 0 },
  { id: "minor", label: "Minor", modeIndex: 5 },
] as const;
type ModeId = (typeof MODES)[number]["id"];

const INTERVALS: { id: DyadInterval; label: string }[] = [
  { id: 5, label: "5ths" },
  { id: 3, label: "3rds" },
  { id: 6, label: "6ths" },
  { id: 4, label: "4ths" },
];

export const STRING_NAMES = ["E", "A", "D", "G", "B", "e"];
/** the string the root is on when the page opens: the B string */
const DEFAULT_ROOT_STRING = 4;
/** the pair of strings for a root on string `s` (0 the low E): `s` and the string above it (two above for 6ths), or below it on the top strings */
const pairFor = (s: number, interval: DyadInterval): [number, number] => {
  const gap = interval === 6 ? 2 : 1;
  return s + gap <= 5 ? [s, s + gap] : [s - gap, s];
};
/** a note's name above a root, and the colour index of that step (the scale degree it would be in a major or minor scale) */
const STEP_TEXT = ["1", "♭2", "2", "♭3", "3", "4", "♭5", "5", "♭6", "6", "♭7", "7"];
const STEP_COLOUR = [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6];
/** the ring on the note the microphone hears, as on the other necks */
const HEARD = "#38bdf8";

/**
 * The whole neck lying down, low E at the bottom, with a run of double stops on it (one octave on the double stops page, a stretch of the neck in the double-stops-neck tool; `label` names it for a screen reader). Each is two notes of the key's chord named above it, joined by a line in that chord's colour, and the chord's root is ringed: the lower note in 3rds and 5ths, the upper one in 6ths and 4ths.
 * The two strings played are drawn bright, the rest faint; tap a double stop to hear it.
 */
export function OctaveNeck({ ctx, interval, strings, octave, lit, onPlay, label = "One octave of double stops" }: { ctx: KeyContext; interval: DyadInterval; strings: [number, number]; octave: Dyad[]; lit: number | null; onPlay: (i: number) => void; label?: string }) {
  const [system] = useLabelSystem();
  // "Count from: Chord root" labels and colours each double stop's notes from its own chord's root
  const [from] = useLabelRoot();
  const heard = useHeardNote();
  const cells = useMemo(() => new Map(scaleCells(ctx).map((c) => [`${c.string}-${c.fret}`, c])), [ctx]);
  const fretW = 44, left = 66, top = 84, gap = 28;
  const W = left + (SCALE_NECK_FRETS + 0.5) * fretW, H = top + 5 * gap + 30;
  const fx = (f: number) => (f === 0 ? left - 17 : left + (f - 0.5) * fretW);
  const sy = (s: number) => top + (5 - s) * gap;
  const phone = usePhone();
  const spanOf = (list: Dyad[]): NeckSpan => {
    const frets = list.flatMap((d) => d.frets);
    return frets.length ? [(fx(Math.min(...frets)) - 24) / W, (fx(Math.max(...frets)) + 24) / W] : null;
  };
  const MARKS = [3, 5, 7, 9, 12, 15, 17];
  const cellOf = (s: number, f: number) => cells.get(`${s}-${f}`) as ScaleCell;
  return (
    <NeckScroll strings={{ W, H, y: sy }} min={phone ? 800 : 640} home={spanOf(octave)} follow={lit !== null && octave[lit] ? spanOf([octave[lit]]) : null}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`${label} on the ${STRING_NAMES[strings[0]]} and ${STRING_NAMES[strings[1]]} strings`}>
        {Array.from({ length: SCALE_NECK_FRETS + 1 }, (_, f) => (
          <line key={f} x1={left + f * fretW} x2={left + f * fretW} y1={sy(5)} y2={sy(0)} stroke="var(--color-slate-700)" strokeWidth={f === 0 ? 3 : 1} />
        ))}
        {MARKS.map((f) => <text key={f} x={fx(f)} y={H - 6} textAnchor="middle" fontSize={11} fill="var(--color-slate-500)">{f}</text>)}
        {STRING_NAMES.map((name, s) => {
          const played = strings.includes(s);
          return (
            <g key={s}>
              <line x1={left} x2={W} y1={sy(s)} y2={sy(s)} stroke={played ? "var(--color-slate-400)" : "var(--color-slate-700)"} strokeWidth={played ? 1.6 : 1} />
              <text x={4} y={sy(s)} dominantBaseline="central" fontSize={12} fontWeight={played ? 700 : 400} fill={played ? "var(--color-slate-200)" : "var(--color-slate-600)"}>{name}</text>
            </g>
          );
        })}
        {octave.map((d, i) => {
          const on = lit === i;
          // the chord this double stop is part of: in 3rds and 5ths the lower note is its root; 6ths and 4ths turn the pair round, so the upper note is
          const lowerRoot = interval === 3 || interval === 5;
          const rootK = lowerRoot ? 0 : 1;
          const chord = ctx.chords[lowerRoot ? d.degree : d.upper];
          const colour = degreeColour(chord.degree);
          const px = fx(d.frets[rootK]), py = sy(5) - (i % 2 ? 56 : 32), pw = chord.triadName.length * 7 + 14;
          return (
            <g key={i} role="button" tabIndex={0} aria-label={`${chord.triadName}: ${cellOf(strings[0], d.frets[0]).name} and ${cellOf(strings[1], d.frets[1]).name}, frets ${d.frets.join(" and ")}`} onClick={() => onPlay(i)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onPlay(i)} className="cursor-pointer focus:outline-none">
              {/* one colour per double stop, its chord's: on the line that joins its two notes and on the chord's name above */}
              <line x1={fx(d.frets[0])} x2={fx(d.frets[1])} y1={sy(strings[0])} y2={sy(strings[1])} stroke={on ? "#f8fafc" : colour} strokeWidth={on ? 7 : 5} strokeLinecap="round" opacity={on ? 1 : 0.85} />
              <line x1={px} x2={px} y1={py + 9} y2={sy(5) - 17} stroke={colour} strokeWidth={1} opacity={0.5} />
              <rect x={px - pw / 2} y={py - 9} width={pw} height={18} rx={9} fill={colour} stroke={on ? "#f8fafc" : DOT_INK} strokeWidth={on ? 2.5 : 1} />
              <text x={px} y={py} textAnchor="middle" dominantBaseline="central" fontSize={10.5} fontWeight={800} fill={DOT_INK}>{chord.triadName}</text>
              {([0, 1] as const).map((k) => {
                const c = cellOf(strings[k], d.frets[k]);
                const semi = from === "chord" ? (c.pc - ctx.tonic.pc - ctx.steps[chord.degree] + 24) % 12 : c.semi;
                const named = { name: c.name, semi, degreeText: from === "chord" ? STEP_TEXT[semi] : c.degreeText };
                const fill = degreeColour(from === "chord" ? STEP_COLOUR[semi] : c.degree);
                const label = noteLabel(system, named);
                const ring = heard === c.pc;
                return (
                  <g key={k}>
                    <title>{`${hoverLabel(system, named)}${k === rootK ? `, the root of ${chord.triadName}` : ""}`}</title>
                    {k === rootK && <circle cx={fx(d.frets[k])} cy={sy(strings[k])} r={16} fill="none" stroke="#f8fafc" strokeWidth={2.5} />}
                    <circle cx={fx(d.frets[k])} cy={sy(strings[k])} r={on ? 12.5 : 11} fill={fill} stroke={ring ? HEARD : on ? "#f8fafc" : colour} strokeWidth={ring || on ? 3 : 2.5} />
                    <text x={fx(d.frets[k])} y={sy(strings[k])} textAnchor="middle" dominantBaseline="central" fontSize={label.length > 2 ? 8.5 : 10.5} fontWeight={700} fill={DOT_INK}>{label}</text>
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>
    </NeckScroll>
  );
}

/**
 * Sounds a run of double stops: `tap` one, or `run` them all up and back down, one every 600 ms. `lit` is the one sounding,
 * by its place in the run. `stop` before the run changes.
 */
export function useDyadPlayer(dyads: Dyad[]) {
  // the double stop sounding, by its place in the run
  const [lit, setLit] = useState<number | null>(null);
  const [running, setRunning] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const stop = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setRunning(false);
    setLit(null);
  };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const sound = (d: Dyad) => strum([...d.midi], { gapMs: 12, holdMs: 700 });
  const tap = (i: number) => {
    stop();
    sound(dyads[i]);
    setLit(i);
    timers.current.push(setTimeout(() => setLit((l) => (l === i ? null : l)), 600));
  };
  /** the run up and back down, one double stop every 600 ms */
  const run = () => {
    stop();
    const seq = [...dyads.keys(), ...[...dyads.keys()].reverse().slice(1)];
    setRunning(true);
    seq.forEach((i, k) => timers.current.push(setTimeout(() => { sound(dyads[i]); setLit(i); }, k * 600)));
    timers.current.push(setTimeout(() => { setRunning(false); setLit(null); }, seq.length * 600));
  };
  return { lit, running, tap, run, stop };
}

/** The double stops page: the key's scale in 3rds, 6ths or 4ths on one pair of strings, one octave from a root picked on the neck. */
export default function DoubleStopsExplorer({ initialTonic = DEFAULT_KEY_PC }: { initialTonic?: number } = {}) {
  const [tonicPc, setTonicPc] = useState(initialTonic);
  const [modeId, setModeId] = useState<ModeId>("major");
  const [interval, setInterval_] = useState<DyadInterval>(3);
  // the string the key's root is on where the octave starts (0 the low E); the pair of strings follows from it
  const [rootString, setRootString] = useState(DEFAULT_ROOT_STRING);
  const mode = MODES.find((m) => m.id === modeId)!;
  const ctx = useMemo(() => makeKeyContext(tonicPc, 0, mode.modeIndex), [tonicPc, mode.modeIndex]);
  const strings = pairFor(rootString, interval);
  const rootK = strings[0] === rootString ? 0 : 1;
  const ladder = useMemo(() => dyadLadder(ctx, interval, pairFor(rootString, interval)), [ctx, interval, rootString]);
  // the double stops with the key's root on the root string; the octave starts on the first with room for eight after it
  const at = ladder.flatMap((d, i) => (d.midi[rootK] % 12 === ctx.tonic.pc ? [i] : []));
  const from = at.find((i) => i + 7 < ladder.length) ?? at[0] ?? 0;
  const start = Math.max(0, Math.min(from, ladder.length - 8));
  const octave = ladder.slice(start, start + 8);

  const { lit, running, tap, run, stop } = useDyadPlayer(octave);

  const pickInterval = (iv: DyadInterval) => {
    stop();
    setInterval_(iv);
  };
  const ivLabel = INTERVALS.find((x) => x.id === interval)!.label;
  const keyName = `${ctx.names[0]} ${mode.label.toLowerCase()}`;
  const lower = STRING_NAMES[strings[0]];

  const criteria = <>
    <SettingsRow label="Interval" info="Each double stop is two notes of the scale. 5ths are four scale notes apart: the root and 5th of a chord, a power chord in its smallest form. In 3rds the top note is two scale notes up, on the next string. 6ths are the same two notes turned upside down, so they skip a string. 4ths are three scale notes up.">
      {INTERVALS.map((x) => <Chip key={x.id} on={x.id === interval} onClick={() => pickInterval(x.id)}>{x.label}</Chip>)}
    </SettingsRow>
    {/* which strings: Standard, kept while the root is off the string the page opens on */}
    <Tier min="standard" what="Root on row" force={rootString !== DEFAULT_ROOT_STRING}>
    <div data-tour="double-stops-root">
    <SettingsRow label="Root on" info={`The string the key's root, ${ctx.names[0]}, is on. The double stops are played on it and the string ${interval === 6 ? "two strings away" : "next to it"}, starting from the root.`}>
      {STRING_NAMES.map((name, i) => <Chip key={i} on={i === rootString} onClick={() => { stop(); setRootString(i); }}>{i === 0 ? "Low E" : i === 5 ? "High e" : name}</Chip>)}
    </SettingsRow>
    </div>
    </Tier>
  </>;
  const [pocket, onPocket] = usePocketStatus();
  // the play-along tools are a Standard part of the page; they stay while one of them plays or the mic listens
  const showPocket = useLevelAtLeast("standard", "Click, drone, drums and bass", !!pocket && (pocket.playing.length > 0 || pocket.heard));
  const picker = <>{MODES.map((m) => <Chip key={m.id} on={m.id === modeId} onClick={() => { stop(); setModeId(m.id); }}>{m.label}</Chip>)}</>;

  return (
    <SettingsPanel foldOnPhone criteria={criteria} name={keyAndScaleName(tonicPc, undefined, mode.label.toLowerCase())} summary={<ScaleFacts pocket={showPocket ? pocket : null} />}
      settings={<SettingsSection title="Settings" first><KeyRow tonicPc={tonicPc} onTonic={(pc) => { stop(); setTonicPc(pc); }} scale={{ picker }} /><Tier min="standard" what="Labels row"><LabelsRow extra={<Tier min="advanced" what="Count from selector"><RootSelect /></Tier>} /></Tier></SettingsSection>}
      tools={showPocket ? <PocketSection keyPc={tonicPc} side onStatus={onPocket} /> : undefined}>
      <p className="px-1 text-xs text-slate-400">
        Showing <b className="text-slate-200">{keyName}</b> in {ivLabel}: {DYAD_STEPS[interval]} scale notes apart, played together.
        <Info label="Why do the shapes change?">
          The scale decides how big each {ivLabel.slice(0, -1)} is. In 3rds, some pairs are a major 3rd (4 frets apart on one string) and some a minor 3rd (3 frets), so the shape changes as you go up. Follow the scale, not one shape.
        </Info>
      </p>

      <section data-tour="double-stops-ladder" className="metal-panel rounded-2xl border border-slate-800 bg-slate-900/40 p-4">
        <div className="mb-1 flex items-center gap-2">
          <h3 className="text-sm font-medium text-slate-100">Up the scale</h3>
          {octave.length > 0 && <button type="button" onClick={() => (running ? stop() : run())} title="Plays the octave up and back down" className="rounded border border-slate-700 px-2 py-0.5 text-[11px] text-slate-300 hover:border-slate-500 pointer-coarse:min-h-9 pointer-coarse:px-3 pointer-coarse:text-xs">{running ? "■ Stop" : "▶ Play"}</button>}
        </div>
        <p className="mb-3 text-xs text-slate-400">{`One octave of ${keyName} on the ${lower} and ${STRING_NAMES[strings[1]]} strings. Each double stop is two notes of the chord named above it, joined in that chord's colour, and the ringed note is the chord's root. Tap one to hear it.`}</p>
        {octave.length
          ? <OctaveNeck ctx={ctx} interval={interval} strings={strings} octave={octave} lit={lit} onPlay={tap} />
          : <p className="text-xs text-slate-500">No {ivLabel} of this scale fit on these strings within 4 frets.</p>}
      </section>
    </SettingsPanel>
  );
}
