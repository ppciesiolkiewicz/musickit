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

/* ---------- Instagram: competitors and reels (read 2026-12-21) ---------- */

export const IG_CHECKED = "2026-12-21";

/** An Instagram account and its last 12 reels (collab reels it appears in count too). */
export interface IgAccount {
  handle: string;
  kind: string;
  /** median plays of the last 12 reels */
  median: number;
  best: { plays: number; url: string; what: string };
  engine: string;
}

const reel = (code: string) => `https://www.instagram.com/reel/${code}/`;

export const IG_ACCOUNTS: IgAccount[] = [
  { handle: "caitlinguitar", kind: "Creator-teacher (theory)", median: 25_991, best: { plays: 3_478_981, url: reel("DCHbRi2OhBE"), what: "\"CAPO HACK! There are always 5 capo locations for any key\" (2024)" }, engine: "One theory idea on the fretboard: keys, capo, CAGED, the Nashville numbers. Barre chords reel: 528k, Dec 2026. Asks for a comment word and DMs a PDF, so comments run high (1,438 on a 58k reel)." },
  { handle: "play.guitar.easy", kind: "Creator", median: 34_522, best: { plays: 110_124, url: reel("DhCOO7sMRMr"), what: "\"Easy beautiful song you have to try. Save this\"" }, engine: "One easy progression, posted daily, every caption ends \"Save this\"." },
  { handle: "justinguitar", kind: "Creator, now an app", median: 17_775, best: { plays: 67_729, url: reel("DhA5wBpwLTl"), what: "\"Headphones on for this one\"" }, engine: "Rehearsal humour and questions: \"Someone hands you a guitar. What song do you play?\" No app demos." },
  { handle: "ultimateguitar", kind: "The tab site", median: 14_563, best: { plays: 46_697, url: reel("DY2K__Xq6zp"), what: "A Nirvana songbook ad" }, engine: "\"Riff of the week\" with @monday_guitar (19–26k each), gear spotlights, product ads. Never shows its own tab page." },
  { handle: "pickupmusic", kind: "Lessons platform", median: 51_838, best: { plays: 421_029, url: reel("DevLPMCAHl8"), what: "\"They swung it\": a band plays Crazy Train as jazz" }, engine: "Band humour and this-or-that clips across sister accounts. Lessons are not what travels." },
  { handle: "fenderplay", kind: "App", median: 4_227, best: { plays: 5_867, url: reel("DWmapHrAVrM"), what: "\"Introducing Fender Play: Kazoo\" (April fool)" }, engine: "Mostly partners' reels: school programmes, a G-D-C challenge." },
  { handle: "blakeforcreation", kind: "Creator selling an app", median: 3_654, best: { plays: 49_574, url: reel("Dg04AW9MkH0"), what: "\"Frosty the Snowman is a seriously f*cked up tune\": the chords explained" }, engine: "App demos (\"This app lets you SEE harmony across the fretboard\", 10.6k) do worse than his song-theory takes." },
  { handle: "yousician", kind: "App", median: 1_622, best: { plays: 78_109, url: reel("DRKhtuSCPDa"), what: "Paul McCartney partnership (Nov 2025)" }, engine: "Office tours, Wrapped, song voting. Brand posts, low reach." },
];

export const IG_NOT_FOUND =
  "No Instagram reels found for Songsterr, Chordify or Whammy under the handles tried; Guitar Tricks has not posted a reel since 2014.";

