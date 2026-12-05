"use client";

/** One tone per step, from the first label to the last, so the row reads as a scale (red end to green end). */
const TONES = [
  { on: "border-rose-400/80 bg-rose-500/25 text-rose-50", text: "text-rose-200", bar: "bg-rose-400" },
  { on: "border-amber-400/80 bg-amber-500/25 text-amber-50", text: "text-amber-200", bar: "bg-amber-400" },
  { on: "border-sky-400/80 bg-sky-500/25 text-sky-50", text: "text-sky-200", bar: "bg-sky-400" },
  { on: "border-teal-400/80 bg-teal-500/25 text-teal-50", text: "text-teal-200", bar: "bg-teal-400" },
  { on: "border-emerald-400/80 bg-emerald-500/25 text-emerald-50", text: "text-emerald-200", bar: "bg-emerald-400" },
];
const tone = (i: number, n: number) => TONES[Math.round((i / Math.max(1, n - 1)) * (TONES.length - 1))];

/**
 * A row of labelled steps on one scale (Too hard … Too easy), each step a button that shows its own words, so the
 * answer never needs a hover to read. `labels[0]` is step 1. Pressing the chosen step again clears it
 * (`onChange(null)`). Without `onChange` it only shows `value`, as one pill with its label.
 */
export function ScaleRating({ value, onChange, labels, label, size = "md" }: {
  value: number | null;
  /** without it the rating is read-only */
  onChange?: (v: number | null) => void;
  /** one label per step, from step 1 up */
  labels: readonly string[];
  /** what the row asks, for screen readers */
  label: string;
  size?: "sm" | "md";
}) {
  if (!onChange) {
    if (value === null) return null;
    const t = tone(value - 1, labels.length);
    return (
      <span role="img" aria-label={`${label} ${labels[value - 1]}`} className={`inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-0.5 ${size === "sm" ? "text-xs" : "text-sm"} ${t.on}`}>
        <Steps n={labels.length} value={value} />
        {labels[value - 1]}
      </span>
    );
  }
  return (
    <div role="radiogroup" aria-label={label} className="grid w-full gap-1.5" style={{ gridTemplateColumns: `repeat(${labels.length}, minmax(0, 1fr))` }}>
      {labels.map((text, i) => {
        const n = i + 1;
        const on = value === n;
        return (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={-1}
            onClick={() => onChange(on ? null : n)}
            className={`flex min-h-11 cursor-pointer items-center justify-center rounded-lg border px-1 py-1.5 text-center text-xs font-medium leading-tight transition active:scale-95 sm:text-sm ${on ? tone(i, labels.length).on : "border-slate-700 bg-slate-900/60 text-slate-300 hover:border-slate-500 hover:text-slate-100"}`}
          >
            {text}
          </button>
        );
      })}
    </div>
  );
}

/** A tiny bar of steps, the chosen one and those before it filled, so a lone pill still shows where it sits. */
function Steps({ n, value }: { n: number; value: number }) {
  return (
    <span aria-hidden="true" className="flex gap-0.5">
      {Array.from({ length: n }, (_, i) => (
        <span key={i} className={`h-2 w-1 rounded-sm ${i + 1 === value ? tone(i, n).bar : "bg-slate-500/50"}`} />
      ))}
    </span>
  );
}
