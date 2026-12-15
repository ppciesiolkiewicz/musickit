import { test } from "node:test";
import assert from "node:assert/strict";
import { SITE_URL } from "@/lib/site";
import { messageEmail, replyBlocks, replyEmail } from "./mail";

test("the answer link points at the site, not localhost", () => {
  const mail = messageEmail({ email: "jo@example.com", name: "Jo" }, "Hi", null, "t1", {});
  assert.ok(mail.text.includes(`Answer it: ${SITE_URL}/admin/admin/messages?thread=t1`));
  assert.ok(!mail.text.includes("localhost"));
});

test("a reply's lines after a colon, or with dashes or numbers, are a list; other lines are paragraphs", () => {
  const blocks = replyBlocks("Either works. Here's the setup:\n\nListen through headphones.\nSing into the phone's mic.\n\nLet me know how it goes.");
  assert.deepEqual(blocks, [
    { kind: "text", text: "Either works. Here's the setup:", gap: 24 },
    { kind: "list", items: ["Listen through headphones.", "Sing into the phone's mic."] },
    { kind: "text", text: "Let me know how it goes.", gap: 24 },
  ]);
  assert.deepEqual(replyBlocks("Two ways:\nWired.\nBluetooth."), [{ kind: "text", text: "Two ways:", gap: 12 }, { kind: "list", items: ["Wired.", "Bluetooth."] }]);
  assert.deepEqual(replyBlocks("1. One\n2) Two"), [{ kind: "list", items: ["One", "Two"] }]);
  assert.deepEqual(replyBlocks("First line.\nSecond line."), [{ kind: "text", text: "First line.", gap: 12 }, { kind: "text", text: "Second line.", gap: 24 }]);
});

test("**text** in our reply is bold in the HTML; the player's quoted message stays as typed", () => {
  const { html } = replyEmail({ email: "jo@example.com", name: "Jo" }, "Use **headphones** first.\n\n- **Wired:** its mic.", "my **own** stars", "t1", {});
  assert.match(html, /Use <strong[^>]*>headphones<\/strong> first\./);
  assert.match(html, /<strong[^>]*>Wired:<\/strong> its mic\./);
  assert.ok(html.includes("my **own** stars"));
});
