"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "@/components/Icon";
import { HUE_TONES, InfoTip, hueClass, type Hue } from "@/components/ui";
import type { Area } from "../../model/concepts";
import type { PlanAnswers } from "../answers";
import { rungsAt, topicsFor, type Rung, type Topic } from "../topics";

const RUNGS: Rung[] = [0, 1, 2, 3];

/** Each line's colour by how far along it is: red for "Not yet" up to green for the most able. */
const RUNG_HUE: Record<Rung, Hue> = { 0: "red", 1: "amber", 2: "teal", 3: "emerald" };

/** The level a player gives themselves in an area: its name and one line in the player's words. */
const LEVELS: { level: Rung; name: string; line: string }[] = [
  { level: 0, name: "New to it", line: "I haven't started yet" },
  { level: 1, name: "Beginner", line: "I've made a start" },
  { level: 2, name: "Intermediate", line: "I'm at home with the basics" },
  { level: 3, name: "Advanced", line: "I want the harder material" },
];

/** How far along a line is, as four bars: one lit for "Not yet", all four for the most able line. */
function Meter({ rung, fill }: { rung: Rung | undefined; fill?: string }) {
  return (
    <span aria-hidden className="flex shrink-0 items-end gap-0.5">
      {[0, 1, 2, 3].map((n) => <span key={n} className={`w-1 rounded-sm ${rung !== undefined && n <= rung ? fill : "bg-slate-700"}`} style={{ height: 5 + n * 3 }} />)}
    </span>
  );
}

/** The (i) beside a topic's name: why it is worth practicing, in a sentence or two (`Topic.why`). */
function Why({ topic }: { topic: Topic }) {
  return (
    <InfoTip label={`Why practice ${topic.label}`} align="center">
      <p>{topic.why}</p>
    </InfoTip>
  );
}

/**
 * One area's topics. Answered topics fold into small cards in a grid at the top, four to a row on a wide screen, each
 * with the topic's name and its picked line; a press on a card opens that topic again. Below them, one row per topic
 * still without an answer, and the open topic shows its description and its four lines in one column, easiest first.
 * A pick shows its tick a moment, then the topic folds into its card and the next topic without an answer opens (none
 * left: only the cards are left, the summary of the answers). A press on a row's head opens or closes it. A press on
 * the picked line clears it. Any topic may be left without an answer.
 * Lines, cards and level meters are coloured by level, red for "Not yet" to green for the most able.
 *
 * Above the topics, the level the player gives themselves in the area (`level`, `onLevel`). The host fills in the
 * topics outside that level's questions (`levelAnswers`), so they arrive as cards and the level's own topics as rows;
 * a beginner is offered three lines of each topic's four (`rungsAt`). Until a level is picked the topics are hidden,
 * unless some are answered already (answers from before the levels). The host remounts this on a new level (its key),
 * so the first topic without an answer opens.
 */
