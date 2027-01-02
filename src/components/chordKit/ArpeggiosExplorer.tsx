"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { VerticalBoard, vGeometry } from "./VerticalFretboard";
import { SettingsPanel, SettingsRow, SettingsSection } from "@/components/ui";
import { HeardNoteProvider, InputSection, KeyRow, LabelsRow, PocketSection, ScaleFacts, keyAndScaleName, usePocketStatus } from "@/features/settings";
import { Badge, FretboardBase, fretGeometry } from "./Fretboard";
import { DotLabel } from "./DotLabel";
import NeckScroll from "./NeckScroll";
import { useHeardNote } from "./heardNote";
import { ARP_FRETS, ARP_QUALITIES, arpPositions, arpeggioMidi, stringNumber, buildArpeggio, neckCells, type Arpeggio, type ArpPosition, type NeckCell } from "@/lib/chordKit/arpeggios";
import { FAMILIES, makeKeyContext, shortModeName, type KeyContext } from "@/features/theory/theory";
import { MODE_PAGES, degreeColour } from "@/features/theory/scales";
import { strum } from "@/lib/chordKit/playback";
import { againstMajor, fmtDegree, hoverLabel, noteLabel, type LabelSystem } from "@/features/theory/labels";
import { RootSelect, useLabelSystem } from "@/features/theory/useLabelSystem";
import { DEFAULT_KEY_PC } from "@/features/theory/theory";
import { scaleHref } from "@/features/theory/keySlug";
import { Chip, Info, Select } from "@/components/ui";
import { DegreeLegend } from "@/components/theory/DegreeLegend";
import usePhone from "@/components/usePhone";
import { Tier, useLevelAtLeast } from "@/features/guide/Tier";

/** The chord the scale builds on the picked note, by how many notes it has. */
const KINDS = [
  { id: "triad", label: "3 notes" },
  { id: "seventh", label: "4 notes" },
  { id: "ninth", label: "5 notes" },
];
const GEO = fretGeometry(0, ARP_FRETS, 54, 36);
// a phone gets narrower frets, at a size the labels can be read at: the neck scrolls sideways in its box
const PHONE_GEO = fretGeometry(0, ARP_FRETS, 32, 32);
const OUT = "#f43f5e";
/** the ring on the note the microphone hears (`HeardNote`), as on ScaleNeck */
const HEARD = "#38bdf8";

const ORD = ["", "1st", "2nd", "3rd", "4th", "5th", "6th"];
const posName = (p: ArpPosition) => `Root on the ${ORD[stringNumber(p.rootString)]} string${p.rootFret === 0 ? ", open" : p.rootFret === 12 ? ", 12th fret" : ""}`;
const key = (c: NeckCell) => `${c.string}-${c.fret}`;

/** The idea behind the positions: every shape starts on Do, the root, on one string, and climbs the strings above it. */
function RootStringsDiagram() {
  const W = 340, H = 150, left = 34, right = 14, top = 14, gap = 22;
  const y = (s: number) => top + (5 - s) * gap; // high e on top, like the neck above
  const x = (s: number) => left + 26 + (4 - s) * 56;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", maxWidth: 380, height: "auto" }} role="img" aria-label="Five positions, each starting on the root on a different string and climbing to the high e string">
      {[0, 1, 2, 3, 4, 5].map((s) => (
        <g key={s}>
          <line x1={left} x2={W - right} y1={y(s)} y2={y(s)} stroke="var(--color-slate-600)" strokeWidth={s < 3 ? 1.6 : 1} />
          <text x={left - 8} y={y(s)} textAnchor="end" dominantBaseline="central" fontSize={10} fill="var(--color-slate-400)">{stringNumber(s)}</text>
        </g>
      ))}
      {[0, 1, 2, 3, 4].map((s) => (
        <g key={s}>
          <line x1={x(s)} x2={x(s)} y1={y(s) - 12} y2={y(5) + 2} stroke="#38bdf8" strokeWidth={1.5} markerEnd="url(#arp-up)" opacity={0.7} />
          <circle cx={x(s)} cy={y(s)} r={10} fill="var(--color-slate-50)" stroke="var(--color-slate-950)" strokeWidth={1.5} />
          <text x={x(s)} y={y(s) + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={8.5} fontWeight={700} fill="#0d1526">Do</text>
          <text x={x(s)} y={H - 6} textAnchor="middle" fontSize={9.5} fill="var(--color-slate-300)">{ORD[stringNumber(s)]}</text>
        </g>
      ))}
      <defs>
        <marker id="arp-up" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" fill="#38bdf8" />
        </marker>
      </defs>
    </svg>
  );
}

