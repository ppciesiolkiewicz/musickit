import type { MetadataRoute } from "next";
import { LOOPER_URL, SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/admin/", "/teachers/video/render", "/login", "/account"],
    },
    // The looper (its own site since it went open source) keeps its own sitemap; listing it here points crawlers to it from attunr.app too.
    sitemap: [`${SITE_URL}/sitemap.xml`, new URL("sitemap.xml", LOOPER_URL).toString()],
  };
}
