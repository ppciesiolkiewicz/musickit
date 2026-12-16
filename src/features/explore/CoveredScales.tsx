"use client";

import type { ComponentProps } from "react";
import PentatonicPage from "@/components/chordKit/PentatonicPage";
import ScalePage from "@/components/chordKit/ScalePage";
import { freeCover } from "./FreeCover";

/*
 * The scales pages with their free-account covers (a server page can't hand a component a function). One module per tool,
 * so a page loads only its own tool. What each covers is the split agreed with the user
 * (docs/superpowers/specs/2026-12-15-free-account-design.md). Each headline names what is under its cover.
 */
const SCALES = freeCover("scales", { positions: "The other positions on the neck", progressions: "Progressions to play with these chords", sus: "Sus and extension chords from each chord" });

/** Scales: the notes, the neck, the first two positions and the chords open; the other positions, the progressions and the sus and extension chords covered. */
export function CoveredScalePage(props: Omit<ComponentProps<typeof ScalePage>, "cover">) {
  return <ScalePage {...props} cover={SCALES} />;
}

/** A pentatonic's page: the notes, the neck and the first two positions open; the other positions covered. */
export function CoveredPentatonicPage(props: Omit<ComponentProps<typeof PentatonicPage>, "cover">) {
  return <PentatonicPage {...props} cover={SCALES} />;
}
