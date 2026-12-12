"use client";

import { useMemo, type CSSProperties } from "react";
import ChordDiagram from "@/components/chordKit/ChordDiagram";
import { Hint, InfoTip } from "@/components/ui";
import { GLOSSARY } from "@/features/course/glossary";
import { Tier } from "@/features/guide/Tier";
import { useCoverage } from "@/features/guide/useCoverage";
import { strumShape } from "@/lib/chordKit/playback";
import { chordShapeFor, shapeFromFrets } from "../../cues/voicing";
import { useChordDegree } from "../../blockKey";
import type { Voicing } from "../../timeline/types";

/** A voicing's name as a tag ("Drop 3") and the glossary's meaning of it, for a box whose shape is a named voicing. */
const voicingTag = (v: string) => {
  const term = GLOSSARY.find((t) => t.forms.some((f) => f === v || f === `${v} voicing`));
  return { label: v[0].toUpperCase() + v.slice(1), about: term?.short ?? null };
};

/** How many chord boxes go on a row where there is room: all of them up to four, then rows as even as they come (5 → 3 + 2, 7 → 4 + 3). */
export const perRow = (n: number): number => (n <= 4 ? Math.max(1, n) : n <= 6 ? 3 : 4);

/** One shape per chord, in order (the easy open one, the barre one, or the frets written for it); tap a box to strum it. */
export function View({ chords, voicing = "open", frets }: { chords: string[]; voicing?: Voicing; frets?: (string | null)[] }) {
  useCoverage({ hints: 1 });
  const degree = useChordDegree();
  const shapes = useMemo(
    () => chords.flatMap((name, i) => {
      const fr = frets?.[i];
      const c = (fr ? shapeFromFrets(name, fr) : null) ?? chordShapeFor(name, voicing);
      return c ? [{ name, c }] : [];
    }),
    [chords, voicing, frets],
  );
  return (
    // Rows of equal length, so no box is left alone on a row: two to a row where the tool is narrow, else all of them on one
    // row up to four, and five to eight split over two rows. A box is at most 12rem wide and shrinks with its column.
    <div className="@container">
      <div data-tour="chord-shapes-chords" style={{ "--cols": perRow(shapes.length) } as CSSProperties} className="grid grid-cols-[repeat(2,minmax(0,12rem))] gap-3 @xl:grid-cols-[repeat(var(--cols),minmax(0,12rem))]">
      {shapes.map(({ name, c }, i) => (
        <div key={`${name}-${i}`} className="flex min-w-0 flex-col items-center gap-1">
          <span className="text-base font-medium text-slate-100">{name}</span>
          {degree(name) && <span className="-mt-1 text-xs text-sky-300">{degree(name)}</span>}
          {c.shape.v && (() => {
            const t = voicingTag(c.shape.v);
            return (
              <Tier min="standard" what="Voicing tag">
                <span className="inline-flex items-center gap-1">
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 text-xs text-slate-300 ring-1 ring-inset ring-slate-700">{t.label}</span>
                  {t.about && <InfoTip label={`What is ${t.label}?`} hover align="center">{t.about}</InfoTip>}
                </span>
              </Tier>
            );
          })()}
          <Hint title={name} description="Tap the chord box to hear it strummed.">
            <div data-tour="chord-shapes-box"><ChordDiagram name={name} shape={c.shape} rootFret={c.fret} rootName={name.match(/^[A-G][♯♭#b]?/)?.[0]} onPlay={() => strumShape(c.shape, c.fret)} /></div>
          </Hint>
        </div>
      ))}
      </div>
    </div>
  );
}
