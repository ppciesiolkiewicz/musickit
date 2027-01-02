"use client";

import { FretboardBase, fretGeometry } from "./Fretboard";
import NeckScroll, { type NeckSpan } from "./NeckScroll";
import usePhone from "@/components/usePhone";
import { createContext, useContext, type ReactNode } from "react";
import { VerticalBoard, vGeometry } from "./VerticalFretboard";
import { hoverLabel, noteLabel, type LabelSystem } from "@/features/theory/labels";
import { SCALE_NECK_FRETS, type ScaleCell, type ScalePosition } from "@/lib/chordKit/scalePositions";
import { useHeardNote } from "./heardNote";
import { NoteDot as Dot } from "./NoteDot";

export const cellKey = (c: { string: number; fret: number }) => `${c.string}-${c.fret}`;


interface NeckProps {
  cells: ScaleCell[];
  /** filled dots; the other scale notes are drawn as rings, or hidden when `rings` is off */
  big: (c: ScaleCell) => boolean;
  /** off also hides every note outside the focused position */
  rings?: boolean;
  /** outline this position on the neck, or several (each gets its own outline) */
  focus?: ScalePosition | readonly ScalePosition[] | null;
  /** fade the notes outside the focused position (off shows every note at full strength) */
  fadeOutside?: boolean;
  active: string | null;
  /** match `active` against "s-f" (exact place), "d<degree>" (every place that degree falls) or "pc<pitch class>" (every place that note falls) */
  labelSystem: LabelSystem;
  onNote: (c: ScaleCell) => void;
  compact?: boolean;
  title: string;
  /** each note's state: hidden ones are not drawn, muted ones dimmed, highlighted ones ringed */
  states?: (c: ScaleCell) => DotState;
  /** places (`cellKey`) sounding now, lit like `active` */
  sounding?: ReadonlySet<string>;
  /** the finger that frets a note (1 index ... 4 pinky), shown in a badge; undefined draws none */
  fingers?: (c: ScaleCell) => number | undefined;
  /** groups of notes to frame, each numbered under its frame from 1 (a scale-neck's `islands`) */
  groups?: readonly (readonly ScaleCell[])[];
  /** places (`cellKey`) ringed in rose (`NoteDot` accent): a scale-neck's roots */
  circled?: ReadonlySet<string>;
  /** the last fret drawn, for a neck that only needs its low end (a scale-neck's islands); default the whole neck */
  to?: number;
}

const PageFrets = createContext<number | null>(null);

/** Every `ScaleNeck` inside ends by this fret (unless its own `to` is lower): a page that keeps to the low end of the neck (an article). */
export function NeckFrets({ to, children }: { to: number; children: ReactNode }) {
  return <PageFrets.Provider value={to}>{children}</PageFrets.Provider>;
}

const isActive = (active: string | null, c: ScaleCell) => active !== null && (active === cellKey(c) || active === `d${c.degree}` || active === `pc${c.pc}`);

/** a note lights up when it is playing, and wherever the note the microphone hears falls (`HeardNote`) */
function useLit(active: string | null): (c: ScaleCell) => boolean {
  const heard = useHeardNote();
  return (c) => isActive(active, c) || heard === c.pc;
}

