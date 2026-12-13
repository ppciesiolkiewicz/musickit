"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { SettingsPanel, SettingsRow, SettingsSection } from "@/components/ui";
import { KeyRow, LabelsRow, PocketSection, ScaleFacts, keyAndScaleName, usePocketStatus } from "@/features/settings";
import { INVERSIONS, STRING_GROUPS, TRIAD_QUALITIES, chordShapesOf, nearbyFourthFifth, triadVoicings, type StringGroup, type TriadQuality, type TriadVoicing } from "@/lib/chordKit/triads";
import { GROUP_SWATCH, swatchFor } from "./palette";
import { useHeardNote } from "./heardNote";
import { DotLabel } from "./DotLabel";
import { OPEN_MIDI } from "@/lib/chordKit/shapeTools";
import { strum } from "@/lib/chordKit/playback";
import { TONICS } from "@/features/theory/theory";
import { toneLabel } from "@/features/theory/labels";
import { useLabelSystem } from "@/features/theory/useLabelSystem";
import { DEFAULT_KEY_PC } from "@/features/theory/theory";
import { Chip, Info } from "@/components/ui";
import { Tier, useLevelAtLeast } from "@/features/guide/Tier";

/** the ring on the note the microphone hears (`HeardNote`), as on ChordDiagram */
const HEARD = "#38bdf8";

/**
 * The fret window that shows every voicing in `vs` at once: from fret 1 when one rings open, at least 4 frets tall.
 * `pad` adds that many frets above and below, for the faint neighbouring notes.
 */
export function fretWindow(vs: TriadVoicing[], pad = 0): { lo: number; rows: number } {
  const all = vs.flatMap((v) => v.frets);
  const fretted = all.filter((f) => f > 0);
  const lo = all.includes(0) || !fretted.length ? 1 : Math.max(1, Math.min(...fretted) - pad);
  const hi = Math.min(MAX_FRET, Math.max(...all) + pad);
  return { lo, rows: Math.max(4, hi - lo + 1) };
}

/** the highest fret a box draws */
const MAX_FRET = 17;

/** One note on tap, lit while it sounds; the box around it keeps its own press (the whole chord). */
function useNoteTap() {
  const [on, setOn] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const tap = (midi: number, key: string) => (e: React.MouseEvent) => {
    e.stopPropagation();
    strum([midi], { holdMs: 900 });
    setOn(key);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOn(null), 700);
  };
  return [on, tap] as const;
}

/**
 * Small chord box for three adjacent strings; the note the microphone hears (`HeardNote`) is ringed.
 * Pressing the box plays the chord; tapping a note plays that note alone.
 * `win` draws it in a fret window shared with its neighbours, so boxes side by side show where the hand moves.
 * `hoverPc`/`onHover` light one note across several boxes (a mouse over a dot): the same pitch is ringed, the rest faded.
 * `roots` (an essential-triads card) marks where the card's I, IV and V chords are built, with their numerals, as the Roots box does.
 */
