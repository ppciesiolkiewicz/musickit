import type { Page } from "@playwright/test";
import { about, expect, getJson, settled, step, test } from "../helpers/test";
import { asNewPlayer, newEmail } from "../helpers/auth";
import { db } from "../helpers/stripe";

// Logging in through the /login form, as a person does: their email, then the 6-digit code. The test server sends no
// email (RESEND_API_KEY is empty in .env.e2e), so the page shows the code in its development notice, and the test
// types that code in, as a person would type it from the email.

test.use({ launchOptions: { slowMo: 150 } });

/** Fills the email on /login and sends it; answers the code the development notice shows. */
async function askForCode(page: Page, email: string): Promise<string> {
  await settled(page);
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Email me a log-in link" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible({ timeout: 30_000 });
  const notice = page.getByText(/The code is \d{6}/);
  await expect(notice).toBeVisible();
  return (await notice.textContent())!.match(/The code is (\d{6})/)![1];
}

test.describe("Happy path", () => {
  test(
    "a new email logs in with its code and is asked to set up the account",
    about(
      "Someone who has never used attunr opens Log in and types their email. The page says to check their email and " +
        "asks for the code; typing it logs them in and opens account setup, where a new account picks its plan.",
    ),
    async ({ page }) => {
      const email = newEmail("login-new");
      await step("Open Log in", async () => {
        await page.goto("/login");
        await expect(page.getByRole("button", { name: "Email me a log-in link" })).toBeVisible({ timeout: 30_000 });
      });

      const code = await step(
        "Type a new email and ask for a log-in link",
        () => askForCode(page, email),
        "No email goes out from the test server; the yellow development notice shows the code the email would carry.",
      );

      await step("Type the code and press Log in", async () => {
        await page.getByLabel("Code").fill(code);
        await page.getByRole("button", { name: "Log in", exact: true }).click();
      });

      await step(
        "A new account goes to account setup",
        async () => {
          await expect(page).toHaveURL(/\/account\/setup/, { timeout: 30_000 });
          const { body: session } = await getJson<{ account: Record<string, unknown> | null }>(page, "/api/auth/session");
          expect(session.account?.email).toBe(email);
          expect(session.account?.needsSetup).toBe(true);
        },
        "The session now belongs to the new email, and it has no plan yet.",
      );
    },
  );

  test(
    "a signed-out visit to a private page asks to log in, then comes back to it",
    about(
      "A teacher who is signed out opens the Students page from a bookmark. They are sent to Log in first; after the " +
        "code they land back on Students, not on a default page.",
    ),
    async ({ page }) => {
      test.setTimeout(120_000);
      const email = await step("A teacher with a set-up account, signed out", async () => {
        const { email } = await asNewPlayer(page, { planId: "teacher-basic", billing: "year" }, "login-back");
        await page.context().clearCookies();
        // the setup's own log-in email was a moment ago, and a new one waits a minute: forget it, as if the minute had passed
        const sql = db();
        try {
          await sql`delete from auth_tokens where email = ${email} and kind = 'email_link'`;
        } finally {
          await sql.end();
        }
        return email;
      });

      await step(
        "Opening /students goes to Log in",
        async () => {
          await page.goto("/students");
          await expect(page).toHaveURL(/\/login\?next=%2Fstudents|\/login\?next=\/students/, { timeout: 30_000 });
        },
        "The address keeps where they were going, in next=.",
      );

      const code = await step("Ask for a log-in link", () => askForCode(page, email));

      await step("The code logs in and opens Students", async () => {
        await page.getByLabel("Code").fill(code);
        await page.getByRole("button", { name: "Log in", exact: true }).click();
        await expect(page).toHaveURL(/\/students$/, { timeout: 30_000 });
        // the list loads after the page; slow while the other tests run
        await expect(page.getByRole("button", { name: "Add a student" })).toBeVisible({ timeout: 60_000 });
      });
    },
  );

  test(
    "Log out on the account page signs out, and private pages ask to log in again",
    about(
      "A player presses Log out on their account page. They land on the home page, signed out, and their practice plan " +
        "page now asks them to log in.",
    ),
    async ({ page }) => {
      await step("A signed-in player opens their account page", async () => {
        await asNewPlayer(page, undefined, "logout");
        await page.goto("/account");
        await expect(page.getByRole("button", { name: "Log out" })).toBeVisible({ timeout: 30_000 });
        await settled(page);
      });

      await step("Press Log out", async () => {
        await page.getByRole("button", { name: "Log out" }).click();
        await expect(page).toHaveURL(/\/$/, { timeout: 30_000 });
        const { body: session } = await getJson<{ account: Record<string, unknown> | null }>(page, "/api/auth/session");
        expect(session.account).toBeNull();
      });

      await step("The practice plan page asks to log in", async () => {
        await page.goto("/plan");
        await expect(page).toHaveURL(/\/login/, { timeout: 30_000 });
      });
    },
  );
});

test.describe("Edge cases", () => {
  test(
    "a wrong code is refused, and the right one still works after",
    about(
      "A person mistypes the code from the email. The page says the code is wrong and keeps them on Log in, still " +
        "signed out. Typing the right code then logs them in.",
    ),
    async ({ page }) => {
      const email = newEmail("login-wrong");
      await page.goto("/login");
      const code = await step("Ask for a log-in link", () => askForCode(page, email));
      const wrong = code === "000000" ? "111111" : "000000";

      await step(
        "Type a wrong code",
        async () => {
          await page.getByLabel("Code").fill(wrong);
          await page.getByRole("button", { name: "Log in", exact: true }).click();
          await expect(page.locator("form").getByText(/code/i).last()).toBeVisible();
          await expect(page).toHaveURL(/\/login/);
        },
        "A line under the code says what went wrong, and nothing else changes.",
      );

      await step("Still signed out", async () => {
        const { body: session } = await getJson<{ account: Record<string, unknown> | null }>(page, "/api/auth/session");
        expect(session.account).toBeNull();
      });

      await step("The right code logs in", async () => {
        await page.getByLabel("Code").fill(code);
        await page.getByRole("button", { name: "Log in", exact: true }).click();
        await expect(page).toHaveURL(/\/account\/setup/, { timeout: 30_000 });
      });
    },
  );
});