/** Top reels for one Instagram search. Views are the count on the indexed page, not plays. */
export const IG_SEARCHES: ViralGroup[] = [
  {
    title: "Instagram: keys, capo and chord numbers (the extension's ground)",
    source: "Instagram reel searches \"what key is this song in guitar\", \"guitar capo transpose\", \"nashville number system guitar\", \"guitar chord progression theory\", last 12 months",
    videos: [
      { who: "@forgetbrennan", url: reel("DagSB8GTM0B"), hook: "\"A theory hack every guitarist should know.\"", views: 361_637, likes: 40_347 },
      { who: "@pianick_", url: reel("DVQ_86_liMr"), hook: "\"Number System definitely has its perks\": a band calls 2-5-1", views: 192_309, likes: 22_036 },
      { who: "@marinmusiccenter", url: reel("DfUyX4OPNjN"), hook: "\"Homemade capo trick\"", views: 179_832, likes: 18_987 },
      { who: "@anton.glushkin", url: reel("Dg3Ay8hzQlE"), hook: "A capo across two strings: the open ones ring while the chords move", views: 128_497, likes: 8_655 },
      { who: "@lapainmusic", url: reel("DU3eUkVkqIZ"), hook: "\"Bm → D → A → E. What key do you think we're in?\"", views: 109_310, likes: 6_780 },
      { who: "@realpianicam", url: reel("DbekXyBu-Qu"), hook: "\"Guess the song from ONE chord\"", views: 78_585, likes: 2_328 },
      { who: "@caitlinguitar", url: reel("Db8cNs_Oj5G"), hook: "\"The ultimate hack to find capo locations\" (977 comments)", views: 37_013, likes: 1_930 },
      { who: "@caitlinguitar", url: reel("DeE8dZTRHrX"), hook: "\"The most important thing a guitar player can learn: the Nashville Number System\" (1,133 comments)", views: 23_538, likes: 1_923 },
      { who: "@martyschwartz", url: reel("DTqrc0bFfgR"), hook: "\"Change keys instantly with this EASY theory trick\" (the Nashville numbers)", views: 22_402, likes: 1_690 },
    ],
  },
  {
    title: "Instagram: tabs, apps and extensions",
    source: "Instagram reel searches \"ultimate guitar tabs\", \"guitar app\", \"guitar chrome extension\", last 12 months",
    note: "Left out: a smart-guitar gadget ad (1.14M) that isn't an app or a lesson.",
    videos: [
      { who: "@bennewportguitar", url: reel("De6_ccMk3Zm"), hook: "\"How to play Riptide (Day 11/30). Capo 1st fret… Comment RIPTIDE for the chords\" (764 comments)", views: 300_155, likes: 33_259 },
      { who: "@cagablan", url: reel("DecgGHav4kR"), hook: "Guitar tabs for The Great Pumpkin Waltz, on screen", views: 166_735, likes: 16_219 },
      { who: "@wavealign.app", url: reel("DYMtDloMH8s"), hook: "\"There's a gaping hole in your Bandcamp workflow, and a free Chrome extension fills it\" (2,189 comments)", views: 43_141, likes: 2_278 },
      { who: "@alwyncruz", url: reel("DYosUpgxoz0"), hook: "\"Guitarists today don't realize how easy they have it now. App name: Strum\"", views: 25_225, likes: 810 },
      { who: "@hydenshredz", url: reel("DhFYZkzgKft"), hook: "\"COMMENT 'APP'\": a practice app, sent by DM", views: 21_149, likes: 2_236 },
      { who: "@guitarcatmatt", url: reel("Dgx888RtROL"), hook: "Comfortably Numb solo, \"practice this in the @strumforge app\"", views: 15_346, likes: 816 },
      { who: "@blakeforcreation", url: reel("DTDbl49kfjR"), hook: "\"This is the best guitar education app ever created\"", views: 10_577, likes: 901 },
    ],
  },
];

