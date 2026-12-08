import type { Page } from "@playwright/test";
import { about, expect, step, test } from "../helpers/test";
import { asNewPlayer, newEmail, signIn } from "../helpers/auth";
import { db } from "../helpers/stripe";

// The admin health page (/admin/admin/health): one row per check, each OK, Warning or Problem, with what it found and
// what to do. The test server is `next dev`, where /admin/admin lets anyone in, so the test's own browser reads it.
// Every test and both projects share one database, so a test looks for the row it planted (by its email or id), not
// for a count. What a check looks for has no writer in the app a test could use (an old sign-up date, Stripe's
// statuses, a reminder's last send), so it is written to the database.

/** One check's row on the page. */
const check = (page: Page, id: string) => page.locator(`[data-check="${id}"]`);

async function openHealth(page: Page) {
  await page.goto("/admin/admin/health");
  // the first visit compiles the page on the dev server
  await expect(check(page, "settings")).toBeVisible({ timeout: 30_000 });
}

const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

test.describe("Happy path", () => {
  test(
    "an account more than 7 days in setup is flagged, with a link to its page",
    about(
      "A person signed up eight days ago and never chose a plan. The health page flags the account under setup with the day it signed up and a link to its page. Once the account has a plan, the row is gone.",
    ),
    async ({ page, context }) => {
      const email = newEmail("health-setup");
      const sql = db();
      try {
        const a = await step("A person signed up 8 days ago and stopped before choosing a plan", async () => {
          const a = await signIn(page, email);
          expect(a.needsSetup).toBe(true);
          await sql`update users set created_at = ${daysAgo(8)} where id = ${a.id}`;
          // the admin is someone else: an account in setup is held on /account/setup
          await context.clearCookies();
          return a;
        });

        const row = check(page, "setup");
        await step("Health flags the account and links to its page", async () => {
          await openHealth(page);
          await expect(row).toHaveAttribute("data-level", "warn");
          await expect(row).toContainText("Warning");
          await expect(row.getByRole("link", { name: email })).toHaveAttribute("href", `/admin/admin/users/${a.id}`);
          await expect(row.locator("li").filter({ hasText: email })).toContainText(`Signed up ${daysAgo(8).toISOString().slice(0, 10)}`);
        });

        await step("With a plan chosen, the account is no longer listed", async () => {
          await sql`update users set plan_id = 'student' where id = ${a.id}`;
          await openHealth(page);
          await expect(row).toBeVisible();
          await expect(row.getByText(email)).toHaveCount(0);
        });
      } finally {
        await sql.end();
      }
    },
  );

  test(
    "a failed subscription payment is a problem, and a Stripe customer with no subscription a warning",
    about(
      "One player's card failed, so Stripe marks their subscription past due. Another opened Checkout and never finished, so they have a Stripe customer and no subscription. The health page lists the first as a problem and the second as a warning, each linked to the account.",
    ),
    async ({ page, browser }) => {
      const sql = db();
      try {
        const late = await step("A player whose subscription is past due", async () => {
          const p = await asNewPlayer(page, undefined, "health-pastdue");
          await sql`update users set stripe_customer_id = ${"cus_e2e_h_" + p.account.id}, stripe_subscription_id = ${"sub_e2e_h_" + p.account.id}, subscription_status = 'past_due' where id = ${p.account.id}`;
          return p;
        });

        const left = await step("A player who opened Checkout and left", async () => {
          const other = await browser.newContext({ baseURL: test.info().project.use.baseURL });
          try {
            const p = await asNewPlayer(await other.newPage(), undefined, "health-checkout");
            await sql`update users set stripe_customer_id = ${"cus_e2e_h_" + p.account.id} where id = ${p.account.id}`;
            return p;
          } finally {
            await other.close();
          }
        });

        await step("Subscriptions past due is a problem and lists the first player", async () => {
          await openHealth(page);
          const row = check(page, "past-due");
          await expect(row).toHaveAttribute("data-level", "fail");
          await expect(row).toContainText("Problem");
          await expect(row.getByRole("link", { name: late.email })).toHaveAttribute("href", `/admin/admin/users/${late.account.id}`);
          await expect(row.getByText(left.email)).toHaveCount(0);
        });

        await step("Stripe customers with no subscription is a warning and lists the second", async () => {
          const row = check(page, "customer-no-status");
          await row.scrollIntoViewIfNeeded();
          await expect(row).toHaveAttribute("data-level", "warn");
          await expect(row.getByRole("link", { name: left.email })).toHaveAttribute("href", `/admin/admin/users/${left.account.id}`);
          await expect(row.getByText(late.email)).toHaveCount(0);
        });
      } finally {
        await sql.end();
      }
    },
  );

  test(
    "a message waiting more than 2 days is flagged and opens in Messages; a reply clears it",
    about(
      "A player wrote to us three days ago and nobody answered. The health page lists the message with the day it has waited since, and the row opens that thread in Messages. After we reply, the row is gone.",
    ),
    async ({ page }) => {
      const sql = db();
      try {
        const { email, threadId } = await step("A player wrote 3 days ago and has had no reply", async () => {
          const p = await asNewPlayer(page, undefined, "health-message");
          const at = daysAgo(3);
          const [t] = await sql<{ id: string }[]>`insert into message_threads (user_id, status, last_at, last_user_at, created_at) values (${p.account.id}, 'open', ${at}, ${at}, ${at}) returning id`;
          await sql`insert into messages (thread_id, from_admin, body, at) values (${t.id}, false, 'The metronome stops when I lock my phone.', ${at})`;
          return { email: p.email, threadId: t.id };
        });

        const row = check(page, "messages");
        await step("Health lists the message, linked to its thread", async () => {
          await openHealth(page);
          await row.scrollIntoViewIfNeeded();
          await expect(row).toHaveAttribute("data-level", "warn");
          await expect(row.getByRole("link", { name: email })).toHaveAttribute("href", `/admin/admin/messages?thread=${threadId}`);
          await expect(row.locator("li").filter({ hasText: email })).toContainText(`Waiting since ${daysAgo(3).toISOString().slice(0, 10)}`);
        });

        await step("After a reply, the message is no longer listed", async () => {
          await sql`insert into messages (thread_id, from_admin, body, at) values (${threadId}, true, 'Thanks, we are looking at it.', now())`;
          await sql`update message_threads set last_at = now(), last_admin_at = now() where id = ${threadId}`;
          await openHealth(page);
          await expect(row).toBeVisible();
          await expect(row.getByText(email)).toHaveCount(0);
        });
      } finally {
        await sql.end();
      }
    },
  );

  test(
    "server settings are listed by name, set or not, and never with a value",
    about(
      "An admin checks what the server is set up with. The health page names each setting and says whether it is set. The test server has a database and no email key, so DATABASE_URL reads set and RESEND_API_KEY not set. No value is ever on the page.",
    ),
    async ({ page }) => {
      const row = check(page, "settings");
      await step("Server settings names each setting and whether it is set", async () => {
        await openHealth(page);
        await row.scrollIntoViewIfNeeded();
        await expect(row.getByText("DATABASE_URL: set", { exact: true })).toBeVisible();
        await expect(row.getByText("RESEND_API_KEY: not set", { exact: true })).toBeVisible();
        // payments are off on this server, so the Stripe keys aren't asked for
        await expect(row.getByText("STRIPE_SECRET_KEY: not set, not needed", { exact: true })).toBeVisible();
      });

      await step("A missing setting is a warning here, since this is not the live site", async () => {
        await expect(row).toHaveAttribute("data-level", "warn");
        await expect(row).toContainText("RESEND_API_KEY");
      });

      await step("The database's address is nowhere on the page", async () => {
        const url = process.env.E2E_DATABASE_URL ?? "";
        expect(url).not.toBe("");
        const html = await page.content();
        expect(html).not.toContain(url);
        expect(html).not.toContain("postgres://");
      });
    },
  );

  test(
    "the exercise library is compared with the seed files, and Health is a tab of the admin pages",
    about(
      "An admin opens Health from the admin tabs. The page counts its checks, and the exercise library row says how the database stands against the seed files: all there, or how many are missing and the command that puts them in.",
    ),
    async ({ page }) => {
      await step("Health opens from the admin tabs", async () => {
        await page.goto("/admin/admin");
        await page.getByRole("navigation", { name: "Admin" }).getByRole("link", { name: "Health" }).click();
        await expect(page).toHaveURL(/\/admin\/admin\/health$/, { timeout: 30_000 });
        await expect(check(page, "settings")).toBeVisible({ timeout: 30_000 });
      });

      await step("Eight checks, counted in the line above them", async () => {
        await expect(page.locator("[data-check]")).toHaveCount(8);
        await expect(page.locator("[data-tally]")).toHaveText(/^(\d+ problems?, )?(\d+ warnings?, )?(\d+ OK)?$/);
      });

      await step("Exercise library says how the database stands against the seed files", async () => {
        const row = check(page, "library");
        await row.scrollIntoViewIfNeeded();
        await expect(row).toContainText(/seed exercises?/);
        if ((await row.getAttribute("data-level")) === "ok") await expect(row).toContainText("The database has all");
        else await expect(row).toContainText("Run npm run db:seed-blocks against this database.");
      });
    },
  );
});

