import type { CourseArticle } from "../model";

/** One bar of the play-along: the chord's root, its 3rd, its 5th and its 3rd again, one note a beat, taken from the arpeggio the fret diagrams draw (`box`). */
const bar = (chord: string, third: "3" | "b3", box: number) => ({ chord, steps: ["1", third, "5", third], place: { box } });

/**
 * Course section `arpeggios` of stage 6 (stage 5 has its own `arpeggios`, `position-1-arpeggios.ts`), written in the /learn
 * articles' style: the G arpeggio in the shape of the G barre chord (the E shape), the Bm arpeggio in the shape of the Bm barre
 * (the A shape), each labelled from its chord's own root (R, 3 or ♭3, 5; no solfège, which counts from the key's Do), then both
 * in time with the Em arpeggio of stage 5.
 */
export const position2Arpeggios: CourseArticle = {
  updated: "2026-11-29T15:10",
  versions: { agents: 3, teaching: 22, voice: 8 },
  model: "claude-fable-5-2",
  blocks: [
    { type: "p", text: "Hold a barre chord and you're holding an arpeggio you haven't played yet. Pick the strings one at a time and the chord turns into a line." },
    { type: "p", text: "Frets 2 to 5 hold two of them: the G arpeggio in the shape of the G barre chord, and the Bm arpeggio in the shape of the Bm barre chord." },
    { type: "p", text: "Use one finger per fret: finger 1 plays fret 2, and so on up to finger 4 on fret 5. Tune your guitar first — [tuner](/tuner)." },
    { type: "care", text: "_If the reach to fret 5 hurts, stop and shake out your hand._" },

    { type: "exercise", title: "1. The G arpeggio in the E shape", key: "g", lines: [
      "The chord box below shows the G barre chord from the [Barres in every key](/course/6/barres-every-key) section. It's the open E chord moved up three frets, so players call it the E shape.",
      "Press the chord box below to hear it.",
    ], tool: { type: "chord-shapes", chords: ["G"], frets: ["3 5 5 4 3 3"] }, between: [
      "The fret diagram below shows the G arpeggio in the same frets: {{1}}, {{3}} and {{5}}. The ringed dots are {{1}}.",
      "Press the Play button over the fret diagram to hear the arpeggio go up and back down.",
      "Now play it yourself. Start on the ringed {{1}} on the low E string, play every dot up to the ringed {{1}} on the high e string, and come back down the same way.",
    ], beside: { type: "arpeggio-neck", chord: "G", placement: { by: "root", string: 6 }, highlight: ["1"] }, after: [
      "Six of the seven dots are the barre chord itself. The seventh is the {{3}} at fret 2 of the A string, under finger 1.",
      "Fret 5 comes twice in a row, on the A string and then the D string. Roll finger 4 from one string to the next.",
    ] },

    { type: "exercise", title: "2. The Bm arpeggio in the A shape", key: "b", lines: [
      "The Bm barre chord is the open Am chord moved up two frets: the A shape, with its root on the A string. The arpeggio of a minor chord is {{1}}, {{b3}} and {{5}}.",
      "The fret diagram below shows the Bm arpeggio. Start on the ringed {{1}} at fret 2 of the A string, play every dot up to the high e string, and come back.",
      "The second dot is an open string: {{b3}} is the open D string. Pick it open, and press fret 4 on the same string for {{5}}.",
    ], tool: { type: "arpeggio-neck", chord: "Bm", placement: { by: "root", string: 5 }, highlight: ["1"] }, after: [
      "Next, hold the [Bm barre](/course/6/bm-barre) and pick it from the A string up, one string at a time. Those five notes are the five fretted dots.",
      "The G arpeggio starts on the low E string and the Bm arpeggio on the A string: the same two strings that hold the roots of the barre chords.",
    ] },

    { type: "exercise", title: "3. Three arpeggios, one climb", lines: [
      "Time to put the two in a loop with the Em arpeggio from the [Arpeggios](/course/5/arpeggios) section. The chords are Em, Bm, G and Bm again, a bar each.",
      "Press the Play button below to start the backing track, and follow the tab, one note per beat. Every bar is the chord's root, its 3rd, its 5th and its 3rd again.",
      "Each bar starts higher than the one before, so the line climbs from the open low E string to the high e string.",
    ], tool: { type: "guitar-play-along", shape: { shape: "chord-steps", chords: [bar("Em", "b3", 1), bar("Bm", "b3", 2), bar("G", "3", 1), bar("Bm", "b3", 2)] }, bpm: 60, view: "tab" }, between: [
      "If a root comes late, leave out beat 4 and use it to find the next one.",
      "Now the same four chords with drums, bass and keys, and no tab. Press the Play button below to start the backing track. The lit box shows the chord that's playing.",
      "Pick the notes of that chord's arpeggio in an order of your own, one note per beat. Start every bar on the root at first.",
    ], beside: { type: "backing-track", chords: ["Em", "Bm", "G", "Bm"], key: "e", style: "ballad", bpm: 60 }, after: [
      "One note is in all three chords: B, the 5th of the Em chord, the root of the Bm chord and the 3rd of the G chord. Try starting every bar on it.",
      "The Bm chord is the 5th chord of the key of E minor, built on the 5th note of the E minor scale. Listen for the moment the loop comes round and Bm gives way to Em, the 1st chord.",
      "Practice until you can find each chord's root without looking for it.",
    ] },

    { type: "h2", text: "Shapes that travel" },
    { type: "list", items: [
      "Play the Bm arpeggio with fret 5 of the A string in place of the open D string. It's the same note, and now no string is open.",
      "With no open strings, a shape moves. Slide the G arpeggio up two frets, so the ringed dot on the low E string is at fret 5, and you're playing the A arpeggio.",
      "Pick another chord and find both of its shapes on the [arpeggios page](/theory/arpeggios): one with the root on the low E string, one with the root on the A string.",
    ] },
    { type: "p", text: "A chord starts to look like a set of places on the neck, not only a grip, and that makes it easier to aim a line at a chord. These are two of five shapes: the [One arpeggio through all five shapes](/course/8/one-arpeggio) section plays the rest." },
  ],
};
