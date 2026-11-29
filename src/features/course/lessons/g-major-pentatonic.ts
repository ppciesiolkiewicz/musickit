import type { CourseArticle } from "../model";

/** Course section `major-pentatonic` (G major pentatonic), written in the /learn articles' style: the E minor pentatonic's five notes with G as the home note. */
export const gMajorPentatonic: CourseArticle = {
  updated: "2026-11-29T14:37",
  versions: { agents: 3, teaching: 22, voice: 8 },
  model: "claude-fable-5-2",
  blocks: [
    { type: "p", text: "The G major pentatonic scale and the E minor pentatonic scale are the same five notes on the same frets. What changes is the note you treat as home." },
    { type: "p", text: "G major and E minor are relative keys: the same notes, a different home note (the [relative minor](/course/3/la-minor-home) section plays both). End your lines on E and the five notes sound minor. End them on G and they sound major, and fit songs built on the G, C and D chords." },
    { type: "care", text: "_Stop and shake out your hand as soon as it aches._" },

    { type: "exercise", title: "1. The rings move to G", lines: [
      "The fret diagram below shows the notes of the G major pentatonic scale next to the open strings. The ringed dots are {{1}}, the note G.",
      "Tap each ringed dot to hear it, and find all three on your guitar.",
    ], tool: { type: "scale-neck", scale: "major-pentatonic", key: "g", placement: { by: "open" }, highlight: ["1"] }, between: [
      "The second fret diagram shows the notes of the E minor pentatonic scale. Every dot is in the same place: only the rings have moved, to the note E.",
    ], beside: { type: "scale-neck", scale: "minor-pentatonic", key: "e", placement: { by: "open" }, highlight: ["1"] }, after: [
      "Each scale counts its positions from its own home note. So the same dots are labelled Position 5 for the G major pentatonic scale and Position 1 for the E minor pentatonic scale.",
    ] },

    { type: "exercise", title: "2. G as home", lines: [
      "Press the Play button below to start the drone on G.",
    ], tool: { type: "backing-band", bpm: 60, key: "g", parts: { drone: "always" } }, between: [
      "In the fret diagram below, start on the ringed {{1}} on the low E string and play every dot up to the ringed {{1}} on the open G string. Come back down the same way and stop where you started.",
      "Say the names as you play: Do, Re, Mi, Sol, La, Do.",
    ], beside: { type: "scale-neck", scale: "major-pentatonic", key: "g", placement: { by: "open" }, highlight: ["1"] }, after: [
      "Now play one note further down, to {{6}} on the open low E string, and stop there. Listen for the line asking to go back up to {{1}}.",
      "Practice until G sounds like the note every line has to end on.",
    ] },

    { type: "exercise", title: "3. Land on the G chord's notes", lines: [
      "Press the Play button below to start the backing track: the G chord, round and round.",
    ], tool: { type: "backing-track", key: "g", chords: ["G"], style: "ballad", bpm: 65 }, between: [
      "In the fret diagram below the ringed dots are now the notes of the G chord: {{1}}, {{3}} and {{5}}, the notes G, B and D.",
      "Make up short phrases from any of the dots, and end each one on a ringed dot. Leave a gap after each phrase.",
    ], beside: { type: "scale-neck", scale: "major-pentatonic", key: "g", placement: { by: "open" }, highlight: ["1", "3", "5"] }, after: [
      "Next, end a phrase on a dot that isn't ringed, and listen for how it sounds unfinished.",
    ] },

    { type: "exercise", title: "4. Over G, C and D", lines: [
      "Press the Play button below to start the backing track: the G, C and D chords and the G chord again, one bar each, round and round.",
    ], tool: { type: "backing-track", key: "g", numerals: ["I", "IV", "V", "I"], style: "pop", bpm: 65 }, between: [
      "Improvise with the dots in the fret diagram below: make up short phrases as you go. Land on a ringed {{1}} when the G chord comes round.",
    ], beside: { type: "scale-neck", scale: "major-pentatonic", key: "g", placement: { by: "open" }, highlight: ["1"] }, after: [
      "If you lose the chords, stop and wait for the lit chord box to show the G chord, and start a new phrase there.",
      "When the chord changes, your hand stays where it is: the same five notes work over all three chords.",
    ] },

    { type: "h2", text: "Now play with it" },
    { type: "list", items: [
      "With no backing track, play a phrase and end it on E. Play the same phrase again and end it on G: the same notes, minor and then major.",
      "In exercise 3, end every phrase on {{3}} for a while, then on {{5}}, and listen for how each one sits over the G chord.",
      "See the same five notes along the whole neck on the [G major pentatonic scale page](/theory/scales/major-pentatonic/g).",
    ] },
    { type: "p", text: "Home gets easier to hear each time: five notes, and you choose where they rest. The [Soloing over Em ↔ Am](/course/5/soloing) section puts them over chords that change." },
  ],
};
