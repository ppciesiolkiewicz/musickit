import { createHash, randomBytes } from "node:crypto";
import type { Locator, Page } from "@playwright/test";
import { about, expect, step, test } from "./helpers/test";
import { asNewPlayer, newEmail } from "./helpers/auth";
import { db } from "./helpers/stripe";

// A teacher's students (src/features/students): adding one on /students, the claim link the student logs in with
// (/claim?token=…), and their first page (/welcome). The test server mails nothing, and a claim token is stored only as
// its hash, so a test that follows the link puts a token of its own on the student's claim row (setClaimToken), the
// way the teacher's email would carry one. The teacher and the student share one browser here, one after the other:
// clearing the cookies stands for the student opening the link on their own device.

test.use({ launchOptions: { slowMo: 150 } });

const today = () => new Date().toLocaleDateString("en-CA"); // yyyy-mm-dd, the device's date as the page sends it

/** A signed-in teacher on Teacher Basic (15 students), set up through the API. */
const asTeacher = (page: Page, tag: string) => asNewPlayer(page, { planId: "teacher-basic", billing: "year" }, tag);

/** Adds a student through the route the form calls, with guitar answered. */
async function addByApi(page: Page, name: string, email: string) {
  const res = await page.request.post("/api/students", {
    data: { name, email, today: today(), days: [0, 1, 2, 3, 4, 5, 6], answers: { areas: ["guitar"], topics: { "guitar-scales": 1, "guitar-basic-chords": 1 } } },
  });
  expect(res.ok(), `add: ${await res.text()}`).toBe(true);
  return res.json();
}

