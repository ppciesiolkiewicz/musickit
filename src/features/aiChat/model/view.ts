/**
 * What a page tells the player's own AI about itself: the view on the screen now, how to address another view of the
 * same page with a link, and the facts the page draws (worked out by the app's own theory code, so the AI never has to
 * guess a fret). One `PageView` feeds the "Chat with AI" prompt and the browser AI's `get_current_view` alike.
 */

/** One address parameter of a page: its name, what it means and the values it takes. */
export interface ViewParam {
  name: string;
  meaning: string;
  values: string;
}

export interface PageView {
  /** the page's name as its heading shows it */
  title: string;
  /** what the page is for, one sentence */
  about: string;
  /** the page's path, without the query: "/theory/triads" */
  path: string;
  /** the parameters of the view on the screen now; only the ones that differ from the page's defaults */
  query: Record<string, string>;
  /** every parameter the page reads */
  params: ViewParam[];
  /** what the screen shows now, one line each */
  facts: string[];
  /** example links' queries, each with what it shows */
  examples: { query: Record<string, string>; shows: string }[];
}

export const SITE = "https://attunr.app";

/** A path with its query: "/theory/triads?root=g&quality=min". No "?" when the query is empty. */
export function viewHref(path: string, query: Record<string, string>): string {
  const q = new URLSearchParams(query).toString().replace(/%2C/gi, ",");
  return q ? `${path}?${q}` : path;
}

/** The prompt the "Chat with AI" button copies: the page, its view now, its facts and how to answer with links. */
export function aiPrompt(view: PageView, origin = SITE): string {
  const link = (query: Record<string, string>) => origin + viewHref(view.path, query);
  return [
    `I'm practising guitar on attunr, on the "${view.title}" page. ${view.about}`,
    "",
    `What I see now: ${link(view.query)}`,
    ...view.facts.map((f) => `- ${f}`),
    "",
    "The page draws any view you link to. Its address takes these parameters:",
    ...view.params.map((p) => `- ${p.name}: ${p.meaning}. Values: ${p.values}.`),
    "",
    "For example:",
    ...view.examples.map((e) => `- ${link(e.query)} shows ${e.shows}.`),
    "",
    "When you answer, add a link for each chord or view you talk about, so I can open it and hear it. Use the frets above for this view. For another view, say where it is and give its link: the page draws the frets itself.",
  ].join("\n");
}

/** Chat sites that start a chat with a prompt in the address. The prompt is copied as well, for when it isn't. */
export const CHAT_SITES = [
  { id: "chatgpt", label: "Open in ChatGPT", url: (prompt: string) => `https://chatgpt.com/?q=${encodeURIComponent(prompt)}` },
  { id: "claude", label: "Open in Claude", url: (prompt: string) => `https://claude.ai/new?q=${encodeURIComponent(prompt)}` },
] as const;