export const IG_PATTERNS: Pattern[] = [
  { title: "Comment a word, get it by DM", body: "The extension reel with the most comments is a free Chrome extension for Bandcamp: 2,189 comments on 43k views. \"Comment RIPTIDE\" (764), caitlinguitar's PDFs (977, 1,133), \"COMMENT APP\". On Instagram a link in the caption can't be clicked, so the DM is the link, and each comment pushes the reel." },
  { title: "Keys, capo and numbers are proven topics", body: "Capo hacks (3.48M, 180k, 128k), \"What key are we in?\" (109k), the Nashville numbers (192k, 24k). These are the three things the extension shows on every tab page." },
  { title: "\"What key?\" is a quiz people answer", body: "\"Bm → D → A → E. What key do you think we're in?\" (109k) and \"Guess the song from one chord\" (79k) ask for an answer in the comments. The extension gives the answer on screen at the end." },
  { title: "The tool on screen, named in one line", body: "\"Guitarists today don't realize how easy they have it now. App name: Strum\" (25k). The demo is the reel; the name is a caption line. \"Best app ever created\" pitches do worse (10.6k)." },
  { title: "Brands that post ads stay small", body: "Yousician's median is 1.6k, Fender Play's 4.2k, Ultimate Guitar's 14.6k with riff collabs. Creator-teachers with one idea a reel get 18–35k medians." },
];

export const IG_READ =
  "Nobody on Instagram shows the theory of the tab page you already use. Ultimate Guitar posts riffs and ads, never its own pages; creator-teachers explain keys, capo and numbers on a whiteboard or a fretboard. attunr's extension does it live, on the page guitarists open every day, and that's the starting point: a screen recording of a real tab page, one theory idea a reel, a comment word for the link.";

export const IG_CAVEATS: string[] = [
  "Account medians are each account's last 12 reels, with collab reels it appears in. Search views are the count on the page Google indexed, not plays.",
  "Follower counts were not read this time.",
];

/* ---------- Video formats to borrow (read 2026-12-21) ---------- */

export const FORMATS_CHECKED = "2026-12-21";

export const FORMATS_INTRO =
  "Guitar-practice videos on their own stay mid-sized. The big numbers in music come from a handful of formats that work with any instrument or voice: levels of difficulty, the same song changed, a test the viewer takes, a song taken apart, a year of progress. Each one below has its biggest examples and the attunr version: the extension on a real Ultimate Guitar chords page, the app's neck, or the staff that draws a voice. The hooks and sends lines follow the reels-script and hook-writer skills in .claude/skills: the hook is the on-screen text of the first frame and works on mute, and the sends line says who DMs the reel to whom.";

/** A YouTube video that shows a format. Views read with yt-dlp on FORMATS_CHECKED. */
export interface FormatExample {
  what: string;
  url: string;
  views: number;
  length: string;
}

/** A format from music video at large, and how attunr would use it. */
export interface VideoFormat {
  name: string;
  /** how the biggest examples are built */
  how: string;
  examples: FormatExample[];
  /** the attunr version */
  attunr: string;
  /** the on-screen text of the first frame */
  hook: string;
  /** who sends it to whom, and why */
  sends: string;
  /** what the post is for: reach (Reels), saves, comments */
  job: string;
  fit: "Best pick" | "Good" | "Low";
}

const yt = (id: string) => `https://www.youtube.com/watch?v=${id}`;

