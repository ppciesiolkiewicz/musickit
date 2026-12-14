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

    { type: "figure", src: "/images/learn/attunr-ug-reader-view.png", width: 2360, height: 1520,
      alt: "Let It Be in the extension's Reader view: big chord names with their numbers in C major above them, blurred lyric lines, and a dark Theory panel listing each chord with its number and notes",
      caption: "Let It Be in the extension's Reader view, with the Theory panel open. Each chord has its number in C major above it. I've blurred the lyrics." },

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
    { type: "p", text: "The extension is free and provided \"as is\" and \"as available\", without any warranty, express or implied, including any warranty that it works, is accurate, is secure, is fit for a particular purpose or infringes no one's rights." },
    { type: "p", text: "To the fullest extent the law allows, attunr and its author are not liable for any loss or damage that comes from downloading, installing or using the extension, or from being unable to use it. That includes lost data, harm to your computer, browser or accounts, security problems, and changes made to the extension or to this download by anyone else, for example through a hacked account, tool or server." },
    { type: "p", text: "You install it at your own risk. The download is the extension's full source code in plain JavaScript, so you, or someone you trust, can read it before you install it. Only download it from this page." },
    { type: "p", text: "The key and the numbers are worked out from each tab, so they can be wrong. Nothing here takes away a right that the Australian Consumer Law or any other law gives you and doesn't let anyone exclude." },
    { type: "p", text: "attunr isn't made by, endorsed by or connected with Ultimate Guitar, a trademark of its owner. The tabs and lyrics belong to their owners, and your use of Ultimate Guitar is under its own terms. The extension only reads the page you have open and saves none of it. It's MIT licensed, and the licence is in the download." },
    { type: "download", href: "/downloads/attunr-ug.zip", label: "Download the extension", accept: "I've read the disclaimer above and accept it." },

    { type: "list", items: [
      "Unzip the download.",
      "Go to chrome://extensions and turn on [Developer mode](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked), top right.",
      "Press **Load unpacked** and pick the attunr-ug folder.",
      "Open a chords page on Ultimate Guitar. The **Theory** button is at the bottom right.",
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
      "Open the Theory panel, pick one of the scales it lists, and play it along with the recording.",
    ] },
    { type: "p", text: "After a few songs, you'll start to hear the 4th and 5th chords coming before you read their names." },

  ],
};
