import type { Article } from "../model";

/** The extension's page in the Chrome Web Store. */
const STORE = "https://chromewebstore.google.com/detail/attunr-%E2%80%93-guitar-tab-reade/gbjgljdeklllldiooeinmmocppbielmk";

export const ultimateGuitarChordNumbers: Article = {
  slug: "music-theory-extension-for-ultimate-guitar",
  path: "/music-theory-extension-for-ultimate-guitar",
  title: "See the theory behind your Ultimate Guitar songs",
  metaTitle: "Ultimate Guitar Chord Numbers: Free Chrome Extension · attunr",
  description: "A free Chrome extension for Ultimate Guitar: see the key, the chord numbers and the scales to solo with, and play from a clean, high-contrast Reader view.",
  intro: "My free Chrome extension shows you the key, the chord numbers and the scales to solo with, right on the chords page. When you're ready to play, it gives you a clean page to read from.",
  updated: "2026-12-27",
  sings: false,
  topics: ["guitar", "theory"],
  preview: {
    src: "/images/learn/attunr-ug-theory.png",
    tag: "Free Chrome extension for Ultimate Guitar",
  },
  blocks: [
    { type: "install", href: STORE, label: "Add to Chrome", note: "Free, with no account and no tracking." },
    { type: "figure", src: "/images/learn/attunr-ug-theory.png", width: 1280, height: 800,
      alt: "Amazing Grace in the extension's Reader view, with a number above every chord, and the Theory panel showing the key of G major, each chord's notes and the scales to solo with",
      caption: "The Theory panel: the key, each chord's notes and the scales that fit." },

    { type: "h2", text: "What you get" },
    { type: "list", items: [
      "**Learn songs faster.** Every chord has its [number in the key](/learn/chords-in-a-key) above it, so you start to spot the same few in song after song.",
      "**Know what to solo with.** See the scales that fit the chords, and open one on the neck with a click.",
      "**Read it from across the room.** Reader view is big, high-contrast text with no ads.",
      "**Keep your hands on the guitar.** Autoscroll moves the song along at your speed.",
      "**Play in tune and in time.** There's a tuner, a metronome and eight drum grooves.",
      "**Remember the tricky bits.** Put a note on any line, and it's there next time.",
    ] },
    { type: "figure", src: "/images/learn/attunr-ug-reader.png", width: 1280, height: 800,
      alt: "Reader view with its toolbar on the left, a chord card open on the A7 chord showing its shape and notes, and a player's own notes between the lyric lines",
      caption: "Reader view: point at a chord to see its shape and its notes." },

    { type: "h2", text: "Start with a song you know" },
    { type: "p", text: "Add the extension, open a chords page on Ultimate Guitar and press **Theory** at the bottom right. Press **R** for Reader view." },
    { type: "install", href: STORE, label: "Add to Chrome", note: "Works in Edge and Brave too." },
    { type: "p", text: "The key and the numbers are worked out from each tab, so they can sometimes be wrong. attunr isn't connected with Ultimate Guitar, a trademark of its owner. The code is open on [GitHub](https://github.com/attunr/music-theory-for-ultimate-guitar), with the [privacy policy](https://github.com/attunr/music-theory-for-ultimate-guitar/blob/main/PRIVACY.md)." },
  ],
};
