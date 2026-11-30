"use client";

import { useState } from "react";
import { DEFAULT_SEG, PARTS, readSeg, type PartId, type SegSettings } from "../model/segment";

/** Kept in this browser: the points placed and how the masks look. */
const KEY = "musickit.neckSeg";

function load(): SegSettings {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? readSeg(JSON.parse(raw)) : DEFAULT_SEG;
  } catch { return DEFAULT_SEG; }
}

/** Segment the guitar's settings, kept in this browser, and the part a click places now (not kept). */
export function useSeg(): { seg: SegSettings; set: (part: Partial<SegSettings>) => void; placing: PartId | null; setPlacing: (p: PartId | null) => void } {
  const [seg, setState] = useState<SegSettings>(load);
  const [placing, setPlacing] = useState<PartId | null>(null);
  const set = (part: Partial<SegSettings>) => setState((s) => {
    const next = { ...s, ...part };
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* kept for this visit only */ }
    return next;
  });
  return { seg, set, placing, setPlacing };
}

const btn = "rounded bg-slate-800 px-2 py-1 text-sm text-slate-200 hover:bg-slate-700";
const field = "flex items-center gap-1.5 text-slate-300";

/** A button a part (press it, then click the part on the picture), Clear, Follow the guitar and See-through, for a page that shows SegmentView. */
export default function SegmentControls({ seg, set, placing, setPlacing }: ReturnType<typeof useSeg>) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      <div className="flex flex-wrap items-center gap-1.5">
        {PARTS.map((p) => {
          const placed = seg.seeds.some((s) => s.part === p.id);
          return (
            <button key={p.id} type="button" onClick={() => setPlacing(placing === p.id ? null : p.id)} aria-pressed={placing === p.id}
              title={`Then click the ${p.label.toLowerCase()} on the camera or the take. Press again to stop.`}
              className={`${btn} flex items-center gap-1.5 ${placing === p.id ? "ring-2 ring-sky-400" : ""}`}>
              <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: `rgb(${p.rgb.join(" ")})` }} />
              {placed ? `Move ${p.label.toLowerCase()}` : `Place ${p.label.toLowerCase()}`}
            </button>
          );
        })}
        <button type="button" onClick={() => { set({ seeds: [] }); setPlacing(null); }} disabled={!seg.seeds.length} className={`${btn} disabled:opacity-40`}>Clear</button>
      </div>
      <label className={field} title="Each point moves to the middle of its part after every frame, so it stays on the guitar as it moves. Off: the points stay where they were clicked.">
        <input type="checkbox" checked={seg.follow} onChange={(e) => set({ follow: e.target.checked })} className="accent-sky-500" /> Follow the guitar
      </label>
      <label className={field} title="How solid the parts' colours are drawn.">
        Colour
        <input type="range" min={0.1} max={1} step={0.05} value={seg.opacity} onChange={(e) => set({ opacity: Number(e.target.value) })} className="w-24 accent-sky-500" />
        <span className="w-10 text-right font-mono text-xs text-slate-400">{Math.round(seg.opacity * 100)}%</span>
      </label>
    </div>
  );
}
