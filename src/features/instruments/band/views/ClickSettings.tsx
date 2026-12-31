"use client";

import { useRef } from "react";
import { Chip, NumberField, SettingsRow, Slider, Stepper } from "@/components/ui";
import { Tier } from "@/features/guide/Tier";
import { CLICK_SOUNDS, MAX_BAR_BEATS, MAX_PLAY_BARS, MAX_REST_BARS, MIN_BAR_BEATS, SUBDIVISIONS, nextTone, tapTempo, type BeatTone, type ClickSound, type Subdivision } from "../../click/click";
import NoteIcon from "../../click/NoteIcon";
import { TONE_DOT, beatLabel } from "../../jam/BeatDots";
import { MAX_BPM, MIN_BPM } from "../../jam/clock";
import type { JamRig, JamSnapshot } from "../../jam/rig";
import { POCKET_BUTTON, Popover } from "./pocketParts";

const FIRST: { tone: BeatTone; label: string }[] = [{ tone: "normal", label: "Off" }, { tone: "high", label: "High" }, { tone: "bell", label: "Bell" }];
const NOTES: Record<Subdivision, string> = { 1: "Quarter notes", 2: "Eighth notes", 3: "Triplets", 4: "Sixteenth notes" };
const SOUNDS: Record<ClickSound, string> = { click: "Click", wood: "Wood", hat: "Hi-hat" };
const BEATS = Array.from({ length: MAX_BAR_BEATS - MIN_BAR_BEATS + 1 }, (_, i) => MIN_BAR_BEATS + i);
const bars = (n: number) => `${n} ${n === 1 ? "bar" : "bars"}`;

/** Said wherever the drums or bass can't be started. */
export const NO_BAND = "Drums and bass don't play in 5 or 7 beats.";

/** Press it in time and the rig takes the tempo. */
export function TapTempo({ rig, locked, className = "" }: { rig: JamRig; locked: boolean; className?: string }) {
  const taps = useRef<number[]>([]);
  const tap = () => {
    const now = performance.now() / 1000;
    taps.current = [...taps.current.filter((t) => now - t < 10), now].slice(-5);
    const bpm = tapTempo(taps.current);
    if (bpm) rig.setTempo(bpm);
  };
  return <button type="button" className={`${POCKET_BUTTON} ${className}`} disabled={locked} onClick={tap} title={locked ? "Clear the loops to change the tempo" : "Tap a few times in time to set the tempo"}>Tap tempo</button>;
}

/**
 * The metronome's cogwheel, the same in every view: tap tempo, the first beat, the beats in a bar and the notes in a beat; Standard adds
 * each beat's own tone, the sound, the swing and the silent bars. `tempo` adds the tempo and volume, for a view with no room for them.
 * `fixedBar`: the host plays its own bars of 4 on the click, so the beats in a bar stay.
 */
