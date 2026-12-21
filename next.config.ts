import type { NextConfig } from "next";
import { MOVES } from "./src/features/devtools/moves";

/** Pages that moved under /theory; old links keep working. */
const THEORY_SECTIONS = ["chords", "triads", "scales", "caged", "arpeggios", "improv"];

/**
 * The instrument samples and the pitch model are preloaded on every page (src/features/sound/engine/preload.ts), so a returning
 * visitor should not fetch them again. Their names are not hashed: a week, then revalidated in the background.
 */
const SOUND_CACHE = [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }];

/**
 * No other site may show a page of ours inside a frame (a hidden frame is how a click is stolen), and we frame none of
 * our own. `frame-ancestors` is the rule browsers follow today; `X-Frame-Options` is the same rule for old ones.
 */
const NO_FRAMING = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
];

const nextConfig: NextConfig = {
  // The e2e test server (playwright.config.ts) builds into its own folder: Next allows one dev server per build folder.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Next's upgrade reminder stops `next dev` on start; that would fail every e2e run, so the test server turns it off.
  // It also keeps every page it has built: by default `next dev` drops a page unused for 25 s and keeps only 2, and a
  // page rebuilt while a test has it open reloads or fails to hydrate under the test (e2e/helpers/warm-up.ts).
  ...(process.env.E2E === "1"
    ? { experimental: { agentUpgrade: false }, onDemandEntries: { maxInactiveAge: 60 * 60 * 1000, pagesBufferLength: 100 } }
    : {}),
  // The dev indicator's default corner, bottom left, is where the chat bubble sits.
  devIndicators: { position: "top-left" },
  // The admin pages' private images (features/devtools/server/adminFiles.ts) are read from disk by their route, so they ship with it.
  outputFileTracingIncludes: { "/api/dev/files/[...path]": ["./admin-files/**/*"] },
  // Accounts need the database. The pages' own code can't read DATABASE_URL, so it gets this instead (see accountsOpen()).
  env: { NEXT_PUBLIC_ACCOUNTS: process.env.DATABASE_URL?.trim() ? "on" : "off" },
  async headers() {
    return [
      { source: "/:path*", headers: NO_FRAMING },
      { source: "/instruments/:path*", headers: SOUND_CACHE },
      { source: "/models/:path*", headers: SOUND_CACHE },
    ];
  },
  async redirects() {
    return [
      ...THEORY_SECTIONS.flatMap((s) => [
        { source: `/${s}`, destination: `/theory/${s}`, permanent: true },
        { source: `/${s}/:path*`, destination: `/theory/${s}/:path*`, permanent: true },
      ]),
      // the Ultimate Guitar extension's article moved out of /learn to a page of its own
      { source: "/learn/music-theory-extension-for-ultimate-guitar", destination: "/music-theory-extension-for-ultimate-guitar", permanent: true },
      // the drone page became the metronome & drone page
      { source: "/theory/drone", destination: "/theory/metronome-drone", permanent: true },
      // the four-stage outline was folded into the course
      { source: "/theory/stage/:n", destination: "/course", permanent: true },
      // the solo musicians' home page moved from /players to /, and the music schools' one from / to /schools
      { source: "/players", destination: "/", permanent: true },
      // there is no separate register form: /login is the one way in, and it makes the account for a new email
      { source: "/register", destination: "/login", permanent: false },
      { source: "/register/teacher", destination: "/login", permanent: false },
      { source: "/register/finish", destination: "/login", permanent: false },
      // pages that moved: the admin pages under /admin/admin, the content tools from /dev to /admin/content, the rest of /dev to /admin/dev
      // (src/features/devtools/moves.ts); the query goes along, the hash stays in the browser
      ...MOVES.flatMap(({ from, to }) => [
        { source: from, destination: to, permanent: false },
        { source: `${from}/:path*`, destination: `${to}/:path*`, permanent: false },
      ]),
      // a visitor's list of the open tools was folded into the Practice page, now open to visitors
      { source: "/explore", destination: "/practice", permanent: true },
      // the old "Start here" hub was folded into the course
      { source: "/theory", destination: "/course", permanent: true },
    ];
  },
};

export default nextConfig;
