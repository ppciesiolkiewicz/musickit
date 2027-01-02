"use client";

import VoiceSelect from "./VoiceSelect";
import { usePlayerVoice } from "@/features/userData/client/usePlayerVoice";
import { SingerVoiceProvider } from "@/features/exercises/basics/voiceChoice";
import { useState, type ReactNode } from "react";
import { Checkbox, Chip, SettingsPanel, SettingsRow, SettingsSection } from "@/components/ui";
import { DirectionChips } from "@/components/practice/DirectionChips";
import { Tier, useLevelAtLeast } from "@/features/guide/Tier";
import type { Voice } from "@/features/theory/singing";
import { AccuracyRow, VolumeRow } from "@/features/settings";
import { INTERVALS } from "@/lib/chordKit/intervals";
import { EAR_LEVELS, levelSemis } from "@/lib/practice/earGame";
import { View as IntervalSinger } from "@/features/exercises/basics/interval-singer";
import { KeyChips, KeysSwitch, LookSwitch, PlaySwitch, type Look, type Plays } from "@/features/exercises/basics/interval-singer/IntervalOptions";
import { INTERVAL_DIRS, toggleOne, type IntervalDir } from "@/features/exercises/basics/interval-singer/asks";
import { panel } from "@/components/practice/shared";

const ALL_KEYS = Array.from({ length: 12 }, (_, k) => k);
const ONE_TO_TWELVE = INTERVALS.filter((i) => i.semis >= 1 && i.semis <= 12);

/**
 * The Sing an interval page: the plan's `interval-singer` tool on its own, with what it asks in the side panel: the
 * voice (the one the other singing pages keep), the keys, what plays before the student sings, the direction, and the intervals by level or a custom set.
 * Simple shows the voice, the level, Show my voice and the volume. The keys, what plays, the direction, a custom set of
 * intervals, the look and the accuracy are Standard controls; each stays while it is set to something other than where it
 * starts, so what is hidden is never what changes the drill.
 */
export default function IntervalSingerApp({ lead }: { lead?: ReactNode }) {
  // the player's voice, shared with the other singing pages and kept with their account; tenor until it loads or is picked
  const singer = usePlayerVoice();
  const voice: Voice = singer.type ?? "tenor";
  const [dir, setDir] = useState<IntervalDir>("up");
  const [level, setLevel] = useState<number | "custom">(1);
  const [custom, setCustom] = useState<number[] | null>(null);
  const [picked, setPicked] = useState([0]);
  const [random, setRandom] = useState(false);
  const [lookPicked, setLook] = useState<Look>("roll");
  const [dotPicked, setDot] = useState(true);
  const [play, setPlay] = useState<Plays>("do");
  const intervals = level === "custom" ? custom ?? [] : levelSemis(level);
  // the first Custom starts from the level it came from; after that it keeps its own set
  const pickCustom = () => {
    setCustom((c) => c ?? intervals);
    setLevel("custom");
  };
  const options = { keys: random ? ALL_KEYS : picked, play, look: lookPicked, dot: dotPicked };
  const keysRow = useLevelAtLeast("standard", "Keys row", random || picked.length !== 1 || picked[0] !== 0);
  const customSet = useLevelAtLeast("standard", "Custom level and Intervals row", level === "custom");

  const bar = (
    <SettingsSection first>
        <SettingsRow label="Voice">
          <VoiceSelect fallback="tenor" />
        </SettingsRow>
        {keysRow && <SettingsRow label="Keys" info="Where Do comes from: only the keys picked, or a random one of all twelve each time.">
          <KeysSwitch random={random} onRandom={setRandom} />
          {!random && <KeyChips picked={picked} onToggle={(k) => setPicked((ks) => toggleOne(ks, k))} />}
        </SettingsRow>}
        <Tier min="standard" what="Plays row" force={play !== "do"}><SettingsRow label="Plays" info="What you hear before you sing: only Do, or Do and then the note to sing. A change starts with the next interval or Restart.">
          <PlaySwitch play={play} onPlay={setPlay} bare />
        </SettingsRow></Tier>
        <Tier min="standard" what="Direction row" force={dir !== "up"}><SettingsRow label="Direction">
          <DirectionChips options={INTERVAL_DIRS} value={dir} onChange={setDir} />
        </SettingsRow></Tier>
        <SettingsRow label="Level" info={`Each level adds intervals to the ones before. Start with the 5th and octave, then the 3rds that make chords major or minor.${customSet ? " Custom lets you pick your own." : ""}`}>
          {EAR_LEVELS.map((l) => <Chip key={l.n} on={level === l.n} onClick={() => setLevel(l.n)} title={l.label}>{l.n}</Chip>)}
          {customSet && <Chip on={level === "custom"} onClick={pickCustom}>Custom</Chip>}
        </SettingsRow>
        {customSet && <SettingsRow label="Intervals">
          {ONE_TO_TWELVE.filter((i) => level === "custom" || intervals.includes(i.semis)).map((i) => (
            <Chip key={i.semis} disabled={level !== "custom"} on={intervals.includes(i.semis)} onClick={() => setCustom((c) => toggleOne(c ?? [], i.semis))}
              title={level !== "custom" ? `The ${i.name}: pick Custom to change the set` : intervals.includes(i.semis) ? (intervals.length > 1 ? `Leave out the ${i.name}` : "At least one interval") : `Ask the ${i.name} too`}>{i.short}</Chip>
          ))}
        </SettingsRow>}
        <SettingsRow label="View">
          <Tier min="standard" what="View switch" force={lookPicked !== "roll"}><LookSwitch look={options.look} onLook={setLook} /></Tier>
          <Checkbox checked={options.dot} onChange={setDot} title="Off is harder: you sing without seeing your voice">Show my voice</Checkbox>
        </SettingsRow>
        <Tier min="standard" what="Accuracy row"><AccuracyRow /></Tier>
        <VolumeRow />
    </SettingsSection>
  );

  return (
    <SettingsPanel foldOnPhone settings={bar}>
      {lead}
      <section className={`${panel} mx-auto w-full max-w-3xl`}>
        <SingerVoiceProvider voice={singer.voice}><IntervalSinger key={singer.range?.label ?? voice} voice={voice} intervals={intervals} dir={dir} options={options} hostSettings /></SingerVoiceProvider>
      </section>
    </SettingsPanel>
  );
}
