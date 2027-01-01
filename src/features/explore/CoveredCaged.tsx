"use client";

import CagedExplorer from "@/components/chordKit/CagedExplorer";
import NeighboursView from "@/components/chordKit/NeighboursView";
import type { CagedQuality } from "@/lib/chordKit/caged";
import { freeCover } from "./FreeCover";

/*
 * The CAGED page's tool with its free-account cover; one module per tool, so a page loads only its own (see
 * CoveredScales). The first two shape cards open; one cover over the other three and the shape neighbours together (the
 * user's call, 2026-12-16): its panel stays in view while the blurred cards scroll under it.
 */
const CAGED = freeCover("caged", { shapes: "The other three shapes, and shape neighbours" });

/** CAGED: the key's chords, the neck map and the first two shape cards open; the other shapes and the shape neighbours under one cover. */
export function CoveredCaged({ initialRoot, initialQuality }: { initialRoot?: number; initialQuality?: CagedQuality }) {
  return (
    <CagedExplorer initialRoot={initialRoot} initialQuality={initialQuality} side cover={CAGED}>
      <NeighboursView />
    </CagedExplorer>
  );
}
