"use client";

import { Dropdown, Select } from "@/components/ui";
import { fromTwelve, timeLabel, toTwelve } from "../model";

const HOURS = Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: String(i + 1) }));
const MINUTES = [0, 15, 30, 45].map((m) => ({ value: m, label: String(m).padStart(2, "0") }));
const HALVES = [{ value: "am", label: "am" }, { value: "pm", label: "pm" }] as const;

/**
 * The reminder's time as one button ("6:00 pm") that opens hour, minute and am/pm: three short lists in place of one
 * list of 96 quarter hours. `time` and `onChange` stay 24-hour "HH:MM", as saved.
 */
export function ReminderTimePicker({ time, onChange, size = "sm" }: { time: string; onChange: (time: string) => void; size?: "sm" | "md" }) {
  const { hour, minute, pm } = toTwelve(time);
  const pad = size === "sm" ? "px-1.5 py-0.5" : "px-2 py-1";
  return (
    <Dropdown
      label="Reminder time"
      width="w-auto"
      buttonClass={`rounded-md border border-slate-700 bg-slate-950/60 text-sm tabular-nums text-slate-100 transition hover:border-slate-500 ${pad}`}
      button={timeLabel(time)}
    >
      <div className="flex items-center gap-1.5">
        <Select size="sm" aria-label="Hour" value={hour} options={HOURS} onChange={(h) => onChange(fromTwelve(h, minute, pm))} />
        <span className="text-slate-500">:</span>
        <Select size="sm" aria-label="Minutes" value={minute} options={MINUTES} onChange={(m) => onChange(fromTwelve(hour, m, pm))} />
        <Select size="sm" aria-label="am or pm" value={pm ? "pm" : "am"} options={HALVES} onChange={(v) => onChange(fromTwelve(hour, minute, v === "pm"))} />
      </div>
    </Dropdown>
  );
}
