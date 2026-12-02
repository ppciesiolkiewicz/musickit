import { expect, test, type Page } from "@playwright/test";
import { account, asNewPlayer } from "./helpers/auth";
import { db } from "./helpers/stripe";

// The admin page of one account (/admin/admin/users/<id>) and the users list that links to it. The test server is
// `next dev`, where /admin/admin lets anyone in, so the player's own browser reads the admin pages.
// The player saves their plan document through PUT /api/me/documents/plan, as the app does; a teacher's comment and an
// old plan review have no player-facing writer (the owner's save can't add either), so they are written to the database.
// Every test is recorded: the videos land in test-results/ and in the HTML report (playwright-report/).

test.use({ video: "on", launchOptions: { slowMo: 150 } });

const ex = (title: string) => ({ title, cells: [] });
const DAYS = [
  { theme: "", exercises: [ex("Pentatonic box 1"), ex("Open chord changes")] },
  { theme: "", exercises: [ex("Alternate picking")] },
];
const plan = (id: string, title: string, startedOn: string, extra: Record<string, unknown> = {}) => ({
  id,
  startedOn,
  done: {},
  config: { title, days: DAYS },
  ...extra,
});

const NOTES = "Left-handed, plays a borrowed guitar.";
const FEEDBACK = "Day two ran long.";
const TEACHER = "Rushes the chord changes. Keep it slow.";
const WHY = "Too fast for me.";

/** The plan document a player would have after two questionnaires and two weeks of their own. */
const playerDoc = (suffix: string) => ({
  answers: { areas: ["guitar"], topics: { "guitar-scales": 2, "guitar-basic-chords": 1 }, minutes: 25, styles: "Blues", notes: NOTES },
  answersHistory: [
    { at: "2026-10-01T09:00:00Z", topics: { "guitar-scales": 1 } },
    { at: "2026-11-15T09:00:00Z", topics: { "guitar-scales": 2, "guitar-basic-chords": 1 } },
  ],
  current: plan(`own-${suffix}`, "Blues week", "2026-11-20", {
    done: { "0:1": true, "1:0": true },
    rated: { "0:1": { stars: 2, at: "2026-11-20T09:00:00Z" }, "1:0": { stars: 5, at: "2026-11-21T09:00:00Z" } },
    feedback: FEEDBACK,
  }),
  history: [plan(`old-${suffix}`, "First week", "2026-11-01")],
  given: [],
  teacherScores: [],
});

async function savePlanDoc(page: Page, data: unknown) {
  const res = await page.request.put("/api/me/documents/plan", { data: { data } });
  expect(res.ok(), `save: ${await res.text()}`).toBe(true);
}

/** Puts a teacher's week with a comment into the stored document, and an old review on the earlier plan. */
async function addTeacherWeekAndOldReview(userId: string, suffix: string) {
  const sql = db();
  try {
    const [row] = await sql<{ data: Record<string, unknown> }[]>`select data from user_documents where user_id = ${userId} and kind = 'plan'`;
    const doc = row.data as { history: Record<string, unknown>[]; given: unknown[] };
    doc.history[0] = { ...doc.history[0], review: { stars: 2, why: WHY, at: "2026-11-08T10:00:00Z" } };
    doc.given = [plan(`teacher-${suffix}`, "", "2026-11-25", { teacher: { madeAt: "2026-11-24T10:00:00Z", comment: TEACHER } })];
    await sql`update user_documents set data = ${sql.json(doc as never)}, version = version + 1 where user_id = ${userId} and kind = 'plan'`;
  } finally {
    await sql.end();
  }
}

/** The row of the users list for `email`: the <tbody> holding the name row and its fold. */
const userRow = (page: Page, email: string) => page.locator("tbody").filter({ has: page.getByRole("cell", { name: email, exact: true }) });

test("the users list counts an account's comments and its name opens the account's page", async ({ page }) => {
  const { email, account: a } = await asNewPlayer(page, undefined, "admin-list");
  await savePlanDoc(page, playerDoc("list"));

  const admin = page;
  await admin.goto("/admin/admin/users");
  const row = userRow(admin, email);
  await expect(row).toBeVisible({ timeout: 30_000 });
  // the questionnaire's notes and the player's notes on the week
  await expect(row.locator("summary")).toContainText("Guitar · 25 min a day · answered 2 times · 2 comments");

  await row.locator("summary").click();
  await expect(row.getByRole("link", { name: "Questionnaires, plans and comments" })).toHaveAttribute("href", `/admin/admin/users/${a.id}`);

  await row.getByRole("link", { name: "Test Player" }).click();
  // the first visit compiles the page on the dev server
  await expect(admin).toHaveURL(new RegExp(`/admin/admin/users/${a.id}$`), { timeout: 30_000 });
  await expect(admin.getByRole("heading", { name: "Test Player" })).toBeVisible();
  await expect(admin.getByText(email)).toBeVisible();

  await admin.getByRole("link", { name: "All users" }).click();
  await expect(admin).toHaveURL(/\/admin\/admin\/users$/, { timeout: 30_000 });
});