/** The whole neck, frets 0-17 (0-12 when compact, or up to `to` or the page's `NeckFrets`), with every note of the scale. Tap a note to hear it. */
export function ScaleNeck({ cells, big, rings = true, focus = null, fadeOutside = true, active, labelSystem, onNote, compact = false, title, states, sounding, fingers, groups = [], circled, to: last }: NeckProps) {
  const heard = useLit(active);
  const lit = (c: ScaleCell) => heard(c) || !!sounding?.has(cellKey(c));
  const page = useContext(PageFrets);
  const to = Math.min(last ?? (compact ? 12 : SCALE_NECK_FRETS), page ?? Infinity);
  // a phone gets narrower frets, and a neck past the 7th fret keeps a size its labels can be read at and scrolls sideways
  const phone = usePhone();
  const g = phone ? fretGeometry(0, to, 28, 26, 36) : compact ? fretGeometry(0, to, 34, 22, 36) : fretGeometry(0, to, 54, 36, 42);
  const r = phone ? 11 : compact ? 8.5 : 14;
  const min = phone && to > 7 ? Math.round(g.W * 1.2) : undefined;
  const focusList: readonly ScalePosition[] = !focus ? [] : "notes" in focus ? [focus] : focus;
  const focused = focusList.length > 0;
  const inFocus = new Set(focusList.flatMap((p) => p.notes.map(cellKey)));
  const shown = cells.filter((c) => c.fret <= to && (!states || states(c) !== "hidden") && (rings || (big(c) && (!focused || inFocus.has(cellKey(c))))));
  // rings under the dots, the playing note last so its outline is on top
  shown.sort((a, b) => Number(big(a)) - Number(big(b)) || Number(lit(a)) - Number(lit(b)));
  // the stretch of the neck the scrolled box opens on: the focused position, or the frets with filled dots; and the place sounding now
  const spanOf = (list: readonly ScaleCell[]): NeckSpan => {
    if (!list.length) return null;
    const frets = list.map((c) => c.fret);
    return [(g.fx(Math.min(...frets)) - r - 6) / g.W, (g.fx(Math.max(...frets)) + r + 6) / g.W];
  };
  const home = spanOf(focused ? focusList.flatMap((p) => p.notes) : shown.filter(big));
  const follow = spanOf(shown.filter((c) => active === cellKey(c) || sounding?.has(cellKey(c))));
  const frames = groups.filter((cells) => cells.length).map((cells) => {
    const frets = cells.map((c) => c.fret), strings = cells.map((c) => c.string);
    const x = g.fx(Math.min(...frets)) - r - 4, y = g.sy(Math.max(...strings)) - r - 4;
    return { x, y, w: g.fx(Math.max(...frets)) - g.fx(Math.min(...frets)) + 2 * r + 8, h: g.sy(Math.min(...strings)) - g.sy(Math.max(...strings)) + 2 * r + 8, low: Math.min(...strings) === 0 };
  });
  return (
    // every dot is a short label (a note, an interval): kept out of search snippets, the neck is named by its aria-label
    <div className="min-w-0" data-nosnippet>
      <NeckScroll min={min} strings={{ W: g.W, H: g.H, y: g.sy }} home={home} follow={follow}>
      <svg viewBox={`0 0 ${g.W} ${g.H}`} width="100%" role="img" aria-label={title}>
        <FretboardBase g={g} markerSize={compact || phone ? 4 : 6} numbersTop />
        {focusList.map((p, i) => {
          const frets = p.notes.map((c) => c.fret);
          if (!frets.length) return null;
          return (
            <rect
              key={i}
              x={g.fx(Math.min(...frets)) - r - 5} y={g.sy(5) - r - 5}
              width={g.fx(Math.max(...frets)) - g.fx(Math.min(...frets)) + 2 * r + 10} height={g.sy(0) - g.sy(5) + 2 * r + 10}
              rx={r} fill="rgb(56 189 248 / 0.08)" stroke="rgb(56 189 248 / 0.7)" strokeWidth={2}
            />
          );
        })}
        {frames.map(({ x, y, w, h }, i) => (
          <rect key={`group-${i}`} x={x} y={y} width={w} height={h} rx={r} fill="var(--color-amber-300)" fillOpacity={0.1} stroke="var(--color-amber-300)" strokeWidth={2.5} pointerEvents="none" />
        ))}
        {shown.map((c) => (
          <Dot
            key={cellKey(c)} c={c} x={g.fx(c.fret)} y={g.sy(c.string)} r={r} ring={!big(c)}
            label={noteLabel(labelSystem, { name: c.name, semi: c.semi, degreeText: c.degreeText })}
            hover={hoverLabel(labelSystem, { name: c.name, semi: c.semi, degreeText: c.degreeText })}
            active={lit(c)} dim={(focused && fadeOutside && !inFocus.has(cellKey(c))) || states?.(c) === "muted"} accent={circled?.has(cellKey(c)) ? "var(--color-rose-500)" : states?.(c) === "highlighted"} finger={fingers?.(c)} onNote={onNote}
          />
        ))}
        {/* each frame's number on its lower left corner, clear of its dots, or the upper left when the frame holds the low E (the fret numbers are under it) */}
        {frames.map(({ x, y, h, low }, i) => {
          const badge = r * 0.72, cy = low ? y : y + h;
          return (
            <g key={`group-n-${i}`} pointerEvents="none">
              <circle cx={x} cy={cy} r={badge} fill="var(--color-amber-300)" stroke="var(--color-slate-950)" strokeWidth={1.5} />
              <text x={x} y={cy + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={badge * 1.25} fontWeight={700} fill="var(--color-slate-950)">{i + 1}</text>
            </g>
          );
        })}
      </svg>
      </NeckScroll>
    </div>
  );
}

/** One position as a vertical box: its notes as dots, and (optionally) the other scale notes inside its frets as rings. */
/** How a note is drawn (see `noteState` in src/features/exercises/cues/visibility.ts). */
export type DotState = "hidden" | "muted" | "normal" | "highlighted";

export function PositionBox({ position, cells, rings, active, labelSystem, onNote, highlight, states, seam, fingers, horizontal = false }: {
  position: ScalePosition; cells: ScaleCell[]; rings: boolean; active: string | null; labelSystem: LabelSystem; onNote: (c: ScaleCell) => void;
  /** pitch classes to stand out: every other note is dimmed (none: all notes alike) */
  highlight?: ReadonlySet<number>;
  /** each note's state, by pitch class (and the place, for a state that differs between two places of one note); replaces `highlight` when given: hidden notes are not drawn, muted ones dimmed, highlighted ones ringed */
  states?: (pc: number, c: ScaleCell) => DotState;
  /** places (`cellKey`) circled with a dashed ring: where two boxes join */
  seam?: ReadonlySet<string>;
  /** the finger that frets a note (1 index ... 4 pinky), shown in a badge; undefined draws none */
  fingers?: (c: ScaleCell) => number | undefined;
  /** draw the box lying down, low E at the bottom, like the whole neck (default: standing up, nut at the top) */
  horizontal?: boolean;
}) {
  const lit = useLit(active);
  // a box at the first fret also shows the open strings
  const from = position.from <= 1 ? 0 : position.from;
  const v = vGeometry(from, position.to, 38, 40, 34);
  const h = fretGeometry(from, position.to, 54, 36, 22);
  const W = horizontal ? h.W : v.W, H = horizontal ? h.H : v.H;
  const x = (c: ScaleCell) => (horizontal ? h.fx(c.fret) : v.sx(c.string));
  const y = (c: ScaleCell) => (horizontal ? h.sy(c.string) : v.fy(c.fret));
  const mine = new Set(position.notes.map(cellKey));
  const extra = rings ? cells.filter((c) => c.fret >= from && c.fret <= position.to && !mine.has(cellKey(c))) : [];
  const label = (c: ScaleCell) => noteLabel(labelSystem, { name: c.name, semi: c.semi, degreeText: c.degreeText });
  const hover = (c: ScaleCell) => hoverLabel(labelSystem, { name: c.name, semi: c.semi, degreeText: c.degreeText });
  const drawn = (c: ScaleCell) => !states || states(c.pc, c) !== "hidden";
  const dim = (c: ScaleCell) => (states ? states(c.pc, c) === "muted" : !!highlight && !highlight.has(c.pc));
  const accent = (c: ScaleCell) => !!states && states(c.pc, c) === "highlighted";
  // lying down, the box is drawn at its own size (dots the same size however many frets it spans), shrinking on a narrow
  // screen only to 60%; past that it scrolls sideways
  const svg = (
    <svg viewBox={`0 0 ${W} ${H}`} style={horizontal ? { width: "100%", maxWidth: W, minWidth: W * 0.6, height: "auto" } : { width: "100%", maxWidth: 260, height: "auto" }} className="mx-auto" role="img" aria-label={`Position ${position.number}, frets ${position.from} to ${position.to}`}>
      {horizontal ? <FretboardBase g={h} /> : <VerticalBoard g={v} numbersRight />}
      {extra.filter(drawn).map((c) => <Dot key={cellKey(c)} c={c} x={x(c)} y={y(c)} r={14} ring label={label(c)} hover={hover(c)} active={lit(c)} dim={dim(c)} accent={accent(c)} onNote={onNote} />)}
      {position.notes.filter(drawn).map((c) => <Dot key={cellKey(c)} c={c} x={x(c)} y={y(c)} r={14} ring={false} label={label(c)} hover={hover(c)} active={lit(c)} dim={dim(c)} accent={accent(c)} finger={fingers?.(c)} onNote={onNote} />)}
      {seam && position.notes.filter((c) => seam.has(cellKey(c))).map((c) => <circle key={`seam-${cellKey(c)}`} cx={x(c)} cy={y(c)} r={19} fill="none" stroke="var(--color-amber-300)" strokeWidth={2} strokeDasharray="4 3" pointerEvents="none" />)}
    </svg>
  );
  // the dots' labels kept out of search snippets, as on the whole neck
  return horizontal ? <div className="overflow-x-auto" data-nosnippet>{svg}</div> : <div data-nosnippet className="contents">{svg}</div>;
}
