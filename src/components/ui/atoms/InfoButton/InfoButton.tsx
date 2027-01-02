"use client";

import { useEscape } from "../EscKey";

/** The small round (i) that opens an explanation. On a touch screen an unseen ring round it takes the finger too (40 px). While open, Escape closes it (via `onClick`). A label (i) shows no [Esc]; the cursor-helper `HintToggle` does. */
export function InfoButton({ open, onClick, label }: { open: boolean; onClick: () => void; label: string }) {
  useEscape(open, onClick);
  return (
      <button
        type="button"
        onClick={onClick}
        aria-expanded={open}
        aria-label={label}
        title={label}
        className={`relative inline-flex h-4 w-4 after:absolute after:-inset-2.5 after:hidden after:content-[''] pointer-coarse:h-5 pointer-coarse:w-5 pointer-coarse:text-[11px] pointer-coarse:after:block shrink-0 items-center justify-center rounded-full border text-[10px] normal-case tracking-normal ${open ? "border-sky-400 bg-sky-500/20 text-sky-200" : "border-slate-600 text-slate-400 hover:border-slate-400"}`}
      >
        i
      </button>
  );
}
