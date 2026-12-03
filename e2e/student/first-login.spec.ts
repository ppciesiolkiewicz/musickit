import { about, expect, getJson, postJson, settled, step, test } from "../helpers/test";
import { newEmail } from "../helpers/auth";
import { addByApi, asTeacher, claimAs, setClaimToken, today } from "../helpers/students";

// A teacher's student, from the link in their email to their practice plan: /claim?token=…, account setup with no plan
// to pick, /welcome, /plan. Each test's teacher adds the student through the route the form calls (the form itself is
// e2e/teacher/). The teacher and the student share one browser, one after the other: clearing the cookies stands for
// the student opening the link on their own device.

test.use({ launchOptions: { slowMo: 150 } });

test.describe("Happy path", () => {
  test(
    "a student opens their link, sets up their account and opens their plan",
    about(
      "A guitar teacher has added Ana. Ana opens the link from her email: the page says whose account it is, and one " +
        "press logs her in. Before her plan she sets up her account: her name (the teacher's spelling, hers to " +
        "change), the terms and the voice-care box, but no plan to pick, since her teacher's plan covers her. Then " +
        "her welcome page leads to her practice plan.",
    ),
    async ({ page }) => {
      test.setTimeout(120_000);
      const studentEmail = newEmail("student-ana");
      const token = await step("A teacher has added Ana", async () => {
        await asTeacher(page, "teacher-of-ana");
        await addByApi(page, "Ana", studentEmail);
        return setClaimToken(studentEmail);
      });

      await step(
        "Ana opens the link on her own device",
        async () => {
          await page.context().clearCookies();
          await page.goto(`/claim?token=${token}`);
          await expect(page.getByText("This is Ana's attunr account. Your teacher made it for you.")).toBeVisible({ timeout: 30_000 });
          await settled(page);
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
        const { body: session } = await getJson<{ account: Record<string, unknown> | null }>(page, "/api/auth/session");
        expect([session.account?.needsSetup, session.account?.taught]).toEqual([false, true]);
      });

      await step("Open your practice plan", async () => {
        await page.getByRole("link", { name: "Open your practice plan" }).click();
        await expect(page).toHaveURL(/\/plan$/, { timeout: 30_000 });
        const { body: session } = await getJson<{ account: Record<string, unknown> | null }>(page, "/api/auth/session");
        expect(session.account?.email).toBe(studentEmail);
      });
    },
  );
});

test.describe("Edge cases", () => {
  test(
    "a used link says it's gone and points to Log in",
    about(
      "A student logs in with their link, then opens the same link again later. A link logs in once: the page now " +
        "says it has been used, and offers the normal Log in instead of logging them in again.",
    ),
    async ({ page }) => {
      const studentEmail = newEmail("student-eve");
      const token = await step("A teacher adds Eve, and Eve logs in with her link", async () => {
        await asTeacher(page, "teacher-of-eve");
        await addByApi(page, "Eve", studentEmail);
        const t = await setClaimToken(studentEmail);
        await claimAs(page, "Eve", t);
        return t;
      });

      await step(
        "The same link again",
        async () => {
          await page.context().clearCookies();
          await page.goto(`/claim?token=${token}`);
          await expect(page.getByRole("link", { name: "Log in" }).last()).toBeVisible({ timeout: 30_000 });
          await expect(page.getByRole("button", { name: "Log in as Eve" })).toHaveCount(0);
        },
        "Log in goes to the normal log-in page: her email already has the account.",
      );
    },
  );

  test(
    "a student's own account can't open the Students page",
    about(
      "A student a teacher added logs in and goes to /students by its address. The page says why there is nothing for " +
        "them there, and no Add a student button shows; the route behind it refuses them too.",
    ),
    async ({ page }) => {
      test.setTimeout(120_000);
      const studentEmail = newEmail("student-dan");
      await step("A teacher adds Dan; Dan logs in with his link and sets up", async () => {
        await asTeacher(page, "teacher-of-dan");
        await addByApi(page, "Dan", studentEmail);
        await claimAs(page, "Dan", await setClaimToken(studentEmail));
        // setup through its route (the happy path goes through the form)
        const setup = await postJson(page, "/api/account/setup", { name: "Dan", acceptTerms: true, emailUpdates: false });
        expect(setup.status, `setup: ${JSON.stringify(setup.body)}`).toBe(200);
      });

      await step(
        "Dan opens /students",
        async () => {
          await page.goto("/students");
          await expect(page.getByRole("button", { name: "Add a student" })).toHaveCount(0);
          await expect(page.locator("main")).toContainText(/teacher/i, { timeout: 30_000 });
        },
        "The page says why, never a blank page.",
      );

      await step("The students route refuses him", async () => {
        const res = await getJson(page, `/api/students?today=${today()}`);
        expect(res.status).toBe(403);
      });
    },
  );
});
