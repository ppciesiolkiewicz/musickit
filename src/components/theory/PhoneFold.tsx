"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { TOUR_REVEAL } from "@/components/ui";

/**
 * Text before a tool that a phone folds under its own heading, so the tool comes sooner. From `sm` up it is always open
 * and the button is gone. The text stays in the page either way (CSS only), for a search engine. A tour step on it opens it.
 */
export default function PhoneFold({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = root.current?.closest("[data-tour]") ?? root.current;
    if (!node) return;
    const reveal = () => setOpen(true);
    node.addEventListener(TOUR_REVEAL, reveal);
    return () => node.removeEventListener(TOUR_REVEAL, reveal);
  }, []);
  return (
    <div ref={root} className="contents">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="-my-1.5 flex min-h-10 items-center gap-2 text-left text-sm font-medium text-slate-100 sm:hidden">
        <span className={`inline-block transition-transform ${open ? "rotate-90" : ""}`} aria-hidden>▸</span>
        {title}
      </button>
      <div className={open ? "contents" : "contents max-sm:hidden"}>{children}</div>
    </div>
  );
}
