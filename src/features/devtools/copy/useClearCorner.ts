"use client";

import { useEffect, useState, type RefObject } from "react";

/** The gap kept from the screen's edges and from whatever is in the way. */
const GAP = 12;
/** How often the corner is looked at again: other corner buttons come and go without telling anyone. */
const EVERY_MS = 1000;

export type Corner = { right: number; bottom: number };

/** The fixed or sticky box `el` sits in (itself or an ancestor), or null when it scrolls with the page. */
function pinnedBox(el: Element): Element | null {
  for (let e: Element | null = el; e && e !== document.body && e !== document.documentElement; e = e.parentElement) {
    const pos = getComputedStyle(e).position;
    if (pos === "fixed" || pos === "sticky") return e;
  }
  return null;
}

/** The pinned boxes (not ours, not a full-screen overlay) under a rect `w`×`h` placed `right`/`bottom` from the corner. */
function inTheWay(w: number, h: number, at: Corner, root: string): DOMRect[] {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const x1 = vw - at.right - w;
  const y1 = vh - at.bottom - h;
  const found = new Map<Element, DOMRect>();
  for (const fx of [0.05, 0.35, 0.65, 0.95])
    for (const fy of [0.1, 0.5, 0.9])
      for (const el of document.elementsFromPoint(x1 + w * fx, y1 + h * fy)) {
        if (el.closest(`[${root}]`)) continue;
        const box = pinnedBox(el);
        if (!box || found.has(box)) continue;
        const r = box.getBoundingClientRect();
        // a modal's backdrop or a whole-screen layer: moving does not help
        if (r.width > vw * 0.6 && r.height > vh * 0.5) continue;
        found.set(box, r);
      }
  return [...found.values()];
}

/**
 * Where the notes button sits so it covers no other fixed corner control (the Rec tab, the day timer, the looper's add
 * button, a save bar): from the bottom-right corner, moved left past a narrow box in the way, or up over a wide one (a
 * bar along the bottom). Looks again every second and on resize, since those controls come and go.
 */
export function useClearCorner(ref: RefObject<HTMLElement | null>, root: string): Corner {
  const [corner, setCorner] = useState<Corner>({ right: GAP, bottom: GAP });
  useEffect(() => {
    const look = () => {
      const el = ref.current;
      if (!el) return;
      const { offsetWidth: w, offsetHeight: h } = el;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      let at: Corner = { right: GAP, bottom: GAP };
      // a few steps: past one control there may be another
      for (let i = 0; i < 4; i++) {
        const boxes = inTheWay(w, h, at, root);
        if (!boxes.length) break;
        const wide = boxes.filter((r) => r.width > vw * 0.6);
        const next = { ...at };
        if (wide.length) next.bottom = Math.max(next.bottom, ...wide.map((r) => vh - r.top + GAP));
        const narrow = boxes.filter((r) => r.width <= vw * 0.6);
        if (narrow.length) next.right = Math.max(next.right, ...narrow.map((r) => vw - r.left + GAP));
        // no room left of it: stay where the last clear place was
        if (next.right + w > vw - GAP || next.bottom + h > vh - GAP) break;
        at = next;
      }
      setCorner((c) => (c.right === at.right && c.bottom === at.bottom ? c : at));
    };
    look();
    const timer = setInterval(look, EVERY_MS);
    window.addEventListener("resize", look);
    return () => {
      clearInterval(timer);
      window.removeEventListener("resize", look);
    };
  }, [ref, root]);
  return corner;
}
