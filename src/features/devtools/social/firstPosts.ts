/**
 * attunr's first Instagram posts, all about the Ultimate Guitar extension (the repo music-theory-for-ultimate-guitar),
 * for /admin/content/posts. Each is a starting point to think the caption through, not a finished post: hooks to pick
 * from, the shots, a caption draft and the angles still open. Written with the skills in `.claude/skills/` here
 * (reels-script, hook-writer, caption-writer) and built on the Instagram reels in `socialResearch.ts` (IG_SEARCHES).
 * Theory facts come from `npm run theory` (fit Bm D A E: A major, ii IV I V).
 */

export interface Hook {
  /** the mechanism it uses (hook-writer) */
  kind: string;
  /** the text on screen in the first frame */
  onScreen: string;
  /** the first words spoken, when there is a voice */
  spoken?: string;
}

export interface Beat {
  time: string;
  shot: string;
  onScreen: string;
}

export interface FirstPost {
  n: number;
  title: string;
  /** the one thing the extension shows in it */
  feature: string;
  goal: string;
  length: string;
  /** Instagram search keyword: spoken, on screen and in the caption's first line */
  keyword: string;
  hooks: Hook[];
  /** the hook to start with, by its index in `hooks` */
  pick: number;
  why: string;
  beats: Beat[];
  /** who sends it to whom, and why (reels-script) */
  sends: string;
  /** a caption to start from */
  caption: string;
  /** what is still open about the caption */
  captionAngles: string[];
  cover: string;
  /** the reels in the research it builds on */
  buildsOn: { label: string; url: string }[];
}

const reel = (code: string) => `https://www.instagram.com/reel/${code}/`;

export const POSTS_NOTE =
  "Four Reels to open the account, one a week or two a week. Each is a screen recording of a real Ultimate Guitar chords page with the extension on, and works with the sound off. Pick a song you can show (the chords, not a recording). Before posting, check that the extension shows what the beats say on that song.";

export const POSTS_RULES: string[] = [
  "Say \"attunr\" with \"guitar\" on screen and in the caption's first line: \"attunr\" alone is found as \"attune\".",
  "Plain words, no exclamation marks, no \"game-changer\" or \"best app ever\": the screen does the selling (\"Best app ever created\": 10.6k; \"App name: Strum\": 25k).",
  "One CTA a post. The link goes by DM to whoever comments the word (Instagram captions can't hold a clickable link), or \"link in bio\".",
  "Don't put Ultimate Guitar's logo on a cover. Say \"on Ultimate Guitar\" in words: attunr isn't connected with them.",
  "3–5 hashtags, the last line: #guitartheory #learnguitar #guitarchords plus one for the post.",
];

