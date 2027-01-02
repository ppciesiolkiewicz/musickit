"use client";

import { useMemo, useState, type ReactNode } from "react";
import ShapeCard, { type Placement } from "./ShapeCard";
import { ChordBoxSwitches } from "./ChordDiagram";
import { usePhoneFolds } from "./usePhoneFolds";
import { LabelsRow } from "@/components/LabelsRow";
import {
  FAMILY_LABEL, FAMILY_ORDER, STRING_NAMES, STRING_ORDER, STYLE_TAGS, groupByShape, matchesTags, placedDegrees, tagCount, tagText,
  type Entry,
} from "@/lib/chordKit/shapeTools";
import { MODE_LIST, type KeyContext } from "@/features/theory/theory";
import { Chip, ChipRow, Section } from "@/components/ui";
import { Tier } from "@/features/guide/Tier";
import { noCover, type Cover } from "@/components/cover";

interface Props {
  entries: Entry[];
  ctx?: KeyContext;
  /** extra controls rendered above the tag rows (key and mode pickers) */
  header?: ReactNode;
  emptyHint?: string;
  /** a degree tag chosen elsewhere (the chord strip) */
  forcedTags?: string[];
  /** false: the page holds the labels in its settings panel */
  labels?: boolean;
  /** lays something over the root-string sections after the first ("shapes"): the open tool's free-account cover */
  cover?: Cover;
}

const ROW_HELP: Record<string, string> = {
  Difficulty: "How hard the fingering is, worked out from the shape itself: how many frets it spans, whether it needs a barre, whether strings are skipped, and how many different frets are used. Easy shapes fit in about two frets. Tap to include or exclude. The number on each chip is how many shapes you would get by choosing it.",
  Style: "The kinds of music a shape is typically used in, such as jazz comping, funk or soul. It is a guide, not a rule: any shape can be played in any style.",
  Shape: "How the shape is built. Barre uses one finger across several strings, compact keeps the fingers close together, shell is only root, 3rd and 7th, drop 3 skips a string above the bass, and top 4 uses the four highest strings.",
  Mode: "Shows shapes whose notes all belong to a mode, counting the mode from the chord's own root. Choosing Dorian shows every chord that sounds natural over a Dorian scale on its root. A chord can fit several modes at once.",
  Degree: "The position of the chord in the key, as a Roman numeral. Capitals are major (IV), lower case is minor (ii), ° is diminished, + is augmented, ♭ means the root is lowered relative to the major scale (♭VII).",
};

