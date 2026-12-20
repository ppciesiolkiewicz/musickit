/**
 * The brand pictures `npm run brand` writes into brand/ (brand/README.md), as /admin/content/brand lists them to download.
 * `path` is the file under brand/; `BrandPage.tsx` imports each one, and the types make it import every path here.
 * `light` draws the preview on a white ground, for the pictures in dark ink. The page shows a platform's pictures with its
 * text (`../social/brandText.ts`), by `section`.
 */
export interface BrandPicture {
  /** the part of its group it sits in: a platform's profile or its posts, a logo's kind */
  section: string;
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
    title: "Instagram",
    pictures: [
      { section: "Profile", path: "instagram/profile.png", desc: "The profile picture. Instagram crops it to a circle, and the word and dots stay inside it." },
      { section: "Profile", path: "instagram/highlight.png", desc: "The \"a\" tile, for story highlight covers." },
      { section: "Posts", path: "instagram/post.png", desc: "The wordmark with the site's line and address, for a post with no picture of its own." },
      { section: "Posts", path: "instagram/story.png", desc: "The same for a story." },
      { section: "Posts", path: "instagram/reel-cover.png", desc: "A Reels cover in 9:16. The profile grid shows only the middle 3:4, and the words sit there." },
    ],
  },
  {
    title: "TikTok",
    pictures: [
      { section: "Profile", path: "tiktok/profile.png", desc: "The profile picture. TikTok crops it to a circle." },
      { section: "Videos", path: "tiktok/cover.png", desc: "A 9:16 video cover. The words stay clear of the buttons TikTok puts on the right." },
    ],
  },
  {
    title: "YouTube",
    pictures: [
      { section: "Channel", path: "youtube/profile.png", desc: "The channel picture. YouTube crops it to a circle." },
      { section: "Channel", path: "youtube/banner.png", desc: "The channel banner. Phones and computers show only the middle strip, so the words sit there." },
      { section: "Channel", path: "youtube/watermark.png", desc: "The \"a\" tile, for the watermark YouTube puts in a corner of every video." },
      { section: "Videos", path: "youtube/thumbnail.png", desc: "A thumbnail for a video with no thumbnail of its own." },
    ],
  },
  {
    title: "Logo",
    pictures: [
      { section: "On a ground", path: "logo/logo-on-dark.png", desc: "The word over its dots on a dark ground, for places that can't take transparency." },
      { section: "On a ground", path: "logo/logo-on-light.png", desc: "The same on a white ground.", light: true },
      { section: "Transparent", path: "logo/logo-light.png", desc: "Light ink, for dark backgrounds." },
      { section: "Transparent", path: "logo/logo-dark.png", desc: "Dark ink, for light backgrounds.", light: true },
      { section: "Transparent", path: "logo/logo-wide-light.png", desc: "The dots after the word, for a narrow strip such as a header or an email footer. Light ink." },
      { section: "Transparent", path: "logo/logo-wide-dark.png", desc: "The wide logo in dark ink.", light: true },
      { section: "Vector", path: "logo/logo-light.svg", desc: "The light logo. Figma and some mail clients draw the word in their own font: use the PNG there." },
      { section: "Vector", path: "logo/logo-dark.svg", desc: "The dark logo, with the same font note.", light: true },
    ],
  },
  {
    title: "App icon",
    pictures: [
      { section: "Icon", path: "mark/mark-1024.png", desc: "Square corners, for app stores. iOS rounds the corners itself." },
      { section: "Icon", path: "mark/mark-512.png", desc: "Rounded corners, for web manifests and anywhere a small square logo goes." },
      { section: "Icon", path: "mark/mark-192.png", desc: "The rounded icon, small." },
      { section: "Icon", path: "mark/mark.svg", desc: "The icon as a vector, with the same font note as the logo SVGs." },
      { section: "Browser tab", path: "mark/favicon-96.png", desc: "The \"a\" tile, for browser tabs." },
      { section: "Browser tab", path: "mark/favicon.ico", desc: "The \"a\" tile as an .ico file." },
      { section: "Browser tab", path: "mark/favicon.svg", desc: "The \"a\" tile as a vector." },
    ],
  },
  {
    title: "Chrome extension",
    pictures: [
      { section: "Icon", path: "extension/icon-128.png", desc: "The \"a\" tile, edge to edge, for the extension's manifest. The store wants the padded one below." },
      { section: "Icon", path: "extension/icon-48.png", desc: "The \"a\" tile for the extensions page." },
      { section: "Icon", path: "extension/icon-16.png", desc: "The \"a\" tile for the toolbar and the extensions menu." },
      { section: "Web Store", path: "extension/store-128.png", desc: "The icon to upload to the Chrome Web Store: the 96×96 \"a\" tile in 128×128, with 16 px of transparent space each side and a faint glow for dark pages." },
      { section: "Web Store", path: "extension/store-name-128.png", desc: "The same with the full name. At 96 the word is small: check it in the store preview." },
      { section: "Web Store", path: "extension/promo-small-440x280.png", desc: "The small promo tile the store asks for, 440×280." },
      { section: "Web Store", path: "extension/promo-marquee-1400x560.png", desc: "The optional marquee tile, 1400×560, used if the store features the extension." },
      { section: "Full name", path: "extension/name-512.png", desc: "The word over its dots, for the store listing and anywhere the icon shows large." },
      { section: "Full name", path: "extension/name-128.png", desc: "The full-name tile at the store icon's size. Below 128 the word is too small to read: use the \"a\" tile there." },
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
