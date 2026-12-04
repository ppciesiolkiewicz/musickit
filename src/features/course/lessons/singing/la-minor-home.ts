import type { CourseArticle } from "../../model";

/** Course section `la-minor-home`, written in the /learn articles' style. */
export const laMinorHome: CourseArticle = {
  updated: "2026-11-27T20:48",
  versions: { agents: 2, teaching: 13, voice: 5 },
  sings: true,
  blocks: [
    { type: "p", text: "Sing down from Do in G major: Do, Ti, La. Stop on La and it feels like home too, only darker." },
    { type: "p", text: "In G major, La is E. Make E the home note and the key is E minor, with the same seven notes as G major. G major and E minor are relative keys: the same notes, a different home note." },
    { type: "p", text: "That's why the Em and G chords sit so well together. In G major the Em chord is La, Do and Mi, and the G chord is Do, Mi and Sol." },

    { type: "exercise", title: "1. Two home chords", lines: [
      "Press a chord box below to hear the chord. Play the G chord, then the Em chord, on your guitar too.",
      "Practice until you can say \"major\" or \"minor\" from the sound alone: the G chord is the home chord of G major, the Em chord the home chord of E minor.",
    ], tool: { type: "chord-shapes", chords: ["G", "Em"] } },

    { type: "h2", text: "Before you sing" },
    { type: "list", items: [
      "Sing at an easy volume in the comfortable middle of your voice.",
      "Stop if your throat feels tight or sore. More in [Look after your voice](/voice-care).",
      "Pick your voice in **Your voice** above, so the notes sit where you can sing them.",
    ] },

    { type: "exercise", title: "2. Rest on Do, rest on La", lines: [
      "Press the Start microphone button below to start the mic. The staff shows G major, with the notes under the lowest Do too.",
      "Sing Mi, Re, Do and stop: the line rests on Do. Then sing Do, Ti, La and stop on the ringed La. Sing it on the note names.",
      "Hold each last note for a breath and listen. Do sounds bright and finished. La sounds finished too, but darker.",
    ], tool: { type: "staff", scale: "major-ionian", key: "g", voice: "tenor", under: true, highlight: ["1", "6"], labels: "solfege" } },

    { type: "p", text: "Now make E the home note. In this course Do is always the home note of the key, major or minor, so in E minor, E is Do." },
    { type: "p", text: "A minor key is Do Re Me Fa Sol Le Te. Me, Le and Te are its 3rd, 6th and 7th notes, each a half step under Mi, La and Ti." },

    { type: "exercise", title: "3. E as Do", lines: [
      "Press the Play button below to start the drone on E, the new Do. Then press the Start microphone button on the staff below.",
      "The staff shows the same five notes, named from E. Sing from the low Do up to Sol on \"oo\", one note at a time, and come back down to Do.",
      "Practice until E sounds like the note the line has to end on.",
    ], tool: { type: "backing-band", bpm: 60, key: "e", parts: { drone: "always" } },
    beside: { type: "staff", scale: "natural-minor-aeolian", key: "e", voice: "tenor", notes: ["1", "2", "b3", "4", "5"], highlight: ["1"], labels: "solfege" }, after: [
      "_Don't reach for low notes: hum the lowest ones if they feel rough._",
    ] },

    { type: "guide", slug: "major-and-minor-chords", text: "Want to hear major and minor side by side? This guide plays them over a backing track, and asks you where the music rests." },

    { type: "h2", text: "Make it your own" },
    { type: "list", items: [
      "Strum the Em chord and sing Do, Me and Sol from E. Then strum the G chord and sing Do, Mi and Sol from G.",
      "Make up a short tune from G major's notes and end it on E. Then end the same tune on G.",
      "Hum the last note of a sad song you know. Many sad songs end on the home note of a minor key.",
    ] },
    { type: "p", text: "First you hear E as the 6th note of G major. Then it starts to sound like home, and minor songs make more sense." },
  ],
};
