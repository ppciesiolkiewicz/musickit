import type { Metadata } from "next";
import ArticleHero from "./ArticleHero";
import PageShell, { MicNotice } from "@/components/PageShell";
import GlassShapes from "@/components/landing/GlassShapes";
import { articleJsonLd } from "../jsonLd";
import { articlePath, type Article } from "../model";
import ArticleView from "./ArticleView";
import { ArticleVersions } from "@/features/devtools/PageVersions";
import { SITE_URL } from "@/lib/site";

/**
 * The article's own title, description and address, in search and in a shared link. `openGraph` and `twitter` are set here
 * because a page that leaves them out takes the root layout's whole block, the home page's title with it. The picture is
 * the `opengraph-image.tsx` beside the page.
 */
export function articleMetadata(a: Article): Metadata {
  const url = articlePath(a);
  return {
    title: a.metaTitle,
    description: a.description,
    alternates: { canonical: url },
    openGraph: { type: "article", siteName: "attunr", locale: "en_US", url, title: a.title, description: a.description, modifiedTime: a.updated },
    twitter: { card: "summary_large_image", title: a.title, description: a.description },
  };
}

/** An article's whole page, at /learn/<slug> or at its own `path`. */
export default function ArticlePageView({ article: a }: { article: Article }) {
  return (
    <PageShell active="/learn" back={{ href: "/learn", label: "All guides" }} column="wide" devices={a.sings} title={a.title} intro={a.intro} decor={<GlassShapes />}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd(a, SITE_URL)).replace(/</g, "\\u003c") }} />
      <ArticleVersions slug={a.slug} />
      <ArticleHero slug={a.slug} />
      {/* the mic note under the picture, not over it: the picture runs up behind the intro, the note sits by the Your voice picker */}
      {a.sings && <div className="mb-5"><MicNotice /></div>}
      <ArticleView article={a} />
    </PageShell>
  );
}
