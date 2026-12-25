"use client";

import Icon from "@/components/Icon";
import { Notice, btnBase } from "@/components/ui";
import { clockTime } from "@/features/recorder/recorder";
import type { RecorderPhase } from "./useRecorder";

/** Record and Stop, above the frame: never recorded. */
export default function RecordButton({ phase, seconds, mic, onMic, onStart, onStop }: {
  phase: RecorderPhase; seconds: number; mic: boolean; onMic: (on: boolean) => void; onStart: () => void; onStop: () => void;
}) {
  const recording = phase === "recording";
  return (
    <div className="mr-auto flex items-center gap-3">
      <button
        type="button"
        onClick={recording ? onStop : onStart}
        disabled={phase === "starting" || phase === "saving"}
        className={`${btnBase} border-rose-500 text-white ${recording ? "bg-slate-900" : "bg-rose-600 hover:bg-rose-500"}`}
      >
        <span aria-hidden className={`mr-2 inline-block h-2.5 w-2.5 ${recording ? "animate-pulse rounded-sm bg-rose-500" : "rounded-full bg-white"}`} />
        {recording ? `Stop ${clockTime(seconds)}` : phase === "saving" ? "Saving…" : "Record"}
      </button>
      <label className="flex items-center gap-1.5 text-xs text-slate-300">
        <input type="checkbox" checked={mic} disabled={phase !== "idle"} onChange={(e) => onMic(e.target.checked)} />
        Microphone
      </label>
    </div>
  );
}

export const RecordProblem = ({ text }: { text: string | null }) => (text ? <div className="mb-2"><Notice icon={<Icon name="info" size={14} />} tone="warn">{text}</Notice></div> : null);
