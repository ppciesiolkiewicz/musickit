import type { Metadata } from "next";
import PageShell from "@/components/PageShell";
import { SignUpCorner, SignUpEnd } from "@/features/explore";
import { SettingsPanel, SettingsSection } from "@/components/ui";
import { VolumeRow } from "@/features/settings";
import Lesson from "@/components/theory/Lesson";
import { CoveredJamPage } from "@/features/explore/CoveredJam";
import WireNam from "@/components/WireNam";
import { METRONOME_DRONE_TOUR } from "@/features/guide/tours/metronome-drone";

export const metadata: Metadata = {
  title: "Metronome & drone · attunr",
  description: "An online metronome with a drone: keep time with a click, hold a note to play scales, modes and arpeggios against, and add a drum machine and a bass in the same key and tempo.",
  alternates: { canonical: "/theory/metronome-drone" },
};

export default function MetronomeDronePage() {
  return (
    <PageShell
      action={<SignUpCorner />}
      end={<SignUpEnd />}
      active="/theory/metronome-drone"
      full
      pageId="metronome-drone"
      tour={METRONOME_DRONE_TOUR}
      title="Metronome & drone"
      intro="Practice to a click or a held note. Play a scale to the click, or hold one note and play a scale, a mode or an arpeggio against it: every mode sounds different over its own root. Add drums and a bass in the drone's key if you want a band."
    >
      {/* the tool keeps its own tempo, key and style: the panel holds the app's volume */}
      <SettingsPanel foldOnPhone settings={<SettingsSection first><VolumeRow /></SettingsSection>}>
      <Lesson course="9/modes-over-drone" guide="scale-degree-feelings" why="A drone fixes the root so you can hear how every other note relates to it; it is the quickest way to feel the colour of a mode." tryThis="Start the drone on D and play D Dorian slowly. Stop on the 6th (B) and listen to how it brightens the minor sound." />
      <WireNam />
      <CoveredJamPage />
      </SettingsPanel>
    </PageShell>
  );
}