export function TriadBox({ v, rootPc, onPlay, active, win, caption, hoverPc = null, onHover, from, wide = false, roots }: { v: TriadVoicing; rootPc: number; onPlay: () => void; active: boolean; win?: { lo: number; rows: number }; caption?: string; hoverPc?: number | null; onHover?: (pc: number | null) => void; from?: TriadVoicing & { rootPc: number; name: string }; wide?: boolean; roots?: CardRoot[] }) {
  const q = TRIAD_QUALITIES.find((x) => x.id === v.quality)!;
  const [system] = useLabelSystem();
  const heard = useHeardNote();
  const ss = 20, fsz = 24, left = wide ? 46 : 34, top = 26;
  const { lo, rows } = win ?? fretWindow([v]);
  const chord = TONICS.find((t) => t.pc === rootPc)!.name + q.symbol;
  const w = left + 5 * ss + 16, h = top + rows * fsz + 10;
  const [noteOn, tap] = useNoteTap();
  const yOf = (f: number) => (f === 0 ? top - 10 : top + (f - lo) * fsz + fsz / 2);
  // a note of this shape, or a dashed I note, sits there: the numeral goes beside it instead of a mark of its own
  const taken = (si: number, f: number) => v.group.strings.some((s, gi) => s === si && (v.frets[gi] === f || (from && from.frets[gi] === f)));
  return (
    <button type="button" onClick={onPlay} title="Press the box to hear the chord. Tap a note to hear it alone." className={`cursor-pointer rounded-lg p-1 text-center transition hover:bg-slate-800/60 ${active ? "bg-slate-800/80 ring-1 ring-sky-400" : ""}`}>
      <svg viewBox={`0 0 ${w} ${h}`} width="100%" role="img" aria-label={`Triad at fret ${v.lowestFret}`}>
        {Array.from({ length: rows + 1 }, (_, i) => <line key={i} x1={left} x2={left + 5 * ss} y1={top + i * fsz} y2={top + i * fsz} stroke="var(--color-slate-500)" strokeWidth={i === 0 && lo === 1 ? 3 : 1} />)}
        {Array.from({ length: 6 }, (_, i) => <line key={i} x1={left + i * ss} x2={left + i * ss} y1={top} y2={top + rows * fsz} stroke="var(--color-slate-500)" strokeWidth={1 + (5 - i) * 0.12} />)}
        {lo > 1 && <text x={left - (wide ? 13 : 8)} y={top + fsz / 2} textAnchor="end" dominantBaseline="central" fontSize={11} fill="var(--color-slate-400)">{lo}fr</text>}
        {/* `from`: the I chord's notes where they differ, dashed in their I colours, with a dotted line to where that finger goes */}
        {from && v.group.strings.map((si, gi) => {
          const a = from.frets[gi], b = v.frets[gi];
          if (a === b) return null;
          const fq = TRIAD_QUALITIES.find((x) => x.id === from.quality)!;
          const t = from.tones[gi], role = fq.labels[t];
          const pc = (from.rootPc + fq.semis[t]) % 12;
          const name = toneLabel("note", { rootPc: from.rootPc, semi: fq.semis[t], role });
          const label = toneLabel(system, { rootPc: from.rootPc, semi: fq.semis[t], role });
          const sw = t === 0 ? GROUP_SWATCH.root : swatchFor(role);
          const x = left + si * ss;
          const ya = a === 0 ? top - 10 : top + (a - lo) * fsz + fsz / 2, yb = b === 0 ? top - 10 : top + (b - lo) * fsz + fsz / 2;
          const shared = hoverPc === pc;
          return (
            <g key={`from${si}`} className="cursor-pointer" onClick={tap(from.midi[gi], `from${si}`)} opacity={hoverPc != null && !shared ? 0.3 : 1} onPointerEnter={onHover && ((e) => e.pointerType === "mouse" && onHover(pc))} onPointerLeave={onHover && (() => onHover(null))}>
              <title>{`${name}, the ${role === "R" ? "root" : role} of ${from.name}: your finger moves from here`}</title>
              <line x1={x} x2={x} y1={ya + (ya < yb ? 9 : -9)} y2={yb} stroke="var(--color-slate-500)" strokeWidth={1.5} strokeDasharray="2 2" />
              {(shared || noteOn === `from${si}`) && <circle cx={x} cy={ya} r={12} fill="none" stroke={noteOn === `from${si}` ? HEARD : "var(--color-sky-400)"} strokeWidth={1.5} />}
              <circle cx={x} cy={ya} r={8.5} fill="var(--color-slate-950)" stroke={sw.fill} strokeOpacity={0.85} strokeWidth={1.3} strokeDasharray="2.5 2" />
              {shared && <text x={x} y={ya} textAnchor="middle" dominantBaseline="central" fill={sw.fill} fillOpacity={0.85} fontSize={label.length > 2 ? 6.5 : 8} fontWeight={600}>{label}</text>}
            </g>
          );
        })}
        {Array.from({ length: 6 }, (_, si) => {
          const gi = v.group.strings.indexOf(si);
          const x = left + si * ss;
          if (gi < 0) return <text key={si} x={x} y={top - 10} textAnchor="middle" dominantBaseline="central" fontSize={12} fill="var(--color-slate-600)">×</text>;
          const fret = v.frets[gi];
          const role = q.labels[v.tones[gi]];
          const label = toneLabel(system, { rootPc, semi: q.semis[v.tones[gi]], role });
          const sw = v.tones[gi] === 0 ? GROUP_SWATCH.root : swatchFor(role);
          // open strings sit above the nut as a ring
          const y = fret === 0 ? top - 10 : top + (fret - lo) * fsz + fsz / 2;
          // the note the microphone hears, ringed as on ChordDiagram
          const pc = (rootPc + q.semis[v.tones[gi]]) % 12;
          const lit = heard === pc;
          const shared = hoverPc === pc;
          const name = toneLabel("note", { rootPc, semi: q.semis[v.tones[gi]], role });
          return (
            <g key={si} className="group cursor-pointer" onClick={tap(v.midi[gi], `${si}`)} opacity={hoverPc != null && !shared ? 0.3 : 1} onPointerEnter={onHover && ((e) => e.pointerType === "mouse" && onHover(pc))} onPointerLeave={onHover && (() => onHover(null))}>
              <title>{`${name}, the ${role === "R" ? "root" : role} of ${chord}`}</title>
              {(shared || noteOn === `${si}`) && <circle cx={x} cy={y} r={13} fill="none" stroke={noteOn === `${si}` ? HEARD : "var(--color-sky-400)"} strokeWidth={2} />}
              {/* the root gets a ring of its own, so the chord's home note is found at a glance */}
              {v.tones[gi] === 0 && !shared && <circle cx={x} cy={y} r={12} fill="none" stroke="var(--color-slate-300)" strokeWidth={1.2} />}
              <circle cx={x} cy={y} r={lit ? 10.5 : 9} fill={sw.fill} stroke={lit ? HEARD : sw.line} strokeWidth={lit ? 3 : 1.2} />
              {/* as on NoteDot, a mouse over the dot swaps its label: the note name, or its place in the chord when the label is the name */}
              <DotLabel label={label} hover={system === "note" ? (role === "R" ? "R" : role) : name} size={(t) => (t.length > 2 ? 8 : 10)} x={x} y={y} textAnchor="middle" dominantBaseline="central" fill={sw.text} fontWeight={600} />
            </g>
          );
        })}
        {/* the card's I, IV and V roots, each as a small numeral pill: centred on top of the dot (or dashed circle)
            that sits on it, or on the string by itself where no note is, faint and tappable */}
        {roots?.filter((r, i) => roots.findIndex((o) => o.si === r.si && o.fret === r.fret) === i).map((r) => {
          const x = left + r.si * ss, y = yOf(r.fret);
          const lit = hoverPc === r.pc, key = `root${r.numeral}`, on = noteOn === key;
          const pw = 5 + r.numeral.length * 4.5, ph = 11;
          const pill = (cx: number, cy: number) => (
            <>
              <rect x={cx - pw / 2} y={cy - ph / 2} width={pw} height={ph} rx={ph / 2} fill="var(--color-slate-900)" stroke={on ? HEARD : lit ? "var(--color-sky-400)" : "var(--color-slate-500)"} strokeWidth={on ? 1.5 : 1} />
              <text x={cx} y={cy + 0.5} textAnchor="middle" dominantBaseline="central" fill={lit ? "var(--color-sky-200)" : "var(--color-slate-200)"} fontSize={7} fontWeight={700} pointerEvents="none" className="font-serif">{r.numeral}</text>
            </>
          );
          if (taken(r.si, r.fret)) return <g key={r.numeral} pointerEvents="none">{pill(x, y - 12)}</g>;
          return (
            <g key={r.numeral} className="cursor-pointer" opacity={on || lit ? 1 : 0.55} onClick={tap(r.midi, key)} onPointerEnter={onHover && ((e) => e.pointerType === "mouse" && onHover(r.pc))} onPointerLeave={onHover && (() => onHover(null))}>
              <title>{`${r.name}, the note the ${r.numeral} chord is built on`}</title>
              <circle cx={x} cy={y} r={9} fill="transparent" />
              {pill(x, y)}
            </g>
          );
        })}
      </svg>
      <div className="text-xs tabular-nums text-slate-500">{caption ?? `fret ${v.lowestFret === 0 ? "0 (open)" : v.lowestFret}`}</div>
    </button>
  );
}

