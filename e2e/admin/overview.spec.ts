import type { Page } from "@playwright/test";
import { about, expect, step, test } from "../helpers/test";
import { account, newEmail, signIn } from "../helpers/auth";
import { db } from "../helpers/stripe";

// The admin overview (/admin/admin/overview): the business in numbers. The test server is `next dev`, where
// /admin/admin lets anyone in, so the test's own browser reads the page.
// Every test and both projects share one database, and other specs make accounts while these run, so a count of
// accounts is checked as "at least what it was, plus mine". Money is checked exactly: each test pays in a currency no
// other test uses (one per project, so desktop and phone don't add to each other's sum), and removes its rows after.
// Payments and paid lessons have no writer but Stripe's webhook, so they are written to the database.

/** The number the page shows for `name` (`data-stat` on the page). */
const stat = (page: Page, name: string) => page.locator(`[data-stat="${name}"]`);

async function openOverview(page: Page) {
  await page.goto("/admin/admin/overview");
  // the first visit compiles the page on the dev server
  await expect(stat(page, "accounts-total")).toBeVisible({ timeout: 30_000 });
}

async function numbers(page: Page, names: string[]): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const name of names) out[name] = (await stat(page, name).count()) ? Number(await stat(page, name).innerText()) : 0;
  return out;
}

async function setUp(page: Page, name: string, planId: string) {
  const res = await page.request.post("/api/account/setup", {
    data: { name, planId, billing: "year", emailUpdates: false, acceptTerms: true, reminder: { enabled: false, time: "18:00", zone: "UTC" } },
  });
  expect(res.ok(), `setup: ${await res.text()}`).toBe(true);
}

/** Currencies only these tests pay in: [subscription payments, paid lessons], by project. */
const CURRENCY: Record<string, [string, string]> = { desktop: ["sek", "dkk"], phone: ["nok", "chf"] };
const currencies = () => CURRENCY[test.info().project.name] ?? ["pln", "czk"];

const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

