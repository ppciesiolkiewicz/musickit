"use client";

import { useState } from "react";
import type { Shape } from "@/lib/chordKit/shapes";
import { toneColourIndex, toneLabel } from "@/features/theory/labels";
import type { KeyContext } from "@/features/theory/theory";
import { useChordDots, useChordLabels } from "@/features/theory/useLabelSystem";
import { InfoTip } from "@/components/ui";
import Icon from "@/components/Icon";
import { diagramLowFret, intervalLabel, OPEN_NOTE, OPEN_PITCH, ROOT_INDEX, shapeFingers } from "@/lib/chordKit/shapeTools";
import { rolePart } from "@/lib/chordKit/notePart";
import { boxRowFactor } from "./Fretboard";
import NoteTags from "./NoteTags";
import { useHeardNote } from "./heardNote";
import { swatchForIndex } from "./palette";

/** the ring on a note the microphone hears, the same blue as a playing note on the neck */
const HEARD = "#38bdf8";

interface Props {
  shape: Shape;
  /** fret where the root note sits */
  rootFret: number;
  /** called when the diagram is clicked (e.g. to strum it) */
  onPlay?: () => void;
  active?: boolean;
  /** the key the chord is played in, so degrees and intervals count from its tonic */
  ctx?: KeyContext;
  /** how to spell the root ("A♭"), when the caller knows it */
  rootName?: string;
  /** the chord's name, for the one-line text a screen reader (and a search engine) reads in place of the box: "Fmaj7: x-x-3-2-1-0" */
  name?: string;
  /** the row of note tags under the box (default on): off where the caller lists the notes itself */
  tags?: boolean;
  /** "shared": on a phone the box leaves out its Fingers/Intervals and Chord/Key switches, for a grid of boxes with one `ChordBoxSwitches` over it */
  switches?: "box" | "shared";
}

/** What the dots say (when a box has a fingering) and, in a key, what intervals count from: one setting for every chord box in the app. */
export function ChordBoxSwitches({ fingers, inKey, className = "" }: { fingers: boolean; inKey: boolean; className?: string }) {
  const [mode, setMode] = useChordLabels();
  const [dots, setDots] = useChordDots();
  const seg = (on: boolean) => `px-1.5 py-0.5 pointer-coarse:px-2 transition ${on ? "bg-slate-700 text-slate-100" : "text-slate-400 hover:text-slate-200"}`;
  const group = "flex h-6 overflow-hidden rounded-md border border-slate-700 text-[10px] pointer-coarse:h-9 pointer-coarse:text-[11px]";
  return (
    <span className={`flex flex-wrap items-center justify-center gap-1.5 ${className}`}>
      {fingers && (
        <span role="group" aria-label="Write on the dots" className={group}>
          <button type="button" aria-pressed={dots === "finger"} onClick={() => setDots("finger")} className={seg(dots === "finger")}>Fingers</button>
          <button type="button" aria-pressed={dots === "interval"} onClick={() => setDots("interval")} className={seg(dots === "interval")}>Intervals</button>
        </span>
      )}
      {inKey && (
        <>
          <span role="group" aria-label="Count intervals from" className={group}>
            <button type="button" aria-pressed={mode === "chord"} onClick={() => setMode("chord")} className={seg(mode === "chord")}>Chord</button>
            <button type="button" aria-pressed={mode === "key"} onClick={() => setMode("key")} className={seg(mode === "key")}>Key</button>
          </span>
          <InfoTip label="What do Chord and Key mean?">
            <p><b>Chord</b> counts each note from the chord&apos;s own root: R, b3, p5, b7. It shows what the chord is made of.</p>
            <p><b>Key</b> counts from the key&apos;s first note instead, so you see where the chord sits in the scale: the V chord in C reads p5, 7, 2, p4.</p>
            <p>One switch for every chord box in the app.</p>
          </InfoTip>
        </>
      )}
    </span>
  );
}

/**
 * The one chord box: six strings, frets, and one dot per sounding string labelled with the finger that frets it (when
 * the shape has a fingering) or its interval, coloured by interval either way; a finger held across strings is drawn
 * as a barre. A dot under the pointer shows its note name instead. Clicking it or its play button strums it; the
 * switches under it are shared by every chord box.
 */
