import { test } from "node:test";
import assert from "node:assert/strict";
import type { Account } from "@/features/account/model";
import { devGate, devOnly, devUi, notesUi } from "./gate";

test("dev tools are off in production only", () => {
  assert.equal(devOnly({ NODE_ENV: "production" }), false);
  assert.equal(devOnly({ NODE_ENV: "development" }), true);
  assert.equal(devOnly({}), true);
});

test("devGate answers 404 in production and lets dev through", () => {
  assert.equal(devGate({ NODE_ENV: "production" })?.status, 404);
  assert.equal(devGate({ NODE_ENV: "development" }), null);
});

test("devUi is off in production and when NEXT_PUBLIC_DEV_UI=off", () => {
  assert.equal(devUi({ NODE_ENV: "development" }), true);
  assert.equal(devUi({ NODE_ENV: "development", NEXT_PUBLIC_DEV_UI: "off" }), false);
  assert.equal(devUi({ NODE_ENV: "production" }), false);
});


test("notesUi: on in development, in production only for a loaded account with notes, dev or content", () => {
  const as = (permissions: Account["permissions"]) => ({ permissions }) as Account;
  const prod = { NODE_ENV: "production" };
  assert.equal(notesUi(null, false, { NODE_ENV: "development" }), true);
  assert.equal(notesUi(null, true, { NODE_ENV: "development", NEXT_PUBLIC_DEV_UI: "off" }), false);
  assert.equal(notesUi(null, true, prod), false);
  assert.equal(notesUi(as([]), true, prod), false);
  assert.equal(notesUi(as(["admin"]), true, prod), false);
  assert.equal(notesUi(as(["content"]), true, prod), true);
  assert.equal(notesUi(as(["dev"]), true, prod), true);
  assert.equal(notesUi(as(["dev"]), false, prod), false);
  assert.equal(notesUi(as(["notes"]), true, prod), true);
});
