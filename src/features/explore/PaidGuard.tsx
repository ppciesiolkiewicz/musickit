"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "@/components/Icon";
import { btnBase } from "@/components/ui";
import { accountsOpen } from "@/features/account/serverAccountStore";
import { useAccount } from "@/features/account/useAccount";
import { isFreeAccountPath } from "@/lib/publicPaths";

const UPGRADE = `${btnBase} border-sky-500/60 bg-sky-500/20 text-sky-50 hover:border-sky-400 hover:bg-sky-500/30`;

/** Where the page's `main` sits in the document, so the panel can lie exactly over it (the bar and header above stay usable). */
type Area = { top: number; height: number } | null;

/**
 * The upgrade panel for an account on Free, over a page that needs a paid plan (`isFreeAccountPath` says which). It covers
 * the page's `main` only, so the nav and the page's title stay and the person can go elsewhere; `main` stays in the HTML,
 * blurred, `inert` and `aria-hidden`. Nothing until the session read is done, so a paid account never sees it flash, and
 * nothing for a visitor, an account with `paidTools`, or a site with accounts off. Gating is client-side only: no API refuses a free account.
 * Mounted once in the root layout, beside LoginGuard.
 */
export default function PaidGuard() {
  const path = usePathname() ?? "";
  const { account, loaded, can } = useAccount();
  const gated = loaded && !!account && accountsOpen() && !can("paidTools") && !isFreeAccountPath(path);
  const [area, setArea] = useState<Area>(null);

  useEffect(() => {
    if (!gated) return;
    const main = document.querySelector("main");
    if (!main) return; // a page with no shell: the panel fills the screen instead
    const measure = () => {
      const r = main.getBoundingClientRect();
      setArea({ top: r.top + window.scrollY, height: r.height });
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(main);
    watch.observe(document.body);
    main.setAttribute("inert", "");
    main.setAttribute("aria-hidden", "true");
    main.style.filter = "blur(6px)";
    main.style.userSelect = "none";
    return () => {
      watch.disconnect();
      main.removeAttribute("inert");
      main.removeAttribute("aria-hidden");
      main.style.filter = "";
      main.style.userSelect = "";
      setArea(null);
    };
  }, [gated, path]);

  if (!gated) return null;
  const style = area ? { top: area.top, height: Math.max(area.height, 420) } : undefined;
  return (
    <div
      role="region"
      aria-labelledby="paid-guard-title"
      style={style}
      className={`z-30 flex items-start justify-center overflow-hidden px-4 py-10 sm:py-16 ${area ? "absolute inset-x-0" : "fixed inset-0 bg-slate-950/80"}`}
    >
      <div className="metal-panel w-full max-w-lg rounded-2xl border border-sky-500/30 bg-slate-900/95 p-6 shadow-xl shadow-black/40 sm:p-8">
        <Icon name="lock" size={22} className="text-sky-300" />
        {/* COPY: placeholder, Task 8 writes the words */}
        <h2 id="paid-guard-title" className="mt-3 text-xl font-semibold text-slate-50">This tool is on a paid plan</h2>
        {/* COPY: placeholder */}
        <p className="mt-2 text-slate-300">Your free account keeps the open tools, the course and the Practice page. Choose a plan to use this one.</p>
        <Link href="/account/subscription" className={`${UPGRADE} mt-5`}>See the plans</Link>
      </div>
    </div>
  );
}
