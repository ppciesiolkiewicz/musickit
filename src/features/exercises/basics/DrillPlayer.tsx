"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "@/components/Icon";
import { Hint, KeyCap } from "@/components/ui";
import { useSpaceKey } from "@/components/practice/toolKeys";
import { mostlyShown, useBringIntoView } from "@/components/practice/bringIntoView";
import { useCoverage } from "@/features/guide/useCoverage";
import { useLevelAtLeast } from "@/features/guide/Tier";
import { clickAt } from "@/features/instruments/click/click";
import { getAudioContext, getOutputBus, midiToHz, preloadInstrument, scheduleNote, takeAudioFocus, wakeAudio } from "@/features/sound";
import { useWidth } from "../play-along/views/common";
import { stepMidi, type DrillStep } from "./drills";

/** What the drill sounds: its notes and the metronome's click, each muted on its own. */
type Sound = "notes" | "click";
const SOUNDS: { id: Sound; label: string; icon: "guitar" | "metronome"; what: string }[] = [
  { id: "notes", label: "Notes", icon: "guitar", what: "the notes of the drill" },
  { id: "click", label: "Click", icon: "metronome", what: "the metronome" },
];

/** The guitar the drill's notes sound on: the clean electric guitar samples. */
const GUITAR = "METAL_GUITAR";

/**
 * A plucked note on a metronome click (accented on the first note of a group), each only when `heard`; `soft` for a
 * hammered or pulled one, quieter, as a note sounded by the fretting hand is. Sounds on the guitar samples, or on a
 * small synth while they are still loading.
 */
function pluck(midi: number, soft: boolean, accent: boolean, heard: Record<Sound, boolean>, seconds: number) {
  const ctx = getAudioContext();
  const at = ctx.currentTime + 0.02;
  if (heard.click) clickAt(ctx, getOutputBus(), at, accent);
  if (!heard.notes) return;
  if (scheduleNote({ instrumentId: GUITAR, midi, when: at, duration: Math.min(1.2, seconds), velocity: soft ? 0.6 : 0.9, destination: getOutputBus() })) return;
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  osc.type = "sawtooth";
  osc.frequency.value = midiToHz(midi);
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(soft ? 1400 : 3000, at);
  filter.frequency.exponentialRampToValueAtTime(600, at + 0.5);
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(soft ? 0.09 : 0.16, at + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, at + 0.6);
  osc.connect(filter).connect(gain).connect(getOutputBus());
  osc.start(at);
  osc.stop(at + 0.65);
}

/** Clicks of count-in before the first note: one bar of four. */
const COUNT_IN = 4;

/** A count-in click alone, accented on the first of the bar, only when the click is heard. */
function countClick(accent: boolean, heard: Record<Sound, boolean>) {
  const ctx = getAudioContext();
  if (heard.click) clickAt(ctx, getOutputBus(), ctx.currentTime + 0.02, accent);
}

const STRING_NAMES = ["e", "B", "G", "D", "A", "E"];
const ROW = 24;
/** The column's width and the room left of the staff; a phone gets slightly narrower ones, so two groups of four fit a row. */
const WIDE = { LEFT: 54, COL: 36 };
const MIN_COL = 31, PHONE_LEFT = 50;
/** The staff's top line: lower when a row of H and P marks sits above it. */
const TOP_PLAIN = 16, TOP_LEGATO = 34;
const LEGATO_WORD = { H: "hammer on", P: "pull off" } as const;

/** The row under the tab: the fretting finger or the pick stroke. */
export type Under = "finger" | "pick";

/**
 * The drill as six-line tab (high e on top), one column per note, wrapped to the width; under the staff the fretting
 * finger and the pick stroke of each note, or only the `under` one. A bar line every `group` notes; rows break on a group.
 */
