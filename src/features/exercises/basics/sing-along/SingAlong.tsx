"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Icon from "@/components/Icon";
import InputChip from "@/components/InputChip";
import usePhone from "@/components/usePhone";
import { ToolHeadphonesHint } from "@/components/practice/exerciseStep";
import { DropdownSection, Hint, HintToggle, KeyCap } from "@/components/ui";
import { useSpaceKey } from "@/components/practice/toolKeys";
import { useToolClock } from "@/components/practice/toolClock";
import { useBringIntoView } from "@/components/practice/bringIntoView";
import { useToolControlsShown } from "@/components/practice/toolControls";
import { useCoverage } from "@/features/guide/useCoverage";
import { useLevelAtLeast } from "@/features/guide/Tier";
import { LateOutputNotice, PlayAheadRow, ToolSettings, Volume, usePlayAhead } from "@/features/settings";
import { useExerciseSetting } from "@/components/practice/exerciseSettings";
import { useAccuracy } from "@/features/theory/useAccuracy";
import type { Clef } from "@/features/theory/piano/staff";
import type { Ladder } from "@/features/theory/singing";
import type { PlacedNote } from "@/features/theory/singingMelodies";
import type { MelodyChord } from "@/features/theory/melodyChords";
import LoopStrip from "./LoopStrip";
import { passAt } from "./passes";
import PianoRoll from "./PianoRoll";
import StreamStaff from "./StreamStaff";
import { useSingAlong, type Layer } from "./useSingAlong";

/** full screen draws the view bigger for the screen's height, never under 1.2 times */
const scaleFor = (h: number) => Math.max(1.2, Math.min(2.4, h / 380));
/** on a phone also by its width, so a few beats show ahead of the bar upright and the rows stay readable on its side */
const phoneScaleFor = (w: number, h: number) => Math.min(scaleFor(h), Math.max(1.15, Math.min(1.6, w / 330)));
/** a sideways drag this long (px), more sideways than up or down, steps to the previous or next tune */
const SWIPE_PX = 60;

/** room a page's folded settings bar takes at the top of a phone (px), above and below a player centred on the screen */
const UNDER_BAR = 140;

const noSubscribe = () => () => {};

/** previous and next in a list of tunes, for full screen: arrows on its margins, ← and →, and a swipe */
export interface SingAlongNav {
  prev?: () => void;
  next?: () => void;
  /** where this tune is in the list ("3 / 40") */
  label?: ReactNode;
}

function MarginArrow({ side, onClick }: { side: "left" | "right"; onClick?: () => void }) {
  const title = side === "left" ? "Previous (←)" : "Next (→)";
  return (
    <button type="button" onClick={onClick} disabled={!onClick} title={title} aria-label={title}
      className={`absolute top-1/2 z-10 grid h-16 w-10 -translate-y-1/2 place-items-center rounded-xl border border-slate-800 bg-slate-900/70 text-slate-300 transition hover:border-slate-500 hover:text-slate-100 disabled:opacity-25 max-sm:top-auto max-sm:bottom-3 max-sm:h-12 max-sm:w-14 max-sm:translate-y-0 sm:w-12 ${side === "left" ? "left-3 sm:left-2" : "left-20 sm:left-auto sm:right-2"}`}>
      <Icon name={side === "left" ? "chevron-left" : "chevron-right"} size={22} />
    </button>
  );
}

/** `on` is a switch's state (pressed, and lit); `lit` lights a plain button without making it a switch (Play) */
function IconButton({ on, lit: litProp, tone = "sky", big, title, onClick, disabled, children }: { on?: boolean; disabled?: boolean; lit?: boolean; tone?: "sky" | "emerald" | "amber"; big?: boolean; title: string; onClick: () => void; children: ReactNode }) {
  const lit = { sky: "border-sky-400/70 bg-sky-500/20 text-sky-100", emerald: "border-emerald-400/70 bg-emerald-500/25 text-emerald-100", amber: "border-amber-400/60 bg-amber-500/15 text-amber-200" }[tone];
  return (
    <button type="button" onClick={onClick} disabled={disabled} title={title} aria-label={title} aria-pressed={on}
      className={`flex items-center justify-center rounded-lg border transition ${big ? "h-11 min-w-14 gap-2 px-3" : "h-8 min-w-8 gap-1.5 px-1.5 pointer-coarse:h-9 pointer-coarse:min-w-9"} ${on || litProp ? lit : "border-slate-700 text-slate-300 hover:border-slate-500"} disabled:pointer-events-none disabled:opacity-40`}>
      {children}
    </button>
  );
}

