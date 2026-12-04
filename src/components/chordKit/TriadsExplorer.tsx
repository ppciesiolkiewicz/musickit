"use client";

import { useMemo, useState } from "react";
import { SettingsPanel, SettingsRow, SettingsSection } from "@/components/ui";
import { KeyRow, LabelsRow, PocketSection, ScaleFacts, keyAndScaleName, usePocketStatus } from "@/features/settings";
import { INVERSIONS, STRING_GROUPS, TRIAD_QUALITIES, chordShapesOf, nearbyFourthFifth, triadVoicings, type StringGroup, type TriadQuality, type TriadVoicing } from "@/lib/chordKit/triads";
import { GROUP_SWATCH, swatchFor } from "./palette";
import { useHeardNote } from "./heardNote";
import { strum } from "@/lib/chordKit/playback";
import { TONICS } from "@/features/theory/theory";
import { toneLabel } from "@/features/theory/labels";
import { RootSelect, useLabelSystem } from "@/features/theory/useLabelSystem";
import { DEFAULT_KEY_PC } from "@/features/theory/theory";
import { Chip, Info } from "@/components/ui";
import { Tier, useLevelAtLeast } from "@/features/guide/Tier";

/** the ring on the note the microphone hears (`HeardNote`), as on ChordDiagram */
const HEARD = "#38bdf8";

/** Small chord box for three adjacent strings; the note the microphone hears (`HeardNote`) is ringed. */
export function TriadBox({ v, rootPc, onPlay, active }: { v: TriadVoicing; rootPc: number; onPlay: () => void; active: boolean }) {
  const q = TRIAD_QUALITIES.find((x) => x.id === v.quality)!;
  const [system] = useLabelSystem();
  const heard = useHeardNote();
  const ss = 20, fsz = 24, left = 34, top = 26;
  const fretted = v.frets.filter((f) => f > 0);
  const lo = fretted.length ? Math.min(...fretted) : 1;
  const rows = Math.max(4, Math.max(...v.frets) - lo + 1);
  const w = left + 5 * ss + 16, h = top + rows * fsz + 10;
  return (
    <button type="button" onClick={onPlay} title="Click to hear it" className={`cursor-pointer rounded-lg p-1 text-center transition hover:bg-slate-800/60 ${active ? "bg-slate-800/80 ring-1 ring-sky-400" : ""}`}>
      <svg viewBox={`0 0 ${w} ${h}`} width="100%" role="img" aria-label={`Triad at fret ${v.lowestFret}`}>
        {Array.from({ length: rows + 1 }, (_, i) => <line key={i} x1={left} x2={left + 5 * ss} y1={top + i * fsz} y2={top + i * fsz} stroke="var(--color-slate-500)" strokeWidth={i === 0 && lo === 1 ? 3 : 1} />)}
        {Array.from({ length: 6 }, (_, i) => <line key={i} x1={left + i * ss} x2={left + i * ss} y1={top} y2={top + rows * fsz} stroke="var(--color-slate-500)" strokeWidth={1 + (5 - i) * 0.12} />)}
        {lo > 1 && <text x={left - 8} y={top + fsz / 2} textAnchor="end" dominantBaseline="central" fontSize={11} fill="var(--color-slate-400)">{lo}fr</text>}
        {Array.from({ length: 6 }, (_, si) => {
          const gi = v.group.strings.indexOf(si);
          const x = left + si * ss;
          if (gi < 0) return <text key={si} x={x} y={top - 10} textAnchor="middle" dominantBaseline="central" fontSize={12} fill="var(--color-slate-600)">×</text>;
          const fret = v.frets[gi];
          const role = q.labels[v.tones[gi]];
          const label = toneLabel(system, { rootPc, semi: q.semis[v.tones[gi]], role });
          const sw = v.tones[gi] === 0 ? GROUP_SWATCH.root : swatchFor(role);
          // open strings sit above the nut as a ring
          const y = fret === 0 ? top - 10 : top + (fret - lo) * fsz + fsz / 2;
          // the note the microphone hears, ringed as on ChordDiagram
          const lit = heard === (rootPc + q.semis[v.tones[gi]]) % 12;
          return (
            <g key={si}>
              <circle cx={x} cy={y} r={lit ? 10.5 : 9} fill={sw.fill} stroke={lit ? HEARD : sw.line} strokeWidth={lit ? 3 : 1.2} />
              <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fill={sw.text} fontSize={label.length > 2 ? 8 : 10} fontWeight={600}>{label}</text>
            </g>
          );
        })}
      </svg>
      <div className="text-xs tabular-nums text-slate-500">fret {v.lowestFret === 0 ? "0 (open)" : v.lowestFret}</div>
    </button>
  );
}

