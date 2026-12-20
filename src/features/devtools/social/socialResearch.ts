/**
 * What goes viral on TikTok, Instagram and YouTube in guitar and voice practice, and how the learning apps fare there, for
 * /admin/content/social. Read by hand from ScrapeCreators (Firecrawl Alexandria): TikTok search and profile videos,
 * Instagram reels, YouTube search. No tool fills it. Change it here when the platforms are read again.
 */

export const SOCIAL_CHECKED = "2026-12-20";

/** A headline figure at the top of the page. */
export interface SocialStat {
  value: string;
  label: string;
}

export const SOCIAL_STATS: SocialStat[] = [
  { value: "0", label: "attunr accounts found on TikTok, Instagram or YouTube" },
  { value: "794", label: "median TikTok plays at Yousician (33.6k followers)" },
  { value: "1.86M", label: "plays on a 1.3k-follower video: \"The app is called Strum btw\"" },
];

export const OPPORTUNITY =
  "Followers barely matter in this niche; the screen does the selling. A 1,289-follower account got 1.86M plays filming the Strum app. Whammy's own account (15k followers) has a median of 9.9k plays and hit 1.44M with a song tutorial made in the app. attunr's most visual parts (the neck that shows the notes, the staff that draws your voice from the microphone) are that kind of footage, and nobody is filming a voice drawn on a staff yet.";

export const THREAT =
  "Brand posts flop. Yousician has 33.6k TikTok followers and a median of 794 plays; its Instagram median is 1.6k. Creator-teachers with 200k to 24M followers (play.guitar.easy, Brandon D'Eon, Singeo, Cheryl Porter) own daily-exercise content and now sell their own apps and programs. attunr can't outspend them and shouldn't post ads dressed as content.";

/** attunr's own presence on a platform. */
export interface OwnChannel {
  platform: string;
  found: string;
  note: string;
}

export const OWN_CHANNELS: OwnChannel[] = [
  { platform: "TikTok", found: "No account, no mentions", note: "Search for \"attunr\" returns \"attuned\" and \"atr tuning\" accounts. Put the name on screen and use one handle everywhere." },
  { platform: "Instagram", found: "@attunr has no reels", note: "The handle may be free or unused." },
  { platform: "YouTube", found: "No channel", note: "Search returns ATTUNE knee-implant videos and an \"Attune Music\" channel (1,150 subscribers). Pair the name with \"guitar\" or \"practice\" in titles." },
  { platform: "attunr.app", found: "Live", note: "Mic exercises with no account, three interactive guides and a 1:31 tour: ready-made social material. No social links on the home page yet." },
];

/** One video in a viral table. */
export interface ViralVideo {
  who: string;
  url: string;
  hook: string;
  views: number;
  likes?: number;
  saves?: number;
  /** YouTube: the video's length */
  length?: string;
}

/** A table of the top videos from one set of searches. */
export interface ViralGroup {
  title: string;
  source: string;
  videos: ViralVideo[];
  note?: string;
}

