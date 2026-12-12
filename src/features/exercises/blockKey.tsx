"use client";

import { createContext, useContext } from "react";
import { chordDegree } from "./shapes";

/**
 * The major key a block counts its chords from (its pitch class), set by the plan around a block's tools when the text
 * counts the chords by number ({{chord:I}}); null elsewhere. Chord boxes and strum cards read it to say which chord of
 * the key each one is.
 */
export const BlockKeyContext = createContext<number | null>(null);

/** "1st chord", "6th chord" for a chord in the block's key; null with no key or a chord outside it. */
export function useChordDegree(): (name: string) => string | null {
  const key = useContext(BlockKeyContext);
  return (name) => {
    if (key === null) return null;
    const d = chordDegree(name, key);
    return d && `${d} chord`;
  };
}
