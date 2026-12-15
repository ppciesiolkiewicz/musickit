"use client";

import type { MouseEvent, ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import { btnBase } from "@/components/ui";
import type { Cover } from "@/components/cover";
import { signupStep } from "@/features/account/ui/signupEvents";
import { freeCoverHref } from "./coverHref";
import { useVisitor } from "./VisitorSignUp";

const CREATE = `${btnBase} border-sky-500/60 bg-sky-500/20 text-sky-50 hover:border-sky-400 hover:bg-sky-500/30`;

/** The one line every cover says, word for word (agreed with the user). */
export const COVER_LINE = "This tool is available with a free account";

export interface FreeCoverProps {
  /** the tool, for the `free_cover_clicked` event: "scales", "chords", "caged", "metronome-drone" */
  tool: string;
  /** which part of the tool is covered, for the event */
  part: string;
  /** the panel's headline: what is under it */
  title: string;
  /** places the cover in its parent (only while covering) */
  className?: string;
  /** lays out the covered children inside the cover (only while covering) */
  contentClassName?: string;
  /** a repeat of a cover higher on the page: one short line and the button, the headline only for a screen reader */
  compact?: boolean;
  children: ReactNode;
}

/**
 * A part of an open tool that a free account opens. For a visitor (`useVisitor()`: signed out, accounts on, session read
 * done) the children stay in the page, blurred, `inert` and `aria-hidden`, with a panel over them: `title`, the line
 * "This tool is available with a free account", Create free account (login, back to this page on the Free plan) and a
 * small line to the paid plans on the home page's Pricing section (a visitor can't open /account/subscription). `compact`
 * (a repeat further down the same page) keeps the line and the button only, so five covers in a row don't read heavy.
 * For everyone else, and until the session read is done, the children as they are: a
 * signed-in player never sees it flash, and the server's HTML always holds the covered text.
 */
export default function FreeCover({ tool, part, title, className = "", contentClassName = "", compact = false, children }: FreeCoverProps) {
  const visitor = useVisitor();
  const path = usePathname() ?? "/";
  const router = useRouter();
  if (!visitor) return <>{children}</>;

  const create = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    signupStep("free_cover_clicked", { tool, part }, true);
    // the address as it is now: a tool may have moved its key into the path or the hash since the page loaded
    const { pathname, search, hash } = window.location;
    router.push(freeCoverHref(`${pathname}${search}${hash}`));
  };

  const button = <Link href={freeCoverHref(path)} onClick={create} className={`${CREATE} ${compact ? "shrink-0" : "mt-4"}`}>Create free account</Link>;

  if (compact) {
    return (
      <div className={`relative min-h-32 ${className}`} data-free-cover={part}>
        <div inert aria-hidden="true" className={`pointer-events-none select-none blur-[6px] ${contentClassName}`}>
          {children}
        </div>
        <div role="region" aria-label={title} className="absolute inset-0 z-10 flex items-start justify-center px-3 py-6">
          <div className="metal-panel flex w-full max-w-lg flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-sky-500/30 bg-slate-900/95 px-4 py-3 shadow-xl shadow-black/40">
            <Icon name="lock" size={18} className="shrink-0 text-sky-300" />
            <p className="min-w-0 flex-1 text-sm text-slate-300">{COVER_LINE}</p>
            {button}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative min-h-80 ${className}`} data-free-cover={part}>
      <div inert aria-hidden="true" className={`pointer-events-none select-none blur-[6px] ${contentClassName}`}>
        {children}
      </div>
      <div role="region" aria-label={title} className="absolute inset-0 z-10 flex items-start justify-center px-3 py-8 sm:py-12">
        <div className="metal-panel sticky top-24 w-full max-w-md rounded-2xl border border-sky-500/30 bg-slate-900/95 p-5 shadow-xl shadow-black/40 sm:p-6">
          <Icon name="lock" size={20} className="text-sky-300" />
          <h2 className="mt-2 text-lg font-semibold text-slate-50">{title}</h2>
          <p className="mt-1 text-slate-300">{COVER_LINE}</p>
          {button}
          <p className="mt-3 text-xs text-slate-400">
            Want a daily practice plan and every tool? They come with a paid plan. <Link href="/#pricing" className="text-sky-300 hover:underline">See the plans</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

/** The `Cover` slot for a tool in `components/` (`ChordKit`, `CagedExplorer`, `ScalePage`, the jam's band), headlined by `titles[part]`. */
export function freeCover(tool: string, titles: Record<string, string>): Cover {
  return function cover(part, node, layout) {
    return (
      <FreeCover tool={tool} part={part} title={titles[part] ?? part} className={layout?.className} contentClassName={layout?.contentClassName} compact={layout?.compact}>
        {node}
      </FreeCover>
    );
  };
}
