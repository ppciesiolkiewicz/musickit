import type { Metadata } from "next";
import PageShell from "@/components/PageShell";
import { SignUpEnd } from "@/features/explore";
import Lesson from "@/components/theory/Lesson";
import { CoveredCaged } from "@/features/explore/CoveredCaged";
import { readCagedLink, type Query } from "@/lib/chordKit/toolLinks";
import { CAGED_TOUR } from "@/features/guide/tours/caged";

export const metadata: Metadata = {
  title: "CAGED System: Guitar Fretboard Shapes & Arpeggios · attunr",
  description: "Master the CAGED guitar system with interactive major and minor chord shapes, arpeggios, pentatonics, and root transitions across the fretboard.",
  alternates: { canonical: "/theory/caged" },
};

/** `?key=a&quality=minor` opens on that chord (the spotlight's links). */
export default async function CagedPage({ searchParams }: { searchParams: Promise<Query> }) {
  const { rootPc, quality } = readCagedLink(await searchParams);
  return (
    <PageShell
      end={<SignUpEnd />}
      active="/theory/caged"
      full
      pageId="caged"
      tour={CAGED_TOUR}
      title="CAGED system"
      intro="Five chord shapes (C, A, G, E, D) link up across the neck. Pick a key and major or minor to see each shape and, in three separate boxes, its arpeggio, scale and pentatonic."
    >
      <Lesson course="8/d-c-a-shapes" guide="caged-system-guitar" why="CAGED links five shapes of one chord across the neck, so you can play any chord, scale or arpeggio in any position without jumping." tryThis="Pick C major and play the five shapes one after another up the neck. Then scroll to shape neighbours and play I–IV–V–I in one region." />
      <CoveredCaged key={`${rootPc}:${quality}`} initialRoot={rootPc} initialQuality={quality} />
    </PageShell>
  );
}
