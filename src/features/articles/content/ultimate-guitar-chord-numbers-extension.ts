import type { Article } from "../model";

export const ultimateGuitarChordNumbers: Article = {
  slug: "ultimate-guitar-chord-numbers-extension",
  title: "Learn the theory behind any song on Ultimate Guitar",
  metaTitle: "Ultimate Guitar Chord Numbers and Key: A Free Chrome Extension · attunr",
  description: "A free Chrome extension that shows a song's key on Ultimate Guitar, each chord's number in that key, and the scales that fit. Download it and try it.",
  intro: "I made a small, free Chrome extension for Ultimate Guitar. It shows the key of the song you have open and puts each chord's number next to it.",
  updated: "2026-12-14",
  sings: false,
  topics: ["guitar", "theory"],
  preview: {
    src: "/images/learn/attunr-ug-reader-view.png",
    tag: "Free Chrome extension",
  },
  blocks: [
    { type: "jump", to: "Install it", label: "Skip to Install it" },
    { type: "p", text: "The name of a chord changes with the key, but its number stays the same. Once you see that a song uses the 1st, 5th, 6th and 4th chords of its key, you know the chords of many other songs that use the same numbers in another key." },
    { type: "p", text: "I wanted to see those numbers while I learn a song, right on the page I'm reading anyway. So I built this." },
    { type: "guide", slug: "chords-in-a-key", text: "New to chord numbers? This guide shows where they come from." },

    { type: "figure", src: "/images/learn/attunr-ug-reader-view.png", width: 2360, height: 1520,
      alt: "Let It Be in the extension's Reader view: big chord names with their numbers in C major above them, blurred lyric lines, and the Theory panel listing each chord with its number and notes",
      caption: "Let It Be in the extension's Reader view, with the Theory panel open. Each chord has its number in C major above it. I've blurred most of the lyrics." },

    { type: "h2", text: "What it adds" },
    { type: "list", items: [
      "**Theory**: the key, the capo and the tuning, each chord with its number and its notes, and the scales that fit every chord, linked to the scale pages on attunr.",
      "**Chord numbers** next to each chord in the tab. Turn them off with Show chord numbers in the tab, in the Theory panel.",
      "**Reader view**: the song again in bigger text, with the numbers above the chords, Transpose and Text size.",
      "**Autoscroll**, with a speed you set.",
    ] },
    { type: "p", text: "It runs only on Ultimate Guitar's tab pages. It asks for no permissions, keeps nothing but its own settings, and sends nothing anywhere." },

    { type: "h2", text: "Install it" },
    { type: "p", text: "It isn't in the Chrome Web Store, so you add it by hand. It takes a minute, in Chrome or another Chromium browser such as Edge or Brave. Please read the disclaimer first." },

    { type: "h2", text: "Disclaimer" },
    { type: "p", text: "The extension is free, MIT licensed and provided \"as is\", without warranty. You install it at your own risk, and to the fullest extent the law allows, attunr isn't liable for any loss from using it. This doesn't remove your rights under the Australian Consumer Law. The code is plain JavaScript, open on [GitHub](https://github.com/attunr/music-theory-for-ultimate-guitar), so you can read it first. Only download it from the link below, which is the extension's GitHub release." },
    { type: "p", text: "The key and numbers are worked out from each tab, so they can be wrong. attunr isn't connected with Ultimate Guitar, a trademark of its owner." },
    { type: "download", href: "https://github.com/attunr/music-theory-for-ultimate-guitar/releases/latest/download/music-theory-for-ultimate-guitar.zip", label: "Download the extension", accept: "I've read the disclaimer above and accept it." },

    { type: "list", items: [
      "Unzip the download.",
      "Go to chrome://extensions and turn on [Developer mode](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked), top right.",
      "Press **Load unpacked** and pick the music-theory-for-ultimate-guitar folder.",
      "Open a chords page on Ultimate Guitar. The **Theory** button is at the bottom right.",
    ] },

    { type: "h2", text: "When the numbers look wrong" },
    { type: "p", text: "The key comes from the tab, or from the chords when the tab gives none. People type these tabs, so now and then it's off." },
    { type: "list", items: [
      "**A capo**: the numbers count from the shapes you play, and the panel says which key it sounds in.",
      "**A lowered tuning**, such as a half step down: the same. The tab names the shapes, so the numbers follow them.",
      "**An open or unusual tuning**: the panel says the numbers can be off, since the chord names may be shapes or sounds.",
    ] },
  ],
};