export const VIRAL_GROUPS: ViralGroup[] = [
  {
    title: "TikTok: guitar practice and theory",
    source: "Searches \"guitar practice routine\", \"guitar fretboard notes\", \"music theory guitar\", \"what to practice on guitar\", \"guitar practice app\", last 6 months",
    videos: [
      { who: "@umidgiutarsinger", url: "https://www.tiktok.com/@umidgiutarsinger/video/7693050097571056928", hook: "\"How to play Rasgueado exercise\": one technique, close up", views: 16_794_322, likes: 775_837, saves: 59_883 },
      { who: "@nhaccuatoha33", url: "https://www.tiktok.com/@nhaccuatoha33/video/7684961052295056648", hook: "\"Chords tutorial for beginners: Em chord\"", views: 6_286_767, likes: 365_630, saves: 107_906 },
      { who: "@play.guitar.easy", url: "https://www.tiktok.com/@play.guitar.easy/video/7666487005160754453", hook: "\"Simple progression for your practice. Save this\"", views: 2_231_258, likes: 110_832, saves: 65_739 },
      { who: "@guitarbysierra (1.3k followers)", url: "https://www.tiktok.com/@guitarbysierra/video/7697736871358532885", hook: "A song played along to an app on screen: \"The app is called strum btw\"", views: 1_861_554, likes: 113_334, saves: 24_743 },
      { who: "@gitaris.virtual", url: "https://www.tiktok.com/@gitaris.virtual/video/7689256621939166485", hook: "\"Blues guitar practice, key of E\"", views: 1_496_032, likes: 113_208, saves: 57_622 },
      { who: "@whammy.app (15k followers)", url: "https://www.tiktok.com/@whammy.app/video/7719558445296258334", hook: "A song tutorial made in its own app (tabs turned into video)", views: 1_441_019, likes: 136_819, saves: 43_016 },
      { who: "@ultravioletchorus", url: "https://www.tiktok.com/@ultravioletchorus/video/7701573739523099934", hook: "\"Gm9. Follow for daily chord progressions\"", views: 1_224_189, likes: 113_706, saves: 46_622 },
      { who: "@nyctoguitars", url: "https://www.tiktok.com/@nyctoguitars/video/7659175139086568717", hook: "\"Day 17 of trying to improve my technique\": a progress diary", views: 1_054_525, likes: 150_942, saves: 16_539 },
      { who: "@chordsthatmove", url: "https://www.tiktok.com/@chordsthatmove/video/7718889491095751958", hook: "\"Guess the song. Got it within 3 chords? Be honest\"", views: 700_521, likes: 48_928, saves: 12_144 },
      { who: "@brandondeonguitar", url: "https://www.tiktok.com/@brandondeonguitar/video/7678765424678325525", hook: "\"Every guitar technique you should learn (in order)\"", views: 683_347, likes: 75_923, saves: 38_738 },
      { who: "@brandondeonguitar", url: "https://www.tiktok.com/@brandondeonguitar/video/7692840832721849620", hook: "\"What guitar scales to learn in order\"", views: 547_538, likes: 45_520, saves: 31_117 },
      { who: "@guitaryourway", url: "https://www.tiktok.com/@guitaryourway/video/7708905115440172301", hook: "\"Save this video to learn your fretboard the easiest way possible\"", views: 476_421, likes: 39_984, saves: 34_491 },
    ],
  },
  {
    title: "TikTok: singing and voice",
    source: "Search \"singing exercise pitch\", last 6 months",
    videos: [
      { who: "@jodielangel", url: "https://www.tiktok.com/@jodielangel/video/7690229797342973197", hook: "\"Ranking the top transformations\": students before and after", views: 30_958_812, likes: 3_410_854, saves: 234_653 },
      { who: "@cherylporterdiva", url: "https://www.tiktok.com/@cherylporterdiva/video/7705067957587627295", hook: "\"Which level did YOU make it to?\": a range challenge", views: 30_619_259, likes: 1_538_402, saves: 209_283 },
      { who: "@cherylporterdiva", url: "https://www.tiktok.com/@cherylporterdiva/video/7709282939086884126", hook: "\"Do THIS, singers!\": one exercise to copy", views: 7_429_964, likes: 715_483, saves: 395_152 },
      { who: "@singeoofficial", url: "https://www.tiktok.com/@singeoofficial/video/7670220671200365832", hook: "\"This 7-minute vocal warm-up will improve your tone\"", views: 2_153_941, likes: 210_810, saves: 75_701 },
      { who: "@cherylporterdiva", url: "https://www.tiktok.com/@cherylporterdiva/video/7717868948506561823", hook: "\"Your TURN, singers!\": sing along", views: 2_087_315, likes: 159_749, saves: 40_667 },
      { who: "@ianopera", url: "https://www.tiktok.com/@ianopera/video/7657681776382430471", hook: "\"Day 1/31: You aren't going to need a singing teacher\"", views: 1_312_740, likes: 169_039, saves: 93_286 },
      { who: "@izaiyawilson", url: "https://www.tiktok.com/@izaiyawilson/video/7665051089678404882", hook: "\"Don't give up, just dedicate 10–15 mins a day\"", views: 1_235_127, likes: 116_400, saves: 66_855 },
    ],
  },
  {
    title: "TikTok: ear training",
    source: "Search \"ear training\", last 6 months",
    note: "The \"Ears Training\" videos with My Little Pony remixes (2.6M, 1.3M) are a meme trend, not ear training, and are left out.",
    videos: [
      { who: "@somenewjack", url: "https://www.tiktok.com/@somenewjack/video/7655477211138428173", hook: "The harmony of a pop hit taken apart (Zedd, \"Clarity\")", views: 5_461_472, likes: 846_463 },
      { who: "@eartraining.games", url: "https://www.tiktok.com/@eartraining.games/video/7694820168584678686", hook: "\"Oboe edition! Comment if you got both answers right\": a quiz", views: 2_367_559, likes: 115_100 },
      { who: "@eartraining.games", url: "https://www.tiktok.com/@eartraining.games/video/7698868927446813982", hook: "\"Violin audition: did you catch the out-of-tune players?\"", views: 1_199_804, likes: 72_537 },
      { who: "@eartraining.games", url: "https://www.tiktok.com/@eartraining.games/video/7717725044461309215", hook: "\"Who's messing up the musical telephone? Comment your score out of 3\"", views: 1_162_048, likes: 76_621 },
    ],
  },
  {
    title: "YouTube: practice, theory and voice",
    source: "YouTube search this year, by popularity; Shorts from \"guitar practice\"",
    videos: [
      { who: "Short", url: "https://www.youtube.com/watch?v=FOV_qIIblNE", hook: "Beginner Guitar Series 2025, Part 1", views: 17_980_565, length: "Short" },
      { who: "Short", url: "https://www.youtube.com/watch?v=HTYxcprIJFQ", hook: "The Most INFAMOUS Guitar Exercise", views: 7_738_948, length: "Short" },
      { who: "Short", url: "https://www.youtube.com/watch?v=Oihj1LENZFA", hook: "This Exercise Will Change Your Life", views: 2_225_804, length: "Short" },
      { who: "Daniel Seriff", url: "https://www.youtube.com/watch?v=J-vMFMHwpkQ", hook: "How to improve your speed SO FAST it feels ILLEGAL", views: 1_545_579, length: "7:28" },
      { who: "BERNTH", url: "https://www.youtube.com/watch?v=HRsnxsnEoms", hook: "It took me 20+ years to realize what I'll teach you in 8 minutes", views: 1_280_684, length: "8:43" },
      { who: "Ricky Comiskey", url: "https://www.youtube.com/watch?v=8QRJWvrH4tQ", hook: "This Stupid Trick Helped Me Play Everywhere On The Guitar!", views: 1_028_993, length: "23:12" },
      { who: "Singeo", url: "https://www.youtube.com/watch?v=3JWa484631w", hook: "Improve Your Vocal Tone", views: 779_059, length: "7:40" },
      { who: "Jaco Explains", url: "https://www.youtube.com/watch?v=ls3bgAn8ya0", hook: "Every Singing Voice Type Explained", views: 709_488, length: "12:02" },
      { who: "Daniel Seriff", url: "https://www.youtube.com/watch?v=pPeXYm89PLA", hook: "Give Me 11 Minutes and You'll Never Feel Lost On The Fretboard Again", views: 660_445, length: "11:46" },
      { who: "No Theory Club", url: "https://www.youtube.com/watch?v=CA2defCR64k", hook: "Give me 11 minutes, you'll never quit guitar again", views: 522_465, length: "11:36" },
      { who: "Daniel Seriff", url: "https://www.youtube.com/watch?v=FZB0Ia7ftRo", hook: "Practice Triads EVERY DAY Like THIS to SKYROCKET Your Playing", views: 379_635, length: "10:26" },
    ],
  },
];

