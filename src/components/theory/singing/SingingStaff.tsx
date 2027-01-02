"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type PointerEvent, type RefObject } from "react";
import { place, signatureGlyphs, type Clef } from "@/features/theory/piano/staff";
import ClefGlyph from "./ClefGlyph";
import { degreeColour } from "@/features/theory/scales";
import { IN_TUNE_CENTS, fitOf, locate, type Fit, type Ladder } from "@/features/theory/singing";
import { labelSemi, noteLabel, type LabelSystem } from "@/features/theory/labels";
import { useLabelSystem } from "@/features/theory/useLabelSystem";

/**
 * One five-line staff with every note of the ladder on it, low to high, and a dot for the voice: it rides up and down
 * with the pitch and along between the two scale notes it sits between, leaving a short fading tail. When all the notes
 * fit the width the staff stays still; when they don't (a phone) the staff slides so the dot (or, in silence, the note
 * being played) stays in view, and a finger drags it along. `pitch` holds the sung note as fractional MIDI, or null in silence; it is read every
 * animation frame. Every note is a button (`onNote`); `played` is the ladder index of the note sounding, lit in sky.
 * Under each note its name and, unless the label setting is note names, its label in that setting (Do Re Mi, 1 2 3…),
 * counted from the ladder's root. A ladder may repeat a note (a line of cues); `marks` puts text (a chord name) above
 * a note. A note has three looks: highlighted (`highlight`: ringed, bold labels), plain, and muted (`muted`: faint);
 * `hidden` leaves a note's slot empty (a note still to be found by ear), or with `question` a tappable "?" and those lines under it.
 * `unnamed` keeps a note where it sits and writes "?" under it in place of its name and label (a note to name by reading it).
 */

const HALF = 5; // px per staff step
const MIN_SLOT = 28; // px between notes before the staff has to scroll: an octave under three flats still fits a phone
const MAX_SLOT = 64;
const LABELS_H = 36;
const MARKS_H = 16;
const TAIL_MS = 380;
/** with no pitch for this long the dot fades out, and the next note starts it afresh rather than sliding over */
const SILENCE_MS = 220;

const ink = {
  line: "var(--color-slate-500)",
  glyph: "var(--color-slate-300)",
  name: "var(--color-slate-200)",
  degree: "var(--color-slate-400)",
};
const PLAYED = "var(--color-sky-300)";
const DOT: Record<Fit, string> = { in: "var(--color-emerald-400)", out: "var(--color-rose-400)", between: "var(--color-amber-300)" };

interface Point { x: number; step: number; t: number }
interface View { dot: Point | null; cam: number; tail: Point[]; lastHeard: number; now: number; fit: Fit; nearest: number; held: number }
const STILL: View = { dot: null, cam: 0, tail: [], lastHeard: -Infinity, now: 0, fit: "between", nearest: -1, held: 0 };
/** the ring round a "?" that fills as the voice holds the note */
const HOLD_R = 15;