const VIEWS: { id: "staff" | "roll"; label: string; icon: "music" | "piano"; what: string }[] = [
  { id: "staff", label: "Staff", icon: "music", what: "Shows the notes as written." },
  { id: "roll", label: "Piano roll", icon: "piano", what: "Shows each note as a bar at its pitch and keeps the line your voice took." },
];

const LAYERS: { id: Layer; label: string; icon: "piano" | "music" | "metronome"; what: string }[] = [
  { id: "tune", label: "Tune", icon: "piano", what: "the tune on the piano" },
  { id: "chords", label: "Chords", icon: "music", what: "the chords under the tune" },
  { id: "click", label: "Click", icon: "metronome", what: "the metronome on the tune's beats" },
];

/**
 * A tune to sing along: one Play button that turns into Pause while the tune plays and into Resume while it is paused
 * (the Space key cap inside it, so Space pauses and plays on), a Stop beside it (always there, so nothing moves; off until a tune plays), and the
 * mic (any button switches it on; plain, so Play is the one green button); mute buttons for the tune, its chords (when it has them)
 * and the metronome together in a frame under a speaker badge, each on or off while it plays, the bar running either way; a loop over a part of
 * the tune set on a strip of the whole tune (on by default, over all of it; the strip shows only while looping), and the tune drawn on an endless staff or
 * as a piano roll that keeps the line the voice took, switched beside the mute buttons. The play-ahead is the player's saved one, its slider under the sliders button. Full screen is a page modal (Esc closes it), drawn big, the notes
 * sliding under a bar that stays put so the voice dot holds its place. It is the same player moved over the page, so a
 * tune playing plays on into full screen and back out of it. Key it by the tune: a new one starts over (a new tempo does not).
 * The (?) arms a shared `HintProvider` (from a host up the tree, e.g. the singing page): once armed, hovering a
 * control (or tapping it, on touch) shows what it does instead of firing it.
 */
