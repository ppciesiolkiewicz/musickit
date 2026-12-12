import type { Timeline } from "../timeline/types";
import { arpeggioPart } from "./arpeggioPart";
import { chordSteps } from "./chordSteps";
import { isObj } from "./common";
import { interval } from "./interval";
import { melody } from "./melody";
import { progression } from "./progression";
import { riff } from "./riff";
import { soloOver } from "./soloOver";
import { twoScales } from "./twoScales";

export { arpeggioPart, chordSteps, interval, melody, progression, riff, soloOver, twoScales };
export { chordDegree, numeralChord } from "./numerals";
export type * from "./shapes.props";

const SHAPES: Record<string, (raw: unknown) => Timeline | null> = {
  progression, "two-scales": twoScales, "chord-steps": chordSteps, "arpeggio-part": arpeggioPart, melody, "solo-over": soloOver, interval, riff,
};

/** The names of the shapes a guitar-play-along can hold. */
export const SHAPE_NAMES: string[] = Object.keys(SHAPES);

/** An AI-written shape (`{ shape: "progression", ... }`) expanded to a timeline; null when unknown or unusable. */
export function expandShape(raw: unknown): Timeline | null {
  if (!isObj(raw) || typeof raw.shape !== "string" || !Object.hasOwn(SHAPES, raw.shape)) return null;
  return SHAPES[raw.shape](raw);
}
