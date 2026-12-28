import { useEffect, type RefObject } from "react";
import { wordDiff } from "../model/wordDiff";

/** A word on the screen, or a diagram, which counts as one word: its label and its drawn text. A word has several ranges when a link or a dot splits it. */
interface Item { key: string; ranges: Range[]; diagram?: SVGElement; marked: boolean }

/** Diagrams narrower than this are icons. */
const DIAGRAM_MIN_PX = 60;

/** Controls the preview draws round the text (Play, Fingers, the article's Labels selector) are not part of a change. A button inside a line of text is an explained word, and stays. */
const isControl = (el: HTMLElement) =>
  (el.tagName === "BUTTON" && !el.closest("p, li, h1, h2, h3, h4") && !el.querySelector("svg[viewBox][width='100%']")) || el.querySelector(":scope > div:first-child > span:first-child")?.textContent === "Labels";

/** Whether b starts where a ends: a label with space after it ("Why") is a word of its own. */
const touches = (a: Range, b: Range) => Math.abs(b.getBoundingClientRect().left - a.getBoundingClientRect().right) < 2;

/** The words and diagrams of a side in reading order. Words an author marked by hand keep their own colours; struck words are not part of the text. */
function itemsOf(root: Element): Item[] {
  const out: Item[] = [];
  // the last word can go on in the next text node: "chord" in a link, then "'s"
  let open = false;
  const walk = (node: Node, marked: boolean) => {
    if (node instanceof Text) {
      for (const m of node.data.matchAll(/\S+/g)) {
        const range = document.createRange();
        range.setStart(node, m.index);
        range.setEnd(node, m.index + m[0].length);
        const last = out.at(-1);
        if (open && m.index === 0 && last && last.marked === marked && touches(last.ranges.at(-1)!, range)) {
          last.key += m[0];
          last.ranges.push(range);
        } else out.push({ key: m[0], ranges: [range], marked });
      }
      if (node.data) open = /\S$/.test(node.data);
    } else if (node instanceof SVGElement) {
      open = false;
      if (node.getBoundingClientRect().width >= DIAGRAM_MIN_PX) out.push({ key: `diagram:${node.getAttribute("aria-label") ?? ""}:${node.textContent}`, ranges: [], diagram: node, marked: false });
    } else if (node instanceof HTMLElement && node.tagName !== "DEL") {
      const display = getComputedStyle(node).display;
      // an element with display: contents has no box of its own, so checkVisibility calls it hidden
      if ((display !== "contents" && !node.checkVisibility()) || isControl(node)) return;
      const inline = display === "inline" || display === "contents";
      if (!inline) open = false;
      for (const c of node.childNodes) walk(c, marked || node.tagName === "INS");
      if (!inline) open = false;
    }
  };
  walk(root, false);
  return out;
}

/** One range over each run of changed words in the same text node, so the mark has no gaps. */
function runs(items: Item[], changed: boolean[]): Range[] {
  const out: Range[] = [];
  items.forEach((it, i) => {
    if (!changed[i] || it.marked) return;
    it.ranges.forEach((r, k) => {
      const last = out.at(-1);
      if (last && (k > 0 || changed[i - 1]) && last.endContainer === r.startContainer) last.setEnd(r.endContainer, r.endOffset);
      else out.push(r.cloneRange());
    });
  });
  return out;
}

function addTo(name: string, ranges: Range[]) {
  let h = CSS.highlights.get(name);
  if (!h) CSS.highlights.set(name, (h = new Highlight()));
  for (const r of ranges) h.add(r);
}

/**
 * Marks what differs between the two sides of a change, in the drawn cards themselves: the words that go on the Now side,
 * the new words on the After side, and a line round each diagram that differs. It paints with CSS highlights, so the cards'
 * own markup is untouched. Stops comparing once the reader uses a card: a pressed button is not a change.
 */
export function useChangeMarks(now: RefObject<HTMLElement | null>, after: RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    const a = now.current, b = after.current;
    if (!enabled || !a || !b || !("highlights" in CSS)) return;
    let undo = () => {};
    const paint = () => {
      undo();
      const before = itemsOf(a), next = itemsOf(b);
      const d = wordDiff(before.map((x) => x.key), next.map((x) => x.key));
      const gone = runs(before, d.gone), added = runs(next, d.added);
      addTo("change-gone", gone);
      addTo("change-new", added);
      const outlined = [...before.filter((x, i) => x.diagram && d.gone[i]).map((x) => ({ el: x.diagram!, side: "gone" })), ...next.filter((x, i) => x.diagram && d.added[i]).map((x) => ({ el: x.diagram!, side: "new" }))];
      for (const { el, side } of outlined) el.dataset.change = side;
      undo = () => {
        for (const r of gone) CSS.highlights.get("change-gone")?.delete(r);
        for (const r of added) CSS.highlights.get("change-new")?.delete(r);
        for (const { el } of outlined) delete el.dataset.change;
      };
    };
    // The tools load after the page does: compare again when a card has finished drawing.
    let timer = window.setTimeout(paint, 100);
    const seen = new MutationObserver(() => { window.clearTimeout(timer); timer = window.setTimeout(paint, 300); });
    const stop = () => { seen.disconnect(); window.clearTimeout(timer); };
    for (const el of [a, b]) {
      seen.observe(el, { childList: true, subtree: true });
      el.addEventListener("pointerdown", stop);
      el.addEventListener("keydown", stop);
    }
    return () => {
      stop();
      undo();
      for (const el of [a, b]) { el.removeEventListener("pointerdown", stop); el.removeEventListener("keydown", stop); }
    };
  }, [now, after, enabled]);
}
