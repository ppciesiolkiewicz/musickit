import type { CourseArticle } from "../model";

/** Course section `home-note`, written in the /learn articles' style. Guitar only: the sung one is in `singing/`. */
export const homeNote: CourseArticle = {
  updated: "2026-11-29T13:57",
  versions: { agents: 3, teaching: 20, voice: 8 },
  labels: "solfege",
  blocks: [
    { type: "p", text: "Do is the home note of a key: the note a tune wants to end on. In G major, Do is G." },
    { type: "p", text: "Once you can hear Do, you can hear where every other note sits. Some notes rest, and some lean back towards home. That pull is what makes a tune sound finished or unfinished." },
    { type: "p", text: "A drone helps: one note, Do, held under you the whole time. It keeps home in your ear while you play." },

    { type: "h2", text: "Before you start" },
    { type: "list", items: [
      "Tune your guitar first — [tuner](/tuner).",
      "Play slowly, and let each note ring against the drone before the next.",
    ] },

    { type: "exercise", title: "1. Do in three places", lines: [
      "The neck diagram below shows three G notes close together on the neck: Do, three times. Tap each dot to hear it.",
      "Now play the three on your guitar, low to high.",
      "Listen for the same note each time, only lower or higher.",
    ], tool: { type: "scale-neck", scale: "major-ionian", key: "g", placement: { by: "open" }, enable: ["1"], others: "hidden" }, after: [
      "Practice until your finger goes to each Do without you looking at the neck diagram.",
    ] },

    { type: "exercise", title: "2. Every note leans home", lines: [
      "Press the Play button below to start the drone on G.",
    ], tool: { type: "backing-band", bpm: 60, key: "g", parts: { drone: "always" } }, between: [
      "On the neck diagram below, the ringed dots are Do. Find the one on the D string, at the 5th fret. Play Re, on the G string at the 2nd fret, and hold it against the drone. Now step back down to Do.",
      "Next, play Ti, one fret under Do on the D string, and step up to Do. Try Mi and Fa on the G string and Sol on the B string the same way, each followed by Do.",
      "Listen for which notes want to move and which can rest. Re and Ti pull hardest. Mi and Sol can stay where they are.",
    ], beside: { type: "scale-neck", scale: "major-ionian", key: "g", placement: { by: "open" }, enable: ["7", "1", "2", "3", "4", "5"], highlight: ["1"] }, after: [
      "Practice until you can tell, before you play Do, how much the note you're holding wants to go there.",
    ] },

    { type: "exercise", title: "3. Leave the last note out", lines: [
      "This tune ends on Do, as most tunes do. Press the Play button below to hear it, and play along from the tab.",
      "Now play it again and stop one note early, on Re. Wait a moment, then play Do.",
      "Listen for the gap: the tune hangs in the air until Do arrives.",
    ], tool: { type: "guitar-play-along", shape: { shape: "melody", tune: 2, key: "g" }, bpm: 50, view: "tab" }, after: [
      "Practice until you can hear Do in your head during the wait.",
    ] },

    { type: "h2", text: "Make it your own" },
    { type: "list", items: [
      "Strum the G chord, then pick Do on its own. The chord and the note should sound like the same place.",
      "Put on a song you know and find its last note on your guitar. That's usually its Do.",
      "Over the drone, make up a short tune from Do, Re and Mi, and end it on Do.",
    ] },
    { type: "p", text: "First Do gets easy to find. Then you start to hear it under songs, even when nobody plays it." },
  ],
};
