import type { PromptPart, PromptPartGroup } from "@/features/plan/model/prompt";
import type { Overrides } from "./history";

/** What the studio says about each of the prompts a part can belong to: its name, what it decides, and the file its text is written in. */
export const GROUP_INFO: Record<PromptPartGroup, { title: string; about: string; source: string }> = {
  plan: {
    title: "Plan-writing",
    about: "Which exercises, on which days: the student, how to plan, the library, the answer format.",
    source: "src/features/plan/model/promptCore.ts (the library part: prompt.ts)",
  },
  build: {
    title: "Block-writing: building",
    about: "How one exercise is built: its format and fields, the cells, the tools, the links, the rules.",
    source: "src/features/plan/model/blockGuide.ts (the interfaces are generated from tools.ts)",
  },
  word: {
    title: "Block-writing: wording",
    about: "How an exercise's text is worded: the teaching-voice skill, word for word.",
    source: ".claude/skills/teaching-voice/SKILL.md (between prompt:start and prompt:end)",
  },
};

/** A heading inside a part's text, and the piece of text under it. `heading` is undefined for text before the first heading. */
export interface PartChunk {
  heading?: string;
  /** 2 to 4, the number of # on the heading line */
  level: number;
  /** unique within the part, for the chunk's anchor */
  slug: string;
  text: string;
}

const HEADING = /^(#{2,4}) (.+)$/;

const slugOf = (heading: string) => heading.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "part";

/** A part's text cut at its markdown headings (## to ####), each heading line kept at the top of its chunk. Joined with "\n" the chunks give the text back. */
export function partChunks(text: string): PartChunk[] {
  const chunks: PartChunk[] = [];
  const seen = new Map<string, number>();
  let lines: string[] = [];
  let head: { heading: string; level: number } | undefined;
  const close = () => {
    if (!head && lines.length === 0) return;
    const base = head ? slugOf(head.heading) : "top";
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    chunks.push({ heading: head?.heading, level: head?.level ?? 0, slug: n > 1 ? `${base}-${n}` : base, text: lines.join("\n") });
  };
  for (const line of text.split("\n")) {
    const m = HEADING.exec(line);
    if (m) {
      close();
      head = { heading: m[2].trim(), level: m[1].length };
      lines = [line];
    } else lines.push(line);
  }
  close();
  return chunks;
}

/** One part as the outline lists it. */
export interface OutlinePart {
  id: string;
  label: string;
  /** characters of the text as sent (the edited text when edited) */
  chars: number;
  /** 0 to 1, of the whole prompt as sent; 0 when the part is off */
  share: number;
  off: boolean;
  edited: boolean;
  /** the headings inside the part, without the one that opens it */
  headings: { heading: string; level: number; slug: string }[];
}

/** A run of parts next to each other in the prompt that belong to the same group. */
export interface OutlineSection {
  /** unique on the page: the group, numbered when the group comes back later in the prompt ("plan", "plan-2") */
  key: string;
  group: PromptPartGroup;
  title: string;
  about: string;
  source: string;
  /** characters sent from this section (off parts left out) */
  chars: number;
  share: number;
  parts: OutlinePart[];
}

/**
 * The prompt's parts in order, cut into sections where the group changes. Plan-writing comes twice: it opens the prompt and its
 * answer format closes it, with block-writing between.
 */
export function promptOutline(parts: PromptPart[], overrides: Overrides): OutlineSection[] {
  const rows = parts.map((p) => {
    const ov = overrides[p.id];
    const edited = ov?.text !== undefined && ov.text !== p.text;
    const text = edited ? ov!.text! : p.text;
    const chunks = partChunks(text);
    return {
      group: p.group,
      part: {
        id: p.id, label: p.label, chars: text.length, share: 0, off: !!ov?.off, edited,
        headings: chunks.filter((c, i) => c.heading !== undefined && i > 0).map((c) => ({ heading: c.heading!, level: c.level, slug: c.slug })),
      } satisfies OutlinePart,
    };
  });
  const total = rows.reduce((n, r) => n + (r.part.off ? 0 : r.part.chars), 0);
  const sections: OutlineSection[] = [];
  const times = new Map<PromptPartGroup, number>();
  for (const r of rows) {
    r.part.share = r.part.off || total === 0 ? 0 : r.part.chars / total;
    let last = sections[sections.length - 1];
    if (!last || last.group !== r.group) {
      const n = (times.get(r.group) ?? 0) + 1;
      times.set(r.group, n);
      const info = GROUP_INFO[r.group];
      last = { key: n > 1 ? `${r.group}-${n}` : r.group, group: r.group, title: n > 1 ? `${info.title}, continued` : info.title, about: n > 1 ? `${info.title} comes back here, after the parts between.` : info.about, source: info.source, chars: 0, share: 0, parts: [] };
      sections.push(last);
    }
    last.parts.push(r.part);
    if (!r.part.off) last.chars += r.part.chars;
  }
  for (const s of sections) s.share = total === 0 ? 0 : s.chars / total;
  return sections;
}

/** 65064 → "65.1k", 357 → "357". */
export const compactChars = (n: number): string => (n < 1000 ? String(n) : `${(n / 1000).toFixed(n < 10000 ? 1 : 0)}k`);

/** The element id of a part's row, so other dev pages can link to it: /admin/dev/prompt#part-<id>. */
export const partAnchor = (id: string) => `part-${id}`;
/** The element id of a heading inside a part: /admin/dev/prompt#part-<id>--<slug>. */
export const chunkAnchor = (id: string, slug: string) => `${partAnchor(id)}--${slug}`;
/** The part a hash points at, whether it names the part or a heading inside it. */
export const hashPartId = (hash: string): string | null => /^#part-(.+?)(--.*)?$/.exec(hash)?.[1] ?? null;
