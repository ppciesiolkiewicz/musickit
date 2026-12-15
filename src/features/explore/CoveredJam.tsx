"use client";

import { JamPage } from "@/features/instruments";
import { freeCover } from "./FreeCover";
import { useVisitor } from "./VisitorSignUp";

/*
 * The metronome and drone page's tool with its free-account cover. The only covered tool that loads the instruments (the
 * band, loops and effects), so it has a module of its own and the chordKit pages never load them (see CoveredScales).
 */
const JAM = freeCover("metronome-drone", { band: "Play along with drums and bass" });

/** Metronome & drone: the click and the drone open; the drums and bass covered, and left out of Play all for a visitor. */
export function CoveredJamPage() {
  const visitor = useVisitor();
  return <JamPage cover={JAM} locked={visitor ? ["drums", "bass"] : undefined} />;
}
