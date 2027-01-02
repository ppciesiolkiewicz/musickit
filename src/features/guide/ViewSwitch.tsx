"use client";

import type { ReactNode } from "react";
import { Button, Chip, InfoTip, SettingsPanelTop, SettingsRow } from "@/components/ui";
import { LEVELS, LEVEL_LABEL, levelToOffer, type Level } from "./levels";
import { markLevelOffered, useLevel, useLevelOffer } from "./useLevel";

/** What the three views show, for the (i) beside the switch: the same words wherever the switch is. */
export function ViewHelp() {
  return (
    <>
      <p>Simple shows only what you need to practise. Standard adds the everyday options. Advanced shows every control.</p>
      <p>The view is the same on every page.</p>
    </>
  );
}

const title = (l: Level) => `${LEVEL_LABEL[l]} view on every page`;

/**
 * The View switch: Simple, Standard or Advanced for the whole app. One component for every place it is drawn, so its
 * words never differ: `card` in the style picker (the picker's own plain colours, whatever the style), `row` as a
 * settings panel's first row, `inline` in a header's row of controls.
 */
export default function ViewSwitch({ look = "inline" }: { look?: "card" | "row" | "inline" }) {
  const { global, setGlobal } = useLevel();
  if (look === "card") {
    return (
      <div role="group" aria-label="View" className="mt-3 flex flex-wrap items-center justify-center gap-2 border-t border-[#e4e4e7] pt-2.5 text-[13px]">
        <span className="text-[#71717a]">View</span>
        <InfoTip label="What the view setting does" align="center"><ViewHelp /></InfoTip>
        {LEVELS.map((l) => (
          <button key={l} type="button" aria-pressed={global === l} onClick={() => setGlobal(l)} title={title(l)}
            className={`no-chrome rounded-full border px-3 py-1 ${global === l ? "border-[#18181b] bg-[#fff] font-semibold text-[#18181b]" : "border-[#e4e4e7] bg-[#f0f0f2] text-[#3f3f46] hover:text-[#18181b]"}`}>
            {LEVEL_LABEL[l]}
          </button>
        ))}
      </div>
    );
  }
  const chips = LEVELS.map((l) => <Chip key={l} on={global === l} onClick={() => setGlobal(l)} title={title(l)}>{LEVEL_LABEL[l]}</Chip>);
  if (look === "row") return <div data-tour="view-switch"><SettingsRow label="View" info={<ViewHelp />}>{chips}</SettingsRow></div>;
  return (
    <div role="group" aria-label="View" data-tour="view-switch" className="flex flex-wrap items-center gap-1.5">
      <span className="text-[11px] uppercase tracking-wider text-slate-500">View</span>
      <InfoTip label="What the view setting does"><ViewHelp /></InfoTip>
      {chips}
    </div>
  );
}

/** Puts the View switch at the top of every settings panel under it (the root layout): `ui/` knows nothing of the guide. */
export function ViewInPanels({ children }: { children: ReactNode }) {
  return <SettingsPanelTop value={<ViewSwitch look="row" />}>{children}</SettingsPanelTop>;
}

/**
 * The offer of the next view up, once the player has practised enough days in the one they are in (`levelToOffer`).
 * The screen never changes by itself: the player switches, or stays, and either way that view is not offered again.
 */
export function ViewOffer({ daysDone }: { daysDone: number }) {
  const { global, offered, loaded } = useLevelOffer();
  const { setGlobal } = useLevel();
  const next = loaded ? levelToOffer(global, offered, daysDone) : null;
  if (!next) return null;
  const take = () => {
    markLevelOffered(next);
    setGlobal(next);
  };
  const stay = () => markLevelOffered(next);
  return (
    <section role="status" className="flex flex-wrap items-start gap-3 rounded-2xl border border-l-4 border-slate-700 border-l-sky-400 bg-slate-900/80 p-4">
      <div className="min-w-0 flex-1">
        <h2 className="text-base text-slate-100">Try the {LEVEL_LABEL[next]} view</h2>
        <p className="text-sm text-slate-400">
          {next === "advanced" ? "The Advanced view shows every control on each page." : "The Standard view adds the everyday options to each page."} You can change the view at any time with the View selector in the settings.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={take}>Switch to {LEVEL_LABEL[next]}</Button>
        <Button onClick={stay}>Stay in {LEVEL_LABEL[global]}</Button>
      </div>
    </section>
  );
}
