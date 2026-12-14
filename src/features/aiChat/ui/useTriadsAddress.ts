"use client";

import { useEffect, useRef, useState } from "react";
import { readTriadsQuery, triadName, triadsPageView, triadsQuery, type TriadsView } from "../model/triads";
import { viewHref } from "../model/view";
import { useCurrentView } from "./currentView";

const PATH = "/theory/triads";

/**
 * /theory/triads keeps its view in the address (`?root=g&quality=min&strings=432,321`), so a link from an AI opens that
 * view, and reports it as the page's view (`useCurrentView`). Off (`on` false) for an embedded explorer: nothing
 * embedded writes the address bar.
 */
export function useTriadsAddress(on: boolean, v: TriadsView, set: (v: TriadsView) => void) {
  // the address is read once, after the first render (the server draws the default view), and written only after that
  const [read, setRead] = useState(false);
  const setRef = useRef(set);
  useEffect(() => {
    setRef.current = set;
  });
  useEffect(() => {
    if (!on) return;
    const p = new URLSearchParams(window.location.search);
    const { view } = readTriadsQuery((n) => p.get(n));
    if (Object.keys(view).length) setRef.current({ ...v, ...view });
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the address is only readable after mount
    setRead(true);
    // once, on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on]);

  const href = viewHref(PATH, triadsQuery(v));
  useEffect(() => {
    if (!on || !read) return;
    const here = window.location.pathname + window.location.search;
    if (here !== href) window.history.replaceState(window.history.state, "", href + window.location.hash);
  }, [on, read, href]);

  useCurrentView(on && read ? triadsPageView(v) : null, (query) => {
    const { view, ignored } = readTriadsQuery((n) => query[n] ?? null);
    const next = { ...v, ...view };
    setRef.current(next);
    const shown = `The page shows ${triadName(next)} now (${viewHref(PATH, triadsQuery(next))}). Call get_current_view for its frets.`;
    return ignored.length ? `${shown} Not read: ${ignored.join(", ")}.` : shown;
  });
}
