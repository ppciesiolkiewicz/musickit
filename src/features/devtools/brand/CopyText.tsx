"use client";

import { toast } from "@/components/ui";
import { textLength, type BrandText } from "../social/brandText";

/** One profile text with its length against the platform's limit, and a Copy button. */
export default function CopyText({ item }: { item: BrandText }) {
  const length = textLength(item.text);
  const over = item.limit !== undefined && length > item.limit;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(item.text);
      toast(`${item.label} copied.`);
    } catch (e) {
      console.error("brand: copy failed", e);
      toast("Couldn't copy. Select the text and copy it by hand.");
    }
  };
  return (
    <li className="rounded-xl border border-slate-700 bg-slate-900/60 p-3">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-semibold text-slate-200">{item.label}</span>
        <span className={`text-xs ${over ? "text-rose-300" : "text-slate-500"}`}>
          {item.limit !== undefined ? `${length} of ${item.limit} characters` : `${length} characters`}
        </span>
      </div>
      <p
        className="mt-2 whitespace-pre-wrap rounded-lg bg-slate-950/60 p-2 text-sm text-slate-100"
        style={{ fontFamily: 'var(--font-geist-sans), Arial, Helvetica, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif' }}
      >
        {item.text}
      </p>
      {item.note && <p className="mt-2 text-xs text-slate-400">{item.note}</p>}
      <button
        type="button"
        onClick={copy}
        className="mt-3 rounded-lg border border-emerald-500/40 px-3 py-1 text-sm text-emerald-200 hover:border-emerald-400/80 hover:bg-emerald-500/10"
      >
        Copy
      </button>
    </li>
  );
}