export const FIRST_POSTS: FirstPost[] = [
  {
    n: 1,
    title: "\"What key is this song in?\"",
    feature: "Theory panel: the key and each chord's number",
    goal: "Comments (people answer the quiz), then follows",
    length: "12–18 s",
    keyword: "what key is this song in guitar",
    hooks: [
      { kind: "Question / quiz", onScreen: "Bm  D  A  E\nWhat key is this in?", spoken: "Bm, D, A, E. What key are we in?" },
      { kind: "Mistake", onScreen: "Most guitarists guess the wrong key for this one", spoken: "Most people guess D for this. It isn't." },
      { kind: "Curiosity", onScreen: "The tab never tells you the key. This does." },
    ],
    pick: 0,
    why: "\"What key do you think we're in?\" on the same four chords got 109k. A quiz asks for a comment, and the answer at the end makes people watch it again.",
    beats: [
      { time: "0–3 s", shot: "Close on the chords of the tab page, the extension's bar hidden", onScreen: "Bm D A E. What key is this in?" },
      { time: "3–6 s", shot: "Hold. A small timer counts 3, 2, 1", onScreen: "Guess before it shows" },
      { time: "6–10 s", shot: "Press the Theory button: the key and the numbers appear over the chords", onScreen: "A major. Bm is ii, D is IV, A is I, E is V" },
      { time: "10–14 s", shot: "Scroll the page: every chord has its number above it", onScreen: "attunr: a free guitar extension for Ultimate Guitar" },
    ],
    sends: "A guitarist sends it to the friend they jam with: \"I'd have said D.\"",
    caption: "What key is this song in? Bm, D, A, E. Guess before the end.\n\nThe tab page never says. attunr, a free Chrome extension for Ultimate Guitar, shows the key and each chord's number in it, on any chords page.\n\nComment KEY and I'll send you the link.\n\n#guitartheory #learnguitar #guitarchords #musictheory",
    captionAngles: [
      "Keep the answer out of the caption, so people comment their guess first?",
      "Comment-word DM (needs replying by hand or an auto-DM tool) or \"link in bio\"?",
      "Do you say who made it (\"I built…\") in this first post, or save that for post 4?",
    ],
    cover: "The four chords big in the middle third, \"What key?\" under them. No answer on the cover.",
    buildsOn: [
      { label: "@lapainmusic \"Bm → D → A → E. What key?\" 109k", url: reel("DU3eUkVkqIZ") },
      { label: "@realpianicam \"Guess the song from one chord\" 79k", url: reel("DbekXyBu-Qu") },
    ],
  },
  {
    n: 2,
    title: "Capo on 2: which key does it sound in?",
    feature: "Capo-aware key, and Transpose to no capo in Reader view",
    goal: "Saves and sends",
    length: "15–20 s",
    keyword: "guitar capo key",
    hooks: [
      { kind: "Question", onScreen: "Capo on 2, G shapes.\nWhat key are you really in?", spoken: "Capo on two, G shapes. What key are you actually playing in?" },
      { kind: "Relatable", onScreen: "When the singer says \"no capo, please\"", spoken: "The singer says no capo. Now what?" },
      { kind: "Specificity", onScreen: "One button: the same song, no capo" },
    ],
    pick: 0,
    why: "Capo reels are the biggest theory topic found (3.48M, 180k, 128k). The extension answers the question on the page, with the capo counted in.",
    beats: [
      { time: "0–3 s", shot: "A tab page that says Capo 2, the chords G D Em C", onScreen: "Capo on 2, G shapes. What key are you really in?" },
      { time: "3–7 s", shot: "Press the Theory button: the key shows with the capo counted in", onScreen: "It sounds in A major" },
      { time: "7–13 s", shot: "Press R for Reader view, then Transpose to no capo: the chords change to the ones that sound", onScreen: "No capo? One button: A E F♯m D" },
      { time: "13–18 s", shot: "Press Reset: back to the capo shapes", onScreen: "attunr for Ultimate Guitar. Free." },
    ],
    sends: "To a friend who plays with a singer, or a band chat before a rehearsal.",
    caption: "Capo on 2 with G shapes: what key are you really in?\n\nA major. attunr, a free guitar extension for Ultimate Guitar, counts the capo in when it shows the key. And when there's no capo to hand, Transpose to no capo moves the chords for you.\n\nSave this for the next time someone asks for the song without a capo.\n\n#guitarcapo #guitartheory #learnguitar #guitarchords",
    captionAngles: [
      "\"Save this\" or \"send this to your singer\": which one fits the goal better?",
      "Teach the rule in the caption (capo fret + shape = key), so it's worth saving without the extension?",
    ],
    cover: "A capo drawn over \"G → A?\" in the middle third.",
    buildsOn: [
      { label: "@caitlinguitar \"CAPO HACK\" 3.48M", url: reel("DCHbRi2OhBE") },
      { label: "@marinmusiccenter \"Homemade capo trick\" 180k", url: reel("DfUyX4OPNjN") },
      { label: "@anton.glushkin two-string capo 128k", url: reel("Dg3Ay8hzQlE") },
    ],
  },
  {
    n: 3,
    title: "Reading tabs from across the room",
    feature: "Reader view: big high-contrast text, autoscroll on Space, themes",
    goal: "Sends and follows",
    length: "10–15 s",
    keyword: "ultimate guitar tabs",
    hooks: [
      { kind: "Relatable", onScreen: "Me squinting at Ultimate Guitar from the music stand", spoken: undefined },
      { kind: "Transformation", onScreen: "The same tab. Press R." },
      { kind: "Contrast", onScreen: "Ads, pop-ups, tiny chords → this" },
    ],
    pick: 1,
    why: "The before and after is the whole reel, and it reads with the sound off. \"Guitarists today don't realize how easy they have it now\" (25k) is the same idea for an app.",
    beats: [
      { time: "0–2 s", shot: "Phone filming the laptop from a guitarist's chair: the normal tab page, small", onScreen: "The same tab. Press R." },
      { time: "2–5 s", shot: "Press R: Reader view opens, big chords, plain page", onScreen: "Reader view" },
      { time: "5–9 s", shot: "Press Space: autoscroll starts; the guitarist plays along with both hands", onScreen: "Space: it scrolls for you" },
      { time: "9–13 s", shot: "Switch themes fast: Light, Dark, Metal, Jazz", onScreen: "attunr for Ultimate Guitar. Free." },
    ],
    sends: "To the friend who props their laptop on the amp: \"you need this.\"",
    caption: "Ultimate Guitar tabs, readable from the music stand.\n\nPress R on any chords page and attunr opens it in Reader view: big chords, no clutter, autoscroll on Space. A free Chrome extension.\n\nComment READ for the link.\n\n#guitartabs #ultimateguitar #learnguitar #guitarpractice",
    captionAngles: [
      "Funny (the squint) or useful (the keys to press)? The hooks lean one way, the caption the other.",
      "Is #ultimateguitar fine as a hashtag, or keep their name to the words?",
    ],
    cover: "Split: the small tab left, Reader view right, one word: \"R\".",
    buildsOn: [
      { label: "@alwyncruz \"App name: Strum\" 25k", url: reel("DYosUpgxoz0") },
      { label: "@wavealign.app free Chrome extension, 2,189 comments", url: reel("DYMtDloMH8s") },
    ],
  },
  {
    n: 4,
    title: "Why every song is 1 5 6 4",
    feature: "Chord numbers over the chords, and the out-of-key note in rose",
    goal: "Saves, then comments",
    length: "20–30 s",
    keyword: "nashville number system guitar",
    hooks: [
      { kind: "Contrarian", onScreen: "Stop learning songs by chord names", spoken: "Stop learning songs by their chord names." },
      { kind: "Curiosity", onScreen: "Three songs. The same four numbers." },
      { kind: "Identity", onScreen: "How session players read a song in any key" },
    ],
    pick: 1,
    why: "The Nashville numbers are a proven topic (192k, 24k with 1,133 comments, 22k), and the extension writes them over every tab. Three tabs in a row make the point with no talking.",
    beats: [
      { time: "0–3 s", shot: "Three tab pages cut fast, each with numbers over the chords", onScreen: "Three songs. The same four numbers." },
      { time: "3–10 s", shot: "Close on the numbers of each: I V vi IV", onScreen: "Different chords, same numbers" },
      { time: "10–18 s", shot: "One song in another key: the chord names change, the numbers don't", onScreen: "Change the key: the numbers stay" },
      { time: "18–25 s", shot: "A chord outside the key, its number in rose; point at it for the tooltip", onScreen: "And this one isn't in the key. That's the interesting bit." },
    ],
    sends: "A guitarist sends it to someone learning: \"this is how I think of songs.\"",
    caption: "Three songs, the same four numbers: I V vi IV.\n\nWhen you know a song by its numbers, you can play it in any key. attunr, a free Chrome extension for Ultimate Guitar, writes each chord's number above it, on every chords page.\n\nComment NUMBERS and I'll send it to you.\n\n#guitartheory #nashvillenumbersystem #learnguitar #guitarchords",
    captionAngles: [
      "Name the three songs in the caption (searchable) or leave it as \"guess them\" (comments)?",
      "This is the one to tell why you built it: \"I wanted the numbers on the page I already use.\"",
    ],
    cover: "\"I V vi IV\" big, \"3 songs\" under it.",
    buildsOn: [
      { label: "@pianick_ number system 192k", url: reel("DVQ_86_liMr") },
      { label: "@caitlinguitar Nashville numbers, 1,133 comments", url: reel("DeE8dZTRHrX") },
      { label: "@martyschwartz \"Change keys instantly\" 22k", url: reel("DTqrc0bFfgR") },
    ],
  },
];
