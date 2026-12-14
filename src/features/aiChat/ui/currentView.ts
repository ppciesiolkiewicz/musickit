"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import type { PageView } from "../model/view";

/**
 * The view the page shows now, for the "Chat with AI" button and the browser AI's tools. One page at a time: the page's
 * tool reports it with `useCurrentView`, and `apply` lets the browser AI change it (its answer says what changed).
 */
export interface CurrentView {
  view: PageView;
  apply?: (query: Record<string, string>) => string;
}

let current: CurrentView | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** The view now, read when it is needed (the browser AI's call), outside React. */
export const currentView = (): CurrentView | null => current;

/** The view now, for a component that draws from it. */
export function useCurrentViewNow(): CurrentView | null {
  return useSyncExternalStore(subscribe, currentView, () => null);
}

/** Reports `view` as the page's view while the caller is mounted; null reports nothing (an embedded copy of a tool). */
export function useCurrentView(view: PageView | null, apply?: CurrentView["apply"]) {
  const applyRef = useRef(apply);
  useEffect(() => {
    applyRef.current = apply;
  });
  const key = view ? JSON.stringify(view) : "";
  useEffect(() => {
    if (!view) return;
    const entry: CurrentView = { view, apply: (q) => applyRef.current?.(q) ?? "This page can't be changed from here." };
    current = entry;
    emit();
    return () => {
      if (current === entry) {
        current = null;
        emit();
      }
    };
    // the view is compared by its content, so a new object with the same view reports nothing new
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}
