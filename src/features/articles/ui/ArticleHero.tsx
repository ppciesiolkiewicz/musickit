import ArticleArt from "./ArticleArt";

/**
 * The article's picture (`art.ts`) under its title and intro: no frame, wider than the text column, pulled up so its faded
 * top runs behind the intro, its edges melting into the page. The full width is from xl: on a narrower screen it would scroll the page sideways. Decoration only: no alt text, under the text, takes no clicks.
 */
export default function ArticleHero({ slug }: { slug: string }) {
  return (
    <div aria-hidden className="article-hero pointer-events-none relative -z-10 -mx-3 -mt-10 -mb-5 sm:-mt-20 xl:-mx-24 sm:-mb-10">
      <ArticleArt slug={slug} priority className="aspect-2/1 w-full object-cover sm:aspect-5/2" />
    </div>
  );
}
