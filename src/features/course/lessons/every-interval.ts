import type { CourseArticle } from "../model";

/** The ear game asking only these intervals (semitones), the lower note first. */
const ears = (set: number[]) => ({ type: "interval-ears", set, dir: "up" });

/**
 * Course section `every-interval` (Every interval by ear), written in the /learn articles' style: all twelve intervals from
 * Do on a piano, the major and minor ones played on the guitar, then named by ear two or three at a time, then all twelve.
 * Builds on `intervals` (half and whole steps, the 4th, 5th and octave); no singing: the player listens, names and plays.
 */
export const everyInterval: CourseArticle = {
  updated: "2026-12-28T16:30",
  versions: { agents: 3, teaching: 22, voice: 8 },
  model: "claude-fable-5-2",
  blocks: [
    { type: "p", text: "Any two notes are some distance apart, and inside one octave there are only twelve distances to know. Each one is an interval with its own sound, the same in every key and on every instrument." },
    { type: "p", text: "Once your ear can name them, a tune is no longer a row of frets to hunt for. You hear a leap, you know its size, and your hand already has a shape for it." },
    { type: "p", text: "There are twelve intervals, but most tunes don't use them all. A major or minor scale picks seven notes, and a pentatonic scale picks only five. Start with those five, and the rest are easier to add." },
    { type: "p", text: "The piano below has all twelve, counted up from Do. Each key shows its solfège name and its interval. Tap a key to hear it, or press the Play button to hear Do, then each note, then Do again." },
    { type: "names" },
    { type: "list", items: [
      "The [Intervals](/course/3/intervals) section plays the 4th, the 5th and the octave. Here come the other nine, two or three at a time.",
      "Tune your guitar first — [tuner](/tuner).",
    ] },
    { type: "care", text: "_Keep the sound low, and take a break when your ears get tired._" },

    { type: "exercise", title: "1. One interval: the 5th", lines: [
      "Start with one interval. The neck diagram below shows {{1}} and {{5}}, a 5th apart. Press the Island 1 button under the neck diagram to hear them.",
      "Play {{1}}, then {{5}}, then {{1}} again, and say \"5th\" as you play the upper note.",
    ], tool: { type: "scale-neck", scale: "major-ionian", key: "g", islands: { notes: ["1", "5"], count: 1 } } },

    { type: "exercise", title: "2. Five notes: the G major pentatonic scale", lines: [
      "The neck diagram below shows the G major pentatonic scale from {{1}} up to the next {{1}}. Press the Island 1 button under the neck diagram to hear it.",
      "Play {{1}}, then {{2}}, then {{1}} again. Do the same with {{3}}, {{5}} and {{6}}, and say each interval as you play it.",
    ], tool: { type: "scale-neck", scale: "major-pentatonic", key: "g", islands: { notes: ["1", "2", "3", "5", "6", "8"], count: 1 } } },

    { type: "exercise", title: "3. Seven notes: the G major scale", lines: [
      "The G major scale adds two notes, {{4}} and {{7}}. Play {{1}} up to each of them and back.",
      "Press the Island 1 button under the neck diagram below to hear the whole scale.",
    ], tool: { type: "scale-neck", scale: "major-ionian", key: "g", islands: { notes: ["1", "2", "3", "4", "5", "6", "7", "8"], count: 1 } } },

    { type: "exercise", title: "4. The minor intervals", lines: [
      "The 2nd, 3rd, 6th and 7th you just played are the major ones. Lower one of them by a half step and it becomes minor.",
      "The neck diagram below shows the three minor ones the G minor scale has: {{b3}}, {{b6}} and {{b7}}, named Me, Le and Te. Press the Island 1 button under it to hear them, and play {{1}} up to each one.",
    ], tool: { type: "scale-neck", scale: "natural-minor-aeolian", key: "g", islands: { notes: ["1", "b3", "b6", "b7"], count: 1 } }, after: [
      "The 4th, the 5th and the octave are never major or minor. They're called perfect, which is why the ear game further down writes them P4, P5 and P8.",
      "Two intervals are in neither scale. The minor 2nd is the half step, one fret up from {{1}}. The tritone is six frets up, halfway to the octave. Play both along one string.",
      "Practice until you can hear the upper note in your head before you play it.",
    ] },

    { type: "exercise", title: "5. 3rds and 2nds", lines: [
      "Time for the ear test. Press the Start button below to hear two notes, one after the other. Hear the first one as Do, and pick M3 for a major 3rd or m3 for a minor 3rd.",
      "If you can't tell, press the Replay button below and find both notes on one string of your guitar: three frets apart is m3, four frets is M3.",
    ], tool: ears([3, 4]), between: [
      "After each answer the game names a song that starts with that interval: Greensleeves for the minor 3rd. Keep the song as a hook for the sound.",
      "The second game below has two small ones. Press its Start button, and pick m2 for a minor 2nd, the half step, or M2 for a major 2nd, the whole step.",
    ], beside: ears([1, 2]), after: [
      "Under each answer the game writes the interval in solfège, counted from Do: Do–Me for m3, Do–Mi for M3.",
    ] },

    { type: "exercise", title: "6. 6ths, 7ths and the tritone", lines: [
      "Wide intervals are easier to name from a note you already know. A 6th lands just over the 5th: a half step over Sol is m6, a minor 6th, and a whole step over Sol is M6, a major 6th.",
      "Press the Start button below and pick m6 or M6.",
    ], tool: ears([8, 9]), between: [
      "The 7ths are heard from the top. A half step under the octave is M7, a major 7th, and a whole step under it is m7, a minor 7th. TT is the tritone, halfway up.",
      "Press the Start button in the second game below and listen for where the upper note stops. Pick m7, M7 or TT.",
    ], beside: ears([6, 10, 11]), after: [
      "If a 7th and an octave sound alike, play the open low E string and fret 11 on it, then the open string and fret 12.",
    ] },

    { type: "exercise", title: "7. All twelve", lines: [
      "Now any of the twelve can come. Press the Start button below, and press the Replay button as often as you like before you pick.",
    ], tool: { type: "interval-ears", level: 5, dir: "up" }, after: [
      "Sort it by size first: a step, a 3rd, something in the middle, or something wide. Your answer is one of two or three from there.",
      "If one pair keeps getting mixed up, go back to the game with only those two and play a stage of it.",
    ] },

    { type: "h2", text: "Intervals in the tunes you know" },
    { type: "list", items: [
      "Play the first two notes of a tune you know on one string and count the frets between them. That count is its interval, and the tune is your own hook for it.",
      "Name the slide in the crossing of the [Joining positions](/course/6/joining) section: two frets, a major 2nd.",
      "Pick two dots at random in a scale position, play them, and name the interval before you count.",
      "Hear the same twelve falling, or with both notes at once, on the [ear training page](/theory/ears?level=5).",
    ] },
    { type: "p", text: "The names come faster each week, and tunes start to show their sizes: a 4th here, a minor 3rd there. That's the ear that finds a melody on the neck without hunting for it." },
  ],
};
