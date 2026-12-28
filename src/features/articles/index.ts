import type { Article } from "./model";
import { barreChordAlternatives } from "./content/barre-chord-alternatives";
import { cagedSystemGuitar } from "./content/caged-system-guitar";
import { chordsInAKey } from "./content/chords-in-a-key";
import { intervalsAndSolfege } from "./content/intervals-and-solfege";
import { majorAndMinorChords } from "./content/major-and-minor-chords";
import { majorAndMinorScalesGuitar } from "./content/major-and-minor-scales-guitar";
import { movableChordShapes } from "./content/movable-chord-shapes";
import { microphoneAndAudioInterface } from "./content/microphone-and-audio-interface";
import { pitchMatchingExercises } from "./content/pitch-matching-exercises";
import { scaleDegreesGuitarAnyKey } from "./content/scale-degrees-guitar-any-key";
import { scaleDegreeFeelings } from "./content/scale-degree-feelings";
import { ultimateGuitarChordNumbers } from "./content/music-theory-extension-for-ultimate-guitar";
import { vocalWarmUps } from "./content/vocal-warm-ups";

export type { Article, ArticleBlock, ArticleSeed } from "./model";

/** The articles in the order to learn them, under the headings /learn lists them by. A new one is a file in content/, its seed in seeds/, and an entry here. */
export const LEARN_GROUPS: { title: string; articles: Article[] }[] = [
  { title: "Start here", articles: [intervalsAndSolfege, majorAndMinorChords, chordsInAKey] },
  { title: "Guitar", articles: [movableChordShapes, barreChordAlternatives, cagedSystemGuitar, majorAndMinorScalesGuitar, scaleDegreesGuitarAnyKey, ultimateGuitarChordNumbers] },
  { title: "Singing", articles: [vocalWarmUps, pitchMatchingExercises, scaleDegreeFeelings, microphoneAndAudioInterface] },
];

/** Every public article, in the order of `LEARN_GROUPS`: the topic pages and the guides under an article follow it. */
export const ARTICLES: Article[] = LEARN_GROUPS.flatMap((g) => g.articles);

export const articleOf = (slug: string): Article | undefined => ARTICLES.find((a) => a.slug === slug);