test.describe("Happy path", () => {
  test(
    "a new account is counted, as in setup until it chooses a plan",
    about(
      "An admin watches the numbers while a person signs up. The new account adds to all accounts, to this week's sign-ups and to those still in setup; once it chooses a plan it leaves setup and is counted under that plan.",
    ),
    async ({ page }) => {
      const NAMES = ["accounts-total", "accounts-week", "accounts-month", "accounts-setup", "plan-student", "role-student"];
      const before = await step("The admin reads the numbers", async () => {
        await openOverview(page);
        return numbers(page, NAMES);
      });

      await step("A person signs up and stops before choosing a plan", async () => {
        const a = await signIn(page, newEmail("overview-new"));
        expect(a.needsSetup).toBe(true);
      });

      const inSetup = await step("The account is counted, and as still in setup", async () => {
        await openOverview(page);
        const now = await numbers(page, NAMES);
        expect(now["accounts-total"]).toBeGreaterThanOrEqual(before["accounts-total"] + 1);
        expect(now["accounts-week"]).toBeGreaterThanOrEqual(before["accounts-week"] + 1);
        expect(now["accounts-month"]).toBeGreaterThanOrEqual(before["accounts-month"] + 1);
        expect(now["accounts-setup"]).toBeGreaterThanOrEqual(1);
        expect(now["role-student"]).toBeGreaterThanOrEqual(before["role-student"] + 1);
        return now;
      });

      await step("This week's bar in Sign-ups by week has it too", async () => {
        const week = page.locator("[data-week]").last();
        await week.scrollIntoViewIfNeeded();
        expect(Number(await week.locator("span").last().innerText())).toBeGreaterThanOrEqual(1);
        await expect(page.locator("[data-week]")).toHaveCount(12);
      });

      await step("They choose the Student plan, and are counted under it", async () => {
        await setUp(page, "Overview Player", "student");
        await openOverview(page);
        const now = await numbers(page, NAMES);
        expect(now["plan-student"]).toBeGreaterThanOrEqual(before["plan-student"] + 1);
        expect(now["accounts-total"]).toBeGreaterThanOrEqual(inSetup["accounts-total"]);
      });
    },
  );

  test(
    "subscription payments are summed by currency, for the last 30 days and for all time",
    about(
      "A player has paid three invoices: one this week, one two months ago, and the free first invoice of their trial. The overview adds the two real payments up for all time and shows only this week's under the last 30 days. The trial's invoice of 0 is not a payment.",
    ),
    async ({ page }) => {
      const [currency] = currencies();
      const CODE = currency.toUpperCase();
      const tag = `in_e2e_ov_${test.info().project.name}_`;
      const sql = db();
      try {
        await step("A player with a subscription has paid twice, after a free trial invoice", async () => {
          const a = await signIn(page, newEmail("overview-pay"));
          await setUp(page, "Paying Player", "student");
          await sql`delete from payments where id like ${tag + "%"}`;
          await sql`update users set stripe_customer_id = ${"cus_e2e_ov_" + a.id}, subscription_status = 'active' where id = ${a.id}`;
          const row = (n: number, cents: number, paidAt: Date) => sql`
            insert into payments (id, user_id, stripe_customer_id, plan_id, billing, amount_cents, currency, reason, paid_at)
            values (${tag + n}, ${a.id}, ${"cus_e2e_ov_" + a.id}, 'student', 'month', ${cents}, ${currency}, 'subscription_cycle', ${paidAt})`;
          await row(1, 1250, daysAgo(2));
          await row(2, 3000, daysAgo(60));
          await row(3, 0, daysAgo(90));
        });

        await step("Money shows both payments for all time and one for the last 30 days", async () => {
          await openOverview(page);
          await stat(page, "payments-all").scrollIntoViewIfNeeded();
          await expect(stat(page, "payments-all")).toContainText(`${CODE} 42.50`);
          await expect(stat(page, "payments-month")).toContainText(`${CODE} 12.50`);
          await expect(stat(page, "payments-month")).not.toContainText(`${CODE} 42.50`);
        });

        await step("The player's subscription is counted as Active", async () => {
          expect(Number(await stat(page, "subscription-active").innerText())).toBeGreaterThanOrEqual(1);
          await expect(page.getByRole("region", { name: "Money" }).getByText("Past due")).toBeVisible();
        });
      } finally {
        await sql`delete from payments where id like ${tag + "%"}`;
        await sql.end();
      }
    },
  );

  test(
    "a teacher's students are counted and the teacher's name opens their account page",
    about(
      "A teacher has twelve students. The overview lists the teacher under Students per teacher with that count, and the name opens the teacher's account page.",
    ),
    async ({ page }) => {
      const name = `Teacher ${Math.random().toString(36).slice(2, 8)}`;
      const teacher = await step("A teacher with twelve students", async () => {
        await signIn(page, newEmail("overview-teacher"));
        await setUp(page, name, "teacher-basic");
        const a = await account(page);
        const sql = db();
        try {
          for (let i = 0; i < 12; i++) {
            const [s] = await sql<{ id: string }[]>`insert into users (email, name, role, plan_id) values (${newEmail("overview-student")}, ${"Student " + i}, 'student', 'taught') returning id`;
            await sql`insert into teacher_students (teacher_id, student_id) values (${a.id}, ${s.id})`;
          }
        } finally {
          await sql.end();
        }
        return a;
      });

      const card = page.getByRole("region", { name: "Teachers" });
      await step("Teachers lists them with 12 students", async () => {
        await openOverview(page);
        await card.scrollIntoViewIfNeeded();
        const row = card.locator("li").filter({ hasText: name });
        await expect(row).toContainText("12 students");
        expect(Number(await stat(page, "teachers").innerText())).toBeGreaterThanOrEqual(1);
        expect(Number(await stat(page, "students-taught").innerText())).toBeGreaterThanOrEqual(12);
      });

      await step("The teacher's name opens their account page", async () => {
        await card.getByRole("link", { name }).click();
        await expect(page).toHaveURL(new RegExp(`/admin/admin/users/${teacher.id}$`), { timeout: 30_000 });
        await expect(page.getByRole("heading", { name })).toBeVisible({ timeout: 30_000 });
      });
    },
  );
});