export default function SingAlong({ notes, chords, ladder, clef, beatMs, click, listen, tapped, onNote, info, cents: centsProp, lagMs: lagProp, full: fullProp, onFull, nav, tools, settings, hostSettings = false, onPlay }: {
  notes: PlacedNote[];
  chords: MelodyChord[];
  /** the metronome heard from the start; off by default */
  click?: boolean;
  /** the mic goes on when this turns true (or the tune mounts with it) and off when it turns false, e.g. as the tune is picked in a list */
  listen?: boolean;
  ladder: Ladder;
  clef: Clef;
  beatMs: number;
  tapped: number | null;
  onNote: (i: number) => void;
  /** words about the tune, after the buttons; a function gets the tune's beat playing (null when stopped) */
  info: ReactNode | ((at: number | null) => ReactNode);
  /** within this many cents counts as on the note (the student's accuracy setting when left out) */
  cents?: number;
  /** how far the voice dot runs behind the bar (the player's saved play-ahead when left out) */
  lagMs?: number;
  /** full screen held by the caller (with `onFull`), so it stays open across tunes; left out, the player keeps its own */
  full?: boolean;
  onFull?: (on: boolean) => void;
  /** previous and next tune while full screen */
  nav?: SingAlongNav;
  /** more controls, in the settings dropdown (a share button, …) */
  tools?: ReactNode;
  /** settings shown on a line under the buttons while full screen (tempo, accuracy, …) */
  settings?: ReactNode;
  /** the page holds accuracy and play-ahead in its settings panel: the tool keeps the volume and its own (share). The panel there has the play-along tools, whose own Volume would sit beside the app's */
  hostSettings?: boolean;
  /** Play was pressed (by button or Space), e.g. a list picks this tune */
  onPlay?: () => void;
}) {
  useCoverage({ hints: 9 });
  const total = notes[notes.length - 1].at + notes[notes.length - 1].beats;
  // looping a part is a Standard control; hidden, the clock loops the whole tune
  const looping = useLevelAtLeast("standard", "Loop button and Accuracy setting");
  const advanced = useLevelAtLeast("advanced", "Play-ahead and Share in the settings");
  const { focus, ...sa } = useSingAlong({ notes, chords, beatMs, total, click, listen, loopControl: looping });
  const [look, setLook] = useExerciseSetting("view");
  const [storedLag] = usePlayAhead();
  const lagMs = lagProp ?? storedLag;
  const [storedCents] = useAccuracy();
  const cents = centsProp ?? storedCents;
  const [ownFull, setOwnFull] = useState(false);
  const full = fullProp ?? ownFull;
  const setFull = (on: boolean) => (onFull ? onFull(on) : setOwnFull(on));
  // full screen is a Standard control; while it is open its button stays, so it can be closed
  const canFull = useLevelAtLeast("standard", "Full screen button", full);
  // under the sliders button: accuracy at Standard, the play-ahead and sharing at Advanced; with none of them, no button
  const menu = [!hostSettings && looping && "accuracy", !hostSettings && advanced && "play-ahead", !!tools && advanced && "share"].filter((x): x is string => !!x);
  // the keys and the swipe read the latest of these, so their listener isn't put on again each render
  const latest = useRef({ setFull, nav });
  useEffect(() => {
    latest.current = { setFull, nav };
  });
  const swipe = useRef<{ x: number; y: number; id: number } | null>(null);
  const swipeStart = (e: PointerEvent) => {
    swipe.current = nav ? { x: e.clientX, y: e.clientY, id: e.pointerId } : null;
  };
  const swipeEnd = (e: PointerEvent) => {
    const s = swipe.current;
    swipe.current = null;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    (dx > 0 ? nav?.prev : nav?.next)?.();
  };
  const phone = usePhone();
  // full screen on a phone keeps Play, Stop and the mic, the rest under a button, so the tune gets the screen
  const [more, setMore] = useState(false);
  const slim = full && phone && !more;
  const [scale, setScale] = useState(2);
  useEffect(() => {
    if (!full) return;
    const fit = () => setScale(phone ? phoneScaleFor(window.innerWidth, window.innerHeight) : scaleFor(window.innerHeight));
    const onKey = (e: KeyboardEvent) => {
      const { setFull, nav } = latest.current;
      if (e.key === "Escape") setFull(false);
      // a focused slider or menu keeps its arrows
      else if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && nav && !(e.target as HTMLElement | null)?.closest?.("input, select, [role=slider], [role=listbox], [role=menu]")) {
        (e.key === "ArrowLeft" ? nav.prev : nav.next)?.();
      } else return;
      e.preventDefault();
    };
    fit();
    window.addEventListener("resize", fit);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("resize", fit);
      window.removeEventListener("keydown", onKey);
    };
  }, [full, phone, more]);
  // full screen is drawn over the page from the body (out of any card's stacking), the same player so a tune plays on;
  // back in its place it is scrolled into view, so it doesn't stop for being off screen
  const mounted = useSyncExternalStore(noSubscribe, () => true, () => false);
  const root = useRef<HTMLDivElement | null>(null);
  const setRoot = useCallback((el: HTMLDivElement | null) => {
    root.current = el;
    focus(el);
  }, [focus]);
  // Play brings the tune itself into view, so the bar is seen from its first beat (not when most of it shows already)
  const tune = useRef<HTMLDivElement | null>(null);
  const bringIntoView = useBringIntoView();
  const play = () => {
    onPlay?.();
    void sa.play();
    // the whole player on a phone when it fits, so Pause and Stop stay in reach
    const all = root.current;
    if (!full) bringIntoView(phone && all && all.offsetHeight < window.innerHeight - UNDER_BAR ? all : tune.current);
  };
  // Space presses the big button: Play, Pause while the tune plays, Resume while it is paused
  const main = !sa.playing ? play : sa.paused ? () => void sa.resume() : sa.pause;
  const { ref: spaceRef, armed: spaceArmed } = useSpaceKey(main, setRoot);
  const mainTitle = !sa.playing ? "Play" : sa.paused ? "Resume" : "Pause";
  const wasFull = useRef(full);
  useLayoutEffect(() => {
    if (wasFull.current && !full) root.current?.scrollIntoView({ block: "nearest" });
    wasFull.current = full;
  }, [full]);
  // full screen never scrolls: the tune shrinks until it fits the room left under the buttons
  const body = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const el = body.current;
    if (full && el && el.scrollHeight > el.clientHeight + 1 && scale > 0.6) setScale(scale * 0.94);
  }, [full, scale, look, notes, chords, more]);
  // the page behind stays put while full screen is up
  useEffect(() => {
    if (!full) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [full]);
  const size = full ? scale : 1;
  const pass = sa.playing ? passAt(sa.frame.passes, sa.frame.s) : undefined;
  const at = pass ? pass.from + sa.frame.s - pass.start : null;
  const controls = useToolControlsShown();
  // the record page saves the tune's beat with a take, to draw the tune over the video in step (null: stopped)
  useToolClock(sa.playing ? at : null);

  const view = (
    <div ref={spaceRef} role={full ? "dialog" : undefined} aria-modal={full || undefined} aria-label={full ? "Sing along" : undefined}
      className={full ? `fixed inset-0 z-[70] flex flex-col gap-4 overflow-hidden bg-slate-950 p-4 pb-2 max-sm:gap-2 max-sm:p-3 desk:p-6 desk:pb-3 [@media(max-height:499px)]:gap-2 ${nav ? "max-sm:pb-20 sm:px-16" : ""}` : "flex flex-col gap-2"}>
      {full && nav && <MarginArrow side="left" onClick={nav.prev} />}
      {full && nav && <MarginArrow side="right" onClick={nav.next} />}
      {/* a host may hide the controls (the record page, over the camera): Space still plays, pauses and plays on */}
      {controls && <>
      <div className="flex items-center gap-1.5">
        <div className="min-w-0 flex-1 text-xs font-medium text-slate-200">
          {typeof info === "function" ? info(at) : info}{sa.status === "denied" ? " · microphone blocked in the browser" : ""}
        </div>
        <HintToggle />
        {canFull && <Hint title="Full screen" description="Enlarges the tune. ← and → move between tunes, Esc closes it.">
          <IconButton on={full} title={full ? "Close full screen (Esc)" : "Full screen"} onClick={() => setFull(!full)}>
            <Icon name={full ? "minimize" : "maximize"} size={15} />
          </IconButton>
        </Hint>}
      </div>
      {!slim && <div aria-hidden className="my-1 h-px w-1/3 bg-slate-700" />}
      {/* the controls' labels (Tune, Chords, Staff, Piano roll) repeat on every tool: kept out of search snippets */}
      <div data-nosnippet className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
        <span data-tour="sing-play" data-space={spaceArmed || undefined} className="inline-flex items-center gap-1.5">
          <Hint title={mainTitle} description={!sa.playing ? "Starts the tune from the start. While it plays, the button turns into Pause." : sa.paused ? "Plays on from where you paused." : "Holds the tune where it is. Press again to play on."}>
            <IconButton big lit tone={sa.playing && !sa.paused ? "sky" : "emerald"} title={`${mainTitle}${spaceArmed ? " (Space)" : ""}`} onClick={main}>
              <Icon name={sa.playing && !sa.paused ? "pause" : "play"} size={sa.playing && !sa.paused ? 18 : 20} fill={sa.playing && !sa.paused} />
              {spaceArmed && <KeyCap className="hidden md:inline">Space</KeyCap>}
            </IconButton>
          </Hint>
          {/* always there, so the buttons don't move as the tune starts */}
          <Hint title="Stop" description="Ends the tune. Play starts it again from the start.">
            <IconButton big disabled={!sa.playing} title="Stop" onClick={sa.stop}>
              <Icon name="square" size={16} fill />
            </IconButton>
          </Hint>
        </span>
        <span data-tour="sing-mic" className="inline-flex">
          <Hint title="Mic" description="Marks the note you're on. Play starts it for you; this button also opens the list of inputs, with each input's level and Stop.">
            <InputChip quiet status={sa.status} mic={{ on: sa.mic, onToggle: sa.toggleMic }} />
          </Hint>
        </span>
        {full && phone && <IconButton on={more} title={more ? "Fewer controls" : "More controls"} onClick={() => setMore((m) => !m)}>
          <Icon name="chevron-down" size={15} className={more ? "rotate-180" : ""} />
        </IconButton>}
        {!slim && <>
        <ToolHeadphonesHint />
        {/* what is heard, in one frame under a speaker badge */}
        <span role="group" aria-label="Sounds" className="relative ml-1 inline-flex items-center gap-1 rounded-xl border border-slate-800 p-1 pl-6">
          <Icon name="volume-2" size={12} className="absolute left-1.5 top-1/2 -translate-y-1/2 text-slate-500" />
          {LAYERS.filter((l) => l.id !== "chords" || chords.length).map((l) => {
            const on = sa.heard[l.id];
            return (
              <Hint key={l.id} title={`Mute ${l.label.toLowerCase()}`} description={`Silences ${l.what}. The bar keeps going.`}>
                <IconButton on={!on} tone="amber" title={on ? `Mute ${l.what}` : `Hear ${l.what}`} onClick={() => sa.toggleHeard(l.id)}>
                  <Icon name={l.icon} size={14} />
                  <span className={`text-[11px] ${on ? "" : "line-through"}`}>{l.label}</span>
                </IconButton>
              </Hint>
            );
          })}
        </span>
        {/* how the tune is drawn, beside the sounds so it is one tap away */}
        <span role="radiogroup" aria-label="Melody view" className="ml-1 inline-flex items-center gap-1 rounded-xl border border-slate-800 p-1">
          {VIEWS.map((v) => (
            <Hint key={v.id} title={v.label} description={v.what}>
              <button type="button" role="radio" aria-checked={look === v.id} title={v.label} onClick={() => setLook(v.id)}
                className={`flex h-8 items-center gap-1.5 rounded-lg border px-1.5 transition pointer-coarse:h-9 ${look === v.id ? "border-sky-400/70 bg-sky-500/20 text-sky-100" : "border-slate-700 text-slate-300 hover:border-slate-500"}`}>
                <Icon name={v.icon} size={14} />
                <span className="text-[11px]">{v.label}</span>
              </button>
            </Hint>
          ))}
        </span>
        <Hint title="Volume" description="Sets every sound in the app, not just this tune.">
          <span className="ml-1 flex items-center border-l border-slate-800 pl-2"><Volume /></span>
        </Hint>
        </>}
        {full && nav?.label && <span className="tabular-nums text-slate-300">{nav.label}</span>}
        <span className="ml-auto" />
        {menu.length > 0 && !slim && <Hint title="Sound and view settings" description={`${menu.join(", ").replace(/^./, (c) => c.toUpperCase())}.`}>
          <ToolSettings volume={false} accuracy={menu.includes("accuracy")} more={menu.includes("play-ahead") || menu.includes("share") ? <>
            {menu.includes("play-ahead") && <PlayAheadRow look="menu" />}
            {menu.includes("share") && <DropdownSection title="Share">{tools}</DropdownSection>}
          </> : undefined} />
        </Hint>}
      </div>
      {full && settings && !slim && <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-400">{settings}</div>}
      {/* wireless headphones: offers the play-ahead that puts the line back on the tune (every host passes the saved one) */}
      <LateOutputNotice listening={sa.mic} />
      {/* the loop control: Standard only (see `looping`) */}
      {looping && !slim && <div data-tour="sing-loop" className="flex items-center gap-4">
        <Hint title="Loop" description="Repeats a part of the tune. Drag its markers on the strip.">
          <IconButton on={sa.loop} tone="sky" title={sa.loop ? "Stop looping" : "Loop a part of the tune"} onClick={() => sa.setLoop(!sa.loop)}>
            <Icon name="repeat" size={15} />
          </IconButton>
        </Hint>
        {sa.loop && <div className="min-w-0 flex-1"><LoopStrip key={total} notes={notes} total={total} region={sa.region} loop={sa.loop} at={at} onRegion={sa.setRegion} /></div>}
      </div>}
      </>}
      <div ref={body} className={full ? "flex min-h-0 flex-1 touch-pan-y flex-col overflow-hidden" : "contents"}
        onPointerDown={full ? swipeStart : undefined} onPointerUp={full ? swipeEnd : undefined} onPointerCancel={() => { swipe.current = null; }}>
        <div ref={tune} data-tour="sing-tune" className={full ? "my-auto" : ""}>
        {look === "staff" ? (
          <StreamStaff frame={sa.frame} notes={notes} chords={chords} ladder={ladder} clef={clef} beatMs={beatMs} tapped={tapped} onNote={onNote} scale={size} cents={cents} lagMs={lagMs} />
        ) : (
          <PianoRoll frame={sa.frame} notes={notes} chords={chords} ladder={ladder} beatMs={beatMs} tapped={tapped} onNote={onNote} scale={size} cents={cents} lagMs={lagMs} />
        )}
        </div>
      </div>
    </div>
  );
  return full && mounted ? createPortal(view, document.body) : view;
}