/** Tag filters + root-string / chord-type sections + one card per shape. Shared by the Shapes and In key tabs. */
export default function ShapeBrowser({ entries, ctx, header, emptyHint, forcedTags = [], labels = true, cover = noCover }: Props) {
  const [selected, setSelected] = useState<string[]>(["x:easy", "x:medium"]);
  const active = useMemo(() => [...selected, ...forcedTags.filter((t) => !selected.includes(t))], [selected, forcedTags]);

  const toggle = (t: string) => setSelected((s) => (s.includes(t) ? s.filter((x) => x !== t) : [...s, t]));

  const allTags = useMemo(() => [...new Set(entries.flatMap((e) => e.shape.tags))], [entries]);
  const styleTags = STYLE_TAGS.filter((t) => allTags.includes(t));
  const formTags = allTags.filter((t) => !STYLE_TAGS.includes(t));
  const presentModes = new Set(entries.flatMap((e) => [e.mode, ...e.shape.fit]));
  const modeTags = MODE_LIST.map((m) => m.name).filter((m) => presentModes.has(m)).map((m) => "m:" + m);
  const degreeTags = ctx ? [...new Set(ctx.chords.map((c) => c.roman))].map((r) => "d:" + r) : [];

  // a filter row shows from its view up (the Tier round each one below), and below it while one of its tags is filtering
  // the shapes (`filtering`; a tag on a card turns one on)
  const filtering = (tags: string[]) => tags.some((t) => active.includes(t));
  const row = (label: string, tags: string[]) => (
    <ChipRow label={label} info={ROW_HELP[label]}>
      {tags.map((t) => (
        <Chip key={t} on={active.includes(t)} onClick={() => toggle(t)} count={tagCount(entries, t, active)}>
          {tagText(t)}
        </Chip>
      ))}
    </ChipRow>
  );

  const shown = entries.filter((e) => matchesTags(e, active));
  const groups = groupByShape(shown);
  const total = new Set(entries.map((e) => e.shape.id)).size;

  const allIds = ["open", ...STRING_ORDER.flatMap((rs) => [`s${rs}`, ...FAMILY_ORDER.map((f) => `s${rs}${f}`)])];
  const card = (g: (typeof groups)[number]) => (
    <ShapeCard
      key={g.shape.id}
      shape={g.shape}
      selectedTags={active}
      onToggleTag={toggle}
      ctx={ctx}
      placements={ctx ? g.entries.map((e): Placement => ({
        name: ctx.names[e.degree ?? 0] + g.shape.suf,
        roman: e.roman,
        mode: e.mode,
        rootPc: e.rootPc!,
        degrees: placedDegrees(g.shape, e.rootPc!, ctx),
      })) : undefined}
    />
  );
  const openGroups = groups.filter((g) => g.shape.at !== undefined);
  // a phone opens on the first section only, the rest folded to their titles (the chord types inside one stay open)
  const first = openGroups.length ? "open" : `s${STRING_ORDER.find((rs) => groups.some((g) => g.shape.rs === rs))}`;
  const { isOpen, flip, set } = usePhoneFolds((id) => id === first || !(id === "open" || STRING_ORDER.some((rs) => id === `s${rs}`)));
  const collapseAll = () => set(allIds, false);
  const expandAll = () => set(allIds, true);

  const rootSections = STRING_ORDER.map((rs) => {
    const list = groups.filter((g) => g.shape.rs === rs && g.shape.at === undefined);
    if (!list.length) return null;
    const id1 = `s${rs}`;
    return (
      <Section key={rs} title={`Root on the ${STRING_NAMES[rs]}`} meta={`${list.length} shape${list.length === 1 ? "" : "s"}`} open={isOpen(id1)} onToggle={() => flip(id1)}>
        <div className="flex flex-col gap-3">
          {FAMILY_ORDER.map((fam) => {
            const sub = list.filter((g) => g.shape.fam === fam).sort((a, b) => a.firstDegree - b.firstDegree || a.shape.id - b.shape.id);
            if (!sub.length) return null;
            const id2 = `s${rs}${fam}`;
            return (
              <Section key={fam} level={2} title={FAMILY_LABEL[fam]} meta={String(sub.length)} open={isOpen(id2)} onToggle={() => flip(id2)}>
                <div className="grid gap-3 max-sm:gap-2 min-[350px]:grid-cols-2 lg:grid-cols-3">
                  {sub.map(card)}
                </div>
              </Section>
            );
          })}
        </div>
      </Section>
    );
  }).filter(Boolean);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2.5 metal-panel rounded-2xl border border-slate-800 bg-slate-900/40 p-4">
        {header}
        {row("Difficulty", ["x:easy", "x:medium", "x:hard"])}
        <Tier min="standard" what="Style row" force={filtering(styleTags)}>{row("Style", styleTags)}</Tier>
        <Tier min="standard" what="Shape row" force={filtering(formTags)}>{row("Shape", formTags)}</Tier>
        <Tier min="advanced" what="Mode row" force={filtering(modeTags)}>{row("Mode", modeTags)}</Tier>
        {degreeTags.length > 0 && <Tier min="advanced" what="Degree row" force={filtering(degreeTags)}>{row("Degree", degreeTags)}</Tier>}
        <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-400">
          <span>
            <b className="text-slate-200">{groups.length}</b> shape{groups.length === 1 ? "" : "s"} match (of {total})
            {ctx && <>, playing <b className="text-slate-200">{shown.length}</b> chord{shown.length === 1 ? "" : "s"} in {ctx.names[0]} {ctx.modeName}</>}
          </span>
          <button type="button" className="text-sky-300 hover:underline pointer-coarse:min-h-9" onClick={() => setSelected([])}>Clear tags</button>
          <Tier min="standard" what="Collapse all and Expand all">
            <button type="button" className="text-sky-300 hover:underline pointer-coarse:min-h-9" onClick={collapseAll}>Collapse all</button>
            <button type="button" className="text-sky-300 hover:underline pointer-coarse:min-h-9" onClick={expandAll}>Expand all</button>
          </Tier>
        </div>
        {/* a phone has the switches of every chord box here once, not on each card */}
        <ChordBoxSwitches fingers inKey={!!ctx} className="!justify-start sm:hidden" />
        {labels && <Tier min="standard" what="Labels row"><LabelsRow /></Tier>}
      </div>

      {groups.length === 0 && <p className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-sm text-slate-400">{emptyHint ?? "No shapes match these tags. Deselect a tag to widen the search."}</p>}

      {openGroups.length > 0 && (
        <Section title="Open chords" meta={`${openGroups.length} chord${openGroups.length === 1 ? "" : "s"}`} open={isOpen("open")} onToggle={() => flip("open")}>
          <div className="grid gap-3 max-sm:gap-2 min-[350px]:grid-cols-2 lg:grid-cols-3">{openGroups.map(card)}</div>
        </Section>
      )}

      {rootSections[0]}
      {rootSections.length > 1 && cover("shapes", <>{rootSections.slice(1)}</>, { contentClassName: "flex flex-col gap-4" })}
    </div>
  );
}