/** What the breakouts share. */
export interface Pattern {
  title: string;
  body: string;
}

export const PATTERNS: Pattern[] = [
  { title: "The screen is the demo", body: "\"The app is called Strum btw\" (1.86M, 1.3k-follower account) and Whammy's in-app tutorials (1.44M, 701k, 391k) show the app doing its job with no pitch. People comment to ask which app it is. attunr's neck and voice-drawing staff fit this." },
  { title: "\"Save this\": one exercise a video", body: "The most-saved posts give one thing to practise today: a progression, a chord, a warm-up (Cheryl Porter \"Do THIS\": 395k saves; play.guitar.easy: 66k). That is attunr's day plan as a post." },
  { title: "Play along, sing along: \"Your turn\"", body: "Range challenges (\"Which level did you make it to?\", 30.6M) and quizzes (\"Comment your score out of 3\", 1.2M; \"Got it within 3 chords?\", 701k) make the viewer take part. Comments and rewatches carry reach." },
  { title: "Day N diaries", body: "\"Day 17 of trying to improve my technique\" (1.05M), \"Day 1/31\" (1.31M), \"day 1 of learning this song\" (2.1M). Viewers follow to see day 30. attunr has a day streak." },
  { title: "\"In order\" roadmaps", body: "\"Every guitar technique you should learn (in order)\" (683k, 39k saves), \"What scales to learn in order\" (548k). Beginners want to be told what comes next: attunr's \"know what to practice, every day\"." },
  { title: "Before and after", body: "\"Ranking the top transformations\" (31.0M) is the top singing video found. Proof that practice works travels further than the practice." },
];

