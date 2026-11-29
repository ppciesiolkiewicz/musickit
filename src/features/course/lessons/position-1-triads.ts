import type { CourseArticle } from "../model";

/** The three top strings struck together on every beat of a bar, placed near `fret`. */
const bar = (chord: string, grip: string[], fret: number) => ({ chord, steps: [{ grip, strings: "321", fret }] });
const MAJOR = ["1", "3", "5"], MINOR = ["1", "b3", "5"];

/** Course section `triads` of stage 5 (Position 1), written in the /learn articles' style: the C, D, G, Em and Am chords as triads on the G, B and high e strings, and the changes where one finger moves. */
export const position1Triads: CourseArticle = {
  updated: "2026-11-29T14:36",
  versions: { agents: 3, teaching: 22, voice: 8 },
  model: "claude-fable-5-2",
  blocks: [
    { type: "p", text: "How small can a chord get and still be that chord? Three notes: a root, a 3rd and a 5th, one on each string. That's a triad. A full open chord is the same three notes with some of them played twice, as the [What a chord is](/course/2/what-is-a-chord) section shows." },
    { type: "p", text: "On the G, B and high e strings, the open chords of E minor and G major shrink to shapes of one, two or three fingers, all within the first four frets. They sit so close together that many changes move a single finger, which is the best way I know to see why these chords belong together." },
    { type: "p", text: "Tune first — [tuner](/tuner). On three thin strings, one that's out is easy to hear." },
    { type: "care", text: "_Rest your hand when your fingertips get sore._" },

    { type: "exercise", title: "1. Three major triads", lines: [
      "The chord boxes below show the C, D and G chords as triads on the G, B and high e strings. Press a chord box to hear it, then play it: strum only those three strings.",
      "In the G triad, finger 1 holds two strings at the 3rd fret. Lay its tip flat across both.",
      "Now the X-ray: press the Intervals button under each chord box. Every shape holds R, 3 and 5, but not in the same order: the root is the middle note of the C and D triads, and the top note of the G triad.",
    ], tool: { type: "chord-shapes", chords: ["C", "D", "G"], frets: ["x x x 0 1 0 | x x x 0 1 0", "x x x 2 3 2 | x x x 1 3 2", "x x x 4 3 3 | x x x 2 1 1"] }, after: [
      "The goal of this practice is to point at the root of each shape before you press the Intervals button.",
    ] },

    { type: "exercise", title: "2. Two minor triads", lines: [
      "A minor triad is R, ♭3 and 5: its 3rd is one fret lower than a major triad's. The chord boxes below show the Em and Am chords on the same three strings.",
      "The Em triad needs no fingers at all: it's the three open strings. Press each chord box to hear it, and play it.",
      "Press the Intervals button under each chord box and find the ♭3. It's the lowest note of the Em triad and the middle note of the Am triad.",
    ], tool: { type: "chord-shapes", chords: ["Em", "Am"], frets: ["x x x 0 0 0", "x x x 2 1 0 | x x x 2 1 0"] }, after: [
      "Pick each triad one string at a time, low to high, and say what each note is: R, ♭3 or 5.",
    ] },

    { type: "exercise", title: "3. One finger moves", lines: [
      "Time to put three of the shapes in a row: Em, C, Am and back to C, a bar each. Press the Play button below to start the backing track, and follow the tab: strike the three strings together on every beat.",
      "From the Em triad to the C triad, only the B string changes: finger 1 goes down on the 1st fret. From C to Am, only the G string changes: add finger 2 on the 2nd fret, and leave finger 1 where it is.",
      "If a change comes late, strike the strings you already have, and add the new finger on the next beat.",
    ], tool: { type: "guitar-play-along", shape: { shape: "chord-steps", chords: [bar("Em", MINOR, 0), bar("C", MAJOR, 0), bar("Am", MINOR, 1), bar("C", MAJOR, 0)] }, bpm: 60, view: "tab" }, after: [
      "Each chord shares two of its three notes with the next one, so two strings stay as they are. That's why the changes are so small, and why the chords sound so close.",
      "Practice until the finger that stays down stays there without you thinking about it.",
    ] },

    { type: "exercise", title: "4. The two bigger shapes", lines: [
      "This loop brings in the G and D triads: Em, C, G and D, a bar each. Press the Play button below to start the backing track, and follow the tab as before.",
      "Watch the B string from G to D: the 3rd fret is in both triads, so your hand stays where it is and only the shape of your fingers changes.",
      "The jump from the C triad up to the G triad is the big one. If it comes late, leave out beat 4 of the C bar and use it to move.",
    ], tool: { type: "guitar-play-along", shape: { shape: "chord-steps", chords: [bar("Em", MINOR, 0), bar("C", MAJOR, 0), bar("G", MAJOR, 3), bar("D", MAJOR, 2)] }, bpm: 60, view: "tab" }, after: [
      "Listen for beat 1 of the G bar: all three notes should sound together, as they do in the one-finger shapes.",
    ] },

    { type: "h2", text: "Where to take them" },
    { type: "list", items: [
      "Pick the notes of each triad one at a time, low to high and back, over the loop in exercise 3.",
      "Take the loop G, C, D and G, and play it with the triads in place of the full open chords.",
      "Find the same five chords higher up the neck, on any three strings, on the [triads](/theory/triads) page.",
    ] },
    { type: "p", text: "The more you play these, the more your eyes go to the one note that changes and not to the whole shape, and your full chord changes get smoother for it. The [next section](/course/5/fifths) takes a chord down to two notes." },
  ],
};
