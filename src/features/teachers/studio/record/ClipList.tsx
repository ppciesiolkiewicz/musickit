"use client";

import Icon from "@/components/Icon";
import { clockTime } from "@/features/recorder/recorder";
import type { Clip } from "./clips";

/** The recorded clips under the frame, newest first. */
export default function ClipList({ clips, onOpen }: { clips: Clip[]; onOpen: (id: string) => void }) {
  return (
    <section aria-label="Clips" className="mt-4">
      <h2 className="text-xs font-medium uppercase tracking-wider text-slate-400">Clips</h2>
      <p className="mt-1 text-xs text-slate-500">{clips.length ? "Clips stay in this browser. Download any you want to keep." : "No clips yet. Press Record to make one."}</p>
      <ul className="mt-2 flex flex-col gap-1">
        {clips.map((c) => (
          <li key={c.id}>
            <button type="button" onClick={() => onOpen(c.id)} className="flex w-full items-center gap-2 rounded-md border border-slate-800 px-2 py-1.5 text-left text-sm text-slate-300 hover:border-slate-600">
              <Icon name="play" size={12} />
              <span className="min-w-0 flex-1 truncate">{c.title}</span>
              <span className="text-xs tabular-nums text-slate-500">{clockTime(c.trim.end - c.trim.start)}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
