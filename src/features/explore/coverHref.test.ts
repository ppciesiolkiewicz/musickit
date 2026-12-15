import { test } from "node:test";
import assert from "node:assert/strict";
import { asksForFree } from "@/features/account/loginGuard";
import { freeCoverHref } from "./coverHref";

const nextOf = (href: string) => new URLSearchParams(href.slice(href.indexOf("?") + 1)).get("next");

test("a cover's link goes to login, coming back to the same page marked free", () => {
  const href = freeCoverHref("/theory/scales/dorian/d");
  assert.ok(href.startsWith("/login?next="));
  assert.equal(nextOf(href), "/theory/scales/dorian/d?account=free");
  assert.ok(asksForFree(nextOf(href)));
});

test("the page's own query and hash come back too", () => {
  assert.equal(nextOf(freeCoverHref("/theory/chords?tab=key#prog")), "/theory/chords?tab=key&account=free#prog");
});
