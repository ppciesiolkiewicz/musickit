import type { StaticImageData } from "next/image";
import logoLogoOnDarkPng from "../../../../brand/logo/logo-on-dark.png";
import logoLogoOnLightPng from "../../../../brand/logo/logo-on-light.png";
import logoLogoLightPng from "../../../../brand/logo/logo-light.png";
import logoLogoDarkPng from "../../../../brand/logo/logo-dark.png";
import logoLogoWideLightPng from "../../../../brand/logo/logo-wide-light.png";
import logoLogoWideDarkPng from "../../../../brand/logo/logo-wide-dark.png";
import logoLogoLightSvg from "../../../../brand/logo/logo-light.svg";
import logoLogoDarkSvg from "../../../../brand/logo/logo-dark.svg";
import markMark1024Png from "../../../../brand/mark/mark-1024.png";
import markMark512Png from "../../../../brand/mark/mark-512.png";
import markMark192Png from "../../../../brand/mark/mark-192.png";
import markMarkSvg from "../../../../brand/mark/mark.svg";
import markFavicon96Png from "../../../../brand/mark/favicon-96.png";
import markFaviconIco from "../../../../brand/mark/favicon.ico";
import markFaviconSvg from "../../../../brand/mark/favicon.svg";
import instagramProfilePng from "../../../../brand/instagram/profile.png";
import instagramHighlightPng from "../../../../brand/instagram/highlight.png";
import instagramPostPng from "../../../../brand/instagram/post.png";
import instagramStoryPng from "../../../../brand/instagram/story.png";
import instagramReelCoverPng from "../../../../brand/instagram/reel-cover.png";
import youtubeProfilePng from "../../../../brand/youtube/profile.png";
import youtubeBannerPng from "../../../../brand/youtube/banner.png";
import youtubeWatermarkPng from "../../../../brand/youtube/watermark.png";
import youtubeThumbnailPng from "../../../../brand/youtube/thumbnail.png";
import tiktokProfilePng from "../../../../brand/tiktok/profile.png";
import tiktokCoverPng from "../../../../brand/tiktok/cover.png";
import extensionIcon128Png from "../../../../brand/extension/icon-128.png";
import extensionIcon48Png from "../../../../brand/extension/icon-48.png";
import extensionIcon16Png from "../../../../brand/extension/icon-16.png";
import extensionStore128Png from "../../../../brand/extension/store-128.png";
import extensionStoreName128Png from "../../../../brand/extension/store-name-128.png";
import extensionName512Png from "../../../../brand/extension/name-512.png";
import extensionName128Png from "../../../../brand/extension/name-128.png";
import extensionPromoSmallPng from "../../../../brand/extension/promo-small-440x280.png";
import extensionPromoMarqueePng from "../../../../brand/extension/promo-marquee-1400x560.png";
import { BRAND_GROUPS, downloadName, type BrandPath } from "../model/brandPictures";
import { BRAND_TEXT } from "../social/brandText";
import CopyText from "./CopyText";