/** An arpeggio note's dot: filled by degree (root ringed in white, a note outside the scale dashed red); the note heard is bigger, ringed blue. */
function ArpDot({ x, y, c, fill, isRoot, lit }: { x: number; y: number; c: NeckCell; fill: string; isRoot: boolean; lit: boolean }) {
  const stroke = lit ? HEARD : isRoot ? "var(--color-slate-50)" : c.inScale ? "var(--color-slate-950)" : OUT;
  const width = lit ? 3.5 : isRoot ? 2.8 : c.inScale ? 1.5 : 2;
  return <circle cx={x} cy={y} r={lit ? 16.5 : 14} fill={fill} stroke={stroke} strokeWidth={width} strokeDasharray={c.inScale || lit ? undefined : "3.5 2.5"} />;
}

export function ArpNeck({ cells, arp, overlay, labelSystem, badges, onNote, focus = null }: { cells: NeckCell[]; arp: Arpeggio; overlay: boolean; labelSystem: LabelSystem; badges: boolean; onNote: (c: NeckCell) => void; focus?: ArpPosition | null }) {
  const phone = usePhone();
  const g = phone ? PHONE_GEO : GEO;
  const heard = useHeardNote();
  const labelFor = (c: NeckCell) => noteLabel(labelSystem, { name: c.name, semi: c.semi, degreeText: c.degreeText, role: c.arp?.role });
  const showBadge = badges && labelSystem === "note";
  const colour = (c: NeckCell) => (c.inScale ? degreeColour(c.scaleDegree as number) : OUT);
  const arpCells = cells.filter((c) => c.arp);
  const ringCells = overlay ? cells.filter((c) => !c.arp && c.inScale) : [];
  // with a position picked, the notes outside it fade
  const inFocus = new Set(focus?.notes.map(key));
  const op = (c: NeckCell) => (focus && !inFocus.has(key(c)) ? 0.25 : 1);

  return (
    <NeckScroll strings={{ W: g.W, H: g.H, y: g.sy }} min={phone ? Math.round(g.W * 1.15) : undefined} home={focus && [(g.fx(focus.from) - 24) / g.W, (g.fx(focus.to) + 24) / g.W]}>
      <svg viewBox={`0 0 ${g.W} ${g.H}`} width="100%" role="img" aria-label={`${arp.title} on the guitar neck`}>
        <FretboardBase g={g} />
        {focus && (
          <rect
            x={g.fx(focus.from) - 19} y={g.sy(5) - 19} width={g.fx(focus.to) - g.fx(focus.from) + 38} height={g.sy(focus.rootString) - g.sy(5) + 38}
            rx={12} fill="none" stroke="#38bdf8" strokeWidth={2} strokeDasharray="6 4" opacity={0.8}
          />
        )}
        {ringCells.map((c) => {
          const x = g.fx(c.fret), y = g.sy(c.string), col = colour(c);
          const t = labelSystem === "note" ? c.name : noteLabel(labelSystem, { name: c.name, semi: c.semi, degreeText: c.degreeText });
          return (
            <g key={`${c.string}-${c.fret}`} opacity={op(c) * 0.9} onClick={() => onNote(c)} className="cursor-pointer">
              <circle cx={x} cy={y} r={9} fill="var(--color-slate-950)" stroke={heard === c.pc ? HEARD : col} strokeWidth={heard === c.pc ? 3 : 1.6} />
              <text x={x} y={y + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={t.length > 2 ? 7 : 8.5} fontWeight={600} fill={col} pointerEvents="none">{t}</text>
            </g>
          );
        })}
        {arpCells.map((c) => {
          const x = g.fx(c.fret), y = g.sy(c.string), isRoot = c.arp!.role === "R", label = labelFor(c);
          return (
            <g key={`${c.string}-${c.fret}`} opacity={op(c)} onClick={() => onNote(c)} className="group cursor-pointer">
              <circle cx={x} cy={y} r={18} fill="transparent" />
              <ArpDot x={x} y={y} c={c} fill={c.inScale ? colour(c) : "#1b0b12"} isRoot={isRoot} lit={heard === c.pc} />
              <DotLabel label={label} hover={hoverLabel(labelSystem, { name: c.name, semi: c.semi, degreeText: c.degreeText })} size={(t) => (t.length > 2 ? 9.5 : 12)} x={x} y={y + 0.5} textAnchor="middle" dominantBaseline="central" fontWeight={700} fill={c.inScale ? "#0d1526" : "#fecdd3"} />
            </g>
          );
        })}
        {showBadge && arpCells.map((c) => (
          <g key={`b${c.string}-${c.fret}`} opacity={op(c)}>
            <Badge x={g.fx(c.fret)} y={g.sy(c.string)} r={14} text={fmtDegree(againstMajor(c.degreeText, c.semi))} colour={colour(c)} />
          </g>
        ))}
      </svg>
    </NeckScroll>
  );
}

/** One position of the arpeggio as a vertical diagram: its notes from the root up, the same chord's notes under the root faint on the lower strings, and the scale as small rings behind them. */
function ArpBox({ cells, pos, overlay, labelSystem, badges, onNote, onPlay, on, onPick }: { cells: NeckCell[]; pos: ArpPosition; onPlay: () => void; overlay: boolean; labelSystem: LabelSystem; badges: boolean; onNote: (c: NeckCell) => void; on: boolean; onPick: () => void }) {
  const frets = [...pos.notes, ...pos.below].map((c) => c.fret), low = Math.min(...frets), high = Math.max(...frets);
  const from = Math.max(0, Math.min(low, high - 3)), to = Math.max(high, from + 3);
  const g = vGeometry(from, to);
  const mine = new Set([...pos.notes, ...pos.below].map(key));
  const faint = new Set(pos.below.map(key));
  const inWin = cells.filter((c) => c.fret >= from && c.fret <= to);
  const colour = (c: NeckCell) => (c.inScale ? degreeColour(c.scaleDegree as number) : OUT);
  const lab = (c: NeckCell) => noteLabel(labelSystem, { name: c.name, semi: c.semi, degreeText: c.degreeText, role: c.arp?.role });
  const rings = overlay ? inWin.filter((c) => !mine.has(key(c)) && c.inScale && !(c.arp && c.string < pos.rootString)) : [];
  const dots = [...pos.below, ...pos.notes];
  const heard = useHeardNote();
  return (
    <div className={`flex min-w-0 flex-col gap-1 rounded-xl border p-2 transition ${on ? "border-sky-500/70 bg-sky-500/5" : "border-slate-800 bg-slate-950/50"}`}>
      <button type="button" onClick={onPick} aria-pressed={on} className="-m-1 w-[calc(100%+0.5rem)] cursor-pointer rounded-lg px-2 py-2 text-left text-sm font-medium text-slate-100 hover:bg-sky-500/10 hover:text-sky-300" title="Light it up on the neck">
        {posName(pos)}
        <span className="block text-xs font-normal text-slate-300">Do at fret {pos.rootFret} · frets {pos.from}–{pos.to}</span>
        <span className="block text-xs font-normal text-slate-500">{on ? "Tap to clear" : "Tap to show on the neck"}</span>
      </button>
      <svg viewBox={`0 0 ${g.W} ${g.H}`} style={{ width: "100%", maxWidth: 280, height: "auto" }} className="mx-auto overflow-visible" role="img" aria-label={`Arpeggio with the ${posName(pos).toLowerCase()}`}>
        <VerticalBoard g={g} />
        {rings.map((c) => {
          const x = g.sx(c.string), y = g.fy(c.fret), col = colour(c);
          const t = labelSystem === "note" ? c.name : noteLabel(labelSystem, { name: c.name, semi: c.semi, degreeText: c.degreeText });
          return (
            <g key={`${c.string}-${c.fret}`} opacity={0.9} onClick={() => onNote(c)} className="cursor-pointer">
              <circle cx={x} cy={y} r={9} fill="var(--color-slate-950)" stroke={heard === c.pc ? HEARD : col} strokeWidth={heard === c.pc ? 3 : 1.6} />
              <text x={x} y={y + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={t.length > 2 ? 7 : 8.5} fontWeight={600} fill={col} pointerEvents="none">{t}</text>
            </g>
          );
        })}
        {dots.map((c) => {
          const x = g.sx(c.string), y = g.fy(c.fret), isRoot = c.arp!.role === "R", label = lab(c);
          return (
            <g key={`${c.string}-${c.fret}`} opacity={faint.has(key(c)) ? 0.35 : 1} onClick={() => onNote(c)} className="group cursor-pointer">
              <circle cx={x} cy={y} r={18} fill="transparent" />
              <ArpDot x={x} y={y} c={c} fill={c.inScale ? colour(c) : "#1b0b12"} isRoot={isRoot} lit={heard === c.pc} />
              <DotLabel label={label} hover={hoverLabel(labelSystem, { name: c.name, semi: c.semi, degreeText: c.degreeText })} size={(t) => (t.length > 2 ? 9.5 : 12)} x={x} y={y + 0.5} textAnchor="middle" dominantBaseline="central" fontWeight={700} fill={c.inScale ? "#0d1526" : "#fecdd3"} />
            </g>
          );
        })}
        {badges && labelSystem === "note" && pos.notes.map((c) => <Badge key={`b${c.string}-${c.fret}`} x={g.sx(c.string)} y={g.fy(c.fret)} r={14} text={fmtDegree(againstMajor(c.degreeText, c.semi))} colour={colour(c)} />)}
      </svg>
      <button type="button" onClick={onPlay} className="cursor-pointer self-start rounded-full border border-emerald-500 bg-emerald-500/15 px-2.5 py-0.5 text-xs text-emerald-100 hover:bg-emerald-500/25 pointer-coarse:min-h-9 pointer-coarse:px-3.5">▶ Play</button>
    </div>
  );
}
/**
 * One arpeggio of a key as the studio's Arpeggio widget: the page's neck and its positions, set up by props rather than its pickers.
 * `roots` keeps only the positions with their root on those strings (guitar numbering); absent: all. Tap a position's name to light it up on the neck.
 */
export function ArpeggioOnGuitar({ ctx, degree, type, neck, positions: showPositions, roots }: { ctx: KeyContext; degree: number; type: string; neck: boolean; positions: boolean; roots?: number[] }) {
  const [labelSystem] = useLabelSystem();
  const [overlay, setOverlay] = useState(true);
  const [badges, setBadges] = useState(true);
  const [focus, setFocus] = useState<string | null>(null);
  const arp = useMemo(() => buildArpeggio(ctx, degree, type), [ctx, degree, type]);
  const cells = useMemo(() => neckCells(ctx, arp), [ctx, arp]);
  const positions = useMemo(() => arpPositions(cells).filter((p) => !roots?.length || roots.includes(stringNumber(p.rootString))), [cells, roots]);
  const focused = showPositions ? positions.find((p) => p.id === focus) ?? null : null;
  const outside = arp.notes.filter((n) => n.outside);
  const playNote = (c: NeckCell) => strum([c.midi], { gapMs: 0, holdMs: 700 });
  const playPosition = (p: ArpPosition) => {
    const up = p.notes.map((n) => n.midi);
    strum([...up, ...up.slice(0, -1).reverse()], { gapMs: 230, holdMs: 700 });
  };
  return (
    <section className="flex flex-col gap-2 metal-panel rounded-2xl border border-slate-800 bg-slate-900/40 p-2.5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-sm font-medium text-slate-100">{arp.title}</h2>
        <span className="text-xs text-slate-400">{arp.notes.map((n) => `${n.name} (${n.role})`).join(" · ")}</span>
        <span className="ml-auto flex items-center gap-2">
          <Tier min="standard" what="Overlay the scale" force={!overlay}><Chip on={overlay} onClick={() => setOverlay((v) => !v)}>Overlay the scale</Chip></Tier>
          <Tier min="advanced" what="Degree badges"><Chip on={badges} onClick={() => setBadges((v) => !v)}>Degree badges</Chip></Tier>
          <button type="button" onClick={() => strum(arpeggioMidi(arp), { gapMs: 230, holdMs: 700 })} className="cursor-pointer rounded-full border border-emerald-500 bg-emerald-500/15 px-3 py-1 text-xs text-emerald-100 hover:bg-emerald-500/25 pointer-coarse:min-h-9 pointer-coarse:px-3.5">▶ Play arpeggio</button>
        </span>
      </div>
      {outside.length > 0 && (
        <p className="text-xs text-rose-300">
          {outside.map((n) => n.name).join(", ")} {outside.length === 1 ? "is" : "are"} outside {ctx.names[0]} {ctx.modeName}: a chromatic colour note.
        </p>
      )}
      {neck && (
        <>
          <ArpNeck cells={cells} arp={arp} overlay={overlay} labelSystem={labelSystem} badges={badges} onNote={playNote} focus={focused} />
          <DegreeLegend />
        </>
      )}
      {showPositions && (
        <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${Math.min(Math.max(positions.length, 1), 5)}, minmax(0, 1fr))` }}>
          {positions.map((p) => <ArpBox key={p.id} cells={cells} pos={p} overlay={overlay} labelSystem={labelSystem} badges={badges} onNote={playNote} onPlay={() => playPosition(p)} on={focus === p.id} onPick={() => setFocus(focus === p.id ? null : p.id)} />)}
        </div>
      )}
    </section>
  );
}

/**
 * Arpeggios over any scale or mode: pick the scale, then the arpeggio, and see both on the whole neck.
 * `side` puts the settings in a column on the right on wide screens (the arpeggios page); embedded, they float over the top.
 */
export default function ArpeggiosExplorer({ initialTonic = DEFAULT_KEY_PC, initialFamily = 0, initialMode = 0, initialKind = "triad", side = false, guide = false }: {
  initialTonic?: number; initialFamily?: number; initialMode?: number; side?: boolean;
  /** "triad" | "seventh" | "ninth", or an `ARP_QUALITIES` id */
  initialKind?: string;
  /** on the arpeggios page: the octaves picker is an Advanced control, and while it is hidden Play climbs one octave */
  guide?: boolean;
} = {}) {
  const [tonicPc, setTonicPc] = useState(initialTonic);
  const [fam, setFam] = useState(initialFamily);
  const [mode, setMode] = useState(initialMode);
  const [degree, setDegree] = useState(0);
  const [kind, setKind] = useState<string>(initialKind);
  const [overlay, setOverlay] = useState(true);
  const [labelSystem] = useLabelSystem();
  const [badges, setBadges] = useState(true);
  const [chosenOctaves, setOctaves] = useState(1);
  const showOctaves = useLevelAtLeast("advanced", "Octaves selector", !guide);
  const octaves = showOctaves ? chosenOctaves : 1;
  const [focus, setFocus] = useState<string | null>(null);

  const ctx = useMemo(() => makeKeyContext(tonicPc, fam, mode), [tonicPc, fam, mode]);
  const arp = useMemo(() => buildArpeggio(ctx, degree, kind), [ctx, degree, kind]);
  const cells = useMemo(() => neckCells(ctx, arp), [ctx, arp]);
  const positions = useMemo(() => arpPositions(cells), [cells]);
  const focused = positions.find((p) => p.id === focus) ?? null;
  const page = MODE_PAGES.find((m) => m.familyIndex === fam && m.modeIndex === mode);
  const outside = arp.notes.filter((n) => n.outside);

  const playArp = () => strum(arpeggioMidi(arp, octaves), { gapMs: 230, holdMs: 700 });
  const playPosition = (p: ArpPosition) => {
    const up = p.notes.map((n) => n.midi);
    strum([...up, ...up.slice(0, -1).reverse()], { gapMs: 230, holdMs: 700 });
  };
  const playNote = (c: NeckCell) => strum([c.midi], { gapMs: 0, holdMs: 700 });
  const pickMode = (f: number, m: number) => { setFam(f); setMode(m); setDegree(0); };
  // the scale as one picker on the key row of the side column
  const [pocket, onPocket] = usePocketStatus();
  // the play-along tools are a Standard part of the page; they stay while one of them plays or the mic listens
  const showPocket = useLevelAtLeast("standard", "Click, drone, drums and bass", !!pocket && (pocket.playing.length > 0 || pocket.heard));
  const modeSelect = (
    <Select size="sm" className="mr-1" value={`${fam}:${mode}`} aria-label="Scale"
      onChange={(v) => { const [f, m] = v.split(":").map(Number); pickMode(f, m); }}
      options={[]}
      groups={FAMILIES.map((f, fi) => ({ label: f.label, options: f.names.map((n, mi) => ({ value: `${fi}:${mi}`, label: n })) }))} />
  );
  const anyType = ARP_QUALITIES.some((q) => q.id === kind);
  const criteria = <>
    <SettingsRow label="Chord" info="The chords the scale builds, one on each of its notes. An arpeggio is a chord played one note at a time, and every note of these is in the scale.">
      {ctx.chords.map((c) => <Chip key={c.degree} on={degree === c.degree} onClick={() => setDegree(c.degree)}>{c.triadName}</Chip>)}
    </SettingsRow>
    <SettingsRow label="Notes" info="How many notes the arpeggio has. 3 notes is the plain chord, 4 notes adds the 7th and 5 notes adds the 9th, all from the scale.">
      {KINDS.map((k) => <Chip key={k.id} on={kind === k.id} onClick={() => setKind(k.id)}>{k.label}</Chip>)}
    </SettingsRow>
    {/* any chord type on the same root: Advanced, kept while one is picked */}
    <Tier min="advanced" what="Any chord type row" force={anyType}>
      <SettingsRow label="Any chord type" info="Puts the chord type you pick on the same root, whatever the scale says. For example, D major over the C major scale, where the scale itself gives D minor. A note outside the scale gets a dashed red outline.">
        {ARP_QUALITIES.map((q) => <Chip key={q.id} on={kind === q.id} onClick={() => setKind(q.id)}>{q.label}</Chip>)}
      </SettingsRow>
    </Tier>
  </>;

  const labelsExtra = <>
          <Tier min="advanced" what="Count from selector"><RootSelect /></Tier>
          <Chip on={overlay} onClick={() => setOverlay((v) => !v)}>Overlay the scale</Chip>
          <Tier min="advanced" what="Degree badges"><Chip on={badges} onClick={() => setBadges((v) => !v)}>Degree badges</Chip></Tier>
        </>;
  // embedded, the family and mode are chip rows of their own; in the column the scale is one picker on the key row
  const modeRows = <>
          <SettingsRow label="Family" info="Modes come in three families, named after the scale they are rotations of: the major scale, harmonic minor and melodic minor. Each family has seven modes, one starting on each note of the parent scale.">
            {FAMILIES.map((f, i) => <Chip key={f.id} on={i === fam} onClick={() => pickMode(i, 0)}>{f.label}</Chip>)}
          </SettingsRow>
          <SettingsRow label="Mode" info="A mode is a scale built by starting the parent scale on a different note. Dorian, for example, is the major scale started on its 2nd note. Same notes, different home, so a different mood.">
            {FAMILIES[fam].names.map((n, i) => <Chip key={n} on={i === mode} onClick={() => pickMode(fam, i)}>{shortModeName(n)}</Chip>)}
          </SettingsRow>
  </>;
  return (
    <HeardNoteProvider>
    <SettingsPanel side={side} foldOnPhone={side} criteria={criteria} name={keyAndScaleName(tonicPc, undefined, side ? ctx.modeName : undefined)} summary={<ScaleFacts pocket={showPocket ? pocket : null} />}
      settings={<SettingsSection title="Settings" first>
        <KeyRow tonicPc={tonicPc} onTonic={setTonicPc} scale={side ? { picker: modeSelect } : undefined} />
        {!side && modeRows}
        {/* kept while the scale overlay is off: its chip is the only way to bring the scale back */}
        <Tier min="standard" what="Labels row" force={!overlay}><LabelsRow extra={labelsExtra} /></Tier>
      </SettingsSection>}
      tools={showPocket ? <PocketSection keyPc={tonicPc} side={side} onStatus={onPocket} lines={<InputSection />} /> : undefined}>
      <p className="px-1 text-xs text-slate-400">
        Scale: <b className="text-slate-200">{ctx.names[0]} {ctx.modeName}</b> · {ctx.names.join(" ")}
        {page && <> · <Link className="text-sky-300 hover:underline" href={scaleHref(page.slug, tonicPc)}>mode page</Link></>}
      </p>

      <section data-tour="arp-neck" className="bleed metal-panel rounded-2xl border border-slate-800 bg-slate-900/40 p-4">
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <h2 className="text-sm font-medium text-slate-100">{arp.title}</h2>
          <span className="text-xs text-slate-400">
            {arp.notes.map((n) => `${n.name} (${n.role})`).join(" · ")}
          </span>
          <span className="ml-auto flex items-center gap-2">
            {showOctaves && <span className="flex items-center gap-1.5 text-xs text-slate-400">
              Octaves<Info label="About octaves">How far the played arpeggio climbs. One octave plays the notes up to the next root and back down. Two goes twice as far.</Info>
              <Select size="xs" value={chosenOctaves} onChange={setOctaves} aria-label="Octaves" options={[{ value: 1, label: "1" }, { value: 2, label: "2" }]} />
            </span>}
            <button type="button" onClick={playArp} className="cursor-pointer rounded-full border border-emerald-500 bg-emerald-500/15 px-3 py-1 text-xs text-emerald-100 hover:bg-emerald-500/25 pointer-coarse:min-h-9 pointer-coarse:px-3.5">▶ Play arpeggio</button>
          </span>
        </div>
        {outside.length > 0 && (
          <p className="mb-2 text-xs text-rose-300">
            {outside.map((n) => n.name).join(", ")} {outside.length === 1 ? "is" : "are"} outside {ctx.names[0]} {ctx.modeName}: a chromatic colour note.
          </p>
        )}
        <ArpNeck cells={cells} arp={arp} overlay={overlay} labelSystem={labelSystem} badges={badges} onNote={playNote} focus={focused} />
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
          <DegreeLegend />
          <Info label="How do I read the neck?">
            Large filled dots are the notes of the arpeggio, and the one with a white ring is its root. Small rings are the other notes of the scale, so you can see where the arpeggio sits inside it. Colour shows the scale degree: 1 white, 2 teal, 3 amber, 4 lime, 5 blue, 6 violet, 7 rose. A dark dot with a dashed red outline is a note outside the scale. Tap any note to hear it.
          </Info>
        </div>
      </section>

      <section data-tour="arp-positions" className="metal-panel rounded-2xl border border-slate-800 bg-slate-900/40 p-2.5">
        <h2 className="mb-2 text-sm font-medium text-slate-100">
          {arp.title} by position
          <Info label="About positions">Each position starts on the root (Do) on one string and climbs the strings above it, one note at a time, without leaving the hand&apos;s reach. The faint notes belong to the same chord and sit below the root. Tap a note to hear it, or Play to hear the position up and back.</Info>
        </h2>
        <div className="mb-3 flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-950/40 p-3 md:flex-row md:items-center">
          <RootStringsDiagram />
          <div className="flex flex-col gap-1.5 text-xs text-slate-300">
            <p>An arpeggio is the notes of a chord, played one at a time. Each diagram below starts on the root, on a different string.</p>
            <p>Play the bright notes from the root up. The faint notes belong to the same chord and sit below the root.</p>
          </div>
        </div>
        <div className="mb-2 min-h-8">
          {focused ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-xs text-slate-300"><b className="text-slate-100">{posName(focused)}</b> · frets {focused.from}–{focused.to}</span>
              <button type="button" onClick={() => setFocus(null)} className="ml-1 rounded-full border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:border-sky-400">
                ✕ Clear position
              </button>
            </div>
          ) : (
            <p className="text-xs text-slate-400">Pick a position below to outline it on the neck.</p>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {positions.map((p) => <ArpBox key={p.id} cells={cells} pos={p} overlay={overlay} labelSystem={labelSystem} badges={badges} onNote={playNote} onPlay={() => playPosition(p)} on={focus === p.id} onPick={() => setFocus(focus === p.id ? null : p.id)} />)}
        </div>
      </section>
    </SettingsPanel>
    </HeardNoteProvider>
  );
}
