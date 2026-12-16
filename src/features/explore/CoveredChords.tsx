"use client";

import type { ComponentProps } from "react";
import ChordKit from "@/components/chordKit/ChordKit";
import { freeCover } from "./FreeCover";

/* The chords page's tool with its free-account cover; one module per tool, so a page loads only its own (see CoveredScales). */
const CHORDS = freeCover("chords", { key: "The shapes with the root on the other strings", progressions: "More chord progressions, with the shapes to play them" });

/** Chords: Shapes open; In a key open to its first root string and Progressions to its first group, the rest covered. */
export function CoveredChordKit(props: Omit<NonNullable<ComponentProps<typeof ChordKit>>, "cover">) {
  return <ChordKit {...props} cover={CHORDS} />;
}