export const VIDEO_FORMATS: VideoFormat[] = [
  {
    name: "N levels of difficulty",
    how: "A big level number on screen, the same idea at each level, each step a clear jump, the hardest saved for last. Works as a 2-minute video or a 30-second Short.",
    examples: [
      { what: "RoomieOfficial, \"Singing 16 Levels of Dance Monkey (Noob to Elite)\"", url: yt("0zyuTn7wA3I"), views: 19_278_913, length: "2:47" },
      { what: "WIRED, \"Jacob Collier Explains Music in 5 Levels of Difficulty\"", url: yt("eRkgK4jfi6M"), views: 16_870_631, length: "15:42" },
      { what: "Mattias Krantz, \"The 10 Levels of Guitar\"", url: yt("VOMipc60JvA"), views: 6_061_506, length: "1:48" },
      { what: "Ichika Nito, \"10 Levels of Fingerstyle Guitar\"", url: yt("RwURzReiiFw"), views: 5_433_352, length: "3:23" },
      { what: "Adam Neely, \"The 7 Levels of Jazz Harmony\"", url: yt("lz3WR-F_pnM"), views: 5_086_755, length: "13:12" },
      { what: "Lucas Brar, \"Autumn Leaves in 10 Levels of Difficulty (for guitar)\"", url: yt("pRptZjtfUIE"), views: 1_967_449, length: "4:15" },
    ],
    attunr: "\"5 levels of knowing a song\" on one chords page: 1 the chords, 2 the key, 3 the chord numbers, 4 the red note outside the key, 5 the scale to solo with. Each level is the extension showing one more thing. Voice version: 5 levels of landing a note, the staff drawing each try.",
    hook: "5 LEVELS OF KNOWING A SONG",
    sends: "A player sends it to the friend who only ever reads the chords.",
    job: "Reach. Ask \"which level are you?\" for comments.",
    fit: "Best pick",
  },
  {
    name: "The same 4 chords in every song",
    how: "One progression, many hits played or sung over it in a row. The surprise is how many songs it covers.",
    examples: [
      { what: "The Axis of Awesome, \"4 Chords\"", url: yt("oOlDewpCfZQ"), views: 50_929_164, length: "6:20" },
      { what: "Roadfill & Angelica Feliciano, \"Mashup songs in 4 chords\"", url: yt("4ddUBvXB4og"), views: 2_632_350, length: "6:28" },
      { what: "Rick Beato, \"The Four Chords That Killed POP Music!\"", url: yt("nuGt-ZG39cU"), views: 1_813_130, length: "4:21" },
      { what: "RoomieOfficial, \"4 Chords, 23 Songs\"", url: yt("9oCgSE-Le0c"), views: 1_791_842, length: "3:23" },
    ],
    attunr: "Scroll through five Ultimate Guitar chords pages in different keys. The chord names change on each; the numbers the extension puts above them stay I V vi IV. The numbers are the proof, and only the extension shows them on the page. Check each song with the extension before filming.",
    hook: "DIFFERENT CHORDS. SAME SONG.",
    sends: "Someone sends it to the friend who says all pop sounds the same.",
    job: "Reach and comments (\"name another one\").",
    fit: "Best pick",
  },
  {
    name: "A test the viewer takes",
    how: "\"Are you tone deaf?\", \"find your range in 1 minute\": the video plays, the viewer answers at home. Long versions on YouTube still get millions; it is the same mechanism as Cheryl Porter's \"Which level did you make it to?\" (30.6M on TikTok).",
    examples: [
      { what: "alanpiano1, \"Find Your Vocal Range In 1 Minute\"", url: yt("9IejHKpfHso"), views: 15_533_694, length: "1:57" },
      { what: "Pardon my Piano, \"Are you TONE DEAF or MUSICALLY GIFTED?\"", url: yt("_jtPdpWgu0w"), views: 13_848_071, length: "11:44" },
      { what: "Play By Ear Music School, \"Are you 'tone deaf'?\"", url: yt("4yrr5FgjWZk"), views: 11_533_546, length: "3:55" },
      { what: "Kevin George, \"Are you tone deaf or musically gifted?\"", url: yt("XDrCjoodIUc"), views: 5_294_651, length: "11:21" },
      { what: "Rick Beato, \"Next Level Perfect Pitch (8 Year Old)\"", url: yt("t3Cb1qwCUvI"), views: 4_622_670, length: "1:27" },
    ],
    attunr: "\"Sing this note\": the note plays, the staff draws the founder's voice landing on it (or missing). Then \"your turn\", and the link to the mic exercise that needs no account. The app is the test, so the comment word sends the viewer straight into it.",
    hook: "SING THIS NOTE. THE STAFF WILL TELL.",
    sends: "Someone sends it to the friend who says they can't sing.",
    job: "Comments and link clicks (a comment word for the exercise link).",
    fit: "Best pick",
  },
  {
    name: "Why this song works",
    how: "One song, one theory idea that explains the feeling: a chord, a key change, a borrowed note. Long form on YouTube; the one-chord version is what travels.",
    examples: [
      { what: "Ryan Leach, \"Why You Feel Nostalgia from this Angsty Chord\"", url: yt("SSbEV5BHDQg"), views: 5_813_215, length: "5:46" },
      { what: "Rick Beato, \"What Makes This Song Great? More Than a Feeling\"", url: yt("ynFNt4tgBJ0"), views: 4_650_953, length: "26:03" },
      { what: "Charles Cornell, \"Hans Zimmer Only Used 3 Chords To Make Interstellar Legendary\"", url: yt("6AI6PG7oj7E"), views: 1_591_731, length: "15:29" },
      { what: "David Bennett, \"Major isn't happy, Minor isn't sad\"", url: yt("OMWszWYX2OQ"), views: 1_273_967, length: "13:30" },
    ],
    attunr: "Open a song's chords page where the extension shows a note in red: a note outside the key. Play the line with it, then with the nearest note in the key, which the extension names. \"That one note is why this part hurts.\" One song a reel, a series.",
    hook: "THIS ONE NOTE ISN'T IN THE KEY",
    sends: "A fan sends it to the friend who loves that song.",
    job: "Saves and follows (a series people come back for).",
    fit: "Best pick",
  },
  {
    name: "Same song, major to minor",
    how: "A famous song played in the other mode, back to back with the original.",
    examples: [
      { what: "Steve Terreberry, \"MAJOR Songs In MINOR!\"", url: yt("DzGSRI827IQ"), views: 4_076_263, length: "9:29" },
      { what: "David Bennett, \"Changing songs from MAJOR to MINOR\"", url: yt("ef_Yk7e9Fv8"), views: 1_832_794, length: "9:35" },
      { what: "TwoSetViolin, \"9 Famous Major Classical Pieces but in Minor\"", url: yt("Jhep4gvcC1E"), views: 1_026_705, length: "2:59" },
      { what: "The Gregory Brothers, \"Rude, Major to Minor\"", url: yt("0etX31u0BDI"), views: 166_906, length: "1:00" },
    ],
    attunr: "A happy song played in minor, with the chord numbers on screen changing (I becomes i). Shows what the numbers mean by ear. Needs a song that can be shown and played.",
    hook: "THIS SONG, BUT SAD",
    sends: "Someone sends it to the friend who knows the original.",
    job: "Reach.",
    fit: "Good",
  },
  {
    name: "Guess the song from the chords",
    how: "Chords only, or one chord, then the answer. Already strong on TikTok and Instagram (\"Guess the song from ONE chord\", 79k; \"Got it within 3 chords?\", 701k).",
    examples: [
      { what: "The Quizness, \"Guess the song just by the 'Oh'\"", url: yt("Ip5sVeRY2Qw"), views: 422_855, length: "7:50" },
      { what: "David Bennett, \"Can you guess the Beatles song from the final chord?\"", url: yt("EcFTDdwUrSg"), views: 301_474, length: "13:12" },
      { what: "David Bennett, \"Can you guess the Beatles song from the Chord Progression?\"", url: yt("uVqlB0uQMeo"), views: 205_996, length: "14:00" },
    ],
    attunr: "Show only the numbers (vi IV I V) and strum them. The answer is the chords page with the extension on, numbers above the chords. Teaches that numbers name a song in any key.",
    hook: "vi IV I V. NAME THE SONG.",
    sends: "Players tag a friend to beat their guess.",
    job: "Comments.",
    fit: "Good",
  },
  {
    name: "A year of progress",
    how: "Clips from day 1 to month 12 in order, each dated. The worst clip first; the payoff is the last one.",
    examples: [
      { what: "Mango Guitar, \"My One Year of Playing Guitar Progress\"", url: yt("Pbya0n023A8"), views: 11_583_929, length: "5:53" },
      { what: "Adam Mishan, \"INCREDIBLE Singing Transformation Video\"", url: yt("eTX9LxZ9YUQ"), views: 7_134_327, length: "4:57" },
      { what: "Midlife Guitar, \"Adult 1 Year Beginner Guitar Progress\"", url: yt("LZo1dMIaemY"), views: 1_999_078, length: "22:20" },
      { what: "J4ker, \"EVERY Guitarist's FIRST Year in 4 Minutes\"", url: yt("bjz14_XZPMg"), views: 913_433, length: "3:49" },
    ],
    attunr: "The founder's \"Day 1 of 30\" in the video ideas, with the staff and the neck as the proof: the voice line getting closer to the note each week. Start filming now, post the series later. Real takes only.",
    hook: "DAY 1: I CAN'T HIT THIS NOTE",
    sends: "An adult beginner sends it to the friend who says it's too late to learn.",
    job: "Follows (people come back for day 30).",
    fit: "Good",
  },
  {
    name: "Practice skit: expectation vs reality",
    how: "Under a minute, one joke every player knows, often the musician acting both parts.",
    examples: [
      { what: "Daniel Thrasher, \"When a guitarist interrupts a pianist\"", url: yt("alj8VVoJQLs"), views: 6_781_509, length: "1:22" },
      { what: "RoyZivMusic, \"Nick Jonas Guitar Solo [Expectation Vs. Reality]\"", url: yt("UiDvqTS5BAc"), views: 5_897_861, length: "0:58" },
      { what: "Rudy Ayoub, \"beginner guitarist vs pro guitarist\"", url: yt("GmpeUiSqKFo"), views: 1_254_629, length: "1:20" },
      { what: "Bradley Hall, \"Practicing Guitar: Expectation Vs. Reality\"", url: yt("BI5hSCqV90E"), views: 100_774, length: "0:57" },
    ],
    attunr: "\"Practicing: expectation vs reality\": the plan you meant to follow, then 40 minutes of the same riff. Ends on the day plan on screen. Humour is what pickupmusic and justinguitar get reach with on Instagram; it needs someone who can act it.",
    hook: "WHAT I PLANNED TO PRACTICE",
    sends: "Every player sends it to their bandmate: \"this is you\".",
    job: "Reach and sends.",
    fit: "Good",
  },
  {
    name: "One song in many styles",
    how: "A famous song cut into 10 to 24 genres, a few seconds each.",
    examples: [
      { what: "Anthony Vincent, \"Linkin Park, In The End: Ten Second Songs 20 Style Cover\"", url: yt("urzWY6sqVGw"), views: 24_128_886, length: "4:16" },
      { what: "Peter Hollens, \"24 Genres. Two Artists. One song, Shape of You\"", url: yt("pwHvK07tUuw"), views: 11_588_605, length: "3:49" },
    ],
    attunr: "Needs a performer and a producer, and shows nothing of the app. Leave it, or use only the drum grooves in the Reader view (Pop, Bossa nova, Reggae…) under one song's chords.",
    hook: "ONE SONG, 8 GROOVES",
    sends: "—",
    job: "Reach, but not for attunr.",
    fit: "Low",
  },
];

export const FORMAT_PICKS =
  "Best picks: the levels format and the 4-chords format on a real chords page, the \"sing this note\" test, and \"this one note isn't in the key\" as a series. Each one is a screen recording with the extension or the staff doing the work, so they need no performer and they show what attunr does in the first seconds. Keep each Reel to 15–35 s and film it for mute first; the long versions (\"N levels\", \"why this song works\") can go to YouTube later.";

export const FORMAT_CAVEATS: string[] = [
  "Examples come from YouTube search, by title; view counts were read with yt-dlp on the day. Not frame-checked: a title can promise a format the video doesn't follow.",
  "Most of the biggest examples are long YouTube videos made by strong performers. The attunr versions are short screen recordings; nobody has posted those yet, so their reach is a guess to test with Trial Reels.",
  "Carousels (saves) were not measured here.",
];
