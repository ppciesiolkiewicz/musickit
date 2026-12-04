"use client";

import { useEffect, useState } from "react";
import Icon from "@/components/Icon";
import { Button, DropdownSection, Notice, SettingsRow, Slider } from "@/components/ui";
import { playAheadFor, useLateOutput } from "@/features/sound";
import { DOT_LAG_MS } from "@/components/theory/singing/MelodyStaff";
import { useLevelAtLeast } from "@/features/guide/Tier";
import type { RowLook } from "./rows";
import { savedSetting } from "./savedSetting";

export const MAX_LAG_MS = 1000;

/**
 * The play-ahead: how far behind the playhead your voice is drawn, in ms, to make up for the mic's delay. One setting
 * in this browser for the staff, the singing pages and the lip roll (`singing.lag`).
 */
export const usePlayAhead = savedSetting<number>("singing.lag", DOT_LAG_MS, (v) => typeof v === "number" && v >= 0 && v <= MAX_LAG_MS);

const INFO = <>How far behind the playhead your voice is drawn. Raise it when your line runs late against the tone.</>;

/**
 * The play-ahead slider, as a panel row ("bar") or a section of the sliders button ("menu"). An Advanced control on every
 * page (it makes up for the mic's delay); it stays in view once it has been moved, so it can be put back.
 */
export function PlayAheadRow({ look = "bar" }: { look?: RowLook }) {
  const [ms, setMs] = usePlayAhead();
  const shown = useLevelAtLeast("advanced", "Play-ahead", ms !== DOT_LAG_MS);
  const slider = (
    <span className="flex items-center gap-2">
      <Slider min={0} max={MAX_LAG_MS} step={10} value={ms} onChange={setMs} size="sm" className="w-40" aria-label="Play-ahead" />
      <span className="whitespace-nowrap text-xs tabular-nums text-slate-500">{ms} ms</span>
    </span>
  );
  if (!shown) return null;
  if (look === "bar") return <SettingsRow label="Play-ahead" info={INFO}>{slider}</SettingsRow>;
  return <DropdownSection title="Play-ahead" info={INFO}>{slider}</DropdownSection>;
}

/** one notice on a page of many tunes: the first that mounts shows it, the next takes over when it goes */
const holders: symbol[] = [];
const holderListeners = new Set<() => void>();
function useFirstOnPage(): boolean {
  const [me] = useState(() => Symbol("late-notice"));
  const [first, setFirst] = useState(false);
  useEffect(() => {
    const update = () => setFirst(holders[0] === me);
    holders.push(me);
    holderListeners.add(update);
    holderListeners.forEach((l) => l());
    return () => {
      holders.splice(holders.indexOf(me), 1);
      holderListeners.delete(update);
      holderListeners.forEach((l) => l());
    };
  }, [me]);
  return first;
}

const useDismissedLate = savedSetting<string[]>("singing.lateDismissed", [], (v) => Array.isArray(v) && v.every((x) => typeof x === "string"));

/**
 * The offer of a bigger play-ahead when the sound goes to an output that plays late (wireless headphones, a Bluetooth
 * speaker). Shown at every view, since the one button is all it takes; gone once the play-ahead is that big, or "Not now"
 * is pressed for that device. `listening` is the mic state: device names come with mic access, so it looks again then.
 */
export function LateOutputNotice({ listening }: { listening?: boolean }) {
  const first = useFirstOnPage();
  const late = useLateOutput(listening);
  const [ms, setMs] = usePlayAhead();
  const [dismissed, setDismissed] = useDismissedLate();
  if (!late || !first) return null;
  const want = playAheadFor(late, DOT_LAG_MS, MAX_LAG_MS);
  const key = late.name || "unnamed";
  if (ms >= want || dismissed.includes(key)) return null;
  return (
    <Notice tone="warn" icon={<Icon name="headphones" size={16} />}>
      <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="min-w-0 flex-1 basis-64">
          <strong className="font-semibold text-slate-100">The sound comes late on {late.name || "this output"}.</strong> You sing with what you hear, so your line runs behind the tune. A bigger play-ahead puts it back in place.
        </span>
        <span className="flex gap-2">
          <Button size="sm" onClick={() => setMs(want)}>Use {want} ms play-ahead</Button>
          <Button size="sm" onClick={() => setDismissed([...dismissed, key])}>Not now</Button>
        </span>
      </span>
    </Notice>
  );
}