test.describe("Edge cases", () => {
  test(
    "a paid lesson is counted as sold, then as refund owed, then as refunded",
    about(
      "A student paid for a lesson through the app, the lesson was cancelled, and we refunded it. The overview counts the sale and the money, moves it to Refund owed when the refund is due and to Refunded once it is marked.",
    ),
    async ({ page }) => {
      const [, currency] = currencies();
      const CODE = currency.toUpperCase();
      const tag = `e2e-ov-lesson-${test.info().project.name}`;
      const sql = db();
      const NAMES = ["lessons-sold", "lessons-month", "lessons-owed", "lessons-refunded"];
      try {
        await sql`delete from bookings where note = ${tag}`;
        await openOverview(page);
        const before = await numbers(page, NAMES);

        await step("A student pays for one lesson", async () => {
          await sql`
            insert into bookings (id, teacher_name, teacher_email, student_name, student_email, name, minutes, price_cents, pay, starts_at, ends_at, state, note, paid_cents, currency, paid_at)
            values (gen_random_uuid(), 'E2E Teacher', 'e2e-teacher@example.com', 'E2E Student', 'e2e-student@example.com', 'One lesson', 30, 5000, 'here', ${daysAgo(-3)}, ${daysAgo(-3)}, 'booked', ${tag}, 5000, ${currency}, ${daysAgo(1)})`;
          await openOverview(page);
          await stat(page, "lessons-paid").scrollIntoViewIfNeeded();
          await expect(stat(page, "lessons-paid")).toContainText(`${CODE} 50.00`);
          const now = await numbers(page, NAMES);
          expect(now["lessons-sold"]).toBeGreaterThanOrEqual(before["lessons-sold"] + 1);
          expect(now["lessons-month"]).toBeGreaterThanOrEqual(before["lessons-month"] + 1);
        });

        await step("The lesson is cancelled: a refund is owed", async () => {
          await sql`update bookings set state = 'cancelled', cancelled_at = now(), cancelled_by = 'teacher', refund_owed_at = now() where note = ${tag}`;
          await openOverview(page);
          expect((await numbers(page, NAMES))["lessons-owed"]).toBeGreaterThanOrEqual(1);
        });

        await step("The refund is marked: it is counted as refunded", async () => {
          await sql`update bookings set refunded_at = now() where note = ${tag}`;
          await openOverview(page);
          const now = await numbers(page, NAMES);
          expect(now["lessons-refunded"]).toBeGreaterThanOrEqual(before["lessons-refunded"] + 1);
          // still a sale: the money was paid
          await expect(stat(page, "lessons-paid")).toContainText(`${CODE} 50.00`);
        });
      } finally {
        await sql`delete from bookings where note = ${tag}`;
        await sql.end();
      }
    },
  );

  test(
    "the overview links to the pages its numbers come from",
    about("An admin reading the numbers wants the list behind them. Each part of the overview links to its page: Users, Paid lessons and Messages; and Overview is a tab of the admin pages."),
    async ({ page }) => {
      await step("The overview opens from the admin tabs", async () => {
        await page.goto("/admin/admin");
        await page.getByRole("navigation", { name: "Admin" }).getByRole("link", { name: "Overview" }).click();
        await expect(page).toHaveURL(/\/admin\/admin\/overview$/, { timeout: 30_000 });
        await expect(stat(page, "accounts-total")).toBeVisible({ timeout: 30_000 });
      });

      await step("Accounts links to Users, Money to Paid lessons and Use to Messages", async () => {
        await expect(page.getByRole("region", { name: "Accounts" }).getByRole("link", { name: "Users" })).toHaveAttribute("href", "/admin/admin/users");
        await expect(page.getByRole("region", { name: "Money" }).getByRole("link")).toHaveAttribute("href", "/admin/admin/bookings");
        await expect(page.getByRole("region", { name: "Use" }).getByRole("link", { name: "Messages" })).toHaveAttribute("href", "/admin/admin/messages");
      });
    },
  );
});