const ORDINAL = { I: "1st", IV: "4th", V: "5th" } as const;

/** The note a card's I, IV or V chord is built on, and where that chord's shape has it. */
export type CardRoot = { numeral: string; name: string; pc: number; si: number; fret: number; midi: number };

/**
 * The first box of an essential-triads card: the same strings and frets as the three chord boxes, with only the notes
 * the card's I, IV and V chords are built on, each ringed and marked with its chord's numeral. Pressing it plays those
 * notes in the order I IV V I, from where each chord's shape has it, each lit as it sounds.
 */
function RootsBox({ g, roots, win, hoverPc = null, onHover }: { g: StringGroup; roots: CardRoot[]; win: { lo: number; rows: number }; hoverPc?: number | null; onHover?: (pc: number | null) => void }) {
  const ss = 20, fsz = 24, left = 46, top = 26;
  const { lo, rows } = win;
  const w = left + 5 * ss + 16, h = top + rows * fsz + 10;
  const [lit, setLit] = useState<string | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const play = () => {
    timers.current.forEach(clearTimeout);
    const order = [0, 1, 2, 0];
    timers.current = order.map((k, n) => setTimeout(() => {
      strum([roots[k].midi], { holdMs: 700 });
      setLit(`${roots[k].si}-${roots[k].fret}`);
    }, n * 750));
    timers.current.push(setTimeout(() => setLit(null), order.length * 750));
  };
  return (
    <button type="button" onClick={play} title="Press the box to hear the three notes in turn. Tap a note to hear it alone." className={`cursor-pointer rounded-lg p-1 text-center transition hover:bg-slate-800/60 ${lit ? "bg-slate-800/80 ring-1 ring-sky-400" : ""}`}>
      <svg viewBox={`0 0 ${w} ${h}`} width="100%" role="img" aria-label={`The notes the chords are built on: ${roots.map((r) => `${r.numeral} on ${r.name}`).join(", ")}`}>
        {Array.from({ length: rows + 1 }, (_, i) => <line key={i} x1={left} x2={left + 5 * ss} y1={top + i * fsz} y2={top + i * fsz} stroke="var(--color-slate-500)" strokeWidth={i === 0 && lo === 1 ? 3 : 1} />)}
        {Array.from({ length: 6 }, (_, i) => <line key={i} x1={left + i * ss} x2={left + i * ss} y1={top} y2={top + rows * fsz} stroke="var(--color-slate-500)" strokeWidth={1 + (5 - i) * 0.12} />)}
        {lo > 1 && <text x={left - 13} y={top + fsz / 2} textAnchor="end" dominantBaseline="central" fontSize={11} fill="var(--color-slate-400)">{lo}fr</text>}
        {/* the same three notes elsewhere in the window, faint: the three the chords use are what the box is about */}
        {g.strings.flatMap((si) => [...(lo === 1 ? [0] : []), ...Array.from({ length: rows }, (_, i) => lo + i)].map((f) => {
          const r = roots.find((x) => x.pc === (OPEN_MIDI[si] + f) % 12);
          if (!r || roots.some((o) => o.si === si && o.fret === f)) return null;
          const x = left + si * ss, y = f === 0 ? top - 10 : top + (f - lo) * fsz + fsz / 2;
          return (
            <g key={`${si}-${f}`} opacity={hoverPc === r.pc ? 0.8 : 0.35} pointerEvents="none">
              <circle cx={x} cy={y} r={7} fill="none" stroke="var(--color-slate-400)" strokeWidth={1} />
              <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fill="var(--color-slate-400)" fontSize={6.5} fontWeight={600}>{r.numeral}</text>
            </g>
          );
        }))}
        {roots.filter((r, i) => roots.findIndex((o) => o.si === r.si && o.fret === r.fret) === i).map((r) => {
          const x = left + r.si * ss, y = r.fret === 0 ? top - 10 : top + (r.fret - lo) * fsz + fsz / 2;
          const shared = hoverPc === r.pc, on = lit === `${r.si}-${r.fret}`;
          return (
            <g key={r.numeral} className="group cursor-pointer" onClick={(e) => { e.stopPropagation(); timers.current.forEach(clearTimeout); strum([r.midi], { holdMs: 900 }); setLit(`${r.si}-${r.fret}`); timers.current = [setTimeout(() => setLit(null), 700)]; }} opacity={hoverPc != null && !shared ? 0.3 : 1} onPointerEnter={onHover && ((e) => e.pointerType === "mouse" && onHover(r.pc))} onPointerLeave={onHover && (() => onHover(null))}>
              <title>{`${r.name}, the note the ${r.numeral} chord is built on`}</title>
              {(shared || on) && <circle cx={x} cy={y} r={13} fill="none" stroke={on ? HEARD : "var(--color-sky-400)"} strokeWidth={2} />}
              <circle cx={x} cy={y} r={9.5} fill={GROUP_SWATCH.root.fill} stroke={GROUP_SWATCH.root.line} strokeWidth={1.2} />
              <DotLabel label={r.numeral} hover={r.name} size={(t) => (t.length > 2 ? 7.5 : 9)} x={x} y={y} textAnchor="middle" dominantBaseline="central" fill={GROUP_SWATCH.root.text} fontWeight={700} />
            </g>
          );
        })}
      </svg>
      <div className="text-xs text-slate-500">{roots.map((r) => <span key={r.numeral} className="mx-1 whitespace-nowrap"><b className="font-serif text-slate-300">{r.numeral}</b> {r.name}</span>)}</div>
    </button>
  );
}