function DrillTab({ steps, at, group, under }: { steps: DrillStep[]; at: number; group: number; under?: Under }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const pair = Math.floor((width - PHONE_LEFT - 10) / (group * 2));
  const { LEFT, COL } = width < WIDE.LEFT + 10 + group * 2 * WIDE.COL && pair >= MIN_COL ? { LEFT: PHONE_LEFT, COL: Math.min(WIDE.COL, pair) } : WIDE;
  const fit = Math.max(1, Math.floor((width - LEFT - 10) / COL));
  const perRow = fit >= group ? fit - (fit % group) : fit;
  const showFinger = under !== "pick" && steps.some((s) => s.finger);
  const showStroke = under !== "finger" && steps.some((s) => s.stroke);
  const marks = (["H", "P"] as const).filter((m) => steps.some((s) => s.legato === m));
  const TOP = marks.length ? TOP_LEGATO : TOP_PLAIN;
  const staffBottom = TOP + 5 * ROW;
  const fingerY = staffBottom + 24, strokeY = fingerY + (showFinger ? 22 : 0);
  const H = (showStroke ? strokeY : showFinger ? fingerY : staffBottom) + 16;
  const first = steps[0];
  const stringName = first ? ["high e", "B", "G", "D", "A", "low E"][first.string - 1] : "";
  const rows = Array.from({ length: Math.ceil(steps.length / perRow) }, (_, r) => r * perRow);
  // the row playing comes into view as the drill reaches it, unless the player has scrolled away from the one before
  const playingRow = at < 0 ? -1 : Math.floor(at / perRow);
  const bringIntoView = useBringIntoView();
  const lastRow = useRef(-1);
  useEffect(() => {
    const before = lastRow.current;
    lastRow.current = playingRow;
    const box = ref.current;
    if (playingRow < 0 || before === playingRow || !box) return;
    const drawn = box.querySelectorAll(":scope > svg");
    if (before < 0 || (drawn[before] && mostlyShown(drawn[before]))) bringIntoView(drawn[playingRow]);
  }, [playingRow, bringIntoView, ref]);

  return (
    <div ref={ref} className="flex w-full flex-col gap-4">
      <div aria-label="Legend" className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-slate-400">
        <span className="flex items-center gap-2">
          <span className="inline-flex h-5 min-w-[22px] items-center justify-center rounded bg-slate-950 px-1 font-mono text-[15px] font-semibold text-slate-100 ring-1 ring-slate-700">{first?.fret}</span>
          {first?.fret ? `fret ${first.fret} on the ${stringName} string` : `the open ${stringName} string`}
        </span>
        {showFinger && first?.finger && (
          <span className="flex items-center gap-2">
            <span className="font-mono text-[15px] font-semibold text-amber-300">{first.finger}</span>
            {`press it with finger ${first.finger}`}
          </span>
        )}
        {showStroke && first?.stroke && (
          <span className="flex items-center gap-2">
            <span className="font-mono text-[15px] text-slate-300">{first.stroke === "D" ? "↓" : "↑"}</span>
            {first.stroke === "D" ? "pick down (↑ up)" : "pick up (↓ down)"}
          </span>
        )}
        {marks.map((m) => (
          <span key={m} className="flex items-center gap-2">
            <span className="font-mono text-[15px] font-semibold text-sky-300">{m}</span>
            {`${LEGATO_WORD[m]}, no pick`}
          </span>
        ))}
      </div>
      {rows.map((first) => {
        const row = steps.slice(first, first + perRow);
        const W = LEFT + row.length * COL + 10;
        const x = (i: number) => LEFT + i * COL + COL / 2;
        return (
          <svg key={first} viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label="Tab" className="max-w-full font-mono">
            {STRING_NAMES.map((nm, i) => (
              <g key={nm + i}>
                <text x={LEFT - 10} y={TOP + i * ROW} textAnchor="end" dominantBaseline="central" fontSize={14} fill="var(--color-slate-400)">{nm}</text>
                <line x1={LEFT} x2={W - 10} y1={TOP + i * ROW} y2={TOP + i * ROW} stroke="var(--color-slate-700)" />
              </g>
            ))}
            {row.map((_, i) => ((first + i) % group === 0 ? <line key={`b${i}`} x1={LEFT + i * COL} x2={LEFT + i * COL} y1={TOP} y2={staffBottom} stroke="var(--color-slate-600)" /> : null))}
            <line x1={W - 10} x2={W - 10} y1={TOP} y2={staffBottom} stroke="var(--color-slate-600)" />
            {showFinger && <text x={LEFT - 10} y={fingerY} textAnchor="end" dominantBaseline="central" fontSize={LEFT === WIDE.LEFT ? 12 : 11} fill="var(--color-slate-400)">finger</text>}
            {showStroke && <text x={LEFT - 10} y={strokeY} textAnchor="end" dominantBaseline="central" fontSize={12} fill="var(--color-slate-400)">pick</text>}
            {row.map((s, i) => {
              const now = first + i === at;
              const y = TOP + (s.string - 1) * ROW;
              return (
                <g key={i}>
                  {s.legato && (
                    // the slur from the note before (when it is on this row) and the H or P over it, as tab books write them
                    <>
                      {i > 0 && <path d={`M ${x(i - 1) + 6} ${y - 11} Q ${x(i) - COL / 2} ${y - 22} ${x(i) - 6} ${y - 11}`} fill="none" stroke={now ? "var(--color-sky-200)" : "var(--color-sky-400)"} strokeWidth={1.5} />}
                      <text x={i > 0 ? x(i) - COL / 2 : x(i)} y={TOP - 24} textAnchor="middle" dominantBaseline="central" fontSize={13} fontWeight={700} fill={now ? "var(--color-sky-200)" : "var(--color-sky-300)"}>{s.legato}</text>
                    </>
                  )}
                  {now && <rect x={x(i) - COL / 2 + 2} y={TOP - 8} width={COL - 4} height={H - TOP} rx={4} fill="var(--color-sky-500)" fillOpacity={0.2} />}
                  <rect x={x(i) - 11} y={y - 10} width={22} height={20} rx={4} fill="var(--color-slate-950)" />
                  <text x={x(i)} y={y} textAnchor="middle" dominantBaseline="central" fontSize={16} fontWeight={600} fill={now ? "var(--color-sky-200)" : "var(--color-slate-100)"}>{s.fret}</text>
                  {showFinger && s.finger && <text x={x(i)} y={fingerY} textAnchor="middle" dominantBaseline="central" fontSize={15} fontWeight={600} fill={now ? "var(--color-sky-200)" : "var(--color-amber-300)"}>{s.finger}</text>}
                  {showStroke && s.stroke && <text x={x(i)} y={strokeY} textAnchor="middle" dominantBaseline="central" fontSize={16} fill={now ? "var(--color-sky-200)" : "var(--color-slate-300)"}>{s.stroke === "D" ? "↓" : "↑"}</text>}
                </g>
              );
            })}
          </svg>
        );
      })}
    </div>
  );
}