export default function TopicStep({ area, topics, onTopics, level, onLevel }: {
  area: Area;
  topics: PlanAnswers["topics"];
  onTopics: (t: PlanAnswers["topics"]) => void;
  level: Rung | undefined;
  onLevel: (level: Rung) => void;
}) {
  const list = topicsFor(area);
  const offered = rungsAt(level);
  const [openId, setOpenId] = useState<string | null>(() => list.find((t) => topics[t.id] === undefined)?.id ?? null);
  // the pick's tick shows this long before its topic folds into a card
  const wait = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(wait.current), []);
  const rows = useRef<Record<string, HTMLLIElement | null>>({});
  // a topic that opens below the fold of the scrolling step is brought into view
  useEffect(() => {
    if (openId) rows.current[openId]?.scrollIntoView({ block: "nearest" });
  }, [openId]);

  const toggle = (id: string) => {
    clearTimeout(wait.current);
    setOpenId((o) => (o === id ? null : id));
  };

  const pick = (id: string, rung: Rung) => {
    clearTimeout(wait.current);
    const next = { ...topics };
    if (next[id] === rung) {
      delete next[id];
      onTopics(next);
      return;
    }
    next[id] = rung;
    onTopics(next);
    const at = list.findIndex((t) => t.id === id);
    const after = [...list.slice(at + 1), ...list.slice(0, at)].find((t) => next[t.id] === undefined);
    wait.current = setTimeout(() => setOpenId(after?.id ?? null), 250);
  };

  const shown = level !== undefined || list.some((t) => topics[t.id] !== undefined) ? list : [];
  const folded = shown.filter((t) => topics[t.id] !== undefined && t.id !== openId);
  const rowsLeft = shown.filter((t) => topics[t.id] === undefined || t.id === openId);

  return (
    <div className="flex flex-col gap-3">
      <div role="radiogroup" aria-label="Level" className="grid grid-cols-2 gap-1.5 desk:grid-cols-4">
        {LEVELS.map((l) => (
          <button
            key={l.level}
            type="button"
            role="radio"
            aria-checked={level === l.level}
            onClick={() => onLevel(l.level)}
            className={`flex cursor-pointer flex-col items-start gap-1 rounded-lg border px-2.5 py-2 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 ${hueClass(RUNG_HUE[l.level], level === l.level)}`}
          >
            <span className="flex w-full items-center gap-1.5">
              <span className="min-w-0 flex-1 text-sm font-medium">{l.name}</span>
              <Meter rung={l.level} fill={HUE_TONES[RUNG_HUE[l.level]].fill} />
            </span>
            <span className="text-xs leading-tight opacity-80">{l.line}</span>
          </button>
        ))}
      </div>
      {level !== undefined && folded.length > 0 && (
        <p className="text-xs text-slate-500">{rowsLeft.length > 0 ? "The cards are filled in from the level. Press a card to change its answer." : "Press a card to change its answer."}</p>
      )}
      {folded.length > 0 && (
        <ul className="grid grid-cols-2 gap-1.5 desk:grid-cols-4">
          {folded.map((t) => {
            const rung = topics[t.id] as Rung;
            const tone = HUE_TONES[RUNG_HUE[rung]];
            return (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => toggle(t.id)}
                  title={t.lines[rung]}
                  className={`flex h-16 w-full cursor-pointer flex-col items-start gap-1 rounded-lg border px-2 py-1.5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 ${hueClass(RUNG_HUE[rung], true)}`}
                >
                  <span className="flex w-full items-center gap-1.5">
                    <span className="min-w-0 flex-1 truncate text-xs font-medium text-slate-100">{t.label}</span>
                    <Meter rung={rung} fill={tone.fill} />
                  </span>
                  <span className={`line-clamp-2 text-[11px] leading-tight ${tone.ink}`}>{t.lines[rung]}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {rowsLeft.length > 0 && (
        <ul className="flex flex-col gap-2">
          {rowsLeft.map((t) => {
            const rung = topics[t.id];
            const open = t.id === openId;
            return (
              <li key={t.id} ref={(el) => { rows.current[t.id] = el; }} className={`rounded-xl border transition-colors ${open ? "border-sky-400/50 bg-slate-900/80" : "border-slate-800 bg-slate-900/40"}`}>
                {/* the whole head opens the topic; the (i) beside the name only opens its note */}
                <div onClick={(e) => e.target === e.currentTarget && toggle(t.id)} className="flex w-full cursor-pointer items-center gap-2 py-2.5 pl-3 pr-3">
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={`topic-${t.id}-lines`}
                    onClick={() => toggle(t.id)}
                    className="cursor-pointer rounded text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400"
                  >
                    <span id={`topic-${t.id}`} className="text-sm font-medium text-slate-100">{t.label}</span>
                  </button>
                  <Why topic={t} />
                  <span aria-hidden className="pointer-events-none ml-auto flex items-center gap-3">
                    {!open && <span className="text-xs text-slate-500">No answer yet</span>}
                    <Icon name="chevron-down" size={14} className={`shrink-0 text-slate-500 ${open ? "rotate-180" : ""}`} />
                  </span>
                </div>
                {open && (
                  <div id={`topic-${t.id}-lines`} className="px-3 pb-3">
                    <p className="mb-2 text-sm text-slate-400">{t.desc}</p>
                    <div role="radiogroup" aria-labelledby={`topic-${t.id}`} className="flex flex-col gap-1.5">
                      {RUNGS.filter((r) => offered.includes(r) || rung === r).map((r) => (
                        <button
                          key={r}
                          type="button"
                          role="radio"
                          aria-checked={rung === r}
                          onClick={() => pick(t.id, r)}
                          className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-left text-sm leading-tight transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 ${hueClass(RUNG_HUE[r], rung === r)}`}
                        >
                          <Meter rung={r} fill={HUE_TONES[RUNG_HUE[r]].fill} />
                          <span className="flex-1">{t.lines[r]}</span>
                          {rung === r && <Icon name="check" size={16} className={`shrink-0 ${HUE_TONES[RUNG_HUE[r]].ink}`} />}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
