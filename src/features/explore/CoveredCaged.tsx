"use client";

import CagedExplorer from "@/components/chordKit/CagedExplorer";
import NeighboursView from "@/components/chordKit/NeighboursView";
import FreeCover, { freeCover } from "./FreeCover";

/*
 * The CAGED page's tool with its free-account covers; one module per tool, so a page loads only its own (see
 * CoveredScales). A repeated cover (the shapes after the first, the neighbours) is compact, so its headline is read only
 * by a screen reader.
 */
const CAGED = freeCover("caged", { boxes: "The arpeggio, pentatonic and scale around each shape" });
const NEIGHBOURS_TITLE = "Shape neighbours: a key without moving your hand";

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
