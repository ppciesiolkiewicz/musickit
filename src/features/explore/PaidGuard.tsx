"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "@/components/Icon";
import { btnBase } from "@/components/ui";
import { accountsOpen } from "@/features/account/serverAccountStore";
import { useAccount } from "@/features/account/useAccount";
import { isFreeAccountPath, isPreviewToolPath, loginHref } from "@/lib/publicPaths";

const UPGRADE = `${btnBase} border-sky-500/60 bg-sky-500/20 text-sky-50 hover:border-sky-400 hover:bg-sky-500/30`;

/** How much of a paid tool's `main` a preview leaves open, from its top, in pixels: about one screen of the tool. */
const PREVIEW_PX = 900;
/** A short page still keeps its lower part covered: the preview opens at most this share of `main`. */
const PREVIEW_SHARE = 0.6;

/** Where the page's `main` sits in the document, and where its preview ends (null: the whole of it is covered). */
type Area = { top: number; height: number; fold: number | null } | null;

/**
 * Who sees a paid page's panel and how much of the page: on a paid tool (`isPreviewToolPath`) a visitor and an account on
 * Free get a preview, the top of `main` open and the rest covered; on any other paid page (the plan, notes, the creator)
 * an account on Free gets all of `main` covered. Null for everyone else, and until the session read is done.
 */
function useGate(path: string): { preview: boolean; visitor: boolean } | null {
  const { account, loaded, can } = useAccount();
  if (!loaded || !accountsOpen() || isFreeAccountPath(path)) return null;
  if (!account) return isPreviewToolPath(path) ? { preview: true, visitor: true } : null;
  if (can("paidTools")) return null;
  return { preview: isPreviewToolPath(path), visitor: false };
}

/** Marks every part of `root` that lies wholly below `fold` (a document y) `inert`, and returns a way to undo it. */
function inertBelow(root: Element, fold: number): () => void {
  const marked: Element[] = [];
  const walk = (el: Element) => {
    for (const child of Array.from(el.children)) {
      const r = child.getBoundingClientRect();
      if (r.height === 0 && r.width === 0) continue;
      const top = r.top + window.scrollY, bottom = r.bottom + window.scrollY;
      if (top >= fold) {
        if (!child.hasAttribute("inert")) { child.setAttribute("inert", ""); marked.push(child); }
      } else if (bottom > fold) walk(child);
    }
  };
  walk(root);
  return () => marked.forEach((el) => el.removeAttribute("inert"));
}

/**
 * The paid-plan panel, mounted once in the root layout beside LoginGuard. On a paid tool it is a preview: the top of the
 * page's `main` (`PREVIEW_PX`, at most `PREVIEW_SHARE` of it) stays as it is, and below it a blurring layer with the panel
 * pinned in view while the page scrolls under it, the covered parts `inert`. A visitor reads what a paid plan adds, with
 * See the plans (the home page's Pricing section) and Log in; an account on Free gets See the plans
 * (`/account/subscription`). On any other paid page an account on Free gets all of `main` blurred, `inert` and
 * `aria-hidden`. The nav and the page's title always stay. Client-side only: no API refuses a free account.
 */
export default function PaidGuard() {
  const path = usePathname() ?? "";
  const gate = useGate(path);
  const gated = !!gate, preview = !!gate?.preview;
  const [area, setArea] = useState<Area>(null);

  useEffect(() => {
    if (!gated) return;
    const main = document.querySelector("main");
    if (!main) return; // a page with no shell: the panel fills the screen instead
    let undo = () => {};
    const measure = () => {
      const r = main.getBoundingClientRect();
      const top = r.top + window.scrollY;
      const fold = preview ? top + Math.min(PREVIEW_PX, r.height * PREVIEW_SHARE) : null;
      setArea({ top, height: r.height, fold });
      if (fold !== null) {
        undo();
        undo = inertBelow(main, fold);
      }
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(main);
    watch.observe(document.body);
    if (!preview) {
      main.setAttribute("inert", "");
      main.setAttribute("aria-hidden", "true");
      main.style.filter = "blur(6px)";
      main.style.userSelect = "none";
    }
    return () => {
      watch.disconnect();
      undo();
      main.removeAttribute("inert");
      main.removeAttribute("aria-hidden");
      main.style.filter = "";
      main.style.userSelect = "";
      setArea(null);
    };
  }, [gated, preview, path]);

  if (!gate) return null;
  const panel = <Panel visitor={gate.visitor} preview={gate.preview} path={path} />;

  if (gate.preview) {
    if (!area || area.fold === null) return null;
    const height = Math.max(area.top + area.height - area.fold, 360);
    return (
      <div role="region" aria-labelledby="paid-guard-title" style={{ top: area.fold, height }} className="absolute inset-x-0 z-30">
        <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-slate-950/0 via-slate-950/40 to-slate-950/60 backdrop-blur-[6px] [mask-image:linear-gradient(to_bottom,transparent,black_96px)]" />
        <div className="relative flex h-full items-start justify-center px-4 pt-24">
          <div className="sticky top-24 w-full max-w-lg">{panel}</div>
        </div>
      </div>
    );
  }

  const style = area ? { top: area.top, height: Math.max(area.height, 420) } : undefined;
  return (
    <div
      role="region"
      aria-labelledby="paid-guard-title"
      style={style}
      className={`z-30 flex items-start justify-center overflow-hidden px-4 py-10 sm:py-16 ${area ? "absolute inset-x-0" : "fixed inset-0 bg-slate-950/80"}`}
    >
      <div className="w-full max-w-lg">{panel}</div>
    </div>
  );
}

/** The panel's words: what a paid plan adds, and the way to it (for a visitor, also Log in). */
function Panel({ visitor, preview, path }: { visitor: boolean; preview: boolean; path: string }) {
  return (
    <div className="metal-panel rounded-2xl border border-sky-500/30 bg-slate-900/95 p-6 shadow-xl shadow-black/40 sm:p-8">
      <Icon name="lock" size={22} className="text-sky-300" />
      <h2 id="paid-guard-title" className="mt-3 text-xl font-semibold text-slate-50">This comes with a paid plan</h2>
      <p className="mt-2 text-slate-300">
        {preview
          ? "The top of this page is yours to try. A paid plan opens the rest of it, every other tool, lesson and drill in attunr, and a daily practice plan made for your level and your time."
          : "A paid plan adds a daily practice plan made for your level and your time, and every tool, lesson and drill in attunr."}
        {visitor ? "" : " Your free account keeps the open tools, the course and the Practice page."}
      </p>
      <Link href={visitor ? "/#pricing" : "/account/subscription"} className={`${UPGRADE} mt-5`}>See the plans</Link>
      {visitor && (
        <p className="mt-3 text-xs text-slate-400">
          Already on a paid plan? <Link href={loginHref(path)} className="text-sky-300 hover:underline">Log in</Link>
        </p>
      )}
    </div>
  );
}
