"use client";

import type { ComponentProps } from "react";
import ChordKit from "@/components/chordKit/ChordKit";
import CagedExplorer from "@/components/chordKit/CagedExplorer";
import NeighboursView from "@/components/chordKit/NeighboursView";
import PentatonicPage from "@/components/chordKit/PentatonicPage";
import ScalePage from "@/components/chordKit/ScalePage";
import { JamPage } from "@/features/instruments";
import FreeCover, { freeCover } from "./FreeCover";
import { useVisitor } from "./VisitorSignUp";

/*
 * The open tools with their free-account covers, for their pages (server components can't hand a component a function).
 * What each covers is the split agreed with the user (docs/superpowers/specs/2026-12-15-free-account-design.md).
 */

// COPY: placeholder headlines, Task 8 writes the words
const SCALES = freeCover("scales", { positions: "This scale on the neck", chords: "The chords of this scale" });
// COPY: placeholder headlines
const CHORDS = freeCover("chords", { key: "The chords of every key and mode", progressions: "Chord progressions with shapes to play" });
// COPY: placeholder headlines
const CAGED = freeCover("caged", { boxes: "The arpeggio, pentatonic and scale in this shape" });
// COPY: placeholder headlines
const JAM = freeCover("metronome-drone", { band: "Drums and bass" });
// COPY: placeholder headline
const NEIGHBOURS_TITLE = "Shape neighbours";

/** Scales: the notes and degrees open; the scale on the neck and its chords covered. */
export function CoveredScalePage(props: Omit<ComponentProps<typeof ScalePage>, "cover">) {
  return <ScalePage {...props} cover={SCALES} />;
}

/** A pentatonic's page: the notes open; its positions on the neck covered. */
export function CoveredPentatonicPage(props: Omit<ComponentProps<typeof PentatonicPage>, "cover">) {
  return <PentatonicPage {...props} cover={SCALES} />;
}

/** Chords: search, open chords and movable shapes open; In a key and Progressions covered. */
export function CoveredChordKit(props: Omit<NonNullable<ComponentProps<typeof ChordKit>>, "cover">) {
  return <ChordKit {...props} cover={CHORDS} />;
}

/** CAGED: the five shapes open; each shape's arpeggio, pentatonic and scale, and the shape neighbours, covered. */
export function CoveredCaged() {
  return (
    <CagedExplorer side cover={CAGED}>
      <FreeCover tool="caged" part="neighbours" title={NEIGHBOURS_TITLE}>
        <NeighboursView />
      </FreeCover>
    </CagedExplorer>
  );
}

/** Metronome & drone: the click and the drone open; the drums and bass covered, and left out of Play all for a visitor. */
export function CoveredJamPage() {
  const visitor = useVisitor();
  return <JamPage cover={JAM} locked={visitor ? ["drums", "bass"] : undefined} />;
}
