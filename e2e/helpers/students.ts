import { createHash, randomBytes } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { asNewPlayer } from "./auth";
import { settled } from "./test";
import { db } from "./stripe";

// What the teacher and student specs share: a teacher account, a student added through the route the form calls, and
// a claim token the test knows. The test server mails nothing, and a claim token is stored only as its hash, so a test
// that follows the link puts a token of its own on the student's claim row, the way the teacher's email would carry one.

/** yyyy-mm-dd, the device's date, as the page sends it */
export const today = () => new Date().toLocaleDateString("en-CA");

/** A signed-in teacher on Teacher Basic (15 students), set up through the API. */
export const asTeacher = (page: Page, tag: string) => asNewPlayer(page, { planId: "teacher-basic", billing: "year" }, tag);

/** Adds a student through the route the Add a student form calls, with guitar answered and every day a practice day. */
export async function addByApi(page: Page, name: string, email: string) {
  const res = await page.request.post("/api/students", {
    data: { name, email, today: today(), days: [0, 1, 2, 3, 4, 5, 6], answers: { areas: ["guitar"], topics: { "guitar-scales": 1, "guitar-basic-chords": 1 } } },
  });
  expect(res.ok(), `add: ${await res.text()}`).toBe(true);
  return res.json();
}

/** Replaces the student's newest claim token with one the test knows, and answers it. */
export async function setClaimToken(email: string): Promise<string> {
  const token = randomBytes(24).toString("base64url");
  const sql = db();
  try {
    const rows = await sql`
      update auth_tokens set token_hash = ${createHash("sha256").update(token).digest("hex")}
      where id = (select id from auth_tokens where email = ${email} and kind = 'claim' order by created_at desc limit 1)
      returning id`;
    expect(rows.length, "no claim token for the student").toBe(1);
  } finally {
    await sql.end();
  }
  return token;
}

/**
 * The student opens their link in their own browser (the teacher's cookies cleared) and presses Log in as <name>.
 * The first time, that opens account setup.
 */
export async function claimAs(page: Page, name: string, token: string) {
  await page.context().clearCookies();
  await page.goto(`/claim?token=${token}`);
  await settled(page);
  await page.getByRole("button", { name: `Log in as ${name}` }).click({ timeout: 30_000 });
  await expect(page).toHaveURL(/\/account\/setup/, { timeout: 30_000 });
}