/** Replaces the student's newest claim token with one the test knows, and answers it. */
async function setClaimToken(email: string): Promise<string> {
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

/** The open Add a student modal. */
const addModal = (page: Page) => page.getByRole("dialog", { name: "Add a student" });

/** Presses Next until the modal's title is `title`, answering what a screen needs on the way. */
async function nextUntil(modal: Locator, title: RegExp | string) {
  for (let i = 0; i < 12; i++) {
    if (await modal.getByRole("heading", { name: title }).isVisible()) return;
    // a topic screen for a student needs a level first
    const level = modal.getByRole("radio", { name: /Beginner/ });
    if ((await level.isVisible()) && (await level.getAttribute("aria-checked")) !== "true") await level.click();
    await modal.getByRole("button", { name: "Next", exact: true }).click();
  }
  await expect(modal.getByRole("heading", { name: title })).toBeVisible();
}

test(
  "a teacher adds a student, and the student logs in with the link and opens their plan",
  about(
    "A guitar teacher adds a new student, Ana, on the Students page: her name and email, what she plays, her level " +
      "and her practice days. Ana's row then says she hasn't opened the link yet. Ana opens the link from her email " +
      "and logs in with one press. Before her plan she sets up her account: her name (the teacher's spelling, hers to " +
      "change), the terms and the voice-care box, but no plan to pick, since her teacher's plan covers her. Then her " +
      "welcome page leads to her practice plan.",
  ),
  async ({ page }) => {
    // eight screens of the form, then the student's side
    test.setTimeout(180_000);
    const studentEmail = newEmail("student-ana");
    await step("A teacher on Teacher Basic opens Students", async () => {
      await asTeacher(page, "teacher-add");
      await page.goto("/students");
      await expect(page.getByRole("button", { name: "Add a student" })).toBeVisible({ timeout: 30_000 });
    });

    const modal = addModal(page);
    await step(
      "Add a student: her name and email",
      async () => {
        await page.getByRole("button", { name: "Add a student" }).click();
        await expect(modal.getByRole("heading", { name: "Who is your student?" })).toBeVisible();
        await modal.getByLabel("First name or nickname").fill("Ana");
        await modal.getByLabel("Email address").fill(studentEmail);
        await modal.getByRole("button", { name: "Next", exact: true }).click();
      },
      "Both are needed: the email is where the log-in link goes.",
    );

    await step(
      "She plays guitar",
      async () => {
        await expect(modal.getByRole("heading", { name: "What does your student play?" })).toBeVisible();
        const guitar = modal.getByRole("checkbox", { name: /Guitar/ });
        if ((await guitar.getAttribute("aria-checked")) !== "true") await guitar.click();
        await expect(guitar).toHaveAttribute("aria-checked", "true");
        await modal.getByRole("button", { name: "Next", exact: true }).click();
      },
      "Guitar is ticked when the screen opens; a press would untick it.",
    );

    await step(
      "Her level on guitar: Beginner",
      async () => {
        await expect(modal.getByRole("heading", { name: "Guitar: where is your student now?" })).toBeVisible();
        await modal.getByRole("radio", { name: /Beginner/ }).click();
        await modal.getByRole("button", { name: "Next", exact: true }).click();
      },
      "The level fills in the guitar topics; the teacher could change any of them here.",
    );

    await step("The rest of the questions keep their answers", () => nextUntil(modal, "Which days does your student practice?"));

    await step(
      "Practice days: every day, as it opens",
      async () => {
        await modal.getByRole("button", { name: "Next", exact: true }).click();
        await expect(modal.getByRole("heading", { name: "Add Ana" })).toBeVisible();
        await expect(modal.getByText(`emails ${studentEmail} a link to log in`)).toBeVisible();
      },
      "The last screen says what Add student does before anything is made.",
    );

    await step(
      "Add student: Ana is on the list, not opened yet",
      async () => {
        await modal.getByRole("button", { name: "Add student", exact: true }).click();
        await expect(modal).toBeHidden({ timeout: 30_000 });
        await expect(page.getByText(studentEmail)).toBeVisible();
        await expect(page.getByText("Not opened yet")).toBeVisible();
        await expect(page.getByRole("button", { name: /Send the link again/ })).toBeVisible();
      },
      "Her account is made, with a plan for her first week, and the link is emailed to her.",
    );

    const token = await setClaimToken(studentEmail);
    await step(
      "Ana opens the link on her own device",
      async () => {
        await page.context().clearCookies();
        await page.goto(`/claim?token=${token}`);
        await expect(page.getByText("This is Ana's attunr account. Your teacher made it for you.")).toBeVisible({ timeout: 30_000 });
      },
      "The page only reads whose account it is; nothing is used up until she presses the button.",
    );

    await step(
      "Log in as Ana opens account setup, with no plan to pick",
      async () => {
        await page.getByRole("button", { name: "Log in as Ana" }).click();
        await expect(page).toHaveURL(/\/account\/setup\?next=%2Fwelcome$/, { timeout: 30_000 });
        await expect(page.getByLabel("First name or nickname")).toHaveValue("Ana", { timeout: 30_000 });
        await expect(page.getByText("Plan", { exact: true })).toHaveCount(0);
        await expect(page.getByRole("radio")).toHaveCount(0);
      },
      "Her name is the one her teacher typed; she can keep it or change it.",
    );

    await step(
      "She agrees to the terms and the voice care, and continues",
      async () => {
        await page.getByRole("checkbox", { name: /I agree to the terms of use/ }).check();
        await page.getByRole("checkbox", { name: /look after my voice/ }).check();
        await page.getByRole("button", { name: "Continue", exact: true }).click();
      },
      "The same boxes every new account ticks; the plan part is left out for a teacher's student.",
    );

    await step("Her welcome page", async () => {
      await expect(page).toHaveURL(/\/welcome$/, { timeout: 30_000 });
      await expect(page.getByRole("heading", { name: "Hello, Ana" })).toBeVisible({ timeout: 30_000 });
      const session = await (await page.request.get("/api/auth/session")).json();
      expect([session.account.needsSetup, session.account.taught]).toEqual([false, true]);
    });

    await step("Open your practice plan", async () => {
      await page.getByRole("link", { name: "Open your practice plan" }).click();
      await expect(page).toHaveURL(/\/plan$/, { timeout: 30_000 });
      const session = await (await page.request.get("/api/auth/session")).json();
      expect(session.account.email).toBe(studentEmail);
    });

    await step(
      "The used link says it's gone",
      async () => {
        await page.goto(`/claim?token=${token}`);
        await expect(page.getByRole("link", { name: "Log in" })).toBeVisible({ timeout: 30_000 });
        await expect(page.getByRole("button", { name: "Log in as Ana" })).toHaveCount(0);
      },
      "A link logs in once; after that it points to the normal Log in.",
    );
  },
);

test(
  "the teacher sees when the student opened the link",
  about(
    "A teacher adds a student. Once the student has logged in with the link, the teacher's Students page shows the " +
      "date they opened it, and Send the link again is gone from their row.",
  ),
  async ({ page }) => {
    const studentEmail = newEmail("student-ben");
    const teacherCookies = await step("A teacher adds Ben", async () => {
      await asTeacher(page, "teacher-opened");
      await addByApi(page, "Ben", studentEmail);
      return page.context().cookies();
    });

    await step("Ben logs in with his link", async () => {
      const token = await setClaimToken(studentEmail);
      await page.context().clearCookies();
      await page.goto(`/claim?token=${token}`);
      await page.getByRole("button", { name: "Log in as Ben" }).click({ timeout: 30_000 });
      // opening the link is enough, before setup
      await expect(page).toHaveURL(/\/account\/setup/, { timeout: 30_000 });
    });

    await step(
      "The teacher's list says he opened the link today",
      async () => {
        // back in the teacher's browser
        await page.context().clearCookies();
        await page.context().addCookies(teacherCookies);
        await page.goto("/students");
        await expect(page.getByText(studentEmail)).toBeVisible({ timeout: 30_000 });
        await expect(page.getByText(/Opened the link on/)).toBeVisible();
        await expect(page.getByRole("button", { name: /Send the link again/ })).toHaveCount(0);
      },
      "Send the link again shows only until the link is opened.",
    );
  },
);

test(
  "the first screen holds a teacher back until the name and a whole email are typed",
  about(
    "A teacher starts adding a student and types only part of the email. Next stays off; leaving the email field " +
      "shows a line saying to type the whole address. Fixing it turns Next on.",
  ),
  async ({ page }) => {
    await step("A teacher opens Add a student", async () => {
      await asTeacher(page, "teacher-check");
      await page.goto("/students");
      await page.getByRole("button", { name: "Add a student" }).click({ timeout: 30_000 });
    });

    const modal = addModal(page);
    const next = modal.getByRole("button", { name: "Next", exact: true });
    await step("Nothing typed: Next is off", async () => {
      await expect(next).toBeDisabled();
    });

    await step(
      "A name and half an email: Next stays off, and a line says why",
      async () => {
        await modal.getByLabel("First name or nickname").fill("Cleo");
        await modal.getByLabel("Email address").fill("cleo@");
        await modal.getByLabel("First name or nickname").click();
        await expect(modal.getByText("Type the whole email address, like ann@school.com.")).toBeVisible();
        await expect(next).toBeDisabled();
      },
      "The line waits until the email field is left, so it doesn't nag while the address is typed.",
    );

    await step("The whole email: the line goes and Next is on", async () => {
      await modal.getByLabel("Email address").fill(newEmail("cleo"));
      await expect(modal.getByText("Type the whole email address, like ann@school.com.")).toBeHidden();
      await expect(next).toBeEnabled();
    });
  },
);

test(
  "a student's own account can't open the Students page",
  about(
    "A student a teacher added logs in and goes to /students by its address. The page says why there is nothing for " +
      "them there, and no Add a student button shows.",
  ),
  async ({ page }) => {
    test.setTimeout(120_000);
    const studentEmail = newEmail("student-dan");
    await step("A teacher adds Dan; Dan logs in with his link and sets up", async () => {
      await asTeacher(page, "teacher-dan");
      await addByApi(page, "Dan", studentEmail);
      const token = await setClaimToken(studentEmail);
      await page.context().clearCookies();
      await page.goto(`/claim?token=${token}`);
      await page.getByRole("button", { name: "Log in as Dan" }).click({ timeout: 30_000 });
      await expect(page).toHaveURL(/\/account\/setup/, { timeout: 30_000 });
      // setup through its route (the first test goes through the form)
      const setup = await page.request.post("/api/account/setup", { data: { name: "Dan", acceptTerms: true, emailUpdates: false } });
      expect(setup.ok(), `setup: ${await setup.text()}`).toBe(true);
    });

    await step(
      "Dan opens /students",
      async () => {
        await page.goto("/students");
        await expect(page.getByRole("button", { name: "Add a student" })).toHaveCount(0);
        await expect(page.locator("main")).toContainText(/teacher/i, { timeout: 30_000 });
      },
      "The page says why, never a blank page; the routes also refuse a student's account (403).",
    );

    await step("The students route refuses him", async () => {
      const res = await page.request.get(`/api/students?today=${today()}`);
      expect(res.status()).toBe(403);
    });
  },
);
