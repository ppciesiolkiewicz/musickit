import type { Article } from "../model";

export const ultimateGuitarChordNumbers: Article = {
  slug: "music-theory-extension-for-ultimate-guitar",
  path: "/music-theory-extension-for-ultimate-guitar",
  title: "Learn the theory behind any song on Ultimate Guitar",
  metaTitle: "Ultimate Guitar Chord Numbers and Key: A Free Chrome Extension · attunr",
  description: "Learn Ultimate Guitar songs faster and solo over them. A free Chrome extension shows the key, chord numbers and scales that fit, linked to the Scale explorer.",
  intro: "I made a small, free Chrome extension for Ultimate Guitar to help you learn songs faster and solo over them. It shows the key of the song you have open, puts each chord's number next to it and names the scales that fit.",
  updated: "2026-12-14",
  sings: false,
  topics: ["guitar", "theory"],
  preview: {
    src: "/images/learn/attunr-ug-reader-view.png",
    tag: "Free Chrome extension: learn songs faster, solo over them",
  },
  blocks: [
    { type: "jump", to: "Install it", label: "Install the extension" },
    { type: "p", text: "Every chord in a song has a number: where it sits in the key. Let It Be in C major goes C, G, Am and F, the 1st, 5th, 6th and 4th chords. Move it to G major and the names change to G, D, Em and C, but the numbers stay the same." },
    { type: "p", text: "Learn a song by its numbers and you'll start to hear the same few in lots of other songs, in any key." },
    { type: "p", text: "I wanted to see those numbers while I learn a song, right on the page I'm reading anyway. So I built this." },
    { type: "p", text: "It helps with soloing too. The panel names the scales that fit the song's chords, and one press opens a scale in the Scale explorer, so you can see where its notes sit on the neck and play over the song with them." },
    { type: "guide", slug: "chords-in-a-key", text: "New to chord numbers? This guide shows where they come from." },

    { type: "figure", src: "/images/learn/attunr-ug-reader-view.png", width: 2360, height: 1520,
      alt: "Let It Be in the extension's Reader view: big chord names with their numbers in C major above them, blurred lyric lines, and the Theory panel listing each chord with its number and notes",
      caption: "Let It Be in the extension's Reader view, with the Theory panel open. Each chord has its number in C major above it. I've blurred most of the lyrics." },

    { type: "h2", text: "What it adds" },
    { type: "list", items: [
      "**Theory**: the key, the capo and the tuning, each chord with its number and its notes, and the scales that fit every chord.",
      "**Scale explorer links**: press a scale in the Theory panel to open it in the [Scale explorer](/theory/scales), in the song's key, with its notes, its chords and its positions on the neck.",
      "**Chord numbers** next to each chord in the tab.",
      "**Reader view**: the song again in bigger text, with the numbers above the chords, Transpose and Text size. Point at a chord to see its chord box, its number in the key and what that number tells you. Press Play to hear it.",
      "**Autoscroll**, with a speed you set. In Reader view, press Space to start it with the Metronome, and again to stop both. Press + or − to change its speed.",
      "**Notes** in Reader view: one for the whole song, and one on any line you like, such as \"slow change here\". If Ultimate Guitar updates the tab later, Reader view tells you, so you can check each note is still on its line.",
    ] },
    { type: "p", text: "It runs only on Ultimate Guitar's tab pages. It asks for one permission, to keep your notes, and keeps nothing else but its own settings. Chrome keeps your notes, and if Chrome sync is on, it carries them to Chrome on your other computers. The extension itself sends nothing anywhere." },
    { type: "guide", slug: "intervals-and-solfege", text: "The panel numbers each note too, by where it sits in the key: in C major, the Am chord is 6, 1 and 3. Each number has [its own feeling](/learn/scale-degree-feelings), the same in any key. This guide names them all." },

    { type: "h2", text: "Install it" },
    { type: "p", text: "It isn't in the Chrome Web Store, so you add it by hand. It takes a minute, in Chrome or another Chromium browser such as Edge or Brave. Please read the disclaimer first." },
    { type: "notice", text: "**Disclaimer**: the extension is free, MIT licensed and provided \"as is\", without warranty. You install it at your own risk, and to the fullest extent the law allows, attunr isn't liable for any loss from using it. This doesn't remove your rights under the Australian Consumer Law. The code is plain JavaScript, open on [GitHub](https://github.com/attunr/music-theory-for-ultimate-guitar), so you can read it first. Only download it from the link below, which is the extension's GitHub release." },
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