/** A string group's heading inside a section: "STRINGS 6-5-4" in the app's small-caps section style, the open-string names as a tag, and a rule to the edge. */
function GroupHeading({ g }: { g: StringGroup }) {
  const [, nums, names] = g.label.match(/^Strings ([\d-]+) \((.+)\)$/) ?? [];
  return (
    <h4 className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-300">
      <span>{nums ? `Strings ${nums}` : g.label}</span>
      {names && <span className="rounded-md border border-slate-700 bg-slate-950/60 px-1.5 py-px font-mono text-[10px] font-medium normal-case tracking-normal text-slate-400" title="Open-string notes">{names}</span>}
      <span aria-hidden className="h-px flex-1 bg-slate-800" />
    </h4>
  );
}

/** `side` puts the settings in a column on the right on wide screens (the triads page); embedded, they float over the top. */
export default function TriadsExplorer({ initialTonic = DEFAULT_KEY_PC, initialQuality = "maj", side = false }: { initialTonic?: number; initialQuality?: TriadQuality; side?: boolean } = {}) {
  const [tonicPc, setTonicPc] = useState(initialTonic);
  const [quality, setQuality] = useState<TriadQuality>(initialQuality);
  const [groupIds, setGroupIds] = useState<string[]>(STRING_GROUPS.map((g) => g.id));
  const [playing, setPlaying] = useState<string | null>(null);

  const tonic = TONICS.find((t) => t.pc === tonicPc)!;
  const q = TRIAD_QUALITIES.find((x) => x.id === quality)!;
  const chordName = tonic.name + q.symbol;
  const groups = STRING_GROUPS.filter((g) => groupIds.includes(g.id));

  const data = useMemo(
    () => groups.map((g) => ({ g, inv: INVERSIONS.map((inv) => ({ inv, list: triadVoicings(tonicPc, quality, inv.id as 0 | 1 | 2, g) })) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tonicPc, quality, groupIds.join()],
  );

  const toggleGroup = (id: string) => setGroupIds((s) => (s.includes(id) ? (s.length > 1 ? s.filter((x) => x !== id) : s) : [...s, id]));
  const play = (v: TriadVoicing, id: string) => {
    strum([...v.midi], { gapMs: 60, holdMs: 1200 });
    setPlaying(id);
    setTimeout(() => setPlaying((p) => (p === id ? null : p)), 600);
  };

  const [pocket, onPocket] = usePocketStatus();
  // the play-along tools are a Standard part of the page; they stay while one of them plays or the mic listens
  const showPocket = useLevelAtLeast("standard", "Click, drone, drums and bass", !!pocket && (pocket.playing.length > 0 || pocket.heard));
  const criteria = <>
    <SettingsRow label="Triad" info="A triad is three notes stacked in thirds. Major is root, major 3rd, 5th. Minor lowers the 3rd. Diminished lowers the 3rd and the 5th. Augmented raises the 5th.">
      {TRIAD_QUALITIES.map((t) => <Chip key={t.id} on={t.id === quality} onClick={() => setQuality(t.id)}>{t.label}</Chip>)}
    </SettingsRow>
    {/* a filter: Standard, kept while it leaves a string group out */}
    <Tier min="standard" what="Strings row" force={groupIds.length < STRING_GROUPS.length}>
    <div data-tour="triads-strings">
    <SettingsRow label="Strings" info="Which three neighbouring strings the triad is played on. Pick several to compare. The 3-2-1 group is the brightest, 6-5-4 the deepest. The other strings are not played.">
      {STRING_GROUPS.map((g) => <Chip key={g.id} on={groupIds.includes(g.id)} onClick={() => toggleGroup(g.id)}>{g.label}</Chip>)}
    </SettingsRow>
    </div>
    </Tier>
  </>;
  return (
    <SettingsPanel side={side} criteria={criteria} name={keyAndScaleName(tonicPc)} summary={<ScaleFacts pocket={showPocket ? pocket : null} />}
      settings={<SettingsSection title="Settings" first><KeyRow tonicPc={tonicPc} onTonic={setTonicPc} /><Tier min="standard" what="Labels row"><LabelsRow extra={<Tier min="advanced" what="Count from selector"><RootSelect /></Tier>} /></Tier></SettingsSection>}
      tools={showPocket ? <PocketSection keyPc={tonicPc} side={side} onStatus={onPocket} /> : undefined}>
        <p className="px-1 text-xs text-slate-400">
          Showing <b className="text-slate-200">{chordName}</b> ({q.labels.join(" ")}) in every closed voicing on the chosen string groups.
          <Info label="What is a string group?">
            A triad has three notes, so it lives on three neighbouring strings. Each of the four groups gives three shapes by turning the chord upside down: root position (root lowest), 1st inversion (3rd lowest) and 2nd inversion (5th lowest). Closed means the three notes fit inside one octave, so there are no gaps. Each shape repeats an octave higher up the neck.
          </Info>
        </p>

      <section data-tour="triads-essential" className="metal-panel rounded-2xl border border-slate-800 bg-slate-900/40 p-4">
        <h3 className="mb-1 flex items-center gap-1 text-sm font-medium text-slate-100">
          Essential triads
          <Info label="Essential triads">
            Triad shapes you already know from open chords (the top of F, Am, C, D…), moved to this key, each with the IV and V chords that sit right next to it. Those three chords cover most songs in a key, so learning them as one hand position lets you change chords with barely any movement. Example: F at x-x-3-2-1 has B♭ at 3-3-3 and C at 2-0-1 under the same hand.
          </Info>
        </h3>
        <p className="mb-3 text-xs text-slate-400">{chordName} in shapes borrowed from open chords, then its IV and V nearby.</p>
        <div className="flex flex-col gap-5">
          {data.map(({ g, inv }) => (
            <div key={g.id}>
              <GroupHeading g={g} />
              <div className="grid gap-3 md:grid-cols-2">
                {inv.flatMap(({ inv: iv, list }) => list.map((base, i) => ({ iv, base, i, like: chordShapesOf(base) })))
                  .filter((e) => e.like.length)
                  .sort((a, b) => a.base.lowestFret - b.base.lowestFret)
                  .map(({ iv, base, i, like }) => {
                  const row = [{ roman: "I", rootPc: tonicPc, v: base }, ...nearbyFourthFifth(base, tonicPc)];
                  return (
                    <div key={`${iv.id}${i}`} className="rounded-xl border border-slate-800 bg-slate-950/40 p-2">
                      <div className="mb-1 text-xs text-slate-400"><b className="text-slate-200">{like.join(" / ")} shape</b> · {iv.short}</div>
                      <div className="grid grid-cols-3 gap-1">
                        {row.map((r) => {
                          const id = `ess${g.id}${iv.id}${i}${r.roman}`;
                          return (
                            <div key={r.roman}>
                              <div className="text-center text-xs"><b className="text-slate-200">{r.roman}</b> <span className="text-slate-400">{TONICS.find((t) => t.pc === r.rootPc)!.name}{q.symbol}</span></div>
                              <TriadBox v={r.v} rootPc={r.rootPc} active={playing === id} onPlay={() => play(r.v, id)} />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="metal-panel rounded-2xl border border-slate-800 bg-slate-900/40 p-4">
        <h3 className="mb-1 flex items-center gap-1 text-sm font-medium text-slate-100">
          All shapes, by string group
          <Info label="All shapes, by string group">
            Every closed {chordName} shape on each chosen string group, sorted by which note is lowest: root position, 1st inversion and 2nd inversion. Click a box to hear it.
          </Info>
        </h3>
        <p className="mb-3 text-xs text-slate-400">{chordName} in root position and both inversions on each string group.</p>
        <div className="flex flex-col gap-5">
          {data.map(({ g, inv }, gi) => (
            <div key={g.id} data-tour={gi === 0 ? "triads-group" : undefined}>
              <GroupHeading g={g} />
              <div className="grid gap-4 md:grid-cols-3">
                {inv.map(({ inv: iv, list }) => (
                  <div key={iv.id}>
                    <div className="mb-1 flex items-baseline gap-2 text-xs">
                      <b className="text-slate-200">{iv.label}</b>
                      <span className="text-slate-500">bass note is the {["root", "3rd", "5th"][iv.id]}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {list.length === 0 && <p className="col-span-2 text-xs text-slate-500">No closed shape fits within 4 frets.</p>}
                      {list.map((v, i) => <TriadBox key={i} v={v} rootPc={tonicPc} active={playing === `${g.id}${iv.id}${i}`} onPlay={() => play(v, `${g.id}${iv.id}${i}`)} />)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </SettingsPanel>
  );
}
