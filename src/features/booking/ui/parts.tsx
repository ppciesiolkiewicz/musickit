"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Button } from "@/components/ui";
import { weekdayOf } from "../model/availability";
import { DAY_SHORT, MONTH_NAMES, PAGE_WORDS as W } from "../model/words";

/** The look every booking screen shares: panels, inputs, the save bar, rows, headings and short dates. */

export const panel = "metal-panel rounded-2xl border border-slate-800 bg-slate-900/40 p-4";
export const input = "rounded-lg border border-slate-700 bg-slate-950/60 px-2.5 py-1.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none aria-[invalid=true]:border-rose-500";
export const primary = "!border-sky-500 !bg-sky-500 !font-semibold !text-slate-950 hover:!bg-sky-400";
export const errorLine = "text-xs text-rose-300";
export const help = "text-xs text-slate-400";
/**
 * The bar under a tab's edits: what isn't saved, the error of a failed save, Discard changes and Save. While it shows it
 * sets `--corner-stack` (as the day timer does), so the Rec tab sits above it on a phone, not over its buttons.
 */
export function SaveBar({ line, onSave, onDiscard, busy, error, canSave = true }: { line: string; onSave: () => void; onDiscard?: () => void; busy: boolean; error: string | null; canSave?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement.style;
    const ro = new ResizeObserver(() => root.setProperty("--corner-stack", `${el.offsetHeight + 18}px`));
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.removeProperty("--corner-stack");
    };
  }, []);
  return (
    <div ref={ref} role="region" aria-label={W.save} className="metal-panel sticky bottom-3 z-[70] flex flex-wrap items-center justify-end gap-2 rounded-2xl border border-sky-500/40 bg-slate-950/95 p-3 shadow-2xl backdrop-blur sm:flex-nowrap">
      <div className="flex min-w-[10rem] flex-1 flex-col gap-1 sm:min-w-0">
        <span className="text-sm text-slate-200">{line}</span>
        {error && <span role="alert" className={errorLine}>{error}</span>}
      </div>
      <div className="flex justify-end gap-2">
        {onDiscard && <Button disabled={busy} onClick={onDiscard}>{W.discard}</Button>}
        <Button className={primary} disabled={busy || !canSave} onClick={onSave}>{busy ? W.saving : W.save}</Button>
      </div>
    </div>
  );
}

/** One field group in a panel, with a rule above it except the first. */
export function Row({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-2 border-t border-slate-800 pt-4 first:border-t-0 first:pt-0">{children}</div>;
}

export function Heading({ children, helpText }: { children: ReactNode; helpText?: string }) {
  return (
    <div className="mb-3 flex flex-col gap-0.5">
      <h2 className="text-sm font-semibold text-slate-100">{children}</h2>
      {helpText && <p className={help}>{helpText}</p>}
    </div>
  );
}

/** "Wed 9 Dec" for a "YYYY-MM-DD". */
export function shortDate(date: string): string {
  return `${DAY_SHORT[weekdayOf(date)]} ${Number(date.slice(8, 10))} ${MONTH_NAMES[Number(date.slice(5, 7)) - 1]}`;
}