export const PATTERNS_NOTE =
  "Also seen: YouTube titles promise a time and a result (\"Give me 11 minutes…\", \"20+ years… in 8 minutes\"), which fits attunr's ten minutes a day. Shorts reach millions with one \"infamous\" or \"illegal\" finger drill.";

/** A learning app or creator-teacher, as read from its accounts. */
export interface Competitor {
  name: string;
  kind: string;
  tiktokFollowers: string;
  /** median plays of the last 10 TikTok videos (Instagram: last 12 reels, marked IG) */
  median: string;
  engine: string;
  best: string;
}

export const COMPETITORS: Competitor[] = [
  { name: "Yousician", kind: "App", tiktokFollowers: "33,651", median: "794", engine: "Sale countdowns, gift cards, weekly challenges with leaderboards. Instagram (median 1.6k): office tours, a Paul McCartney partnership (78k)", best: "884" },
  { name: "Whammy", kind: "App (tabs to video)", tiktokFollowers: "15,332", median: "9,900", engine: "Song tutorials made in the app; a paid creator account with a discount code", best: "1,441,051" },
  { name: "Strum", kind: "App", tiktokFollowers: "—", median: "—", engine: "No brand account found; spread by players filming the app", best: "1,861,554" },
  { name: "Simply Guitar", kind: "App", tiktokFollowers: "12,024", median: "16,755", engine: "No posts since Dec 2021; now paid creators (\"20% off… link in bio\")", best: "—" },
  { name: "Fender Play", kind: "App", tiktokFollowers: "@fender 3.9M", median: "—", engine: "Paid creator ads (35.3M and 14.9M, 2021–22); lessons on the main Fender account", best: "—" },
  { name: "Singeo (Musora)", kind: "Voice lessons", tiktokFollowers: "229,213", median: "20,339", engine: "Daily warm-ups, stage-fright tips, celebrity coaches", best: "1,915,457" },
  { name: "Cheryl Porter", kind: "Creator, now an app", tiktokFollowers: "24.3M", median: "—", engine: "Exercise challenges; launched the Sing On The Go app in Nov 2026 (167k on the launch post)", best: "30.6M" },
  { name: "play.guitar.easy", kind: "Creator", tiktokFollowers: "210,060", median: "36,278", engine: "One easy progression a day, \"Save this\"", best: "74,735" },
  { name: "Brandon D'Eon", kind: "Creator, sells a program", tiktokFollowers: "229,852", median: "36,850", engine: "Roadmaps, gear comparisons; sells 52 Week Guitar Player (100 students)", best: "252,136" },
  { name: "JustinGuitar", kind: "Creator, now an app", tiktokFollowers: "not on TikTok", median: "IG 18,156", engine: "Instagram reels: rehearsal humour, \"someone hands you a guitar\"", best: "IG 66,207" },
  { name: "attunr", kind: "App", tiktokFollowers: "0", median: "—", engine: "None yet", best: "—" },
];

export const COMPETITORS_READ =
  "App brands that post brand content get almost no reach, whatever their size. Apps that grow on TikTok do so because the app is the content (Whammy, Strum) or because creators sell them. Creator-teachers move the other way, from content to their own products. attunr's founder can do both: a person who teaches, with a tool you can see on screen.";

/** A format, who has it, and whether attunr can take it. */
export interface Gap {
  theme: string;
  others: string;
  attunr: string;
  verdict: string;
}

export const GAPS: Gap[] = [
  { theme: "A voice drawn on a staff as you sing", others: "Not in any viral result", attunr: "Core feature, no account needed", verdict: "Open, and the biggest prize" },
  { theme: "A daily \"today's exercise\" series", others: "Creators, not apps", attunr: "The app makes one every day", verdict: "Open for an app" },
  { theme: "Guitar and voice in one place", others: "Apps split instruments; singing apps don't teach guitar", attunr: "Both", verdict: "Own it" },
  { theme: "Ear-training quizzes", others: "eartraining.games (1–2.4M a quiz)", attunr: "Ear training, the scale-degree feelings guide", verdict: "Open" },
  { theme: "\"What to learn, in order\"", others: "Brandon D'Eon, YouTube teachers", attunr: "The day plan answers it", verdict: "Make it a post" },
  { theme: "Day N progress diary", others: "Learners, not brands", attunr: "Day streak", verdict: "Open: the founder's own diary" },
  { theme: "Creator deals and discount codes", others: "Simply, Fender, Whammy", attunr: "None", verdict: "Later, once a format works" },
];

