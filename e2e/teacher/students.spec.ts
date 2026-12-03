import type { Locator, Page } from "@playwright/test";
import { about, expect, settled, step, test } from "../helpers/test";
import { newEmail } from "../helpers/auth";
import { addByApi, asTeacher, claimAs, setClaimToken } from "../helpers/students";

// A teacher and their students (src/features/students): adding one on /students with the Add a student form, and the
// list that shows whether each student has opened their link. What the student sees is e2e/student/.

test.use({ launchOptions: { slowMo: 150 } });

/** The open Add a student modal (another dialog, Quick record, is on every page). */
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

test.describe("Happy path", () => {
  test(
    "a teacher adds a student with the Add a student form",
    about(
      "A guitar teacher adds a new student, Ana, on the Students page: her name and email, what she plays, her level " +
        "and her practice days. The last screen says what Add student does. After it, Ana is on the list, her row " +
        "saying she hasn't opened the link yet, with Send the link again beside it.",
    ),
    async ({ page }) => {
      // eight screens of the form
      test.setTimeout(150_000);
      const studentEmail = newEmail("student-ana");
      await step("A teacher on Teacher Basic opens Students", async () => {
        await asTeacher(page, "teacher-add");
        await page.goto("/students");
        await expect(page.getByRole("button", { name: "Add a student" })).toBeVisible({ timeout: 30_000 });
        await settled(page);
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

      await step(
        "Ben logs in with his link",
        async () => claimAs(page, "Ben", await setClaimToken(studentEmail)),
        "Opening the link is enough; he hasn't set up his account yet.",
      );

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
});

test.describe("Edge cases", () => {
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
        await expect(page.getByRole("button", { name: "Add a student" })).toBeVisible({ timeout: 30_000 });
        await settled(page);
        await page.getByRole("button", { name: "Add a student" }).click();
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
});
