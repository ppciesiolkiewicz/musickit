"use client";

import { useMemo, useState } from "react";
import { Chip } from "@/components/ui";
import { ChordBubble } from "@/components/chordKit/ChordBubbles";
import { HUES } from "@/components/chordKit/palette";
import { analyseDegree, makeKeyContext, spell, TONICS, type KeyContext, type TriadQuality, type Tonic } from "@/features/theory/theory";
import { chordMidi } from "@/features/theory/scales";
import { strum } from "@/lib/chordKit/playback";

/** The natural minor is the major modes' 6th mode (Aeolian). */
const AEOLIAN = 5;

/** Minor keys spelled the way songs write them: C♯ minor and G♯ minor, not D♭ minor and A♭ minor. */
const MINOR_TONICS: Tonic[] = TONICS.map((t) =>
  t.pc === 1 ? { name: "C♯", pc: 1, letter: 0 } : t.pc === 8 ? { name: "G♯", pc: 8, letter: 4 } : t,
);

/** The key's seven chords, its notes spelled from `tonic`. */
export function keyChordsContext(tonic: Tonic, minor: boolean): KeyContext {
  const base = makeKeyContext(tonic.pc, 0, minor ? AEOLIAN : 0);
  if (base.tonic.letter === tonic.letter) return base;
  const names = spell(tonic.letter, tonic.pc, base.steps);
  return { ...base, tonic, names, chords: base.chords.map((c) => analyseDegree(base.steps, names, c.degree)) };
}

const HUE_OF: Record<TriadQuality, keyof typeof HUES> = { maj: "amber", min: "blue", dim: "coral", aug: "purple", other: "blue" };
const KIND: Record<TriadQuality, string> = { maj: "major", min: "minor", dim: "dim", aug: "aug", other: "" };

/**
 * The chords of a key as a chart: a Key and a Major or Minor selector, the seven chords in a row (number, name, major or
 * minor), and under it the pointed-at chord's sus and extension chords (`ChordBubble`). Pointing at a chord shows its
 * extensions; pressing it plays it too. Starts on the key the article names (`tonic`, `minor`).
 */
export default function KeyChart({ tonic = "C", minor: startMinor = false }: { tonic?: string; minor?: boolean }) {
  const [minor, setMinor] = useState(startMinor);
  const [pc, setPc] = useState(() => (startMinor ? MINOR_TONICS : TONICS).find((t) => t.name === tonic)?.pc ?? 0);
  const [degree, setDegree] = useState(0);
  const tonics = minor ? MINOR_TONICS : TONICS;
  const ctx = useMemo(() => keyChordsContext(tonics.find((t) => t.pc === pc) ?? tonics[0], minor), [tonics, pc, minor]);

  const press = (d: number) => {
    setDegree(d);
    strum(chordMidi(ctx, d, 3), { gapMs: 70, holdMs: 1400 });
  };

  return (
    <div className="metal-panel flex flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
      <div className="flex flex-col gap-2">
        <span className="text-xs uppercase tracking-wider text-slate-500">Key</span>
        <div className="flex flex-wrap gap-1.5">
          {tonics.map((t) => <Chip key={t.pc} on={t.pc === pc} onClick={() => setPc(t.pc)}>{t.name}</Chip>)}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Chip on={!minor} onClick={() => setMinor(false)}>Major</Chip>
          <Chip on={minor} onClick={() => setMinor(true)}>Minor</Chip>
        </div>
      </div>

      <div>
        <h3 className="mb-2 text-sm font-medium text-slate-100">
          The chords of {ctx.tonic.name} {minor ? "minor" : "major"}
        </h3>
        <div className="grid grid-cols-7 gap-1 sm:gap-1.5" role="group" aria-label={`The chords of ${ctx.tonic.name} ${minor ? "minor" : "major"}`}>
          {ctx.chords.map((c) => {
            const hue = HUES[HUE_OF[c.tri]];
            const on = c.degree === degree;
            return (
              <button
                key={c.degree}
                type="button"
                onMouseEnter={() => setDegree(c.degree)}
                onFocus={() => setDegree(c.degree)}
                onClick={() => press(c.degree)}
                aria-pressed={on}
                aria-label={`${c.roman}: ${c.triadName}. Press to hear it.`}
                className="flex min-w-0 cursor-pointer flex-col items-center gap-0.5 rounded-lg border px-0.5 py-2 transition-colors"
                style={{ borderColor: on ? hue.line : "var(--color-slate-800)", background: on ? hue.leaf : "transparent" }}
              >
                <span className="text-[11px] font-medium text-slate-400 sm:text-xs">{c.roman}</span>
                <span className={`max-w-full whitespace-nowrap font-semibold sm:text-lg ${c.triadName.length > 3 ? "text-[11px] tracking-tight" : "text-sm"}`} style={{ color: hue.line }}>{c.triadName}</span>
                <span className="text-[10px] text-slate-500 sm:text-xs">{KIND[c.tri]}</span>
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-slate-500">Point at a chord to see its extensions. Press it to hear it.</p>
      </div>

      <div className="border-t border-slate-800 pt-3">
        <ChordBubble key={`${pc}-${minor}`} ctx={ctx} degree={degree} />
      </div>
    </div>
  );
}
