"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { STRING_NAMES } from "./Fretboard";

/** A stretch of the drawing, from and to as parts of its width (0 to 1). */
export type NeckSpan = readonly [number, number] | null | undefined;

/**
 * Holds a neck that would be too small to read on a phone: the drawing keeps `min` pixels of width and scrolls sideways
 * in its own box, never the page. Without `min` it is a plain wrapper. `home` is the stretch the box opens on (a
 * position, the frets in use) and moves to when it changes; `follow` is the note sounding now, brought back when it runs off the edge.
 * `strings` (the drawing's own size and the y of each string, low E first) keeps the string names on the left edge once the nut has scrolled away.
 */
export default function NeckScroll({ min, home, follow, strings, children }: { min?: number; home?: NeckSpan; follow?: NeckSpan; strings?: { W: number; H: number; y: (s: number) => number }; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const opened = useRef(false);
  const [away, setAway] = useState(false);
  const show = (span: NeckSpan, behavior: ScrollBehavior) => {
    const el = box.current;
    if (!el || !span || !min || el.scrollWidth <= el.clientWidth) return;
    const l = span[0] * el.scrollWidth, r = span[1] * el.scrollWidth, room = el.clientWidth;
    if (l >= el.scrollLeft && r <= el.scrollLeft + room) return;
    el.scrollTo({ left: r - l < room ? (l + r - room) / 2 : l - 24, behavior });
  };
  useEffect(() => {
    show(home, opened.current ? "smooth" : "auto");
    if (min) opened.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- when the stretch itself changes, not on every new array
  }, [home?.[0], home?.[1], min]);
  useEffect(() => {
    show(follow, "smooth");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- as above
  }, [follow?.[0], follow?.[1], min]);
  if (!min) return <div ref={box} className="min-w-0">{children}</div>;
  const scale = strings ? min / strings.W : 1;
  return (
    // the box takes its width from the page, never from the neck in it (a grid column would grow to the neck's width)
    <div ref={box} onScroll={(e) => setAway(e.currentTarget.scrollLeft > 24)} className="min-w-0 overflow-x-auto overscroll-x-contain [contain-intrinsic-inline-size:16rem] [contain:inline-size]">
      {strings && away && (
        <div aria-hidden className="pointer-events-none sticky left-0 z-10 h-0 w-0">
          <svg width={18} height={strings.H * scale} className="max-w-none">
            <rect x={0} y={strings.y(5) * scale - 12} width={18} height={(strings.y(0) - strings.y(5)) * scale + 24} rx={4} fill="var(--color-slate-950)" opacity={0.9} />
            {STRING_NAMES.map((name, s) => <text key={s} x={9} y={strings.y(s) * scale} textAnchor="middle" dominantBaseline="central" fontSize={11} fill="var(--color-slate-300)">{name}</text>)}
          </svg>
        </div>
      )}
      <div style={{ minWidth: min }}>{children}</div>
    </div>
  );
}