/** Each picture's file, imported so the build serves it (brand/ is outside public/). The type asks for every listed path. */
const FILES: Record<BrandPath, StaticImageData> = {
  "logo/logo-on-dark.png": logoLogoOnDarkPng,
  "logo/logo-on-light.png": logoLogoOnLightPng,
  "logo/logo-light.png": logoLogoLightPng,
  "logo/logo-dark.png": logoLogoDarkPng,
  "logo/logo-wide-light.png": logoLogoWideLightPng,
  "logo/logo-wide-dark.png": logoLogoWideDarkPng,
  "logo/logo-light.svg": logoLogoLightSvg,
  "logo/logo-dark.svg": logoLogoDarkSvg,
  "mark/mark-1024.png": markMark1024Png,
  "mark/mark-512.png": markMark512Png,
  "mark/mark-192.png": markMark192Png,
  "mark/mark.svg": markMarkSvg,
  "mark/favicon-96.png": markFavicon96Png,
  "mark/favicon.ico": markFaviconIco,
  "mark/favicon.svg": markFaviconSvg,
  "instagram/profile.png": instagramProfilePng,
  "instagram/highlight.png": instagramHighlightPng,
  "instagram/post.png": instagramPostPng,
  "instagram/story.png": instagramStoryPng,
  "instagram/reel-cover.png": instagramReelCoverPng,
  "youtube/profile.png": youtubeProfilePng,
  "youtube/banner.png": youtubeBannerPng,
  "youtube/watermark.png": youtubeWatermarkPng,
  "youtube/thumbnail.png": youtubeThumbnailPng,
  "tiktok/profile.png": tiktokProfilePng,
  "tiktok/cover.png": tiktokCoverPng,
  "extension/icon-128.png": extensionIcon128Png,
  "extension/icon-48.png": extensionIcon48Png,
  "extension/icon-16.png": extensionIcon16Png,
  "extension/store-128.png": extensionStore128Png,
  "extension/store-name-128.png": extensionStoreName128Png,
  "extension/name-512.png": extensionName512Png,
  "extension/name-128.png": extensionName128Png,
  "extension/promo-small-440x280.png": extensionPromoSmallPng,
  "extension/promo-marquee-1400x560.png": extensionPromoMarqueePng,
};

type Picture = (typeof BRAND_GROUPS)[number]["pictures"][number];

/** One picture: its preview, file, size, what it is for and a Download link. */
function PictureCard({ p }: { p: Picture }) {
  const file = FILES[p.path];
  const light = "light" in p && p.light;
  return (
    <li className="flex flex-col rounded-xl border border-slate-700 bg-slate-900/60 p-3">
      <div className={`flex h-40 items-center justify-center rounded-lg p-2 ${light ? "bg-white" : "bg-[#0b0b0b]"}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- the file as it is, an SVG or an .ico among them, not a resized copy */}
        <img src={file.src} alt="" className="max-h-full max-w-full object-contain" />
      </div>
      <div className="mt-2 flex items-baseline justify-between gap-2">
        <span className="font-mono text-xs text-slate-300">{p.path}</span>
        {file.width > 0 && <span className="shrink-0 text-xs text-slate-500">{file.width}×{file.height}</span>}
      </div>
      <p className="mt-1 flex-1 text-sm text-slate-400">{p.desc}</p>
      <a
        href={file.src}
        download={downloadName(p.path)}
        className="mt-3 self-start rounded-lg border border-emerald-500/40 px-3 py-1 text-sm text-emerald-200 hover:border-emerald-400/80 hover:bg-emerald-500/10"
      >
        Download
      </a>
    </li>
  );
}

/**
 * /admin/content/brand: a part for each platform (Instagram, TikTok, YouTube), then the logo, the app icon and the Chrome extension. In each,
 * by section (a profile, its posts), the words to copy (`brandText.ts`) and then the pictures `npm run brand` writes into
 * brand/ to download.
 */
export default function BrandPage() {
  return (
    <div className="space-y-10">
      <p className="text-sm text-slate-400">
        The words and pictures for each profile. The pictures come from <code>scripts/brand/brand.html</code>: to change one, change the
        template and run <code>npm run brand</code>. The words say what the home page says, so change them with it
        (<code>src/features/devtools/social/brandText.ts</code>).
      </p>
      {BRAND_GROUPS.map((group) => {
        const texts = BRAND_TEXT.find((t) => t.title === group.title)?.texts ?? [];
        const sections = [...new Set<string>([...texts.map((t) => t.section), ...group.pictures.map((p) => p.section)])];
        return (
          <section key={group.title}>
            <h2 className="mb-3 border-b border-slate-800 pb-2 text-xl font-semibold text-slate-100">{group.title}</h2>
            <div className="space-y-5">
              {sections.map((section) => (
                <div key={section}>
                  <h3 className="mb-2 font-semibold text-slate-300">{section}</h3>
                  <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {texts.filter((t) => t.section === section).map((t) => <CopyText key={t.label} item={t} />)}
                    {group.pictures.filter((p) => p.section === section).map((p) => <PictureCard key={p.path} p={p} />)}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
