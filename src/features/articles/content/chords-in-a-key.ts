import type { Article } from "../model";

export const chordsInAKey: Article = {
  slug: "chords-in-a-key",
  title: "How to find the chords in a key",
  metaTitle: "Chords in a Key: A Chart of the Chords That Fit · attunr",
  description: "Which chords fit in a key? Build one on each note of the scale. An interactive chart of the chords in every major and minor key, with sus and add9 chords.",
  intro: "An interactive chart of the seven chords in every major and minor key: how they're built, how to play them, and the sus and add9 chords that fit too.",
  updated: "2026-11-29",
  sings: false,
  topics: ["guitar", "theory"],
  blocks: [
    { type: "p", text: "Most songs use a handful of chords that belong together. They belong because they're made from the same seven notes: the notes of the key." },
    { type: "p", text: "Once you can find those chords, you can pick chords for a song of your own, play along by ear, and guess the next chord before it comes." },

    { type: "h2", text: "Before you start" },
    { type: "list", items: [
      "Tune your guitar first — [tuner](/tuner).",
      "You'll need five open chords: G, Am, C, D and Em.",
      "Play slowly and lightly. A few relaxed minutes beat an hour of tired hands.",
    ] },
    { type: "guide", slug: "major-and-minor-chords", text: "Not sure what makes a chord major or minor? This guide shows the one note that changes." },

    { type: "h2", text: "One chord on each note" },
    { type: "p", text: "To build a chord on a note of the key, take that note, skip the next one, take one, skip one, and take one more. In G major, start on G and you get G, B and D: the G chord." },
    { type: "p", text: "Start on A and you get A, C and E: the Am chord. Do the same on each of the seven notes and you have the seven chords of the key. Each uses only notes of the key, so they all fit together." },
    { type: "p", text: "Each chord is named by the note of the key it's built on. The G chord is the 1st chord of G major, built on the 1st note. The Am chord is the 2nd chord, built on the 2nd note. A capital numeral (I, IV, V) means a major chord, a small one (ii, iii, vi) a minor chord." },
    { type: "p", text: "The chart below shows the chords of G major. Press a chord to hear it. Under the chart are the extensions of the chord you point at: more on those further down." },
    { type: "key-chart", tonic: "G" },
    { type: "p", text: "Try another key in the chart. The chord names change, but the order stays the same in every major key: major, minor, minor, major, major, minor, and a diminished chord on the 7th note, which most songs leave out." },

    { type: "exercise", title: "1. The open chords of G major", lines: [
      "Five of the seven chords in G major are open chords. Press each chord box below to hear it, then play it on your guitar.",
      "The Bm chord is left out because it's a barre chord. The F♯dim chord is left out too: most songs skip it.",
    ], tool: { type: "chord-shapes", chords: ["G", "Am", "C", "D", "Em"] }, after: [
      "Practice until you can change from the G chord to each of the others without looking at your hand.",
    ] },

    { type: "exercise", title: "2. Play along in G major", lines: [
      "Press the Play button below to start the backing track. It plays G, D, Em and C, one bar each, round and round.",
      "Strum each chord once on beat 1 as it comes. Once that feels easy, strum on every beat.",
      "If a change comes late, keep your strumming hand going and catch the next beat 1.",
    ], tool: { type: "backing-track", progression: "pop", key: "g", style: "pop", bpm: 60 }, after: [
      "Practice until the changes stop interrupting your strumming hand.",
    ] },

    { type: "h2", text: "Chords in a minor key" },
    { type: "p", text: "A minor key works the same way from its own home note. E minor uses the same seven notes as G major, so it has the same seven chords. Only home changes, and the numbers with it: the Em chord is now the 1st chord." },
    { type: "p", text: "In every minor key the order is minor, diminished, major, minor, minor, major, major. A ♭ before a numeral, as in ♭III, means the chord is built a fret lower than in a major key. The chart below opens on E minor." },
    { type: "key-chart", tonic: "E", minor: true },

    { type: "h2", text: "Sus, add9 and 7th chords" },
    { type: "p", text: "Any chord of the key can take one more note of the key. The chord keeps its root and gets a new colour, and it still fits, because the new note is in the key." },
    { type: "p", text: "Point at a chord in either chart above to see its extensions. The inner circles around it are the notes you can add, and the outer circles are the chords they make. Press a circle to hear it. A dashed circle clashes with the chord, so try it with care." },

    { type: "exercise", title: "3. Sus and add9 chords in G major", lines: [
      "Cadd9 is the C chord with a D added. Dsus4 is the D chord with its 3rd, F♯, swapped for a G. Both new notes are in G major.",
      "Press each chord box below to hear it, then play the four chords in order, one bar each.",
      "Listen for the plain chord under each new colour.",
    ], tool: { type: "chord-shapes", chords: ["G", "Cadd9", "Dsus4", "Em"] }, after: [
      "Practice until Cadd9 and Dsus4 change as easily as the C and D chords.",
    ] },

    { type: "h2", text: "Which key is my song in?" },
    { type: "p", text: "Now turn it round: take the chords of a song and find the key that holds all of them. Am, F, C and G all sit in C major, and in A minor too, because the two keys share their notes." },
    { type: "p", text: "To tell the two apart, listen for the chord the song comes to rest on: the C chord in C major, the Am chord in A minor." },

    { type: "exercise", title: "4. Same chords, two homes", lines: [
      "Press the Play button below to start the backing track in C major. It plays C, G, Am and F. Call out \"home\" each time the C chord comes round.",
    ], tool: { type: "backing-track", progression: "pop", key: "c", style: "pop", bpm: 80 },
    between: [
      "Now press the Play button on the backing track below. It plays Am, F, C and G, and rests on the Am chord: the key is A minor. Call out \"home\" each time the Am chord comes round.",
    ],
    beside: { type: "backing-track", progression: "minor-pop", key: "a", style: "pop", bpm: 80 }, after: [
      "The goal of this practice is to hear home in each one without counting the bars.",
    ] },

    { type: "h2", text: "Make it your own" },
    { type: "list", items: [
      "Pick a key in the chart, choose three or four of its chords, and play them in any order. Every order fits.",
      "Take a song you know, find its chords in the chart, and try one of the chords it doesn't use in place of one it does.",
      "Swap one chord of a progression for a sus or add9 chord from the chart.",
      "Learn the order by heart: major, minor, minor, major, major, minor, diminished. Then you can find the chords of any key without the chart.",
    ] },
    { type: "p", text: "You'll notice it when you play along by ear: the next chord is usually one of a few you can guess." },
  ],
};