test("an account's page shows every comment, the questionnaires and every plan with its ratings", async ({ page }) => {
  const { account: a } = await asNewPlayer(page, undefined, "admin-page");
  await savePlanDoc(page, playerDoc("page"));
  await addTeacherWeekAndOldReview(a.id, "page");

  const admin = page;
  await admin.goto(`/admin/admin/users/${a.id}`);
  await expect(admin.getByRole("heading", { name: "Test Player" })).toBeVisible({ timeout: 30_000 });

  // Comments: the questionnaire's notes first, then each plan's, newest plan first
  const comments = admin.getByRole("heading", { name: "Comments" }).locator("+ ul > li");
  await expect(comments).toHaveCount(4);
  await expect(comments.nth(0)).toContainText("Player's notes in the questionnaire");
  await expect(comments.nth(0)).toContainText(NOTES);
  await expect(comments.nth(1)).toContainText("Teacher's comment on the week · Week from their teacher, started 2026-11-25");
  await expect(comments.nth(1)).toContainText(TEACHER);
  await expect(comments.nth(2)).toContainText("Player's notes on the week · Blues week, started 2026-11-20");
  await expect(comments.nth(2)).toContainText(FEEDBACK);
  await expect(comments.nth(3)).toContainText("Player's plan review · First week, started 2026-11-01");
  await expect(comments.nth(3)).toContainText(WHY);

  // Questionnaire: the latest in full, the earlier one folded by date
  await expect(admin.getByText("Latest answers, 2026-11-15 · 25 min a day")).toBeVisible();
  await expect(admin.getByText("I play a few positions and the major scale")).toBeVisible();
  await expect(admin.getByText("Styles:")).toBeVisible();
  await expect(admin.getByText("Earlier answers. Only the topic lines are kept: styles and notes are those of the latest answers.")).toBeVisible();
  const earlier = admin.locator("details").filter({ has: admin.locator("summary", { hasText: /^2026-10-01$/ }) });
  await earlier.locator("summary").click();
  await expect(earlier.getByText("I play one pentatonic position")).toBeVisible();

  // Plans: newest start first, with what kind each is and how many are rated
  const plans = admin.getByRole("heading", { name: "Plans" }).locator("+ ul > li");
  await expect(plans).toHaveCount(3);
  await expect(plans.nth(0)).toContainText("Week from their teacher");
  await expect(plans.nth(0)).toContainText("started 2026-11-25 · 2 days · 0 of 3 exercises rated");
  await expect(plans.nth(1)).toContainText("Blues week");
  await expect(plans.nth(1)).toContainText("Own plan · started 2026-11-20 · 2 days · 2 of 3 exercises rated");
  await expect(plans.nth(2)).toContainText("First week");
  await expect(plans.nth(2)).toContainText("Plan review, 2026-11-08: 2★");

  const ratings = plans.nth(1).locator("details");
  await ratings.locator("summary", { hasText: "Ratings" }).click();
  await expect(ratings.getByText("Day 1, 2026-11-20:")).toBeVisible();
  await expect(ratings).toContainText("Open chord changes · 2★");
  await expect(ratings).toContainText("Day 2, 2026-11-21:");
  await expect(ratings).toContainText("Alternate picking · 5★");
  // a plan with nothing rated has no Ratings fold
  await expect(plans.nth(0).locator("details")).toHaveCount(0);
});

test("the player never sees the teacher's comment, and their next save keeps it but drops the old review", async ({ page }) => {
  const { email, account: a } = await asNewPlayer(page, undefined, "admin-save");
  await savePlanDoc(page, playerDoc("save"));
  await addTeacherWeekAndOldReview(a.id, "save");

  // the player's own copy comes without the teacher's comment
  const got = await page.request.get("/api/me/documents/plan");
  expect(got.ok()).toBe(true);
  const own = (await got.json()) as { data: { given: { teacher?: { comment?: string } }[] }; version: number };
  expect(own.data.given[0].teacher).toBeDefined();
  expect(own.data.given[0].teacher?.comment).toBeUndefined();
  expect(JSON.stringify(own.data)).not.toContain(TEACHER);

  // the player saves what they have
  const res = await page.request.put("/api/me/documents/plan", { data: { data: own.data, version: own.version } });
  expect(res.ok(), `save: ${await res.text()}`).toBe(true);

  const admin = page;
  await admin.goto(`/admin/admin/users/${a.id}`);
  await expect(admin.getByRole("heading", { name: "Test Player" })).toBeVisible({ timeout: 30_000 });
  const comments = admin.getByRole("heading", { name: "Comments" }).locator("+ ul > li");
  await expect(comments).toHaveCount(3);
  await expect(comments.getByText(TEACHER)).toBeVisible();
  await expect(admin.getByText(WHY)).toHaveCount(0);
  await expect(admin.getByText("Player's plan review")).toHaveCount(0);
  await expect(admin.getByText(/Plan review, /)).toHaveCount(0);

  await admin.goto("/admin/admin/users");
  await expect(userRow(admin, email).locator("summary")).toContainText("3 comments", { timeout: 30_000 });
});

test("a new account's page says there is nothing yet, and the list shows no count", async ({ page }) => {
  const { email } = await asNewPlayer(page, undefined, "admin-empty");
  const a = await account(page);

  const admin = page;
  await admin.goto(`/admin/admin/users/${a.id}`);
  await expect(admin.getByRole("heading", { name: "Test Player" })).toBeVisible({ timeout: 30_000 });
  await expect(admin.getByText("No comments yet.")).toBeVisible();
  await expect(admin.getByText("No questionnaire answers yet.")).toBeVisible();
  await expect(admin.getByText("No plans yet.")).toBeVisible();

  await admin.goto("/admin/admin/users");
  const summary = userRow(admin, email).locator("summary");
  await expect(summary).toHaveText("No questionnaire answers yet", { timeout: 30_000 });
});

// The page streams behind the admin layout, so `notFound()` answers 200 with the not-found page, not a 404 status.
test("an id with no account shows Page not found", async ({ page }) => {
  await page.goto("/admin/admin/users/00000000-0000-4000-8000-000000000000");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible({ timeout: 30_000 });
});
