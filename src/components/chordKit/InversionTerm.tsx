"use client";

import Explained from "@/components/course/Explained";
import { GLOSSARY } from "@/features/course/glossary";
import { INVERSIONS } from "@/lib/chordKit/triads";

/**
 * An inversion's name ("Root", "1st inv.", "2nd inversion") as a glossary word: underlined, with its meaning on hover or tap.
 * `short` shows the short name a caption uses; the meaning is the same.
 */
export default function InversionTerm({ inversion, short = false }: { inversion: 0 | 1 | 2; short?: boolean }) {
  const inv = INVERSIONS[inversion];
  const term = GLOSSARY.find((t) => t.id === inv.term)!;
  return <Explained pieces={[{ text: short ? inv.short : inv.label, term }]} />;
}
