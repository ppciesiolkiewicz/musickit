import type { CourseArticle } from "../model";

/** Course section `chords` of stage 5 (Position 1), written in the /learn articles' style: the six open chords of E minor and G major, as two loops and over a backing track. */
export const position1Chords: CourseArticle = {
  updated: "2026-11-29T14:36",
  versions: { agents: 3, teaching: 22, voice: 8 },
  model: "claude-fable-5-2",
  blocks: [
    { type: "p", text: "The notes of the E minor scale sit on the open strings and the first four frets: that's position 1 of the scale. G major has the same notes with G as the home note, so it lives in the same place." },
    { type: "p", text: "This whole stage stays in that one spot, in those two keys. It starts with the chords, because you can play most of them already: Em, Am, C, D and G all sit here, and so does one new chord, B7." },

    { type: "h2", text: "Before you start" },
    { type: "list", items: [
      "Tune your guitar first — [tuner](/tuner).",
      "B7 uses all four fingers. Press only as hard as the strings need to ring.",
    ] },
    { type: "care", text: "_Shake out your hand when it starts to ache._" },

    { type: "exercise", title: "1. Six chords in one place", lines: [
      "The chord boxes below show the six chords of this stage. Press a chord box to hear it, and play it on your guitar.",
      "Em, Am, C, D and G belong to both keys. So does the Bm chord, but it needs a barre: that's [stage 6](/course/6/bm-barre).",
      "B7 takes its place for now, and it leads back to the Em chord even more strongly than Bm does ([stage 9](/course/9/harmonic-minor) says why). It's new, so put down one finger at a time, then pick each string to check that it rings.",
    ], tool: { type: "chord-shapes", chords: ["Em", "Am", "C", "D", "G", "B7"] }, after: [
      "Practice until your fingers find B7 without a look at its chord box.",
    ] },

    { type: "exercise", title: "2. A loop that rests on Em", lines: [
      "Three of the six make the loop of E minor: Em, Am, B7 and back to Em.",
      "Press the Play button below to start the metronome at 60 bpm. After a bar of count-in, the lit chord box shows the chord to play: strum down on every beat.",
      "If a change comes late, keep your strumming hand going and catch the next beat 1.",
    ], tool: { type: "strum-along", chords: ["Em", "Am", "B7", "Em"], bpm: 60, pattern: "D D D D" }, after: [
      "Listen for the bar where B7 changes back to the Em chord: that's the loop arriving home.",
    ] },

    { type: "exercise", title: "3. A loop that rests on G", lines: [
      "The other three make the loop of G major: G, C, D and back to G.",
      "Press the Play button below to start the metronome, and strum down on every beat as before.",
    ], tool: { type: "strum-along", chords: ["G", "C", "D", "G"], bpm: 60, pattern: "D D D D" }, after: [
      "When you change from the Em loop to the G loop, the strum and the tempo stay the same. What changes is the chord the loop rests on.",
    ] },

    { type: "exercise", title: "4. Both loops with drums and bass", lines: [
      "Now the two loops in a row make an eight-bar song: four bars around the Em chord, then four around the G chord.",
      "Press the Play button below to start the backing track: drums and bass, and the chord boxes light as the bars go by. You're the only one playing the chords, so strum down on every beat.",
      "If you lose your place, stop strumming, find the lit chord box and come back in on its beat 1.",
    ], tool: { type: "backing-track", chords: ["Em", "Am", "B7", "Em", "G", "C", "D", "G"], key: "e", style: "pop", bpm: 64, parts: { drums: "always", bass: "on" } }, after: [
      "The goal of this practice is to get through all eight bars with a strum on every beat, the changes included.",
    ] },

    { type: "h2", text: "Six chords, more loops" },
    { type: "list", items: [
      "Swap the down strums for the [island strum](/course/2/island-strum) on either loop.",
      "Make up a four-chord loop from the six. Pick the chord that is home, and end on it.",
      "See every chord of E minor and G major with its simplest shape on the [chords of a key](/theory/caged) page.",
    ] },
    { type: "p", text: "Each day you play these loops, your eyes leave your fretting hand a little earlier. The [next section](/course/5/triads) shrinks the same chords down to three strings." },
  ],
};
