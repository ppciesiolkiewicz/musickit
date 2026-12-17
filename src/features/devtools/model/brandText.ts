/**
 * The words for attunr's social profiles, as /admin/content/brand lists them to copy. They say what the landing page says
 * (src/components/landing/home/AutoplanHome.tsx) and what the link preview says (src/app/layout.tsx): change them with it.
 * Grouped as the page shows them: by platform (`title`, the same as the pictures' group), then `section`.
 * `limit` is the platform's own limit in characters, where the field has one; a test keeps each text inside it.
 */
export interface BrandText {
  /** the part of the platform it belongs to, as its pictures (`brandPictures.ts`) name it */
  section: string;
  label: string;
  text: string;
  limit?: number;
  note?: string;
}

export interface BrandTextGroup {
  title: string;
  texts: BrandText[];
}

const SITE = "https://attunr.app";
const NAME = "attunr · guitar and voice practice";
const HASHTAGS = "#guitarpractice #guitartheory #learnguitar #guitarscales #cagedsystem #pentatonic #singingpractice #eartraining";
/** Instagram takes five hashtags on a post. */
const HASHTAGS_5 = "#guitarpractice #guitartheory #learnguitar #guitarscales #singingpractice";

export const BRAND_TEXT: BrandTextGroup[] = [
  {
    title: "Instagram",
    texts: [
      { section: "Profile", label: "Name", text: NAME, note: "Instagram search reads the name as well as the username, so it says what attunr is for." },
      {
        section: "Profile",
        label: "Bio",
        text: "A daily practice plan for guitar and voice.\nScales in every key, chord shapes, CAGED, a tuner and a looper.\nTry today's plan ↓",
        limit: 150,
      },
      { section: "Profile", label: "Link", text: SITE },
      {
        section: "Posts",
        label: "First post",
        text: "Answer a few questions, and attunr puts your practice together for the day: what to work on, and for how long, starting where you are. The scales, chords and exercises are on one page, and when you change the key, the whole page follows.\n\nThe link is in the bio.\n\n" + HASHTAGS_5,
        limit: 2200,
        note: "For post.png, or pinned above the Reels.",
      },
      { section: "Posts", label: "Hashtags", text: HASHTAGS_5, note: "Instagram takes five on a post. Swap one for a word from the video when it fits better." },
    ],
  },
  {
    title: "TikTok",
    texts: [
      { section: "Profile", label: "Name", text: "attunr", limit: 24, note: "The bio says what attunr is, so the name stays short." },
      { section: "Profile", label: "Bio", text: "A daily practice plan for guitar and voice. Try it at attunr.app", limit: 80 },
      { section: "Profile", label: "Link", text: SITE, note: "TikTok shows a link in the bio only on some accounts. Without one, put it in a pinned video." },
      { section: "Videos", label: "Hashtags", text: HASHTAGS },
    ],
  },
  {
    title: "YouTube",
    texts: [
      { section: "Channel", label: "Channel name", text: NAME },
      {
        section: "Channel",
        label: "Description",
        text: [
          "attunr is a practice app for guitar and voice. Answer a few questions, and it puts your practice together for the day: what to work on, and for how long, starting where you are.",
          "The videos here show how each tool works: scales and modes in every key, chord shapes, CAGED, the tuner, the looper, and the staff that draws your voice from the microphone.",
          "Teachers can give each student a week of practice and keep their lesson notes in one place.",
          "Try it at " + SITE,
          "I'm Pio, and I build attunr. I was stuck, so I built the practice app I needed.",
        ].join("\n\n"),
        limit: 1000,
      },
      { section: "Channel", label: "Link", text: SITE },
    ],
  },
];

/** A text's length as the platforms count it: by character, so ↓ and · are one each. */
export const textLength = (text: string): number => [...text].length;