export const THREATS: string[] = [
  "Creator-teachers with 200k to 24M followers ship their own apps and programs. Daily-exercise content alone won't stand out; the tool on screen has to.",
  "\"attunr\" collides in search with \"attune\" (knee implants, music channels). Every post needs the name on screen and in the caption, with \"guitar\" or \"singing\".",
  "Many top tutorials use copyrighted songs. attunr's drills are original, which is safer but less searchable.",
];

/** A video idea and the outliers it builds on. */
export interface ContentIdea {
  title: string;
  what: string;
  buildsOn: string;
}

export const CONTENT_IDEAS: ContentIdea[] = [
  { title: "\"The app draws my voice\": pitch-match challenge", what: "Screen-record the staff drawing the founder's voice on a note, then \"Your turn: can you land it?\" 15–30 s.", buildsOn: "Cheryl Porter \"Which level did you make it to?\" (30.6M), \"Your TURN singers\" (2.1M), the Strum screen demo (1.86M)" },
  { title: "\"Today's attunr plan\", every day", what: "One exercise from the day's plan on the neck, \"Save this\". Same format, numbered.", buildsOn: "play.guitar.easy (2.2M, median 36k), ultravioletchorus \"daily chord progressions\" (1.2M)" },
  { title: "The founder's \"Day 1 of 30\"", what: "Pio practising with attunr for 30 days, guitar and voice, with the before and after on day 30.", buildsOn: "nyctoguitars Day 17 (1.05M), ianopera Day 1/31 (1.31M), jodielangel transformations (31.0M)" },
  { title: "Ear-training quiz", what: "\"Which scale degree is this? Comment your score out of 3.\" From the scale-degree feelings guide.", buildsOn: "eartraining.games (2.4M, 1.2M, 1.2M), chordsthatmove \"Guess the song\" (701k)" },
  { title: "\"What to practise, in order\"", what: "A 60 s roadmap for month 1, month 2… on the neck; the long cut on YouTube as \"Give me 10 minutes a day…\".", buildsOn: "Brandon D'Eon (683k, 548k), Daniel Seriff and No Theory Club \"Give me 11 minutes\" (660k, 522k)" },
  { title: "\"I was stuck, so I built this\"", what: "The home page's founder story in 45 s, ending on the screen. One pinned post a platform.", buildsOn: "BERNTH \"It took me 20+ years…\" (1.28M); creator-teachers sell programs in their own voice" },
];

export const QUICK_WINS: string[] = [
  "Claim @attunr on TikTok, Instagram and YouTube and link them from attunr.app.",
  "Cut the 1:31 tour into three 20-second clips: the questions, the plan, the voice on the staff.",
  "Put \"attunr\" with \"guitar\" or \"singing\" on screen and in the first line of every caption.",
  "Open each clip on the payoff (the voice line landing on the note, the neck lighting up), then explain. The top clips show the result in the first 2 seconds.",
];

export const WEBSITE_NOTES: string[] = [
  "Hero: a short loop of the staff drawing a voice. It is the most distinctive thing attunr does, and the home page opens with text.",
  "Move \"Sing an exercise right here\" higher: the no-account mic exercise is the same moment that works on TikTok. Link it from every bio.",
  "Add the social links to the header or footer once the accounts exist.",
  "Give each guide (pitch matching, warm-ups, scale-degree feelings) its own preview picture, so a link from a bio looks right.",
];

export const CAVEATS: string[] = [
  "Public view, like, share and save counts on the day read. No watch time, retention or traffic sources.",
  "TikTok search ranks by relevance and likes, not a full crawl: the tables are the top results of each search.",
  "Some large results are paid (Fender Play's 2021–22 creator ads, BandLab, Positive Grid); others may not be flagged.",
  "No brand TikTok was found for Fender Play, Simply Guitar or Vocal Image under the handles tried; their figures come from search.",
  "Medians are each account's last 10 videos (Instagram: last 12 reels), a small sample.",
];
