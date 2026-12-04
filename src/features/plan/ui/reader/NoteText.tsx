"use client";

import { Fragment, type ReactNode } from "react";
import Explained from "@/components/course/Explained";
import ChordName from "@/components/chordKit/ChordName";
import { GLOSSARY, keepTogether, type Piece } from "@/features/course/glossary";
import { inlineChord, inlineNote, markRuns, splitNotes, STRING_NAMES, writtenName, type NoteRoot, type TextPart } from "../../model/noteText";
import InlineChord from "../InlineChord";
import InlineNote from "../InlineNote";

/**
 * Explained text with its `{{3}}` / `{{c-sharp}}` / `{{note:A}}` notes drawn as dots, its `{{chord:ii7}}` chords as their
 * names in the key and its `{{chord:Am7}}` chords by name, each with a card on hover, and its `{{string:G}}` strings as
 * their names with the glossary's note; a token that can't be read stays as text. A line
 * written `_like this_` is a care line (don't reach for high notes): it sits on a low, half-transparent band of amber.
 */
export function NoteText({ pieces, root, link = true }: { pieces: Piece[]; root: NoteRoot | null; /** false: explained words without the course link (`Explained`) */ link?: boolean }) {
  const parts = pieces.flatMap((p): (Exclude<Piece, string> | TextPart)[] => (typeof p === "string" ? splitNotes(p) : [p]));
  const draw = (part: (typeof parts)[number], key: string) => {
    if (typeof part === "string") return <span key={key}>{keepTogether(part)}</span>;
    if ("term" in part) return <Explained key={key} pieces={[part]} link={link} />;
    if ("chord" in part) {
      const chord = inlineChord(part.chord, root);
      return chord ? <InlineChord key={key} info={chord} /> : <span key={key}>{part.chord}</span>;
    }
    if ("named" in part) return <ChordName key={key} name={part.named} className="inline underline decoration-slate-500" />;
    if ("string" in part) {
      const term = GLOSSARY.find((t) => t.id === part.string);
      return term ? <Explained key={key} pieces={[{ text: STRING_NAMES[part.string], term }]} link={link} /> : <span key={key}>{STRING_NAMES[part.string]}</span>;
    }
    const info = inlineNote(part.note, root);
    // a note name with no key to count from is still a note: its name, plain
    return info ? <InlineNote key={key} info={info} /> : <span key={key}>{writtenName(part.note) ?? `{{${part.note}}}`}</span>;
  };
  return markRuns(parts).map((run, i) => {
    const nodes = run.parts.map((part, j) => draw(part, `${i}-${j}`));
    return run.marked ? <CareLine key={i}>{nodes}</CareLine> : <Fragment key={i}>{nodes}</Fragment>;
  });
}

/** A care line in a step: brighter text over a low band of amber, the landing page's highlighter (`Mark`) in the colour of a caution. */
export function CareLine({ children }: { children: ReactNode }) {
  return (
    <mark
      className="rounded-[2px] bg-transparent px-0.5 font-medium text-slate-50 [box-decoration-break:clone] [&_.cursor-help]:decoration-slate-200"
      style={{ backgroundImage: "linear-gradient(transparent 62%, color-mix(in oklab, var(--color-amber-400) 40%, transparent) 62%)" }}
    >
      {children}
    </mark>
  );
}
