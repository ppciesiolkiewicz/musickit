"use client";

import { useState } from "react";
import type { NotePart } from "@/lib/chordKit/notePart";

/**
 * A chord's notes as tags, each with its interval from the root. Hover or tap a tag for what the note is.
 * `inline` writes that line under the tags (a side panel with room for it); otherwise it floats below them, so a chord
 * box doesn't grow. Pass `at` and `onAt` to share the lit tag with a picture (the chord box rings that note's dots).
 */
export default function NoteTags({ parts, inline = false, at: atIn, onAt }: { parts: NotePart[]; inline?: boolean; at?: number | null; onAt?: (i: number | null) => void }) {
  const [own, setOwn] = useState<number | null>(null);
  const at = atIn !== undefined ? atIn : own;
  const set = (i: number | null) => (onAt ? onAt(i) : setOwn(i));
  const tip = at !== null ? parts[at]?.tip : undefined;
  return (
    <div className={`relative ${inline ? "mt-1.5" : "mt-0.5"}`}>
      <ul className={`flex flex-wrap items-center gap-1 ${inline ? "" : "justify-center"}`} aria-label="Notes">
        {parts.map((p, i) => (
          <li key={i}>
            <button
              type="button"
              tabIndex={-1}
              onPointerEnter={(e) => e.pointerType === "mouse" && set(i)}
              onPointerLeave={(e) => e.pointerType === "mouse" && set(null)}
              onClick={(e) => { e.stopPropagation(); set(at === i ? null : i); }}
              aria-pressed={at === i}
              className={`no-chrome relative inline-flex pointer-coarse:after:absolute pointer-coarse:after:-inset-x-0.5 pointer-coarse:after:-inset-y-2 items-baseline gap-1 rounded-full border px-1.5 py-px transition ${inline ? "text-sm" : "text-[11px]"} ${at === i ? "border-sky-400 bg-sky-500/15" : "border-slate-700 hover:border-slate-500"}`}
            >
              <span className="font-medium text-slate-100">{p.note}</span>
              <span className={`${inline ? "text-[11px]" : "text-[10px] pointer-coarse:text-[11px]"} text-sky-300`}>{p.label}</span>
            </button>
          </li>
        ))}
      </ul>
      {inline ? (
        <p className="mt-1 min-h-[2lh] text-xs text-slate-400">{tip ?? "Hover or tap a note to see how far it is from the root."}</p>
      ) : (
        tip && <p role="note" className="absolute left-1/2 top-full z-30 mt-1 w-56 max-w-[calc(100vw-1rem)] -translate-x-1/2 rounded-lg border border-slate-700 bg-slate-950 p-2 text-left text-xs text-slate-300 shadow-xl">{tip}</p>
      )}
    </div>
  );
}
