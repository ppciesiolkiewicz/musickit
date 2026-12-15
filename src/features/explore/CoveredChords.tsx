"use client";

import type { ComponentProps } from "react";
import ChordKit from "@/components/chordKit/ChordKit";
import { freeCover } from "./FreeCover";

/* The chords page's tool with its free-account cover; one module per tool, so a page loads only its own (see CoveredScales). */
const CHORDS = freeCover("chords", { key: "The chords of any key or mode, with the shapes to play them", progressions: "Chord progressions, with the shapes to play them" });

/** Chords: search, open chords and movable shapes open; In a key and Progressions covered. */
export function CoveredChordKit(props: Omit<NonNullable<ComponentProps<typeof ChordKit>>, "cover">) {
  return <ChordKit {...props} cover={CHORDS} />;
}
