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

// Each headline names what is under its cover. A repeated cover (CAGED's shapes after the first, the neighbours, the scale's
// sus and extension chords) is compact, so its headline is read only by a screen reader.
const SCALES = freeCover("scales", { positions: "Play this scale on the neck, position by position", chords: "The chords of this scale, and progressions to play with them" });
const CHORDS = freeCover("chords", { key: "The chords of any key or mode, with the shapes to play them", progressions: "Chord progressions, with the shapes to play them" });
const CAGED = freeCover("caged", { boxes: "The arpeggio, pentatonic and scale around each shape" });
const JAM = freeCover("metronome-drone", { band: "Play along with drums and bass" });
const NEIGHBOURS_TITLE = "Shape neighbours: a key without moving your hand";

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
      <FreeCover tool="caged" part="neighbours" title={NEIGHBOURS_TITLE} compact>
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
