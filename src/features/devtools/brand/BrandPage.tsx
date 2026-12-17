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
import { BRAND_GROUPS, downloadName, type BrandPath } from "../model/brandPictures";
import { BRAND_TEXT } from "../model/brandText";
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
};

/**
 * /admin/content/brand: the words for each profile (name, bio, link, hashtags), each with a Copy button, then the pictures
 * `npm run brand` writes into brand/, by place, each with its size and a Download link.
 */
export default function BrandPage() {
  return (
    <div className="space-y-8">
      <p className="text-sm text-slate-400">
        The pictures <code>npm run brand</code> draws from <code>scripts/brand/brand.html</code>. To change one, change the template and run the
        command again.
      </p>
      <section>
        <h2 className="text-lg font-semibold text-slate-100">Profile text</h2>
        <p className="mb-3 text-sm text-slate-400">
          The name, bio and link for each profile, and words for a first post. They say what the home page says, so change them
          with it (<code>src/features/devtools/model/brandText.ts</code>).
        </p>
        <div className="space-y-5">
          {BRAND_TEXT.map((group) => (
            <div key={group.title}>
              <h3 className="mb-2 font-semibold text-slate-300">{group.title}</h3>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {group.texts.map((t) => <CopyText key={t.label} item={t} />)}
              </ul>
            </div>
          ))}
        </div>
      </section>
      <h2 className="text-xl font-semibold text-slate-100">Pictures</h2>
      {BRAND_GROUPS.map((group) => (
        <section key={group.title}>
          <h2 className="mb-3 text-lg font-semibold text-slate-100">{group.title}</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {group.pictures.map((p) => {
              const file = FILES[p.path];
              const light = "light" in p && p.light;
              return (
                <li key={p.path} className="flex flex-col rounded-xl border border-slate-700 bg-slate-900/60 p-3">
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
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