/** A pill that opens a short card under it: on a mouse over it, or on a tap. */
function PillCard({ face, children }: { face: React.ReactNode; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener("pointerdown", away);
    return () => window.removeEventListener("pointerdown", away);
  }, [open]);
  return (
    <span ref={box} className="relative inline-flex" onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(true)} onPointerLeave={(e) => e.pointerType === "mouse" && setOpen(false)}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}
        className={`no-chrome inline-flex items-baseline gap-1.5 rounded-full border px-2.5 py-0.5 text-xs transition ${open ? "border-sky-400 bg-sky-500/15" : "border-slate-700 bg-slate-900/80 hover:border-slate-500"}`}>
        {face}
      </button>
      {open && (
        <span role="note" className="absolute left-1/2 top-full z-30 mt-1.5 flex w-64 -translate-x-1/2 flex-col gap-1 rounded-lg border border-slate-700 bg-slate-950 p-2 text-left text-xs text-slate-300 shadow-xl">
          {children}
        </span>
      )}
    </span>
  );
}

/** The "Roots" pill over a card's Roots box: which note each of the three chords is built on, and its place in the key. */
function RootsChip({ roots, keyName }: { roots: CardRoot[]; keyName: string }) {
  return (
    <PillCard face={<span className="text-slate-200">Roots</span>}>
      <b className="text-slate-100">Roots</b>
      <span>The notes the {roots[0].numeral}, {roots[1].numeral} and {roots[2].numeral} chords are built on.</span>
      <span className="mt-0.5 grid grid-cols-[auto_auto_1fr] items-center gap-x-1.5 gap-y-0.5">
        {roots.map((r, i) => (
          <span key={r.numeral} className="contents">
            <b className="font-serif text-slate-100">{r.numeral}</b>
            <b className="text-slate-100">{r.name}</b>
            <span>the {["1st", "4th", "5th"][i]} note of {keyName}</span>
          </span>
        ))}
      </span>
      <span>Press the box to hear them in the order {roots[0].numeral} {roots[1].numeral} {roots[2].numeral} {roots[0].numeral}.</span>
    </PillCard>
  );
}
const STRING_NAMES = ["low E", "A", "D", "G", "B", "high e"];

