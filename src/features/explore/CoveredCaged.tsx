"use client";

import CagedExplorer from "@/components/chordKit/CagedExplorer";
import NeighboursView from "@/components/chordKit/NeighboursView";
import { freeCover } from "./FreeCover";

/*
 * The CAGED page's tool with its free-account cover; one module per tool, so a page loads only its own (see
 * CoveredScales). One cover, over the five shape cards and the shape neighbours together (the user's call, 2026-12-16):
 * its panel stays in view while the blurred cards scroll under it.
 */
const CAGED = freeCover("caged", { shapes: "Each shape's arpeggio, scale and pentatonic, and shape neighbours" });

/** CAGED: the key's chords and the neck map of the five shapes open; the shape cards and the shape neighbours under one cover. */
export function CoveredCaged() {
  return (
    <CagedExplorer side cover={CAGED}>
      <NeighboursView />
    </CagedExplorer>
  );
}
