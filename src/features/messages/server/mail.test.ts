import { test } from "node:test";
import assert from "node:assert/strict";
import { SITE_URL } from "@/lib/site";
import { messageEmail } from "./mail";

test("the answer link points at the site, not localhost", () => {
  const mail = messageEmail({ email: "jo@example.com", name: "Jo" }, "Hi", null, "t1", {});
  assert.ok(mail.text.includes(`Answer it: ${SITE_URL}/admin/admin/messages?thread=t1`));
  assert.ok(!mail.text.includes("localhost"));
});
