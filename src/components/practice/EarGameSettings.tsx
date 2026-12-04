"use client";

import type { ReactNode } from "react";
import { Chip, DropdownSection, SettingsRow } from "@/components/ui";
import { INTERVALS } from "@/lib/chordKit/intervals";
import { CHANGE_LEVELS, EAR_LEVELS, activeAnswers, levelSemis, type Direction, type EarSettings } from "@/lib/practice/earGame";
import { DirectionChips } from "./DirectionChips";
import { useLevelAtLeast } from "@/features/guide/Tier";

const DIRS: Direction[] = ["up", "down", "together"];
const ONE_TO_TWELVE = INTERVALS.filter((i) => i.semis >= 1 && i.semis <= 12);

/**
 * The ear game's own settings: for intervals Level, Intervals, Span and Direction, for chord changes Level; chord quality has none. Controlled:
 * `settings` and `onChange(patch)` are the host's. `look`: "bar" rows of a page's `SettingsPanel`, "menu" sections of a
 * sliders button. For intervals only Level shows in Simple: Custom, Intervals and Direction are Standard controls and Span
 * an Advanced one, and each stays while it is set to something other than where it starts.
 */
export function EarGameSettings({ settings: s, onChange, look = "bar" }: { settings: EarSettings; onChange: (patch: Partial<EarSettings>) => void; look?: "bar" | "menu" }) {
  const customSet = useLevelAtLeast("standard", "Custom level and Intervals row", !!s.custom);
  const direction = useLevelAtLeast("standard", "Direction row", s.direction !== "up");
  const span = useLevelAtLeast("advanced", "Span row", s.wide);
  if (s.kind === "chord") return null;
  const answers = activeAnswers(s);
  const toggleCustom = (semis: number) => {
    const cur = s.custom ?? levelSemis(s.level);
    const set = cur.includes(semis) ? cur.filter((x) => x !== semis) : [...cur, semis];
    if (set.length) onChange({ custom: set });
  };
  // the first Custom starts from the level it came from
  const pickCustom = () => {
    if (!s.custom) onChange({ custom: levelSemis(s.level) });
  };
  const row = (label: string, info: string, chips: ReactNode) => look === "bar"
    ? <SettingsRow label={label} info={info}>{chips}</SettingsRow>
    : <DropdownSection title={label} info={info}><div className="flex flex-wrap gap-1.5">{chips}</div></DropdownSection>;
  if (s.kind === "change") return row("Level", "Each level adds chords to the ones before. Start with IV and V, the 4 and 5 chords, then add vi, the 6 chord. A capital numeral is a major chord and a small one is minor.",
    CHANGE_LEVELS.map((l) => <Chip key={l.n} on={s.level === l.n} onClick={() => onChange({ level: l.n })} title={l.label}>{l.n}</Chip>));
  return (
    <>
      {row("Level", `Each level adds intervals to the ones before. Start with the 5th and octave, the most open sounds, then the 3rds that make chords major or minor.${customSet ? " Custom lets you pick your own." : ""}`, <>
        {EAR_LEVELS.map((l) => <Chip key={l.n} on={!s.custom && s.level === l.n} onClick={() => onChange({ level: l.n, custom: null })} title={l.label}>{l.n}</Chip>)}
        {customSet && <Chip on={!!s.custom} onClick={pickCustom}>Custom</Chip>}
      </>)}
      {customSet && row("Intervals", "The intervals the questions use. Pick Custom to choose them yourself: when two keep getting mixed up, train only those two. m is minor, M is major, P is perfect and TT is the tritone.",
        ONE_TO_TWELVE.filter((i) => s.custom || answers.includes(i.short)).map((i) => (
          <Chip key={i.semis} disabled={!s.custom} on={answers.includes(i.short)} onClick={() => toggleCustom(i.semis)}
            title={!s.custom ? `The ${i.name}: pick Custom to change the set` : answers.includes(i.short) ? (answers.length > 1 ? `Leave out the ${i.name}` : "At least one interval") : `Ask the ${i.name} too`}>{i.short}</Chip>
        )))}
      {span && row("Span", "Within an octave, or sometimes an octave wider (a 9th for a 2nd). Wider is harder: answer with the simple interval name.", <>
        <Chip on={!s.wide} onClick={() => onChange({ wide: false })}>Within an octave</Chip>
        <Chip on={s.wide} onClick={() => onChange({ wide: true })}>Multi-octave</Chip>
      </>)}
      {direction && row("Direction", "Rising plays the low note first, Falling plays the high note first, and Together plays both at once.",
        <DirectionChips options={DIRS} value={s.direction} onChange={(direction) => onChange({ direction })} />)}
    </>
  );
}
