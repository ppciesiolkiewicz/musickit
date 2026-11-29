import type { CourseArticle } from "../model";

/** Course section `la-minor-home`, written in the /learn articles' style. Guitar only: the sung one is in `singing/`. */
export const laMinorHome: CourseArticle = {
  updated: "2026-11-29T13:57",
  versions: { agents: 3, teaching: 20, voice: 8 },
  labels: "solfege",
  blocks: [
    { type: "p", text: "Play down from Do in G major: Do, Ti, La. Stop on La and it feels like home too, only darker." },
    { type: "p", text: "In G major, La is E. Make E the home note and the key is E minor, with the same seven notes as G major. G major and E minor are relative keys: the same notes, a different home note." },
    { type: "p", text: "That's why the Em and G chords sit so well together. In G major the Em chord is La, Do and Mi, and the G chord is Do, Mi and Sol." },

    { type: "exercise", title: "1. Two home chords", lines: [
      "Press a chord box below to hear the chord. Play the G chord, then the Em chord, on your guitar too.",
      "Practice until you can say \"major\" or \"minor\" from the sound alone: the G chord is the home chord of G major, the Em chord the home chord of E minor.",
    ], tool: { type: "chord-shapes", chords: ["G", "Em"] } },

    { type: "exercise", title: "2. Rest on Do, rest on La", lines: [
      "The fret diagram below shows notes of the G major scale. The ringed dots are Do and La.",
      "Start on Mi, on the G string at the 4th fret, and play Mi, Re, Do: the line stops on the ringed Do on the D string, and rests there. Now play Do, Ti, La down the D string, and stop on the ringed La at the 2nd fret.",
      "Listen to each last note as it rings. Do sounds bright and finished. La sounds finished too, but darker.",
    ], tool: { type: "scale-neck", scale: "major-ionian", key: "g", placement: { by: "open" }, enable: ["6", "7", "1", "2", "3"], highlight: ["1", "6"] } },

    { type: "p", text: "Now make E the home note. In this course Do is always the home note of the key, major or minor, so in E minor, E is Do." },
    { type: "p", text: "A minor key is Do Re Me Fa Sol Le Te. Me, Le and Te are its 3rd, 6th and 7th notes, each a half step under Mi, La and Ti." },

    { type: "exercise", title: "3. E as Do", lines: [
      "Press the Play button below to start the drone on E, the new Do.",
    ], tool: { type: "backing-band", bpm: 60, key: "e", parts: { drone: "always" } }, between: [
      "The fret diagram below shows the same five notes, named from E. The ringed dots are Do. Play from Do on the D string, 2nd fret, up to Sol on the G string, 4th fret, one note at a time, and come back down to Do.",
      "Listen for the drone under each note: the same five notes as before, with a new home.",
    ], beside: { type: "scale-neck", scale: "natural-minor-aeolian", key: "e", placement: { by: "open" }, enable: ["1", "2", "b3", "4", "5"], highlight: ["1"] }, after: [
      "Practice until E sounds like the note the line has to end on.",
    ] },

    { type: "guide", slug: "major-and-minor-chords", text: "Want to hear major and minor side by side? This guide plays them over a backing track, and asks you where the music rests." },

    { type: "h2", text: "Make it your own" },
    { type: "list", items: [
      "Strum the Em chord, then pick its three notes one at a time. Now do the same with the G chord and listen for the two notes they share.",
      "Make up a short tune from G major's notes and end it on E. Then end the same tune on G.",
      "Find the last note of a sad song you know on your guitar. Many sad songs end on the home note of a minor key.",
    ] },
    { type: "p", text: "First you hear E as the 6th note of G major. Then it starts to sound like home, and minor songs make more sense." },
  ],
};
