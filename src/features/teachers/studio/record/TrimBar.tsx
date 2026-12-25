"use client";

import { useRef } from "react";
import { clockTime } from "@/features/recorder/recorder";
import { moveTrim, type Trim } from "./trim";

const ENDS = ["start", "end"] as const;

/** The whole clip as a bar, the kept part lit. Drag an end to trim; press anywhere else to move the playhead. */
export default function TrimBar({ trim, duration, at, onTrim, onSeek }: {
  trim: Trim; duration: number; at: number; onTrim: (trim: Trim) => void; onSeek: (seconds: number) => void;
}) {
  const bar = useRef<HTMLDivElement>(null);
  const held = useRef<keyof Trim | "head" | null>(null);
  const percent = (s: number) => `${duration > 0 ? (Math.min(s, duration) / duration) * 100 : 0}%`;

  const move = (end: keyof Trim, seconds: number) => {
    const next = moveTrim(trim, end, seconds, duration);
    onTrim(next);
    onSeek(next[end]);
  };
  const drag = (clientX: number) => {
    const r = bar.current!.getBoundingClientRect();
    const seconds = Math.min(1, Math.max(0, (clientX - r.left) / r.width)) * duration;
    if (held.current === "head") onSeek(seconds);
    else if (held.current) move(held.current, seconds);
  };

  return (
    <div
      ref={bar}
      className="relative mx-2 my-3 h-9 cursor-pointer touch-none rounded-md bg-slate-800"
      onPointerDown={(e) => {
        held.current = ((e.target as HTMLElement).dataset.end as keyof Trim | undefined) ?? "head";
        e.currentTarget.setPointerCapture(e.pointerId);
        drag(e.clientX);
      }}
      onPointerMove={(e) => held.current && drag(e.clientX)}
      onPointerUp={() => (held.current = null)}
      onPointerCancel={() => (held.current = null)}
    >
      <div className="pointer-events-none absolute inset-y-0 border-y-2 border-sky-400 bg-sky-500/25" style={{ left: percent(trim.start), right: `calc(100% - ${percent(trim.end)})` }} />
      <div className="pointer-events-none absolute -inset-y-0.5 -ml-px w-0.5 bg-white" style={{ left: percent(at) }} />
      {ENDS.map((end) => (
        <div
          key={end}
          data-end={end}
          role="slider"
          tabIndex={0}
          aria-label={end === "start" ? "Trim start" : "Trim end"}
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(trim[end])}
          aria-valuetext={clockTime(trim[end])}
          onKeyDown={(e) => {
            const step = (e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0) * (e.shiftKey ? 1 : 0.1);
            if (!step) return;
            e.preventDefault();
            move(end, trim[end] + step);
          }}
          className="absolute -inset-y-1 -ml-2 w-4 cursor-ew-resize rounded bg-sky-400"
          style={{ left: percent(trim[end]) }}
        />
      ))}
    </div>
  );
}
