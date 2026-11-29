import type { Metadata } from "next";
import PageShell from "@/components/PageShell";
import { SignUpCorner, SignUpEnd } from "@/features/explore";
import Lesson from "@/components/theory/Lesson";
import ScalesIndex from "@/components/chordKit/ScalesIndex";
import { keyOr } from "@/features/theory/keySlug";
import { SCALES_TOUR } from "@/features/guide/tours/scales";

export const metadata: Metadata = {
  title: "Scale explorer: guitar scales and modes in every key · attunr",
  description: "Start here: pick a key and compare 21 modes, pentatonic and exotic scales side by side. Open any scale to see its notes, chords and positions on the neck.",
  alternates: { canonical: "/theory/scales" },
};

type Search = { key?: string };

export default async function ScalesPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { key } = await searchParams;
  const initialKey = keyOr(key);
  return (
    <PageShell
      action={<SignUpCorner />}
      end={<SignUpEnd />}
      active="/theory/scales"
      pageId="scales"
      tour={SCALES_TOUR}
      full
      devices
      title="Scales and modes"
      intro="All 21 modes, plus exotic scales like Persian and double harmonic and the pentatonic scales, in the key you choose, with every scale degree, the notes, and the relative major and minor. Open any mode to see its chords."
    >
      <Lesson course="5/pentatonic" guide="major-and-minor-scales-guitar" why="Scales are the notes a melody and a solo are made from. Each mode is a mood; the pentatonic boxes are the easiest way in." tryThis="Pick A natural minor, play its first pentatonic box at the 5th fret over an Am chord, then try the Dorian page and hear the F♯ change the mood." />
      <ScalesIndex initialKey={initialKey} />
    </PageShell>
  );
}