export default function SingingStaff({ ladder, clef, pitch, played, onNote, cents = IN_TUNE_CENTS, highlight, marks, muted, hidden, question, greens, unnamed, labels, hold }: {
  ladder: Ladder;
  clef: Clef;
  pitch: RefObject<number | null>;
  played: number | null;
  onNote: (i: number) => void;
  /** within this many cents counts as on the note */
  cents?: number;
  /** pitch classes to stand out: ringed, with bold labels; the other notes stay plain (dim them with `muted`) */
  highlight?: ReadonlySet<number>;
  /** text above the note at each index (a chord name where it changes) */
  marks?: (string | undefined)[];
  /** fades the note at this index (wins over `highlight`) */
  muted?: (i: number) => boolean;
  /** leaves out the note at this index: its slot stays, empty and silent */
  hidden?: (i: number) => boolean;
  /** for a hidden note: a "?" in its slot, mid-staff so it doesn't give the note away, with these lines under it */
  question?: (i: number) => string[] | undefined;
  /** this note turns green at once while the voice is on it, and fades back when it leaves */
  greens?: (i: number) => boolean;
  /** the note at this index is drawn where it sits with "?" under it, its name and label left out: a note to read */
  unnamed?: (i: number) => boolean;
  /** labels the notes in this system instead of the user's setting */
  labels?: LabelSystem;
  /** how long the voice has held the note at `at`, 0 to 1, read every frame: a ring filling round its "?" */
  hold?: { at: number; ref: RefObject<number> };
}) {
  const [setting] = useLabelSystem();
  const system = labels ?? setting;
  const id = useId().replace(/[^\w-]/g, "");
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const notes = ladder.notes;
  const placed = notes.map((n) => place(n.spelled, ladder.signature, clef));
  const steps = placed.map((p) => p.step);
  const midis = notes.map((n) => n.midi);
  const top = Math.max(8, ...steps) + 3;
  const bottom = Math.min(0, ...steps) - 3;
  const above = marks?.some(Boolean) ? MARKS_H : 0;
  const yOf = (step: number) => 6 + above + (top - step) * HALF;
  const labelsY = yOf(bottom) + 8;
  const H = labelsY + LABELS_H;

  const sig = signatureGlyphs(ladder.signature, clef);
  const x0 = 50 + sig.length * 9 + 22;
  const room = width - x0 - 18;
  const fits = room / (notes.length - 1) >= MIN_SLOT;
  const slot = fits ? Math.min(MAX_SLOT, room / (notes.length - 1)) : MIN_SLOT;
  const span = (notes.length - 1) * slot;
  const maxCam = Math.max(0, span - room);

  // the moving parts live in a ref, and a copy of them is drawn once a frame
  const anim = useRef<View>({ ...STILL });
  const holdRef = useRef(hold?.ref);
  useEffect(() => {
    holdRef.current = hold?.ref;
  }, [hold?.ref]);
  const playedRef = useRef(played);
  useEffect(() => {
    playedRef.current = played;
  }, [played]);
  const [a, setView] = useState<View>(STILL);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const a = anim.current;
      const now = performance.now();
      a.now = now;
      a.held = holdRef.current?.current ?? 0;
      const m = pitch.current;
      if (m !== null) {
        const at = locate(midis, steps, m);
        const fresh = !a.dot || now - a.lastHeard > SILENCE_MS;
        a.dot = fresh ? { x: at.x, step: at.step, t: now } : { x: a.dot!.x + (at.x - a.dot!.x) * 0.35, step: a.dot!.step + (at.step - a.dot!.step) * 0.35, t: now };
        if (fresh) a.tail = [];
        a.tail.push(a.dot);
        a.lastHeard = now;
        a.fit = fitOf(m, ladder.pcs, cents);
        a.nearest = Math.abs(at.cents) <= cents ? at.nearest : -1;
      } else if (now - a.lastHeard > SILENCE_MS) a.nearest = -1;
      a.tail = a.tail.filter((p) => now - p.t < TAIL_MS);
      const follow = a.dot ? a.dot.x : playedRef.current;
      if (follow !== null && maxCam > 0) {
        const want = Math.max(0, Math.min(maxCam, follow * slot - room / 2));
        a.cam += (want - a.cam) * 0.08;
      } else if (maxCam === 0) a.cam = 0;
      else a.cam = Math.min(a.cam, maxCam);
      setView({ ...a, tail: [...a.tail] });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // the geometry is rebuilt from the ladder and the width; the loop restarts with it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ladder, clef, slot, maxCam, room, cents]);

  // a new scale or range starts with the root at the left
  useEffect(() => {
    anim.current.cam = 0;
    anim.current.dot = null;
    anim.current.tail = [];
  }, [ladder, clef]);

  const now = a.now;
  const sx = (x: number) => x0 + x * slot - a.cam;
  const showDot = a.dot && now - a.lastHeard <= SILENCE_MS + 400;
  const dotOpacity = a.dot ? Math.max(0, Math.min(1, 1 - (now - a.lastHeard - SILENCE_MS) / 400)) : 0;
  const colour = DOT[a.fit];
  // its own id: another staff on the page with the same one would be cut to this one's height
  const clip = `sing-clip-${id}`;
  /** drags the staff along while it is wider than its box */
  const drag = (e: PointerEvent) => {
    if (maxCam > 0 && e.buttons) anim.current.cam = Math.max(0, Math.min(maxCam, anim.current.cam - e.movementX));
  };

  return (
    <div ref={wrap} className={`w-full ${maxCam > 0 ? "touch-pan-y" : ""}`} onPointerMove={drag}>
      {width > 0 && (
        <svg viewBox={`0 0 ${width} ${H}`} width={width} height={H} role="img" aria-label={`${ladder.title} on the staff${a.nearest >= 0 ? `, singing ${notes[a.nearest].spelled.name}` : ""}`}>
          <defs>
            <clipPath id={clip}>
              <rect x={x0 - 22} y={0} width={width - x0 + 22} height={H} />
            </clipPath>
          </defs>
          <g stroke={ink.line} strokeWidth={1}>
            {[0, 2, 4, 6, 8].map((s) => <line key={s} x1={8} x2={width - 4} y1={yOf(s)} y2={yOf(s)} />)}
            <line x1={8} x2={8} y1={yOf(8)} y2={yOf(0)} strokeWidth={1.5} />
          </g>
          <g fill={ink.glyph} textAnchor="middle">
            <ClefGlyph clef={clef} yOf={yOf} />
            {sig.map((g, i) => <text key={i} x={56 + i * 9} y={yOf(g.step) + 6} fontSize={20}>{g.glyph}</text>)}
          </g>
          <g clipPath={`url(#${clip})`}>
            {notes.map((n, i) => {
              const p = placed[i];
              const x = sx(i);
              if (x < x0 - 40 || x > width + 40) return null;
              if (hidden?.(i)) {
                const lines = question?.(i);
                if (!lines) return null;
                return (
                  <g key={i} role="button" aria-label={`${lines.join(", ")}, the note to sing, play it`} className="cursor-pointer" onClick={() => onNote(i)}>
                    <rect x={x - slot / 2} y={0} width={slot} height={H} fill="transparent" />
                    <circle cx={x} cy={yOf(4)} r={11} fill="var(--color-slate-950)" stroke={ink.degree} strokeDasharray="4 3" />
                    <text x={x} y={yOf(4) + 5} textAnchor="middle" fontSize={14} fontWeight={700} fill={ink.name}>?</text>
                    {hold?.at === i && a.held > 0 && (
                      <circle cx={x} cy={yOf(4)} r={HOLD_R} fill="none" stroke={DOT.in} strokeWidth={3} strokeLinecap="round" pathLength={1} strokeDasharray={`${a.held} 1`} transform={`rotate(-90 ${x} ${yOf(4)})`} pointerEvents="none" />
                    )}
                    {lines.map((l, k) => <text key={k} x={x} y={labelsY + 12 + k * 15} textAnchor="middle" fontSize={11} fontWeight={700} fill={ink.name}>{l}</text>)}
                  </g>
                );
              }
              const y = yOf(p.step);
              const lit = a.nearest === i && showDot;
              const on = played === i;
              const c = degreeColour(n.degree);
              // the sung, played and highlighted notes' names and labels are bold
              const faint = muted?.(i) ?? false;
              const ringed = !faint && (highlight?.has(n.midi % 12) ?? false);
              const bold = lit || on || ringed ? 700 : 400;
              const asked = unnamed?.(i) ?? false;
              return (
                <g
                  key={i}
                  role="button"
                  aria-label={asked ? "The note to name" : `Play ${n.spelled.name}`}
                  className="cursor-pointer"
                  opacity={faint ? 0.3 : 1}
                  onClick={() => onNote(i)}
                >
                  {/* the whole column is the button, not just the notehead */}
                  <rect x={x - slot / 2} y={0} width={slot} height={H} rx={6} fill={on ? PLAYED : "transparent"} fillOpacity={on ? 0.1 : 0} />
                  {p.ledgers.map((l) => <line key={l} x1={x - 11} x2={x + 11} y1={yOf(l)} y2={yOf(l)} stroke={ink.line} />)}
                  {p.accidental && <text x={x - 10} y={y + 5} textAnchor="end" fontSize={15} fill={ink.glyph}>{p.accidental}</text>}
                  {on && <circle cx={x} cy={y} r={13} fill={PLAYED} fillOpacity={0.25} stroke={PLAYED} strokeWidth={1.5} />}
                  {ringed && !on && !lit && <circle cx={x} cy={y} r={10} fill="none" stroke={c} strokeWidth={1.5} />}
                  {lit && <circle cx={x} cy={y} r={12} fill={c} fillOpacity={0.18} stroke={c} strokeOpacity={0.7} />}
                  <ellipse cx={x} cy={y} rx={6.5} ry={5} fill={c} transform={`rotate(-20 ${x} ${y})`}
                    style={greens?.(i) ? { fill: lit ? DOT.in : c, transition: lit ? "fill 100ms" : "fill 900ms ease-out" } : undefined} />
                  <text x={x} y={labelsY + 12} textAnchor="middle" fontSize={asked ? 14 : 11} fontWeight={asked ? 700 : bold} fill={on ? PLAYED : ink.name}>{asked ? "?" : n.spelled.name}</text>
                  {system !== "note" && !asked && <text x={x} y={labelsY + 27} textAnchor="middle" fontSize={11} fontWeight={bold} fill={lit ? c : on ? PLAYED : ink.degree}>{noteLabel(system, { name: n.spelled.name, semi: labelSemi(n.label), degreeText: n.label })}</text>}
                  {marks?.[i] && <text x={x} y={12} textAnchor="middle" fontSize={11} fontWeight={600} fill={ink.name}>{marks[i]}</text>}
                </g>
              );
            })}
            {showDot && (
              <g opacity={dotOpacity} pointerEvents="none">
                {a.tail.map((p, i) => {
                  if (i === 0) return null;
                  const q = a.tail[i - 1];
                  const age = 1 - (now - p.t) / TAIL_MS;
                  return <line key={p.t} x1={sx(q.x)} y1={yOf(q.step)} x2={sx(p.x)} y2={yOf(p.step)} stroke={colour} strokeWidth={1 + 8 * age} strokeOpacity={0.55 * age} strokeLinecap="round" />;
                })}
                <circle cx={sx(a.dot!.x)} cy={yOf(a.dot!.step)} r={13} fill={colour} fillOpacity={0.18} />
                <circle cx={sx(a.dot!.x)} cy={yOf(a.dot!.step)} r={7} fill={colour} />
              </g>
            )}
          </g>
        </svg>
      )}
    </div>
  );
}