/** A small switch of the player's bar: lit when `on`, sky for what is shown, amber for a sound that is muted. */
const toggle = (on: boolean, tone: "sky" | "amber") =>
  `flex h-8 min-w-8 pointer-coarse:h-9 items-center justify-center gap-1.5 rounded-lg border px-1.5 transition ${on ? (tone === "sky" ? "border-sky-400/70 bg-sky-500/20 text-sky-100" : "border-amber-400/60 bg-amber-500/15 text-amber-200") : "border-slate-700 text-slate-300 hover:border-slate-500"}`;

/**
 * A drill as tab (fret on its string, the finger and pick stroke under it) with a play button: the notes sound one per beat at `bpm`,
 * each on a metronome click (accented at the start of each group), round and round, the playing cell lit, after a bar of count-in clicks. `hint` says what to watch for. `show` fixes the row under the tab to the finger or the pick stroke; unset, and when
 * the drill has both, a Finger / Pick switch lets the student choose, starting on finger. Follow lights the playing note or
 * leaves the tab still; Notes and Click mute the drill's notes and the metronome, each alone, while the beat keeps going.
 */
function Player({ steps, bpm, hint, group = 4, show }: { steps: DrillStep[]; bpm: number; hint: string; group?: number; show?: Under }) {
  const both = steps.some((s) => s.finger) && steps.some((s) => s.stroke);
  const [chosen, setChosen] = useState<Under>("finger");
  const under = show ?? (both ? chosen : undefined);
  useCoverage({ hints: 3 });
  const [follow, setFollow] = useState(true);
  const [heard, setHeard] = useState<Record<Sound, boolean>>({ notes: true, click: true });
  // the running beat reads what is heard now, so a mute lands on the next note without a restart
  const heardNow = useRef(heard);
  useEffect(() => { heardNow.current = heard; }, [heard]);
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(0);
  // beats of count-in left; 0 once the drill's notes have started
  const [counting, setCounting] = useState(0);
  // Standard controls, each kept at Simple while it is off its default, so it can be put back
  const showFollow = useLevelAtLeast("standard", "Follow button", !follow);
  const showSounds = useLevelAtLeast("standard", "Sounds mute buttons", !heard.notes || !heard.click);
  const showUnder = useLevelAtLeast("standard", "Finger and Pick switch", chosen === "pick");
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const release = useRef<(() => void) | null>(null);

  const stop = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    release.current?.();
    release.current = null;
    setPlaying(false);
    setCounting(0);
  };
  useEffect(() => stop, []);

  const start = async () => {
    await wakeAudio();
    // the guitar loads during the count-in; until it has, the notes sound on the synth
    void preloadInstrument(GUITAR).catch(() => undefined);
    release.current = takeAudioFocus(stop);
    let i = -COUNT_IN;
    const tick = () => {
      if (i < 0) {
        countClick(i === -COUNT_IN, heardNow.current);
        setCounting(-i);
        i++;
        return;
      }
      setCounting(0);
      const s = steps[i % steps.length];
      pluck(stepMidi(s), !!s.legato, (i % steps.length) % group === 0, heardNow.current, 60 / bpm);
      setAt(i % steps.length);
      i++;
    };
    tick();
    timer.current = setInterval(tick, 60000 / bpm);
    setPlaying(true);
  };
  const playStop = () => (playing ? stop() : void start());
  const { ref: spaceRef, armed: spaceArmed } = useSpaceKey(playStop);

  return (
    <div ref={spaceRef} className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/40 p-3">
      {/* on a phone the tab is taller than the screen: the buttons stay at the top while it scrolls */}
      <div className="flex flex-wrap items-center gap-3 max-sm:sticky max-sm:top-2 max-sm:z-10 max-sm:-mx-1 max-sm:rounded-lg max-sm:bg-slate-900/95 max-sm:p-1">
        <Hint title={playing ? "Stop" : "Play"} description="Starts the metronome with a bar of count-in, then sounds the drill with it, one note per beat, lighting the note playing.">
          <button type="button" data-tour="drill-play" onClick={playStop} aria-label={playing ? "Stop" : "Play"} title={playing ? "Stop" : "Play"}
            className="rounded-lg border border-sky-400/70 bg-sky-500/20 p-2 text-sky-100 pointer-coarse:p-3">
            <Icon name={playing ? "square" : "play"} size={16} />
          </button>
        </Hint>
        {spaceArmed && <KeyCap className="-ml-1.5 hidden text-slate-400 md:inline">Space</KeyCap>}
        {showFollow && <Hint title="Follow" description="Lights the note playing as the drill moves along the tab. Switch it off to keep the tab still and find your own place.">
          <button type="button" data-tour="drill-follow" aria-pressed={follow} title={follow ? "Stop lighting the note playing" : "Light the note playing"} onClick={() => setFollow(!follow)} className={toggle(follow, "sky")}>
            <Icon name="eye" size={14} />
            <span className={`text-[11px] ${follow ? "" : "line-through"}`}>Follow</span>
          </button>
        </Hint>}
        {/* what is heard, in one frame under a speaker badge, as on the sing-along player */}
        {showSounds && <span role="group" aria-label="Sounds" data-tour="drill-sounds" className="relative inline-flex items-center gap-1 rounded-xl border border-slate-800 p-1 pl-6">
          <Icon name="volume-2" size={12} className="absolute left-1.5 top-1/2 -translate-y-1/2 text-slate-500" />
          {SOUNDS.map((l) => {
            const on = heard[l.id];
            return (
              <Hint key={l.id} title={`Mute ${l.label.toLowerCase()}`} description={`Silences ${l.what}. The beat keeps going.`}>
                <button type="button" aria-pressed={!on} title={on ? `Mute ${l.what}` : `Hear ${l.what}`} aria-label={on ? `Mute ${l.what}` : `Hear ${l.what}`} onClick={() => setHeard((h) => ({ ...h, [l.id]: !h[l.id] }))} className={toggle(!on, "amber")}>
                  <Icon name={l.icon} size={14} />
                  <span className={`text-[11px] ${on ? "" : "line-through"}`}>{l.label}</span>
                </button>
              </Hint>
            );
          })}
        </span>}
        {counting > 0 && <span aria-live="polite" className="text-sm font-semibold text-sky-200">Count-in: {COUNT_IN - counting + 1}</span>}
        <span className="text-sm text-slate-300 max-sm:hidden">{bpm} bpm, one note per beat · {hint}</span>
        {!show && both && showUnder && (
          <div role="group" aria-label="Under the tab" className="ml-auto flex overflow-hidden rounded-lg border border-slate-700 text-xs">
            {(["finger", "pick"] as const).map((u) => (
              <button key={u} type="button" aria-pressed={chosen === u} onClick={() => setChosen(u)}
                className={chosen === u ? "bg-slate-700 px-2.5 py-1 text-slate-100 pointer-coarse:min-h-9" : "px-2.5 py-1 text-slate-400 pointer-coarse:min-h-9 hover:text-slate-200"}>
                {u === "finger" ? "Finger" : "Pick"}
              </button>
            ))}
          </div>
        )}
      </div>
      <p className="text-sm text-slate-300 sm:hidden">{bpm} bpm, one note per beat · {hint}</p>
      <div data-tour="drill-tab"><DrillTab steps={steps} at={playing && follow && !counting ? at : -1} group={group} under={under} /></div>
    </div>
  );
}

/** The drill player; a new drill or tempo starts it afresh (and stops the old one). */
export const DrillPlayer = (p: { steps: DrillStep[]; bpm: number; hint: string; group?: number; show?: Under }) => <Player key={`${p.bpm}:${p.steps.map((s) => `${s.string}.${s.fret}`).join()}`} {...p} />;
