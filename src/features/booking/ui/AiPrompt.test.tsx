import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { AI_WORDS as A } from "../model/words";
import { AiAskView, AiPromptView, type AiPromptProps } from "./AiPrompt";

const noop = () => {};
const unescape = (html: string) => html.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

const buttonOf = (html: string, text: string) => [...html.matchAll(/<button[^>]*>.*?<\/button>/g)].map((m) => m[0]).find((b) => b.includes(text));
const disabled = (html: string, text: string) => / disabled=""/.test(buttonOf(html, text) ?? "");

const propsOf = (over: Partial<AiPromptProps>): AiPromptProps => ({
    open: false, onClose: noop,
    ask: "", onAsk: noop, copy: { kind: "idle" }, onCopy: noop,
    paste: "", onPaste: noop, pasting: { busy: false, error: null }, onSubmitPaste: noop,
    aiChange: null, onUndo: noop, undo: { busy: false, error: null },
    checking: { busy: false, error: null }, onCheck: noop, zone: "Australia/Sydney",
    ...over,
});
/** The modal's inside (a Modal draws nothing on the server, so the view's own modal can't be read here). */
const draw = (over: Partial<AiPromptProps> = {}) => unescape(renderToStaticMarkup(<AiAskView {...propsOf(over)} />));
/** What sits on the page. */
const page = (over: Partial<AiPromptProps> = {}) => unescape(renderToStaticMarkup(<AiPromptView {...propsOf(over)} />));

test("idle: the box for the sentence, Copy prompt (on with nothing typed: the agent starts from the guide), Paste the result and Check for changes", () => {
  const html = draw();
  assert.ok(html.includes(A.help));
  assert.ok(html.includes(A.askLabel));
  assert.ok(!disabled(html, A.copy));
  assert.ok(html.includes(A.pasteLabel));
  assert.ok(html.includes(A.pasteButton));
  assert.ok(html.includes(A.check));
  assert.ok(!html.includes(A.undo));
  const typed = draw({ ask: "Wednesdays 3 to 7 for two weeks" });
  assert.ok(buttonOf(typed, A.copy));
  assert.ok(!disabled(typed, A.copy));
});

test("copied: says how long the link works; when the clipboard refused, the prompt is in a box to select", () => {
  const copied = draw({ ask: "x", copy: { kind: "copied", prompt: "THE PROMPT", until: "11:20", clipboard: true } });
  assert.ok(copied.includes(A.copied("11:20")));
  assert.ok(!copied.includes("THE PROMPT"), "the prompt box shows only when the clipboard refused");
  const refused = draw({ ask: "x", copy: { kind: "copied", prompt: "THE PROMPT", until: "11:20", clipboard: false } });
  assert.ok(refused.includes(A.copyRefused("11:20")));
  assert.match(refused, /<textarea readOnly=""[^>]*>THE PROMPT<\/textarea>/);
});

test("a failed link or paste shows its line", () => {
  assert.ok(draw({ copy: { kind: "failed", error: "attunr couldn't do that." } }).includes("attunr couldn't do that."));
  const html = draw({ paste: "junk", pasting: { busy: false, error: "Change 1 is not an object." } });
  assert.ok(html.includes("Change 1 is not an object."));
  assert.match(html, /role="alert"/);
});

test("pasting and copying draw their busy words", () => {
  assert.ok(draw({ ask: "x", copy: { kind: "busy" } }).includes(A.copying));
  assert.ok(draw({ ask: "x", copy: { kind: "copied", prompt: "P", until: "11:20", clipboard: true, ask: "x" } }).includes(`${A.copiedButton}</button>`), "Prompt copied on the button");
  assert.ok(!draw({ ask: "x and y", copy: { kind: "copied", prompt: "P", until: "11:20", clipboard: true, ask: "x" } }).includes(`${A.copiedButton}</button>`), "a changed sentence needs a new prompt");
  assert.ok(!draw({ ask: "x", copy: { kind: "copied", prompt: "P", until: "11:20", clipboard: false, ask: "x" } }).includes(`${A.copiedButton}</button>`), "not when the clipboard refused");
  assert.ok(draw({ paste: "x", pasting: { busy: true, error: null } }).includes(A.pasting));
});

test("after a change by AI: on the page, folded, what changed and Undo; nothing without one", () => {
  assert.equal(page(), "");
  const html = page({ aiChange: { line: "Add hours on Wed 9 Dec 2026: 3pm to 7pm; Days off: Sun 20 Dec 2026", at: "2026-12-02T00:05:00.000Z" } });
  assert.match(html, /<details[^>]*><summary[^>]*>Changed by your AI agent<\/summary>/);
  assert.doesNotMatch(html, /<details[^>]* open/, "folded until opened");
  assert.ok(html.includes("<li>Add hours on Wed 9 Dec 2026: 3pm to 7pm</li>"));
  assert.ok(html.includes("<li>Days off: Sun 20 Dec 2026</li>"));
  assert.ok(html.includes(A.undo));
  assert.ok(!html.includes(A.askLabel), "the sentence box is in the modal");
  const failed = page({ aiChange: { line: "x", at: "2026-12-02T00:05:00.000Z" }, undo: { busy: false, error: "There is no change from your AI agent to undo." } });
  assert.ok(failed.includes("There is no change from your AI agent to undo."));
});
