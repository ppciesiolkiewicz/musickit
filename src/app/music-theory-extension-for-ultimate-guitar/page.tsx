import { articleOf } from "@/features/articles";
import ArticlePageView, { articleMetadata } from "@/features/articles/ui/ArticlePageView";

const article = articleOf("music-theory-extension-for-ultimate-guitar")!;

export const metadata = articleMetadata(article);

/** The Ultimate Guitar extension's page: an article at its own address (`path` in its content file). */
export default function ExtensionPage() {
  return <ArticlePageView article={article} />;
}
