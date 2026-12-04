/** The public address of the site, for canonical links and the sitemap. NEXT_PUBLIC_SITE_URL overrides it (a preview deploy). */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://attunr.app").replace(/\/$/, "");

/** The looper: its own site since it went open source (MIT). A constant, not an env setting: every build links to the same place. */
export const LOOPER_URL = "https://looper.attunr.app/";
/** Where the looper's code lives. */
export const LOOPER_REPO_URL = "https://github.com/ppciesiolkiewicz/attunr-looper";
