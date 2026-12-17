/*
 * Which paths a visitor may open without logging in. One list for the proxy (src/proxy.ts), the client login guard
 * (features/account/ui/LoginGuard) and the nav (which bar a page shows). Everything else needs a login, when the site has
 * accounts at all. Design: docs/superpowers/specs/2026-11-14-autoplan-centre-design.md.
 */

/**
 * The pages a visitor reads: the two home pages, the FAQ, the terms, the privacy policy, the voice-care notes, the articles (`/learn`) and their author's page (`/about`), the demo plans, the looper's product page (`/online-looper`), logging in (and a teacher's student's
 * claim link, `/claim`, opened before their first log-in), and pages left as they were.
 */
const MARKETING = ["/", "/schools", "/faq", "/terms", "/privacy", "/voice-care", "/learn", "/about", "/demo", "/login", "/claim", "/kickstarter", "/landing-1", "/intro", "/reminders/off", "/online-looper", "/music-theory-extension-for-ultimate-guitar"];

/**
 * The app's tools a visitor may use without logging in, so a search can land on them: the scale pages (every mode in every
 * key), the chords, CAGED, triads, double stops, the tuner, the metronome and the looper. They show the app's bar, with a sign-up corner for a
 * visitor (`features/explore`); the Practice page lists them. The sitemap lists them too (src/app/sitemap.ts).
 */
export const OPEN_TOOLS = ["/theory/scales", "/theory/chords", "/theory/caged", "/theory/triads", "/theory/double-stops", "/tuner", "/theory/metronome-drone", "/looper"];

/**
 * The paid tools (every other page under `/theory`), open to a visitor as a preview: the top of the page as it is, the
 * rest under a paid-plan panel (features/explore/PaidGuard). Not in the sitemap. The user's call, 2026-12-16.
 */
const PREVIEW_TOOLS = ["/theory"];

/**
 * The course (`/course`, every stage and section), open so a search can land on a section. It shows the app's bar and a
 * sign-up offer at the end (`CourseShell`); the sitemap lists its written sections (src/app/sitemap.ts).
 */
const OPEN_COURSE = ["/course"];

/**
 * The Practice page (`/practice`), every tool as a tile, open so a visitor sees what is inside: the open tools' tiles
 * open, the rest carry a lock and lead to the login page. `/explore`, its old visitor's copy, redirects here (next.config.ts).
 */
const OPEN_HUB = ["/practice"];

/**
 * The app's pages anyone may open by their link: a shared note (`/notes/shared/<id>`), a teacher invite (`/join/<token>`),
 * which logs a visitor in on the page itself, a teacher's booking page (`/book/<handle>`, where a visitor books a lesson),
 * and the sign-in link a booking mails to the account it made (`/bookings/open?token=`). The booker's own list,
 * `/bookings`, is not here: it needs a login. Not marketing: they show the app's bar.
 */
const SHARED = ["/notes/shared", "/join", "/book", "/bookings/open"];

/**
 * Public but not for reading: APIs, Next's and Vercel's own paths, the folders of `public/` (the pitch model's weight files
 * have no extension), the page the video render script opens with no session, and the admin pages, the dev tools among them (no login in
 * development; in production they answer 404 to anyone but a signed-in admin, `features/devtools/server/access.ts`).
 */
const OTHER = ["/api", "/admin", "/_next", "/_vercel", "/images", "/instruments", "/intro", "/models", "/videos", "/teachers/video/render"];

/** The path itself or anything under it ("/demo" covers "/demo/guitar-beginner", not "/demox"). */
const under = (path: string, base: string) => (base === "/" ? path === "/" : path === base || path.startsWith(`${base}/`));

/** A file: an extension in the last segment, or an image route Next generates (opengraph-image, icon…). */
const isFile = (path: string) => {
  const last = path.slice(path.lastIndexOf("/") + 1);
  return /\.[a-z0-9]+$/i.test(last) || /^(opengraph-image|twitter-image|icon|apple-icon)(-\w+)?$/.test(last);
};

export const isMarketingPath = (path: string): boolean => MARKETING.some((b) => under(path, b));

/** One of the open tools, or a page under one ("/theory/scales/dorian/d"). */
export const isOpenToolPath = (path: string): boolean => OPEN_TOOLS.some((b) => under(path, b));

/** A paid tool a visitor and a free account may preview: under `/theory`, and not an open tool. */
export const isPreviewToolPath = (path: string): boolean => PREVIEW_TOOLS.some((b) => under(path, b)) && !isOpenToolPath(path) && !isFile(path);

/** The course or a page in it: open, but not one of the tools. */
export const isOpenCoursePath = (path: string): boolean => OPEN_COURSE.some((b) => under(path, b));

export const isPublicPath = (path: string): boolean => isMarketingPath(path) || isOpenToolPath(path) || isPreviewToolPath(path) || OPEN_COURSE.some((b) => under(path, b)) || OPEN_HUB.some((b) => under(path, b)) || SHARED.some((b) => under(path, b)) || OTHER.some((b) => under(path, b)) || isFile(path);

/** The pages of an account's own, and the ones a free account keeps beside the open tools: its account, feedback, a teacher's invite and the booker's list. */
const FREE_ACCOUNT = ["/account", "/feedback", "/plan/invite", "/bookings"];

/**
 * A page a free account may use: everything a visitor may open (the open tools, the course, the shared pages, marketing)
 * but the paid tools' previews, plus its own account pages, feedback, a teacher's invite and bookings (the Practice page is public). Everything else (the practice
 * plan, the other theory tools, notes, the creator, the cheatsheet) is a paid page. Client-side only (features/explore/PaidGuard).
 */
export const isFreeAccountPath = (path: string): boolean => (isPublicPath(path) && !isPreviewToolPath(path)) || FREE_ACCOUNT.some((b) => under(path, b));

/** The login page, coming back to `pathAndQuery` afterwards. */
export const loginHref = (pathAndQuery: string): string => `/login?next=${encodeURIComponent(pathAndQuery)}`;
