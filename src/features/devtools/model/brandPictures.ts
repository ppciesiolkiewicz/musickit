/**
 * The brand pictures `npm run brand` writes into brand/ (brand/README.md), as /admin/content/brand lists them to download.
 * `path` is the file under brand/; `BrandPage.tsx` imports each one, and the types make it import every path here.
 * `light` draws the preview on a white ground, for the pictures in dark ink.
 */
export interface BrandPicture {
  path: string;
  desc: string;
  light?: boolean;
}

export interface BrandGroup {
  title: string;
  pictures: BrandPicture[];
}

export const BRAND_GROUPS = [
  {
    title: "Logo",
    pictures: [
      { path: "logo/logo-on-dark.png", desc: "The word over its dots on a dark ground, for places that can't take transparency." },
      { path: "logo/logo-on-light.png", desc: "The same on a white ground.", light: true },
      { path: "logo/logo-light.png", desc: "Light ink on a transparent ground, for dark backgrounds." },
      { path: "logo/logo-dark.png", desc: "Dark ink on a transparent ground, for light backgrounds.", light: true },
      { path: "logo/logo-wide-light.png", desc: "The dots after the word, for a narrow strip such as a header or an email footer. Light ink." },
      { path: "logo/logo-wide-dark.png", desc: "The wide logo in dark ink.", light: true },
      { path: "logo/logo-light.svg", desc: "The light logo as a vector. Figma and some mail clients draw the word in their own font: use the PNG there." },
      { path: "logo/logo-dark.svg", desc: "The dark logo as a vector, with the same font note.", light: true },
    ],
  },
  {
    title: "App icon",
    pictures: [
      { path: "mark/mark-1024.png", desc: "Square corners, for app stores. iOS rounds the corners itself." },
      { path: "mark/mark-512.png", desc: "Rounded corners, for web manifests and anywhere a small square logo goes." },
      { path: "mark/mark-192.png", desc: "The rounded icon, small." },
      { path: "mark/mark.svg", desc: "The icon as a vector, with the same font note as the logo SVGs." },
      { path: "mark/favicon-96.png", desc: "The \"a\" tile, for browser tabs." },
      { path: "mark/favicon.ico", desc: "The \"a\" tile as an .ico file." },
      { path: "mark/favicon.svg", desc: "The \"a\" tile as a vector." },
    ],
  },
  {
    title: "Instagram",
    pictures: [
      { path: "instagram/profile.png", desc: "The profile picture. Instagram crops it to a circle, and the word and dots stay inside it." },
      { path: "instagram/highlight.png", desc: "The \"a\" tile, for story highlight covers." },
      { path: "instagram/post.png", desc: "The wordmark with the site's line and address, for a post with no picture of its own." },
      { path: "instagram/story.png", desc: "The same for a story." },
      { path: "instagram/reel-cover.png", desc: "A Reels cover in 9:16. The profile grid shows only the middle 3:4, and the words sit there." },
    ],
  },
  {
    title: "YouTube",
    pictures: [
      { path: "youtube/profile.png", desc: "The channel picture. YouTube crops it to a circle." },
      { path: "youtube/banner.png", desc: "The channel banner. Phones and computers show only the middle strip, so the words sit there." },
      { path: "youtube/watermark.png", desc: "The \"a\" tile, for the watermark YouTube puts in a corner of every video." },
      { path: "youtube/thumbnail.png", desc: "A thumbnail for a video with no thumbnail of its own." },
    ],
  },
  {
    title: "TikTok",
    pictures: [
      { path: "tiktok/profile.png", desc: "The profile picture. TikTok crops it to a circle." },
      { path: "tiktok/cover.png", desc: "A 9:16 video cover. The words stay clear of the buttons TikTok puts on the right." },
    ],
  },
] as const satisfies readonly BrandGroup[];

/** A file under brand/ that the page lists. */
export type BrandPath = (typeof BRAND_GROUPS)[number]["pictures"][number]["path"];

/** The name a download is saved under: "attunr-instagram-profile.png", "attunr-logo-dark.svg". */
export function downloadName(path: string): string {
  const [folder, file] = path.split("/");
  return file.startsWith(`${folder}-`) || file.startsWith(`${folder}.`) ? `attunr-${file}` : `attunr-${folder}-${file}`;
}
