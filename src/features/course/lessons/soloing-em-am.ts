import type { CourseArticle } from "../model";

/** The backing track both jams play over: two bars of Em, two bars of Am, with the note to land on ringed for each chord. */
const jam = (em: string[], am: string[]) => ({
  type: "guitar-play-along",
  shape: { shape: "solo-over", key: "e", scale: "minor-pentatonic", chords: [{ chord: "Em", target: em }, { chord: "Am", target: am }], bars: 2 },
  bpm: 60,
  view: "neck",
});

/** Course section `soloing`, written in the /learn articles' style: first solos over Em and Am, each phrase ending on a note of the chord playing. */
export const soloingEmAm: CourseArticle = {
  updated: "2026-11-29T14:46",
  versions: { agents: 3, teaching: 22, voice: 8 },
  model: "claude-fable-5-2",
  blocks: [
    { type: "p", text: "A solo is made of phrases: short lines of notes with a gap after each, like sentences. The note a phrase ends on decides how it sounds. End on a note of the chord that's playing and the phrase sounds finished. End anywhere else and it hangs in the air." },
    { type: "p", text: "Two chords are enough to hear it: the Em chord and the Am chord, taking turns. The notes are the five of the E minor pentatonic scale, from the [E minor pentatonic](/course/5/pentatonic) section." },

    { type: "list", items: [
      "Tune your guitar first — [tuner](/tuner).",
      "Set your guitar a little quieter than the backing track, so you hear the chord change under you.",
    ] },
    { type: "care", text: "_Rest your fretting hand whenever it feels tight._" },

    { type: "exercise", title: "1. Two notes to aim for", lines: [
      "The fret diagram below shows the notes of the E minor pentatonic scale on the open strings and the first three frets. Two notes are ringed: {{1}} is E, the root of the Em chord, and {{4}} is A, the root of the Am chord.",
      "Play the open D string, then the ringed {{1}} two frets up the same string: a two-note phrase that ends on the root of the Em chord.",
      "Now play the open G string and the ringed {{4}} two frets up it. It's the same move one string higher, and it ends on the root of the Am chord.",
    ], tool: { type: "scale-neck", scale: "minor-pentatonic", key: "e", placement: { by: "open" }, highlight: ["1", "4"] }, after: [
      "Add a note or two before each ending, from any dots nearby.",
      "The goal of this practice is to reach a ringed note from the dots around it without looking at the neck.",
    ] },

    { type: "exercise", title: "2. Land on the root", key: "e", lines: [
      "Press the Play button below to start the backing track: two bars of the Em chord, then two bars of the Am chord, round and round.",
      "The neck below shows the same scale along its whole length, and the ringed note is the root of the chord playing now: {{1}} over the Em chord, {{4}} over the Am chord. The line above the neck names the note to land on.",
      "Make up short phrases from the dots on the open strings and the first three frets, and end one on a ringed note each time the chord changes.",
    ], tool: jam(["1"], ["1"]), after: [
      "If you miss a change, stop, wait for the next chord and start a new phrase there.",
      "Listen for the last note of the phrase and the bass playing the same note.",
    ] },

    { type: "exercise", title: "3. Any note of the chord", key: "e", lines: [
      "Each of these chords has three notes, and every one is a place to land. The Em chord is {{1}}, {{b3}} and {{5}}, and all three are in the scale.",
      "The Am chord has one note this scale leaves out. So over the Am chord two notes are ringed: {{4}}, its root, and {{1}}, its 5th.",
      "Press the Play button below to start the backing track again, and end each phrase on any ringed note.",
    ], tool: jam(["1", "b3", "5"], ["1", "5"]), after: [
      "{{1}} is ringed over both chords, so a phrase that ends there fits either one. Hold it across a change and listen for the chord moving under it.",
      "Practice until you choose the last note of a phrase before you play the first.",
    ] },

    { type: "exercise", title: "4. A question, then an answer", lines: [
      "Press the Play button below to start the backing track: drums, bass and keys this time, with the chord box playing lit. The ringed notes no longer change with the chord, so watch the lit chord box to know which chord you're over.",
      "Over the Em chord, play a short phrase that stops on {{b7}} or {{4}}, a note the chord doesn't have: that's the question. Leave a gap.",
      "When the Am chord arrives, answer with a phrase that ends on {{4}}, its root.",
    ], tool: { type: "backing-track", key: "e", chords: ["Em", "Em", "Am", "Am"], style: "ballad", bpm: 60 }, between: [
      "The fret diagram below has the same five notes, with {{1}} and {{4}} ringed again.",
    ], beside: { type: "scale-neck", scale: "minor-pentatonic", key: "e", placement: { by: "open" }, highlight: ["1", "4"] }, after: [
      "If the answer runs out of room, make the question shorter.",
      "Listen for the question sounding unfinished, and the answer closing it.",
    ] },

    { type: "h2", text: "Keep the jam going" },
    { type: "list", items: [
      "Play one phrase twice, once over each chord, and change only its last note.",
      "Give a whole bar to silence, then come in on the next chord change.",
      "Use only the three thinnest strings for one round of the chords, then only the three thickest.",
    ] },
    { type: "p", text: "The chord change gets easier to hear every time round, until your fingers are heading for its root before the Am chord arrives." },
  ],
};
