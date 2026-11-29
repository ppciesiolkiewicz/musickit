import type { CourseArticle } from "../model";

/** The G minor pentatonic scale in its first position (frets 3 to 6): the open-position shape of E minor, three frets up. */
const gMinorPentatonic = (highlight: string[]) => ({ type: "scale-neck", scale: "minor-pentatonic", key: "g", placement: { by: "root", string: 6 }, highlight });

/**
 * Course section `move-it` (Move it: G minor), written in the /learn articles' style: the E minor pentatonic shape moved up
 * three frets, the whole G minor scale, a solo over Gm and Cm, and the Em chord moved up into a first barre.
 */
export const moveItGMinor: CourseArticle = {
  updated: "2026-11-29T14:45",
  versions: { agents: 3, teaching: 22, voice: 8 },
  model: "claude-fable-5-2",
  blocks: [
    { type: "p", text: "Nothing you play next to the open strings is stuck there. A scale, a riff, a chord: each one is a shape, and a shape keeps its sound wherever you put it on the neck." },
    { type: "p", text: "Move the E minor shapes up three frets and you're playing in G minor. Here's the catch: the open strings stay behind, so your first finger takes over every note they played." },
    { type: "list", items: [
      "Tune your guitar first — [tuner](/tuner).",
      "Every note is fretted from here on, which is harder work than letting open strings ring. Take it slowly.",
    ] },
    { type: "care", text: "_Shake out your fretting hand between tries, and stop if it hurts._" },

    { type: "exercise", title: "1. Five notes, three frets up", lines: [
      "The fret diagram below shows the E minor pentatonic scale next to the open strings, as the [E minor pentatonic](/course/5/pentatonic) section plays it. Play it from the open low E string up to the high e string and back, two notes on each string.",
    ], tool: { type: "scale-neck", scale: "minor-pentatonic", key: "e", placement: { by: "open" }, highlight: ["1"] }, between: [
      "Now the same shape three frets higher: the fret diagram below shows the G minor pentatonic scale, from fret 3 to fret 6.",
      "Finger 1 plays every note on fret 3, where the open strings were. Play fret 5 with finger 3 and fret 6 with finger 4.",
      "Start on fret 3 of the low E string and play both notes on each string up to the high e string and back.",
    ], beside: gMinorPentatonic(["1"]), after: [
      "Read the labels on the dots in both diagrams: they match, string for string. Every note moved by the same three frets, so each one is still the same distance from the ringed root.",
      "The ringed root was E, the home note of E minor. Now it's G, the home note of G minor.",
      "Both diagrams say Position 1 over them: position 1 is the first shape of the minor pentatonic scale, and the key decides which fret it starts on.",
      "Practice until the shape feels as sure at fret 3 as it does on the open strings.",
    ] },

    { type: "exercise", title: "2. The whole G minor scale", lines: [
      "The pentatonic scale is five notes of a seven-note scale. The fret diagram below shows all seven notes of the G minor scale, with the two extra ones ringed: {{2}} and {{b6}}.",
      "Play it from fret 3 on the low E string up to the high e string and back.",
    ], tool: { type: "scale-neck", scale: "natural-minor-aeolian", key: "g", placement: { by: "root", string: 6 }, highlight: ["2", "b6"] }, after: [
      "It's the E minor scale from the open strings, three frets up, with one dot on a different string: the {{2}} on fret 2 of the G string.",
      "Three frets up from its place in E minor, that note would be on fret 7 of the D string, a long stretch. The diagram puts the same note where finger 1 can reach back one fret for it.",
    ] },

    { type: "exercise", title: "3. A solo in the new key", lines: [
      "Press the Play button below to start the backing track: two bars of the Gm chord and two bars of the Cm chord, round and round, with the chord box playing lit.",
      "They're the Em and Am chords of the [soloing section](/course/5/soloing), three frets up.",
    ], tool: { type: "backing-track", key: "g", chords: ["Gm", "Gm", "Cm", "Cm"], style: "ballad", bpm: 60 }, between: [
      "The fret diagram below is the G minor pentatonic scale again, with {{1}} and {{4}} ringed: G, the root of the Gm chord, and C, the root of the Cm chord.",
      "Make up short phrases from the dots. End one on the ringed {{1}} while the Gm chord box is lit, and the next on the ringed {{4}} once the Cm chord box lights up.",
    ], beside: gMinorPentatonic(["1", "4"]), after: [
      "If you lose your place, stop on a ringed note and wait for the next chord.",
      "Any phrase you have in E minor works here too: make the same moves three frets higher, with finger 1 where the open strings were.",
    ] },

    { type: "exercise", title: "4. One finger for the open strings", lines: [
      "Chords move the same way. The Em chord has four open strings and two notes on fret 2.",
      "Three frets up, the two fretted notes are on fret 5 and the four open strings become fret 3, so finger 1 lies flat across the strings to press them all. That finger is a barre, and the chord is Gm.",
      "Press a chord box below to hear it.",
    ], tool: { type: "chord-shapes", chords: ["Em", "Gm"], frets: [null, "3 5 5 3 3 3 | 1 3 4 1 1 1"] }, after: [
      "Try the Gm shape a few times, and pick its strings one by one to hear which of them ring.",
      "A barre takes weeks to ring clean, so leave it rough for now. The [Bm barre](/course/6/bm-barre) section builds it up from the start.",
    ] },

    { type: "h2", text: "Where else the shapes go" },
    { type: "list", items: [
      "Go two frets further: with finger 1 on fret 5, the same pentatonic shape is A minor.",
      "Take a riff you made in E minor and play it with finger 1 on fret 3.",
      "Name the key before you play. In this shape the note under finger 1 on the low E string is the home note, and the [Notes on E and A](/course/1/notes-on-e-and-a) section names the notes along that string.",
    ] },
    { type: "p", text: "A new key stops meaning new shapes to learn: you move the ones you have, and your ear tells you the tune is the same." },
  ],
};
