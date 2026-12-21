import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { adminFileUrl, resolveAdminFile } from "./adminFiles";

const root = "/repo";

test("an image under admin-files/ is served with its type", () => {
  assert.deepEqual(resolveAdminFile(["social-thumbs", "ig-abc.jpg"], root), { file: path.resolve("/repo/admin-files/social-thumbs/ig-abc.jpg"), type: "image/jpeg" });
  assert.equal(resolveAdminFile(["a.PNG"], root)?.type, "image/png");
});

test("nothing outside the folder, hidden, or not an image", () => {
  for (const segments of [[], ["..", "package.json"], ["..", "x.jpg"], ["a", "..", "..", "x.jpg"], [".env.jpg"], ["a/../../x.jpg"], ["a\\..\\x.jpg"], [""], ["x.svg"], ["x.ts"], ["social-thumbs"], ["x.jpg\0.png"]]) {
    assert.equal(resolveAdminFile(segments, root), null, JSON.stringify(segments));
  }
});

test("the URL encodes each segment and keeps the folders", () => {
  assert.equal(adminFileUrl("social-thumbs/ig-a b.jpg"), "/api/dev/files/social-thumbs/ig-a%20b.jpg");
});