export default function ChordDiagram({ shape, rootFret, onPlay, active, ctx, rootName, name, tags = true, switches = "box" }: Props) {
  const [mode] = useChordLabels();
  const [dots] = useChordDots();
  // the note the microphone hears, ringed on every string that plays it
  const heard = useHeardNote();
  // the string whose dot is under the pointer: its dot shows the note name
  const [hover, setHover] = useState<number | null>(null);
  // the lit note tag under the box: its dots are ringed
  const [tagAt, setTagAt] = useState<number | null>(null);
  // chord boxes always show intervals; without a key there is only the chord root to count from
  const system = "interval";
  const from = mode === "key" && ctx ? "scale" : "chord";
  const ss = 18, fsz = 24, left = 36, top = 26;
  const ri = ROOT_INDEX[shape.rs];
  const rootPc = (OPEN_NOTE[ri] + rootFret) % 12;
  const abs = shape.f.map((v) => (v === null ? null : rootFret + v));
  const fingers = shapeFingers(shape, rootFret);
  const byFinger = dots === "finger" && fingers !== null;
  // open strings (fret 0) sit above the nut, so only fretted notes set the size of the box
  const fretted = abs.filter((v): v is number => v !== null && v > 0);
  // any open string pins the box to the nut, so open chords never read as a shape up the neck
  const lo = diagramLowFret(abs);
  const hi = fretted.length ? Math.max(...fretted) : 1;
  const rows = Math.max(4, hi - lo + 1);
  const w = left + 5 * ss + 18;
  // frets get closer together down the diagram, like the real neck, starting tall wherever the box sits
  const rowH = (i: number) => (fsz * boxRowFactor(i)) / 1.2;
  const edge = (i: number) => Array.from({ length: i }, (_, k) => rowH(k)).reduce((a, b) => a + b, 0);
  const h = top + edge(rows) + 10;
  const grid = "var(--color-slate-500)";
  const fretY = (a: number) => top + edge(a - lo) + rowH(a - lo) / 2;
  // one finger on two or more strings at the same fret is a barre: a bar under the dots, string to string
  const barres = fingers === null ? [] : [...new Set(fingers.filter((g): g is number => !!g))].flatMap((g) => {
    const on = abs.flatMap((a, i) => (fingers[i] === g && a !== null && a > 0 ? [{ i, a }] : []));
    if (on.length < 2 || on.some((o) => o.a !== on[0].a)) return [];
    return [{ g, a: on[0].a, from: on[0].i, to: on[on.length - 1].i }];
  });

  // one tag per note the chord sounds, lowest interval first, written as its dot is
  const toneOf = (i: number) => {
    const semi = (((OPEN_PITCH[i] + (shape.f[i] as number) - OPEN_PITCH[ri]) % 12) + 12) % 12;
    return { rootPc, rootName, semi, role: intervalLabel(shape, semi), ctx };
  };
  const semisPlayed = [...new Set(abs.flatMap((a, i) => (a === null ? [] : [toneOf(i).semi])))].sort((a, b) => a - b);
  const rootLabel = toneLabel("note", { rootPc, rootName, semi: 0, role: "R", ctx }, "chord");
  const parts = semisPlayed.map((semi) => {
    const tone = { rootPc, rootName, semi, role: intervalLabel(shape, semi), ctx };
    const note = toneLabel("note", tone, from);
    const pc = (rootPc + semi) % 12;
    const inKey = ctx ? ctx.steps.findIndex((st) => (ctx.tonic.pc + st) % 12 === pc) : -1;
    const p = rolePart(note, tone.role, semi, { root: rootLabel, chord: name, degree: inKey >= 0 ? inKey + 1 : undefined });
    return { ...p, label: toneLabel(system, tone, from) };
  });
  const litSemi = tagAt !== null ? semisPlayed[tagAt] : null;

  const svg = (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" aria-hidden>
      {Array.from({ length: rows + 1 }, (_, i) => (
        <line key={`f${i}`} x1={left} x2={left + 5 * ss} y1={top + edge(i)} y2={top + edge(i)} stroke={grid} strokeWidth={i === 0 && lo === 1 ? 3 : 1} />
      ))}
      {Array.from({ length: 6 }, (_, i) => (
        <line key={`s${i}`} x1={left + i * ss} x2={left + i * ss} y1={top} y2={top + edge(rows)} stroke={grid} strokeWidth={1 + (5 - i) * 0.12} />
      ))}
      {lo > 1 && (
        <text x={left - 10} y={top + rowH(0) / 2} textAnchor="end" dominantBaseline="central" fontSize={11} fill="var(--color-slate-400)">
          {lo}fr
        </text>
      )}
      {barres.map((b) => (
        <rect key={`b${b.g}`} x={left + b.from * ss - 9} y={fretY(b.a) - 9} width={(b.to - b.from) * ss + 18} height={18} rx={9} fill="var(--color-slate-700)" stroke={grid} strokeWidth={1} />
      ))}
      {abs.map((a, i) => {
        const x = left + i * ss;
        if (a === null)
          return (
            <text key={i} x={x} y={top - 10} textAnchor="middle" dominantBaseline="central" fontSize={12} fill={grid}>
              ×
            </text>
          );
        const tone = toneOf(i);
        const semi = tone.semi;
        const finger = fingers?.[i];
        const label = hover === i ? toneLabel("note", tone, from) : byFinger ? (finger ? String(finger) : "") : toneLabel(system, tone, from);
        const point = {
          onPointerEnter: () => { setHover(i); setTagAt(semisPlayed.indexOf(semi)); },
          onPointerLeave: () => { setHover((h) => (h === i ? null : h)); setTagAt(null); },
        };
        const sw = swatchForIndex(toneColourIndex(tone, from));
        const y = a === 0 ? top - 12 : fretY(a);
        const lit = heard === (OPEN_NOTE[i] + a) % 12;
        const tagged = litSemi === semi;
        // open strings: a small ring above the nut, like the usual "o", so they never crowd each other
        if (a === 0)
          return (
            <g key={i} {...point}>
              <circle cx={x} cy={y} r={7} fill="var(--color-slate-950)" stroke={lit ? HEARD : tagged ? "var(--color-slate-50)" : sw.fill} strokeWidth={lit || tagged ? 3 : 1.6} />
              <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fill={sw.fill} fontSize={label.length > 2 ? 6 : 7.5} fontWeight={700}>
                {label}
              </text>
            </g>
          );
        return (
          <g key={i} {...point}>
            <circle cx={x} cy={y} r={lit || tagged ? 10.5 : 9} fill={sw.fill} stroke={lit ? HEARD : tagged ? "var(--color-slate-50)" : sw.line} strokeWidth={lit || tagged ? 3 : 1.2} />
            <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fill={sw.text} fontSize={label.length > 2 ? 8 : 10} fontWeight={600}>
              {label}
            </text>
          </g>
        );
      })}
    </svg>
  );

  // the box's dots and switches are many short labels: kept out of search snippets, the frets said once in words instead
  const said = `${name ?? "Chord box"}: ${abs.map((v) => (v === null ? "x" : v)).join("-")}`;
  return (
    <div className="flex flex-col items-center gap-1">
      <span className="sr-only">{said}</span>
      <div data-nosnippet className="contents">
      {onPlay ? (
        <button
          type="button"
          onClick={onPlay}
          title="Press to hear it"
          aria-label={`Play ${name ?? "this chord"}`}
          className={`cursor-pointer block w-full rounded-lg p-2 max-sm:px-0 transition hover:bg-slate-800/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 ${active ? "bg-slate-800/80 ring-1 ring-sky-400" : ""}`}
        >
          {svg}
        </button>
      ) : svg}
      {tags && <NoteTags parts={parts} at={tagAt} onAt={setTagAt} />}
      {(onPlay || ctx || fingers) && (
        <div className="mt-0.5 flex flex-wrap items-center justify-center gap-1.5">
          {onPlay && (
            <button
              type="button"
              onClick={onPlay}
              aria-label="Play this chord"
              className={`cursor-pointer inline-flex h-6 pointer-coarse:h-9 pointer-coarse:px-3.5 shrink-0 items-center gap-1 rounded-full border pl-2 pr-2.5 text-[11px] font-medium transition ${active ? "border-emerald-400 bg-emerald-500/30 text-emerald-50" : "border-emerald-500/70 bg-emerald-500/10 text-emerald-100 hover:bg-emerald-500/25"}`}
            >
              <Icon name="play" size={10} fill />
              Play
            </button>
          )}
          {(fingers || ctx) && <ChordBoxSwitches fingers={!!fingers} inKey={!!ctx} className={switches === "shared" ? "max-sm:hidden" : ""} />}
        </div>
      )}
      </div>
    </div>
  );
}
