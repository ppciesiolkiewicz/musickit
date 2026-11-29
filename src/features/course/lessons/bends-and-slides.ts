import type { CourseArticle } from "../model";

/** Course section `bends-and-slides`, written in the /learn articles' style: a slide, a half-step bend and a whole-step bend in E minor, then one of them in every phrase over Em and Am. */
export const bendsAndSlides: CourseArticle = {
  updated: "2026-11-29T14:46",
  versions: { agents: 3, teaching: 22, voice: 8 },
  model: "claude-fable-5-2",
  blocks: [
    { type: "p", text: "Pick a note and it starts at once, right on its pitch. A slide and a bend get there another way: the note starts lower and rises to where it's going, the way a voice often does." },
    { type: "p", text: "In a slide your finger glides along the string to a higher fret. In a bend it stays on its fret and pushes the string sideways, which tightens the string and raises the note. Both need an ear for where to stop, so every exercise here gives you the sound to aim at." },

    { type: "h2", text: "How to push a string" },
    { type: "list", items: [
      "Bend with finger 3, and put fingers 1 and 2 on the same string behind it. Three fingers push together.",
      "Hook your thumb over the top of the neck and turn your wrist. The push comes from the wrist, not from the fingertip.",
      "Push the G and B strings up, towards the thick strings.",
    ] },
    { type: "care", text: "_Stop when your fingertips sting: a bend presses the string hard into them._" },

    { type: "exercise", title: "1. A slide up the G string", lines: [
      "The fret diagram below shows the notes of the E minor pentatonic scale between fret 2 and fret 5. Only {{4}} and {{5}} are in play, and the other dots are faded.",
      "On the G string, press {{4}} with finger 1 and pick it. Keep the finger pressed and slide it up two frets to the ringed {{5}}, without picking again.",
      "Tap the ringed {{5}} on the fret diagram below to hear the note the slide should end on.",
    ], tool: { type: "scale-neck", scale: "minor-pentatonic", key: "e", boxes: [2], enable: ["4", "5"], highlight: ["5"] }, between: [
      "Now the slide in time. Press the Play button below to start the metronome. Pick {{4}} on one beat and land on {{5}} on the next one.",
      "If the slide lands early, wait longer on the first note and move just before the beat.",
    ], beside: { type: "backing-band", bpm: 60, key: "e", parts: { click: "on" } }, after: [
      "If the note dies on the way, press a little harder as the finger moves.",
    ] },

    { type: "exercise", title: "2. A half-step bend", lines: [
      "A half-step bend raises a note to the sound of the next fret up. The fret diagram below shows two notes of the E minor scale, on two strings. Use the G string: {{5}}, where the slide ended, and the ringed {{b6}} one fret above it.",
      "Tap the ringed {{b6}} on the G string in the fret diagram below to hear the sound to reach.",
      "Now put finger 3 on {{5}}, with fingers 1 and 2 behind it. Pick it, then push the string up until the note sounds like the one you tapped.",
    ], tool: { type: "scale-neck", scale: "natural-minor-aeolian", key: "e", boxes: [2], enable: ["5", "b6"], highlight: ["b6"], others: "hidden" }, after: [
      "If you can't tell whether the bend got there, play the ringed {{b6}} on its own fret and bend again straight after.",
      "The goal of this practice is a bend that stops on the note, not somewhere near it.",
    ] },

    { type: "exercise", title: "3. A whole-step bend to the home note", lines: [
      "A whole-step bend goes twice as far, to the sound of two frets up. Press the Play button below to start the drone on E, the home note of the key.",
    ], tool: { type: "backing-band", bpm: 60, key: "e", parts: { drone: "always" } }, between: [
      "On the B string in the fret diagram below, find {{b7}} and, two frets above it, the ringed {{1}}: the home note again.",
      "Slide from {{b7}} up to the ringed {{1}} first, to hear where the bend has to end.",
      "Now put finger 3 back on {{b7}}, with fingers 1 and 2 behind it. Pick it, and push the string up until it sounds like the ringed {{1}}.",
    ], beside: { type: "scale-neck", scale: "minor-pentatonic", key: "e", boxes: [2], enable: ["b7", "1"], highlight: ["1"], others: "hidden" }, after: [
      "Listen to your note against the drone. While the bend is short, the two notes waver against each other. When it arrives, they settle into one steady sound.",
      "This bend is stiff so close to the nut, and stiffer on an acoustic guitar. If it won't reach, bend as far as is comfortable and use the slide for now.",
    ] },

    { type: "exercise", title: "4. One in every phrase", lines: [
      "Slides and bends sound best when they end on a note of the chord playing.",
      "Press the Play button below to start the backing track: two bars of the Em chord, then two bars of the Am chord, with the chord box playing lit.",
    ], tool: { type: "backing-track", key: "e", chords: ["Em", "Em", "Am", "Am"], style: "ballad", bpm: 60 }, between: [
      "The fret diagram below shows the notes of the E minor pentatonic scale between fret 2 and fret 5, and one note from outside it, {{b6}}. The three notes your slide and bends end on are ringed: {{5}}, {{b6}} and {{1}}.",
      "{{5}} and {{1}} are notes of the Em chord. {{1}} is in the Am chord too, and so is {{b6}}.",
      "Make up short phrases from the dots, and put one slide or one bend in each.",
    ], beside: { type: "scale-neck", scale: "minor-pentatonic", key: "e", boxes: [2], add: ["c"], highlight: ["1", "5"] }, after: [
      "Hold each bend at the top and let the backing track move under it before you go on.",
      "Practice until the slide or the bend is part of the phrase, not something added at its end.",
    ] },

    { type: "h2", text: "Other ways in" },
    { type: "list", items: [
      "Slide down: pick {{5}} on the G string and slide back to {{4}}.",
      "Start a slide one fret below the note you want and move up at once, so only the arrival is heard.",
      "Bend first, pick second: push the string up, pick it, then let it fall back to its fret.",
    ] },
    { type: "p", text: "Your ear starts to hear the stopping place before your finger moves, and the bends land in tune more and more often." },
  ],
};
