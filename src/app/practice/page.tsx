import type { Metadata } from "next";
import PageShell from "@/components/PageShell";
import PracticeTiles from "@/features/practice/PracticeTiles";
import { SignUpCorner, SignUpEnd } from "@/features/explore";

export const metadata: Metadata = {
  title: "Free Guitar Tools: Scales, Chords, CAGED, Triads, Tuner, Metronome · attunr",
  description: "Guitar scales and modes in every key, chord shapes, the CAGED system, triads and double stops, a tuner, a metronome with a drone, a looper and a guitar course. Free to use, no account needed.",
  alternates: { canonical: "/practice" },
};

/** Every tool as a tile, open to visitors too: a tool that needs a paid plan carries a lock, and a visitor gets the sign-up offer. */
export default function PracticePage() {
  return (
    <PageShell
      active="/practice"
      title="Practice"
      intro="Every tool and drill in attunr. Your Practice plan opens the ones each exercise needs. Here you can open any of them yourself."
      action={<SignUpCorner />}
      end={<SignUpEnd tools={false} />}
    >
      <PracticeTiles />
    </PageShell>
  );
}