/** What the marks in an essential-triads card mean: the three chord notes by colour, the dashed I note and the line it moves along. */
function CardLegend({ q, one, four, five }: { q: (typeof TRIAD_QUALITIES)[number]; one: string; four: string; five: string }) {
  const dot = (t: number) => (t === 0 ? GROUP_SWATCH.root : swatchFor(q.labels[t]));
  const names = ["Root (ringed)", `${q.labels[1]}rd`, `${q.labels[2]}th`];
  return (
    <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-400">
      {names.map((name, t) => (
        <span key={name} className="inline-flex items-center gap-1.5">
          <svg width="22" height="22" viewBox="-11 -11 22 22" aria-hidden>
            {t === 0 && <circle r={10} fill="none" stroke="var(--color-slate-300)" strokeWidth={1.2} />}
            <circle r={7} fill={dot(t).fill} stroke={dot(t).line} strokeWidth={1} />
          </svg>
          {name}
        </span>
      ))}
      <span className="inline-flex items-center gap-1.5">
        <svg width="34" height="22" viewBox="0 -11 34 22" aria-hidden>
          <circle cx={9} r={7} fill="none" stroke="var(--color-slate-400)" strokeWidth={1.2} strokeDasharray="2.5 2" />
          <line x1={17} x2={33} stroke="var(--color-slate-500)" strokeWidth={1.5} strokeDasharray="2 2" />
        </svg>
        Where a finger was in {one}, and where it moves
      </span>
      <span className="inline-flex items-center gap-1.5">
        <svg width="22" height="22" viewBox="-11 -11 22 22" aria-hidden>
          <rect x={-7.5} y={-5.5} width={15} height={11} rx={5.5} fill="var(--color-slate-900)" stroke="var(--color-slate-500)" strokeWidth={1} />
          <text y={0.5} textAnchor="middle" dominantBaseline="central" fill="var(--color-slate-200)" fontSize={7} fontWeight={700} className="font-serif">{four}</text>
        </svg>
        The note the {one}, {four} or {five} chord is built on
      </span>
    </div>
  );
}

/**
 * The chord's number and name over its box in an essential-triads card, as a pill. A mouse over it (or a tap) opens a
 * short card: which chord of the key it is, the note it is built on, its notes, and which note is lowest in this shape.
 */
function NumeralChip({ roman, numeral, keyName, rootPc, v, from, home = "I" }: { roman: "I" | "IV" | "V"; numeral: string; keyName: string; rootPc: number; v: TriadVoicing; from?: TriadVoicing; home?: string }) {
  const q = TRIAD_QUALITIES.find((x) => x.id === v.quality)!;
  const root = TONICS.find((t) => t.pc === rootPc)!.name;
  const what = roman === "I" ? `The home chord of ${keyName}` : `The ${ORDINAL[roman]} chord of ${keyName}`;
  // the shape's notes, highest string first, as a chord box reads top to bottom on the page
  const rows = v.group.strings.map((si, gi) => {
    const t = v.tones[gi];
    return { si, t, fret: v.frets[gi], note: toneLabel("note", { rootPc, semi: q.semis[t], role: q.labels[t] }), role: ["root", "3rd", "5th"][t], sw: t === 0 ? GROUP_SWATCH.root : swatchFor(q.labels[t]), stays: from?.frets[gi] === v.frets[gi] };
  }).reverse();
  const stays = rows.filter((r) => r.stays);
  return (
    <PillCard face={<><b className="font-serif text-sm tracking-wide text-slate-100">{numeral}</b><span className="text-slate-300">{root}{q.symbol}</span></>}>
          <b className="text-slate-100">{numeral} · {root}{q.symbol}</b>
          <span>{what}, built on the {root} note.</span>
          <span className="mt-0.5 grid grid-cols-[auto_auto_1fr] items-center gap-x-1.5 gap-y-0.5">
            {rows.map((r) => (
              <span key={r.si} className="contents">
                <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: r.sw.fill }} />
                <b className="text-slate-100">{r.note}</b>
                <span>{r.role} · {r.fret === 0 ? `open ${STRING_NAMES[r.si]} string` : `${STRING_NAMES[r.si]} string, fret ${r.fret}`}</span>
              </span>
            ))}
          </span>
          {(() => {
            const low = rows[rows.length - 1];
            const where = low.fret === 0 ? `the open ${STRING_NAMES[low.si]} string` : `the ${STRING_NAMES[low.si]} string`;
            return v.inversion === 0
              ? <span>{low.note}, the note the chord is named after, is on the lowest string here, {where}. That makes this shape root position.</span>
              : <span>The note on the lowest string here is {low.note}, the {low.role} of the chord, on {where}, and not {root}. A shape with the {low.role} on the lowest string is called {INVERSIONS[v.inversion].label}.</span>;
          })()}
          {from && <span>{stays.length ? `From ${home}, ${stays.map((r) => r.note).join(" and ")} ${stays.length > 1 ? "stay" : "stays"} where ${stays.length > 1 ? "they are" : "it is"}.` : `From ${home}, every finger moves.`}</span>}
    </PillCard>
  );
}