export default function ClickSettings({ rig, snap, tempo = false, tap = true, fixedBar = false, band = true, className }: { rig: JamRig; snap: JamSnapshot; tempo?: boolean; /** off where the view has its own Tap tempo */ tap?: boolean; fixedBar?: boolean; /** the view offers drums or bass */ band?: boolean; className?: string }) {
  const { style } = snap.click;
  const { beats } = style;
  const setBeat = (i: number, tone: BeatTone) => rig.setClickStyle({ beats: beats.map((t, k) => (k === i ? tone : t)) });
  return (
    <Popover label="Metronome settings" icon="settings" width="w-96" className={className}>
      <div className="flex flex-col gap-2.5">
        {tempo && <>
          <SettingsRow label="Tempo">
            <Slider min={MIN_BPM} max={MAX_BPM} step={1} value={snap.bpm} disabled={snap.tempoLocked} onChange={(bpm) => rig.setTempo(bpm)} className="flex-1" aria-label="Tempo" />
            <NumberField value={snap.bpm} min={MIN_BPM} max={MAX_BPM} disabled={snap.tempoLocked} onCommit={(bpm) => rig.setTempo(bpm)} aria-label="Tempo in beats per minute" className="w-10 py-0.5 text-slate-200" />
          </SettingsRow>
          <SettingsRow label="Volume">
            <Slider min={0} max={1} step={0.01} value={snap.click.volume} onChange={(v) => rig.setClickVolume(v)} className="flex-1" aria-label="Click volume" />
          </SettingsRow>
        </>}
        {tap && <TapTempo rig={rig} locked={snap.tempoLocked} className="h-9 w-full text-sm" />}
        <SettingsRow label="First beat">
          {FIRST.map((f) => <Chip key={f.tone} on={beats[0] === f.tone} onClick={() => setBeat(0, f.tone)}>{f.label}</Chip>)}
        </SettingsRow>
        {!fixedBar && (
          <SettingsRow label="Beats">
            {BEATS.map((n) => <Chip key={n} on={beats.length === n} disabled={snap.tempoLocked} title={`${n} beats in a bar`} onClick={() => rig.setBeats(n)}>{n}</Chip>)}
            {snap.tempoLocked && <p className="w-full text-[11px] text-slate-500">Clear the loops to change the tempo or the beats.</p>}
            {band && !snap.bandPlays && <p className="w-full text-[11px] text-slate-500">{NO_BAND}</p>}
          </SettingsRow>
        )}
        <SettingsRow label="Notes">
          {SUBDIVISIONS.map((n) => (
            <Chip key={n} on={style.subdivision === n} title={NOTES[n]} onClick={() => rig.setClickStyle({ subdivision: n })}>
              <NoteIcon subdivision={n} /><span className="sr-only">{NOTES[n]}</span>
            </Chip>
          ))}
        </SettingsRow>
        <Tier min="standard" what="Metronome settings: Each beat, Sound, Swing and Silent bars">
          <SettingsRow label="Each beat">
            {beats.map((tone, i) => (
              <button key={i} type="button" className={`${POCKET_BUTTON} grid-flow-col gap-1 px-1.5`} aria-label={beatLabel(i, tone)} title={beatLabel(i, tone)} onClick={() => setBeat(i, nextTone(tone))}>
                <span className={`h-2.5 w-2.5 rounded-full ${TONE_DOT[tone]}`} />{i + 1}
              </button>
            ))}
            <p className="w-full text-[11px] text-slate-500">Press a beat to make it high, a bell, silent or normal.</p>
          </SettingsRow>
          <SettingsRow label="Sound">
            {CLICK_SOUNDS.map((s) => <Chip key={s} on={style.sound === s} onClick={() => rig.setClickStyle({ sound: s })}>{SOUNDS[s]}</Chip>)}
          </SettingsRow>
          <SettingsRow label="Swing">
            <Slider min={0} max={1} step={0.01} value={snap.swing} onChange={(v) => rig.setSwing(v)} className="flex-1" aria-label="Swing" />
            <span className="w-10 text-right tabular-nums">{Math.round(snap.swing * 100)}%</span>
            <p className="w-full text-[11px] text-slate-500">{band ? "Plays the second eighth note of each beat late, in the click, drums and bass." : "Plays the second eighth note of each beat late."}</p>
          </SettingsRow>
          <SettingsRow label="Silent bars">
            <Stepper label="Silent bars" value={style.restBars ? bars(style.restBars) : "Off"} decDisabled={style.restBars <= 0} incDisabled={style.restBars >= MAX_REST_BARS} onDec={() => rig.setClickStyle({ restBars: style.restBars - 1 })} onInc={() => rig.setClickStyle({ restBars: style.restBars + 1 })} />
            {style.restBars > 0 && (
              <span className="inline-flex items-center gap-1.5">after
                <Stepper label="Bars with the click" value={bars(style.playBars)} decDisabled={style.playBars <= 1} incDisabled={style.playBars >= MAX_PLAY_BARS} onDec={() => rig.setClickStyle({ playBars: style.playBars - 1 })} onInc={() => rig.setClickStyle({ playBars: style.playBars + 1 })} />
              </span>
            )}
            <p className="w-full text-[11px] text-slate-500">The click goes silent and you keep the beat.</p>
          </SettingsRow>
        </Tier>
      </div>
    </Popover>
  );
}
