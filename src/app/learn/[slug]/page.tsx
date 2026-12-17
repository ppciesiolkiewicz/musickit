import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ARTICLES, articleOf } from "@/features/articles";
import ArticlePageView, { articleMetadata } from "@/features/articles/ui/ArticlePageView";

type Params = { slug: string };

export const dynamicParams = false;
export const generateStaticParams = (): Params[] => ARTICLES.filter((a) => !a.path).map((a) => ({ slug: a.slug }));

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const a = articleOf((await params).slug);
  return a ? articleMetadata(a) : {};
}

/** A public article at /learn/<slug> (`features/articles`). */
export default async function ArticlePage({ params }: { params: Promise<Params> }) {
  const a = articleOf((await params).slug);
  if (!a) notFound();
  return <ArticlePageView article={a} />;
}