test.describe("Edge cases", () => {
  test(
    "a payment with no account is listed with its amount",
    about(
      "A player paid and later deleted their account. The payment keeps its record with no account on it, and the health page lists it with the amount and the day it was paid, so a payment nobody can place is never missed.",
    ),
    async ({ page }) => {
      const id = `in_e2e_health_${Math.random().toString(36).slice(2, 10)}`;
      const sql = db();
      try {
        await step("A payment whose account was deleted", async () => {
          await sql`insert into payments (id, user_id, stripe_customer_id, amount_cents, currency, reason, paid_at) values (${id}, null, 'cus_e2e_health_gone', 1900, 'aud', 'subscription_cycle', ${daysAgo(1)})`;
        });

        await step("Payments with no account lists it with A$19.00 and the day", async () => {
          await openHealth(page);
          const row = check(page, "payments-no-user");
          await row.scrollIntoViewIfNeeded();
          await expect(row).toHaveAttribute("data-level", "warn");
          await expect(row.locator("li").filter({ hasText: id })).toContainText(`A$19.00 · paid ${daysAgo(1).toISOString().slice(0, 10)}`);
        });
      } finally {
        await sql`delete from payments where id = ${id}`;
        await sql.end();
      }
    },
  );

  test(
    "a daily reminder that is on with no email in 3 days is flagged until an email goes out",
    about(
      "A player turned their daily reminder on four days ago and no email has gone out. The health page lists the account under Daily reminders. Once the reminder has sent today, the account is no longer listed.",
    ),
    async ({ page }) => {
      const sql = db();
      try {
        const p = await step("A player whose reminder has been on for 4 days with no email", async () => {
          const p = await asNewPlayer(page, undefined, "health-reminder");
          await sql`
            insert into reminders (user_id, enabled, time, zone, sent_on, updated_at) values (${p.account.id}, true, '18:00', 'UTC', null, ${daysAgo(4)})
            on conflict (user_id) do update set enabled = true, sent_on = null, updated_at = ${daysAgo(4)}`;
          return p;
        });

        const row = check(page, "reminders");
        await step("Daily reminders lists the account, linked to its page", async () => {
          await openHealth(page);
          await row.scrollIntoViewIfNeeded();
          await expect(row).not.toHaveAttribute("data-level", "ok");
          await expect(row.getByRole("link", { name: p.email })).toHaveAttribute("href", `/admin/admin/users/${p.account.id}`);
          await expect(row.locator("li").filter({ hasText: p.email })).toContainText("No email yet");
        });

        await step("After today's email, the account is no longer listed", async () => {
          await sql`update reminders set sent_on = ${new Date().toISOString().slice(0, 10)} where user_id = ${p.account.id}`;
          await openHealth(page);
          await expect(row).toBeVisible();
          await expect(row.getByText(p.email)).toHaveCount(0);
        });
      } finally {
        await sql.end();
      }
    },
  );

  test(
    "an account with nothing wrong is in no check",
    about("A player signs up, chooses a plan and does nothing else. Nothing is wrong with the account, so the health page never names it."),
    async ({ page }) => {
      const p = await step("A new player who has chosen a plan", async () => asNewPlayer(page, undefined, "health-fine"));
      await step("Health names the account nowhere", async () => {
        await openHealth(page);
        await expect(page.locator("[data-check]")).toHaveCount(8);
        await expect(page.getByText(p.email)).toHaveCount(0);
      });
    },
  );
});
