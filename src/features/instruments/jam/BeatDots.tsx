"use client";

import { useEffect, useRef } from "react";
import { nextTone, type BeatTone } from "../click/click";
import type { JamRig } from "./rig";

/** A beat's colour by how it clicks; a silent one is an empty ring. */
export const TONE_DOT: Record<BeatTone, string> = {
  high: "bg-amber-400",
  bell: "bg-violet-400",
  normal: "bg-sky-400",
  silent: "border border-slate-400",
};
const TONE_WORD: Record<BeatTone, string> = { high: "high click", bell: "bell", normal: "normal click", silent: "silent" };

/** A beat as a button names itself: "Beat 2: silent". */
export const beatLabel = (i: number, tone: BeatTone) => `Beat ${i + 1}: ${TONE_WORD[tone]}`;

/**
 * One dot per beat of the shared grid in its tone's colour, the current one lit (all of them faint in a silent bar); read every frame,
 * so React does not re-render. Small and hidden on a phone for the pocket tools; `big` for the jam's metronome card, shown everywhere,
 * where a press on a dot changes that beat. `className` replaces the small dots' own layout and `dot` their size (the pocket view sets
 * them, a little bigger, on its frame).
 */
export default function BeatDots({ rig, beats, playing, big = false, className, dot }: { rig: JamRig; beats: readonly BeatTone[]; playing: boolean; big?: boolean; className?: string; dot?: string }) {
  const refs = useRef<(HTMLSpanElement | null)[]>([]);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const b = playing ? rig.beatNow() : null;
      const rest = playing && rig.restingNow();
      refs.current.forEach((el, i) => {
        if (!el) return;
        const lit = b === i && !rest;
        el.style.opacity = lit ? "1" : rest ? "0.12" : "0.3";
        el.style.transform = lit ? "scale(1.3)" : "scale(1)";
      });
      if (playing) raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [rig, playing, beats]);
  const dots = beats.map((tone, i) => (
    <span key={i} ref={(el) => { refs.current[i] = el; }} className={`block ${dot ?? (big ? "h-3.5 w-3.5" : "h-2 w-2")} rounded-full opacity-30 transition-transform duration-75 ${TONE_DOT[tone]}`} />
  ));
  if (big) {
    return (
      <span className="flex shrink-0 items-center" role="group" aria-label="Beats">
        {beats.map((tone, i) => (
          <button key={i} type="button" className="rounded-full p-1.5 hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400" aria-label={beatLabel(i, tone)} title={`${beatLabel(i, tone)}. Press to change it.`}
            onClick={() => rig.setClickStyle({ beats: beats.map((t, k) => (k === i ? nextTone(t) : t)) })}>
            {dots[i]}
          </button>
        ))}
      </span>
    );
  }
  return <span className={className ?? "hidden min-w-14 items-center justify-center gap-1 sm:flex"} aria-hidden>{dots}</span>;
}
