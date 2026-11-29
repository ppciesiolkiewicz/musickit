import type { CourseArticle } from "../model";

/** Course section `la-minor-home`, written in the /learn articles' style. Guitar only: the sung one is in `singing/`. */
export const laMinorHome: CourseArticle = {
  updated: "2026-11-29T13:57",
  versions: { agents: 3, teaching: 20, voice: 8 },
  labels: "solfege",
  blocks: [
    { type: "p", text: "Play down from Do: Do, Ti, La. Stop on La and it feels like home too, only darker. La is the minor home." },
    { type: "p", text: "In G major, La is E. So E minor uses the same seven notes as G major, with E as home. It's called the relative minor of G major: same notes, a different home." },
    { type: "p", text: "That's why the Em and G chords sit so well together. The Em chord is La, Do and Mi. The G chord is Do, Mi and Sol." },

    { type: "exercise", title: "1. Two home chords", lines: [
      "Press a chord box below to hear the chord. Play the G chord, then the Em chord, on your guitar too.",
      "Practice until you can say \"Do\" or \"La\" from the sound alone: the G chord is the major home, the Em chord the minor one.",
    ], tool: { type: "chord-shapes", chords: ["G", "Em"] } },

    { type: "exercise", title: "2. Rest on Do, rest on La", lines: [
      "The fret diagram below shows notes of the G major scale. The ringed dots are Do and La.",
      "Start on Mi, on the G string at the 4th fret, and play Mi, Re, Do: the line stops on the ringed Do on the D string, and rests there. Now play Do, Ti, La down the D string, and stop on the ringed La at the 2nd fret.",
      "Listen to each last note as it rings. Do sounds bright and finished. La sounds finished too, but darker.",
    ], tool: { type: "scale-neck", scale: "major-ionian", key: "g", placement: { by: "open" }, enable: ["6", "7", "1", "2", "3"], highlight: ["1", "6"] } },

    { type: "exercise", title: "3. A drone on La", lines: [
      "Press the Play button below to start the drone on E, your La.",
    ], tool: { type: "backing-band", bpm: 60, key: "e", parts: { drone: "always" } }, between: [
      "On the fret diagram below the ringed dots are La. Play from La on the D string, 2nd fret, up to Mi on the G string, 4th fret, one note at a time, and come back down to La.",
      "Listen for the drone under each note: the same five notes as before, with a new home.",
    ], beside: { type: "scale-neck", scale: "major-ionian", key: "g", placement: { by: "open" }, enable: ["6", "7", "1", "2", "3"], highlight: ["6"] }, after: [
      "Practice until La sounds like the note the line has to end on.",
    ] },

    { type: "guide", slug: "major-and-minor-chords", text: "Want to hear major and minor side by side? This guide plays them over a backing track, and asks you where the music rests." },

    { type: "h2", text: "Make it your own" },
    { type: "list", items: [
      "Strum the Em chord and pick La, Do and Mi over it. Then strum the G chord and pick Do, Mi and Sol.",
      "Make up a short tune from G major's notes and end it on La. Then end the same tune on Do.",
      "Find the last note of a sad song you know on your guitar. Is it La?",
    ] },
    { type: "p", text: "First you hear La as the bottom of a scale. Then it starts to sound like home, and minor songs make more sense." },
  ],
};
