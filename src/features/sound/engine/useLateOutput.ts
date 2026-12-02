"use client";

import { useEffect, useState } from "react";
import { getAudioContext } from "./context";
import { readDeviceChoice, subscribeDeviceChoice } from "./devices";
import { lateOutput, outputInUse, type LateOutput } from "./wireless";

/**
 * The output in use when it plays late (wireless headphones, a Bluetooth speaker), else null. Looked at again when a device is
 * plugged in or out, the output is chosen in the devices menu, or `again` changes (pass the mic state: names come with mic access).
 */
export function useLateOutput(again?: unknown): LateOutput | null {
  const [late, setLate] = useState<LateOutput | null>(null);
  useEffect(() => {
    const md = typeof navigator !== "undefined" ? navigator.mediaDevices : undefined;
    if (!md?.enumerateDevices) return;
    let live = true;
    const look = async () => {
      const all = await md.enumerateDevices().catch(() => []);
      // outputLatency is 0 until the output runs, and missing in Safari
      const ctx = getAudioContext();
      const next = lateOutput(outputInUse(all, readDeviceChoice().output?.id ?? null), ctx.outputLatency || 0);
      if (live) setLate((was) => (was?.name === next?.name && was?.lateMs === next?.lateMs ? was : next));
    };
    void look();
    md.addEventListener?.("devicechange", look);
    const off = subscribeDeviceChoice(() => void look());
    return () => {
      live = false;
      md.removeEventListener?.("devicechange", look);
      off();
    };
  }, [again]);
  return late;
}