/** A string group's heading inside a section: "STRINGS 6-5-4" in the app's small-caps section style, the open-string names as a tag, and a rule to the edge. */
function GroupHeading({ g }: { g: StringGroup }) {
  const [, nums, names] = g.label.match(/^Strings ([\d-]+) \((.+)\)$/) ?? [];
  return (
    <h4 className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-300">
      <span>{nums ? `Strings ${nums}` : g.label}</span>
      {names && <span className="rounded-md border border-slate-700 bg-slate-950/60 px-1.5 py-px font-mono text-[10px] font-medium normal-case tracking-normal text-slate-400" title="Open-string notes">{names}</span>}
      <span aria-hidden className="h-px flex-1 bg-slate-800" />
    </h4>
  );
}

/** `side` puts the settings in a column on the right on wide screens (the triads page); embedded, they float over the top. */
export default function TriadsExplorer({ initialTonic = DEFAULT_KEY_PC, initialQuality = "maj", side = false }: { initialTonic?: number; initialQuality?: TriadQuality; side?: boolean } = {}) {
  const [tonicPc, setTonicPc] = useState(initialTonic);
  const [quality, setQuality] = useState<TriadQuality>(initialQuality);
  const [groupIds, setGroupIds] = useState<string[]>(STRING_GROUPS.map((g) => g.id));
  const [playing, setPlaying] = useState<string | null>(null);
  // the note under the mouse in an essential-triads card, lit in all three of its boxes
  const [hover, setHover] = useState<{ card: string; pc: number } | null>(null);

  const tonic = TONICS.find((t) => t.pc === tonicPc)!;
  const q = TRIAD_QUALITIES.find((x) => x.id === quality)!;
  const chordName = tonic.name + q.symbol;
  // minor and diminished chords take lower-case numerals (i, iv, v), as chord numbers are written
  const numeral = (r: "I" | "IV" | "V") => (quality === "min" || quality === "dim" ? r.toLowerCase() : r);
  const [one, four, five] = (["I", "IV", "V"] as const).map(numeral);
  const fourName = TONICS.find((t) => t.pc === (tonicPc + 5) % 12)!.name + q.symbol;
  const fiveName = TONICS.find((t) => t.pc === (tonicPc + 7) % 12)!.name + q.symbol;
  // the notes the I, IV and V chords are built on, the 1st, 4th and 5th notes of the key
  const [oneRoot, fourRoot, fiveRoot] = [0, 5, 7].map((semi) => TONICS.find((t) => t.pc === (tonicPc + semi) % 12)!.name);
  const groups = STRING_GROUPS.filter((g) => groupIds.includes(g.id));
  // the chord's three notes by name: root, 3rd, 5th
  const keyName = `${tonic.name} ${quality === "min" ? "minor" : "major"}`;
  const toneNames = q.semis.map((semi, t) => toneLabel("note", { rootPc: tonicPc, semi, role: q.labels[t] }));

  const groupKey = groupIds.join();
  const data = useMemo(
    () => groups.map((g) => ({ g, inv: INVERSIONS.map((inv) => ({ inv, list: triadVoicings(tonicPc, quality, inv.id as 0 | 1 | 2, g) })) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tonicPc, quality, groupKey],
  );

  const toggleGroup = (id: string) => setGroupIds((s) => (s.includes(id) ? (s.length > 1 ? s.filter((x) => x !== id) : s) : [...s, id]));
  const play = (v: TriadVoicing, id: string) => {
    strum([...v.midi], { gapMs: 60, holdMs: 1200 });
    setPlaying(id);
    setTimeout(() => setPlaying((p) => (p === id ? null : p)), 600);
  };

  // I IV V I in time, each box lit as it sounds; a new press stops the last run
  const runRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [running, setRunning] = useState<string | null>(null);
  const stopRow = () => {
    runRef.current.forEach(clearTimeout);
    runRef.current = [];
    setRunning(null);
    setPlaying(null);
  };
  const playRow = (vs: TriadVoicing[], card: string) => {
    runRef.current.forEach(clearTimeout);
    setRunning(card);
    const order = [0, 1, 2, 0], names = ["I", "IV", "V", "I"];
    runRef.current = order.map((k, n) => setTimeout(() => {
      strum([...vs[k].midi], { gapMs: 40, holdMs: 1000 });
      setPlaying(`ess${card}${names[n]}`);
    }, n * 1100));
    runRef.current.push(setTimeout(() => { setPlaying(null); setRunning(null); }, order.length * 1100));
  };
  useEffect(() => () => runRef.current.forEach(clearTimeout), []);

  const [pocket, onPocket] = usePocketStatus();
  // the play-along tools are a Standard part of the page; they stay while one of them plays or the mic listens
  const showPocket = useLevelAtLeast("standard", "Click, drone, drums and bass", !!pocket && (pocket.playing.length > 0 || pocket.heard));
  const criteria = <>
    <SettingsRow label="Triad" info="A triad is three notes stacked in thirds. Major is root, major 3rd, 5th. Minor lowers the 3rd. Diminished lowers the 3rd and the 5th. Augmented raises the 5th.">
      {TRIAD_QUALITIES.map((t) => <Chip key={t.id} on={t.id === quality} onClick={() => setQuality(t.id)}>{t.label}</Chip>)}
    </SettingsRow>
    {/* a filter: Standard, kept while it leaves a string group out */}
    <Tier min="standard" what="Strings row" force={groupIds.length < STRING_GROUPS.length}>
    <div data-tour="triads-strings">
    <SettingsRow label="Strings" info="Which three neighbouring strings the triad is played on. Pick several to compare. The 3-2-1 group is the brightest, 6-5-4 the deepest. The other strings are not played.">
      {STRING_GROUPS.map((g) => <Chip key={g.id} on={groupIds.includes(g.id)} onClick={() => toggleGroup(g.id)}>{g.label}</Chip>)}
    </SettingsRow>
    </div>
    </Tier>
  </>;
  return (
    <SettingsPanel side={side} criteria={criteria} name={keyAndScaleName(tonicPc)} summary={<ScaleFacts pocket={showPocket ? pocket : null} />}
      settings={<SettingsSection title="Settings" first><KeyRow tonicPc={tonicPc} onTonic={setTonicPc} /><Tier min="standard" what="Labels row"><LabelsRow /></Tier></SettingsSection>}
      tools={showPocket ? <PocketSection keyPc={tonicPc} side={side} onStatus={onPocket} /> : undefined}>
        <p className="px-1 text-xs text-slate-400">
          Showing <b className="text-slate-200">{chordName}</b> ({q.labels.join(" ")}) in every closed voicing on the chosen string groups.
          <Info label="What is a string group?">
            A triad has three notes, so it is played on three strings next to each other. Each of the four string groups has three shapes of the chord, one for each of its notes on the lowest string. In root position the root, the note the chord is named after, is on the lowest string. In 1st inversion the 3rd is there, and in 2nd inversion the 5th. Closed means the three notes sit within one octave, with no gap between them. Each shape comes back 12 frets higher up the neck.
          </Info>
        </p>

      <section data-tour="triads-essential" className="metal-panel rounded-2xl border border-slate-800 bg-slate-900/40 p-4">
        <h3 className="mb-1 flex items-center gap-1 text-sm font-medium text-slate-100">
          Essential triads
          <Info label="Essential triads">
            Triad shapes you already know from open chords (the top of F, Am, C, D…), moved to this key. {one} is the chord you picked, built on the 1st note of the key. {four} is the chord built on the 4th note, {fourName}, and {five} the chord built on the 5th note, {fiveName}. Most songs in a key lean on these three chords, so each card shows the {four} and {five} shapes closest to the {one} shape: all three sit under one hand, and the boxes in a card show the same frets. Example: F at x-x-3-2-1 has B♭ at 3-3-3 and C at 2-0-1 under the same hand.
          </Info>
        </h3>
        {/* how to read a card, in the articles' voice: the chords by name first, then each part of a card left to right */}
        <div className="mb-3 max-w-3xl space-y-2 text-sm text-slate-300">
          <p>Each card is one hand position. It holds the {chordName} chord and the two chords that go with it in most songs, so you can change chords without your hand moving up or down the neck.</p>
          <p>{chordName} is the 1st chord of {keyName}, built on the {oneRoot} note. {fourName} is the 4th chord, built on the {fourRoot} note, and {fiveName} is the 5th chord, built on the {fiveRoot} note. The cards mark them {one}, {four} and {five}.</p>
          <p>Read a card from left to right:</p>
          <ol className="list-decimal space-y-1 pl-5">
            <li>The Roots box shows only the notes the three chords are built on. Press it to hear them in the order {one} {four} {five} {one}.</li>
            <li>The next three boxes are the {chordName}, {fourName} and {fiveName} chords. Each dot is a note, coloured by its job in the chord, and the root has a ring around it.</li>
            <li>In the {four} and {five} boxes, a dashed circle shows where a finger was in {chordName}, and the dotted line shows where it moves. A note with no dashed circle stays where it was.</li>
            <li>The faint circles marked {one}, {four} and {five} are the three roots again, so you can see where each chord&apos;s home note sits under your hand.</li>
          </ol>
          <p>Press a box to hear the chord. Tap a note to hear it alone, and point at a note to see the same note in the other boxes.</p>
        </div>
        <CardLegend q={q} one={one} four={four} five={five} />
        <div className="flex flex-col gap-5">
          {data.map(({ g, inv }) => (
            <div key={g.id}>
              <GroupHeading g={g} />
              <div className="grid gap-3">
                {inv.flatMap(({ inv: iv, list }) => list.map((base, i) => ({ iv, base, i, like: chordShapesOf(base) })))
                  .filter((e) => e.like.length)
                  .sort((a, b) => a.base.lowestFret - b.base.lowestFret)
                  .map(({ iv, base, i, like }) => {
                  const row = [{ roman: "I" as const, rootPc: tonicPc, v: base }, ...nearbyFourthFifth(base, tonicPc)];
                  const card = `${g.id}${iv.id}${i}`;
                  const win = fretWindow(row.map((r) => r.v));
                  const roots: CardRoot[] = row.map((r) => {
                    const gi = r.v.tones.indexOf(0);
                    return { numeral: numeral(r.roman), name: TONICS.find((t) => t.pc === r.rootPc)!.name, pc: r.rootPc, si: r.v.group.strings[gi], fret: r.v.frets[gi], midi: r.v.midi[gi] };
                  });
                  return (
                    <div key={card} className="rounded-xl border border-slate-800 bg-slate-950/40 p-2">
                      <div className="mb-1 flex items-center justify-between gap-2 text-xs text-slate-400">
                        <b className="text-slate-200">{like.join(" / ")} shape</b>
                        <button type="button" onClick={() => (running === card ? stopRow() : playRow(row.map((r) => r.v), card))} className={`rounded-md border px-2 py-0.5 hover:text-slate-100 ${running === card ? "border-sky-400 bg-sky-500/15 text-sky-100" : "border-slate-700 bg-slate-900 text-slate-300"}`}>{running === card ? "Stop" : `Play ${one} ${four} ${five} ${one}`}</button>
                      </div>
                      <div className="mx-auto grid max-w-5xl grid-cols-4 gap-4">
                        <div>
                          <div className="mb-1 flex justify-center"><RootsChip roots={roots} keyName={`${tonic.name} ${quality === "min" ? "minor" : "major"}`} /></div>
                          <RootsBox g={g} roots={roots} win={win} hoverPc={hover?.card === card ? hover.pc : null} onHover={(pc) => setHover(pc == null ? null : { card, pc })} />
                        </div>
                        {row.map((r) => {
                          const id = `ess${card}${r.roman}`;
                          return (
                            <div key={r.roman}>
                              <div className="mb-1 flex justify-center"><NumeralChip roman={r.roman} from={r.roman === "I" ? undefined : base} home={one} numeral={numeral(r.roman)} keyName={`${tonic.name} ${quality === "min" ? "minor" : "major"}`} rootPc={r.rootPc} v={r.v} /></div>
                              <TriadBox v={r.v} rootPc={r.rootPc} win={win} caption={INVERSIONS[r.v.inversion].short} from={r.roman === "I" ? undefined : { ...base, rootPc: tonicPc, name: chordName }} wide roots={roots} active={playing === id} onPlay={() => play(r.v, id)}
                                hoverPc={hover?.card === card ? hover.pc : null} onHover={(pc) => setHover(pc == null ? null : { card, pc })} />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="metal-panel rounded-2xl border border-slate-800 bg-slate-900/40 p-4">
        <h3 className="mb-1 flex items-center gap-1 text-sm font-medium text-slate-100">
          Every {chordName} triad, by string group
          <Info label="All shapes, by string group">
            Every closed {chordName} shape on each chosen string group. They are sorted by which note of the chord is on the lowest string: the root (root position), then the 3rd (1st inversion), then the 5th (2nd inversion). Press a box to hear it.
          </Info>
        </h3>
        <p className="mb-3 text-xs text-slate-400">Every box here is the {chordName} triad. The shapes differ only in which of its notes is lowest: {toneNames[0]} (the root), {toneNames[1]} (the 3rd) or {toneNames[2]} (the 5th).</p>
        <div className="flex flex-col gap-5">
          {data.map(({ g, inv }, gi) => (
            <div key={g.id} data-tour={gi === 0 ? "triads-group" : undefined}>
              <GroupHeading g={g} />
              <div className="grid gap-5 2xl:grid-cols-3">
                {inv.map(({ inv: iv, list }) => (
                  <div key={iv.id}>
                    <div className="mb-1 flex items-baseline gap-2 text-xs">
                      <b className="text-slate-200">{iv.label}</b>
                      <span className="text-slate-500">{toneNames[iv.id]} lowest</span>
                    </div>
                    <div className="grid max-w-5xl grid-cols-2 gap-3 sm:grid-cols-4 2xl:grid-cols-2">
                      {list.length === 0 && <p className="col-span-2 text-xs text-slate-500">No closed shape fits within 4 frets.</p>}
                      {list.map((v, i) => <TriadBox key={i} v={v} rootPc={tonicPc} caption={`${chordName} · ${v.lowestFret === 0 ? "open" : `fret ${v.lowestFret}`}`} active={playing === `${g.id}${iv.id}${i}`} onPlay={() => play(v, `${g.id}${iv.id}${i}`)} />)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </SettingsPanel>
  );
}
