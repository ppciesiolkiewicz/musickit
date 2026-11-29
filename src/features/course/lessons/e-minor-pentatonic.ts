import type { CourseArticle } from "../model";

/** Course section `pentatonic` (E minor pentatonic), written in the /learn articles' style: the five notes, the open position, the Em chord inside it, a first riff. */
export const eMinorPentatonic: CourseArticle = {
  updated: "2026-11-29T14:37",
  versions: { agents: 3, teaching: 22, voice: 8 },
  model: "claude-fable-5-2",
  blocks: [
    { type: "p", text: "Five notes are enough for a riff, a fill or a whole solo. The E minor pentatonic scale is the E minor scale with two of its seven notes left out, and almost nothing you play with the five that stay clashes with the chords of the key." },
    { type: "p", text: "Next to the open strings it's also the easiest scale on the guitar: two notes on every string, and one of them is the open string." },
    { type: "p", text: "Tune your guitar first — [tuner](/tuner)." },
    { type: "care", text: "_Rest your hand when your fingers start to ache._" },

    { type: "exercise", title: "1. Seven notes, two left out", lines: [
      "The fret diagram below shows the notes of the E minor scale next to the open strings. Two of its seven notes are faded: {{2}} and {{b6}}, the notes F♯ and C.",
      "Play the notes that aren't faded, from the open low E string up to the ringed {{1}} on the D string.",
    ], tool: { type: "scale-neck", scale: "natural-minor-aeolian", key: "e", placement: { by: "open" }, enable: ["1", "b3", "4", "5", "b7"], highlight: ["1"] }, after: [
      "Each faded note sits one fret from a note that stays: F♯ just under G, and C just over B. Without them, no two notes are closer than two frets, so no two of them clash.",
      "The five notes that stay are {{1}}, {{b3}}, {{4}}, {{5}} and {{b7}}. Say their names as you play them: Do, Me, Fa, Sol, Te.",
    ] },

    { type: "exercise", title: "2. Two notes on every string", lines: [
      "Now the fret diagram below shows only the five notes: the E minor pentatonic scale next to the open strings. Each dot is a note to play, and the ringed dots are {{1}}.",
      "Press the Play button over the fret diagram below to hear the scale go up and back down.",
    ], tool: { type: "scale-neck", scale: "minor-pentatonic", key: "e", placement: { by: "open" }, highlight: ["1"] }, between: [
      "Press the Play button below to start the metronome at 60 bpm.",
      "Start on the open low E string and play both notes on each string up to the high e string, one note per beat. Now come back down the same way. Play fret 2 with finger 2 and fret 3 with finger 3.",
    ], beside: { type: "backing-band", bpm: 60, key: "e", parts: { click: "on" } }, after: [
      "If you lose your place, stop on the nearest {{1}} and start again from there.",
      "Practice until your fingers find the next dot without you looking.",
    ] },

    { type: "exercise", title: "3. The Em chord inside the scale", lines: [
      "Three of the five notes are the notes of the Em chord: {{1}}, {{b3}} and {{5}}, the notes E, G and B. The [Arpeggios](/course/5/arpeggios) section plays them one at a time.",
      "In the fret diagram below the other two notes are faded. Play only the three chord notes, from the open low E string up to the high e string and back.",
    ], tool: { type: "scale-neck", scale: "minor-pentatonic", key: "e", placement: { by: "open" }, enable: ["1", "b3", "5"], highlight: ["1"] }, after: [
      "The faded dots are {{4}} and {{b7}}, the notes A and D. Each one sits between two notes of the chord, so a line can pass through it on the way from one chord note to the next.",
      "Now play all five notes again and stop on {{1}}, {{b3}} or {{5}}. Listen for the line coming to rest there.",
    ] },

    { type: "exercise", title: "4. Three notes, one riff", lines: [
      "A riff is a short phrase played again and again. Press the Play button below to start the backing track: drums and bass in E.",
    ], tool: { type: "backing-band", bpm: 65, key: "e", parts: { drums: "on", bass: "on" } }, between: [
      "Pick three dots that sit next to each other in the fret diagram below: the open low E string, fret 3 on the same string and the open A string, say.",
      "Play them in an order and a rhythm you can repeat, and loop them over the backing track.",
    ], beside: { type: "scale-neck", scale: "minor-pentatonic", key: "e", placement: { by: "open" }, highlight: ["1"] }, after: [
      "If the riff falls apart, play one note per beat until you're back in time.",
      "Once the riff runs without you thinking about it, pick three other dots and make a new one.",
    ] },

    { type: "h2", text: "Four ways to stretch it" },
    { type: "list", items: [
      "Start the scale at the top: from fret 3 on the high e string down to the open low E string, and back up.",
      "Pick it down-up: a downstroke on the first note of each string, an upstroke on the second.",
      "Keep your riff and change one thing each time round: the rhythm, the order, or one note for the dot next to it.",
      "See the same five notes along the whole neck on the [E minor pentatonic scale page](/theory/scales/minor-pentatonic/e).",
    ] },
    { type: "p", text: "The more you play these five notes, the less you look at your hand, and the more you listen. The [G major pentatonic](/course/5/major-pentatonic) section plays the same dots with a new home note." },
  ],
};
