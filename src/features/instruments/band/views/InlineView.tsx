"use client";

import { useEffect } from "react";
import { useAudioFocus } from "@/features/sound";
import Icon from "@/components/Icon";
import { JAM_PARTS } from "../../jam/rig";
import BeatDots from "../../jam/BeatDots";
import { NOTE_NAMES } from "../../drone/drone";
import PartLevel from "../../sequencer/PartLevel";
import ClickSettings from "./ClickSettings";
import type { ViewProps } from "./types";

export interface InlineProps {
  /** plays while set: the host keeps it */
  on: boolean;
  /** the host's own Play beside it; none, no button */
  onToggle?: () => void;
  /** another source took the audio focus, or it scrolled away */
  onStop: () => void;
  /** the audio focus group it plays in (`useAudioFocus`) */
  group?: string;
}

/**
 * The band's parts with no part chips, started by its host (the staff's Play beside the mic): it plays while `on`, shows what
 * plays, a mute and volume for the drone and the click, and the beat dots. Another source taking the audio focus, or the band scrolling
 * away, calls `onStop` so the host stops the rest with it.
 */
export default function InlineView({ band, config, show, on, onToggle, onStop, group }: ViewProps & InlineProps) {
  const { rig, snap, start } = band;
  const parts = config.parts;
  const click = parts.includes("click");
  const jam = JAM_PARTS.filter((p) => parts.includes(p));
  const hasDrone = jam.includes("drone");
  const backingWords = hasDrone && click ? "drone and metronome" : hasDrone ? "drone" : "metronome";

  useEffect(() => {
    if (!on) {
      rig.stop(JAM_PARTS);
      rig.setClick(false);
      return;
    }
    void start(jam).then(() => {
      if (!click) return;
      rig.setClickMuted(false);
      rig.setClick(true);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- follows `on` only; the parts are the host's fixed setup
  }, [on, rig]);
  const focus = useAudioFocus(on, onStop, group);

  // each part's name sits before its own mute and volume, so the slider reads as that part's
  const droneWords = `Drone ${NOTE_NAMES[snap.parts.drone.state.drone.root]}`;
  const clickWords = `Click ${snap.bpm} bpm`;
  return (
    <span ref={focus} className="inline-flex items-center gap-1.5 text-xs text-slate-400">
      {onToggle && (
        <button
          type="button"
          onClick={onToggle}
          aria-pressed={on}
          title={on ? `Stop the ${backingWords}` : `Play the ${backingWords}`}
          className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition ${on ? "border-emerald-400/70 bg-emerald-500/20 text-emerald-100" : "border-sky-400/60 bg-sky-500/15 text-sky-50 hover:bg-sky-500/25"}`}
        >
          <Icon name={on ? "square" : "play"} size={13} fill />
          {on ? "Stop" : "Play"}
        </button>
      )}
      {hasDrone && <span className="tabular-nums">{droneWords}</span>}
      {show.levels && on && hasDrone && (
        <PartLevel
          name="drone"
          volume={snap.parts.drone.volume}
          muted={snap.parts.drone.muted}
          onVolume={(v) => rig.setLevel("drone", { volume: v })}
          onMute={(m) => rig.setLevel("drone", { muted: m })}
          sliderClass="w-16 sm:w-20"
        />
      )}
      {click && <span className="tabular-nums">{clickWords}</span>}
      {show.levels && on && click && (
        <PartLevel
          name="metronome"
          volume={snap.click.volume}
          muted={snap.click.muted}
          onVolume={(v) => rig.setClickVolume(v)}
          onMute={(m) => rig.setClickMuted(m)}
          sliderClass="w-16 sm:w-20"
        />
      )}
      {show.beats && click && <BeatDots rig={rig} beats={snap.click.style.beats} playing={on} />}
      {click && <ClickSettings rig={rig} snap={snap} band={false} className="" />}
    </span>
  );
}
