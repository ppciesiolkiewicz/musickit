import type { Article } from "../model";

export const ultimateGuitarChordNumbers: Article = {
  slug: "ultimate-guitar-chord-numbers",
  title: "See the key and chord numbers on Ultimate Guitar",
  metaTitle: "See the Key and Chord Numbers on Ultimate Guitar: a Free Chrome Extension · attunr",
  description: "A free Chrome extension that shows a song's key on Ultimate Guitar, each chord's number in that key, and the scales that fit. Download it and try it.",
  intro: "I made a small, free Chrome extension for Ultimate Guitar. It shows the key of the song you have open and puts each chord's number next to it.",
  updated: "2026-12-14",
  sings: false,
  topics: ["guitar", "theory"],
  blocks: [
    { type: "p", text: "The name of a chord changes with the key, but its number stays the same. Once you see that a song uses the 1st, 5th, 6th and 4th chords of its key, you know the chords of many other songs that use the same numbers in another key." },
    { type: "p", text: "I wanted to see those numbers while I learn a song, right on the page I'm reading anyway. So I built this." },
    { type: "guide", slug: "chords-in-a-key", text: "New to chord numbers? This guide shows where they come from." },

    { type: "figure", src: "/images/learn/attunr-ug-let-it-be.png", width: 1876, height: 1520,
      alt: "The chords of Let It Be on an Ultimate Guitar page, each with a small number beside it, and a dark panel listing the key, C major, and each chord with its number and notes",
      caption: "Let It Be with the extension on: each chord has its number in C major, and the Theory panel lists them. I left the lyrics out of the picture." },

    { type: "h2", text: "What it adds" },
    { type: "list", items: [
      "**Theory**: the key, the capo and the tuning, each chord with its number and its notes, and the scales that fit every chord, linked to the scale pages on attunr.",
      "**Chord numbers** next to each chord in the tab. Turn them off with Show chord numbers in the tab, in the Theory panel.",
      "**Reader view**: the song again in bigger text, with the numbers above the chords, Transpose and Text size.",
      "**Autoscroll**, with a speed you set.",
    ] },
    { type: "p", text: "It runs only on Ultimate Guitar's tab pages. It asks for no permissions, keeps nothing but its own settings, and sends nothing anywhere." },

    { type: "h2", text: "Install it" },
    { type: "p", text: "It isn't in the Chrome Web Store, so you add it by hand. It takes a minute, in Chrome or another Chromium browser such as Edge or Brave." },
    { type: "list", items: [
      "[Download the extension](/downloads/attunr-ug.zip) and unzip it.",
      "Go to chrome://extensions and turn on [Developer mode](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked), top right.",
      "Press **Load unpacked** and pick the attunr-ug folder.",
      "Open a chords page on Ultimate Guitar. The **Theory** button is at the bottom right.",
    ] },

    { type: "exercise", title: "Play the numbers in C major", lines: [
      "You play the four chords from the Let It Be picture over a backing track: C, G, Am and F.",
      "In C major, the C chord is the 1st chord, built on the C note. The G chord is the 5th, the Am chord the 6th and the F chord the 4th.",
      "Press the Play button below to start the backing track. Strum each chord once on beat 1, and say its number as it comes: 1, 5, 6, 4.",
    ], tool: { type: "backing-track", progression: "pop", key: "c", style: "pop", bpm: 60 }, after: [
      "In another key the chord names change, but you still say 1, 5, 6, 4.",
    ] },

    { type: "h2", text: "When the numbers look wrong" },
    { type: "p", text: "The key comes from the tab, or from the chords when the tab gives none. People type these tabs, so now and then it's off." },
    { type: "list", items: [
      "**A capo**: the numbers count from the shapes you play, and the panel says which key it sounds in.",
      "**A lowered tuning**, such as a half step down: the same. The tab names the shapes, so the numbers follow them.",
      "**An open or unusual tuning**: the panel says the numbers can be off, since the chord names may be shapes or sounds.",
    ] },

    { type: "h2", text: "Make it your own" },
    { type: "list", items: [
      "Open a song you know and read its numbers before you play it.",
      "Find two songs in different keys with the same numbers.",
      "Open the Theory panel on Let It Be and play one of the scales it lists over the backing track above.",
    ] },
    { type: "p", text: "After a few songs, you'll start to hear the 4th and 5th chords coming before you read their names." },

    { type: "h2", text: "No warranty" },
    { type: "p", text: "The extension is free and comes as is, with no warranty of any kind: use it at your own risk. The key and the numbers are worked out from the tab, so they can be wrong. It's MIT licensed, and the licence is in the download." },
    { type: "p", text: "attunr isn't made by, endorsed by or connected with Ultimate Guitar. The tabs and lyrics belong to their owners. The extension only reads the page you have open and saves none of it." },
  ],
};
