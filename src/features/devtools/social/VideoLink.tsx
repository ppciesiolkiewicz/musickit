"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { SOCIAL_THUMBS } from "./socialThumbs.gen";

/**
 * A link to a video that opens in a new tab. On hover or keyboard focus it shows the video's still beside the link,
 * when scripts/fetch-social-thumbs.ts has saved one (npm run -s gen:social-thumbs).
 */
export default function VideoLink({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  const still = SOCIAL_THUMBS[href];
  const link = useRef<HTMLAnchorElement>(null);
  const peek = useRef<HTMLImageElement>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  /** Beside the link if it fits, otherwise below or above it, always inside the window. */
  const place = () => {
    const a = link.current, img = peek.current;
    if (!a || !img || !img.complete || !img.naturalWidth) return;
    const r = a.getBoundingClientRect();
    const w = img.offsetWidth, h = img.offsetHeight;
    let x = r.right + 12, y = r.top + r.height / 2 - h / 2;
    if (x + w > innerWidth - 8) {
      x = r.left;
      y = r.bottom + 8 + h > innerHeight ? r.top - h - 8 : r.bottom + 8;
    }
    setPos({ left: Math.max(8, Math.min(x, innerWidth - w - 8)), top: Math.max(8, Math.min(y, innerHeight - h - 8)) });
  };

  // The still is placed on load; scrolling anywhere hides it, as the link moves away from it.
  useEffect(() => {
    if (!open) return;
    const hide = () => setOpen(false);
    addEventListener("scroll", hide, { capture: true, passive: true });
    return () => removeEventListener("scroll", hide, { capture: true });
  }, [open]);

  const show = still ? () => { setPos(null); setOpen(true); } : undefined;
  const hide = still ? () => setOpen(false) : undefined;
  return (
    <>
      <a ref={link} href={href} target="_blank" rel="noreferrer" className={className} onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide}>
        {children}
      </a>
      {open && (
        // eslint-disable-next-line @next/next/no-img-element -- a small local still, shown only while hovered
        <img
          ref={peek}
          src={still}
          alt=""
          onLoad={place}
          style={pos ?? { visibility: "hidden", left: 0, top: 0 }}
          className="pointer-events-none fixed z-50 max-h-85 max-w-65 rounded-lg border border-slate-700 bg-slate-900 shadow-2xl shadow-black/70"
        />
      )}
    </>
  );
}
