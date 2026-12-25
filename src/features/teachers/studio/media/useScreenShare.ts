"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * A shared screen or window, picked in Chrome's dialog (only from a click). No sound: the shared app's audio is not part of a lesson.
 * `cropTop` is the share of the picture's height cut off its top (a browser's tabs and URL bar).
 * When the person stops sharing from Chrome's own bar, `onEnded` runs so the studio can drop the layer.
 */
const CROP_STORE = "musickit.studio.screenCrop";
export const MAX_CROP = 0.4;

type Surface = "window" | "monitor";

function savedCrops(): Partial<Record<Surface, number>> {
  try {
    const v = JSON.parse(window.localStorage.getItem(CROP_STORE) ?? "{}") as Record<string, unknown>;
    const ok = (n: unknown): n is number => typeof n === "number" && n >= 0 && n <= MAX_CROP;
    return { ...(ok(v.window) && { window: v.window }), ...(ok(v.monitor) && { monitor: v.monitor }) };
  } catch {
    return {};
  }
}

/** The browser can't say where a shared window's URL bar ends, so the guess is this window's own tabs and bar (on a whole screen, under the menu bar). */
function guessCrop(surface: Surface, height: number | undefined) {
  if (!height) return 0;
  const bar = window.outerHeight - window.innerHeight;
  // a full-screen window reports none, docked dev tools far too much: then Chrome's usual height
  const css = (bar >= 60 && bar <= 160 ? bar : 87) + (surface === "monitor" ? ((window.screen as { availTop?: number }).availTop ?? 0) : 0);
  // 2 px more, so no line of the bar shows once the picture is scaled
  return Math.min(MAX_CROP, (css * window.devicePixelRatio + 2) / height);
}

export default function useScreenShare(onEnded: () => void) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const current = useRef<MediaStream | null>(null);
  const surface = useRef<Surface | null>(null);
  const [cropTop, setCrop] = useState(0);
  const ended = useRef(onEnded);
  useEffect(() => {
    ended.current = onEnded;
  }, [onEnded]);

  const stop = useCallback(() => {
    current.current?.getTracks().forEach((t) => t.stop());
    current.current = null;
    setStream(null);
  }, []);

  /** true when a screen is now shared, false when the person cancelled Chrome's dialog */
  const start = useCallback(async () => {
    try {
      const s = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      current.current?.getTracks().forEach((t) => t.stop());
      s.getVideoTracks()[0]?.addEventListener("ended", () => {
        if (current.current !== s) return;
        current.current = null;
        setStream(null);
        ended.current();
      });
      current.current = s;
      const settings = s.getVideoTracks()[0]?.getSettings();
      // a shared tab has no bar in its picture
      const kind = settings?.displaySurface === "window" || settings?.displaySurface === "monitor" ? settings.displaySurface : null;
      surface.current = kind;
      setCrop(kind ? (savedCrops()[kind] ?? guessCrop(kind, settings?.height)) : 0);
      setStream(s);
      return true;
    } catch {
      return false;
    }
  }, []);

  const setCropTop = useCallback((value: number) => {
    setCrop(value);
    if (!surface.current) return;
    try {
      window.localStorage.setItem(CROP_STORE, JSON.stringify({ ...savedCrops(), [surface.current]: value }));
    } catch {}
  }, []);

  useEffect(() => () => current.current?.getTracks().forEach((t) => t.stop()), []);

  return { stream, start, stop, cropTop, setCropTop };
}
