import AdminShell from "@/features/admin/AdminShell";
import OverviewView from "@/features/admin/overview/OverviewView";
import { overview, type Overview } from "@/features/admin/overview/model";
import { adminFacts } from "@/features/admin/server/reads";

export const dynamic = "force-dynamic";

/**
 * The business at a glance: accounts, money, use, the inbox, teachers and sign-ups by week. Read straight from the
 * database (`adminFacts`) and counted by `overview`; the layout lets only an admin in (anyone in development).
 */
export default async function OverviewPage() {
  let o: Overview | null = null;
  let error: string | null = null;
  try {
    const facts = await adminFacts();
    if (facts) o = overview(facts, new Date());
    else error = "No database: set DATABASE_URL.";
  } catch (e) {
    console.error("[admin/admin/overview] could not read the numbers", e);
    error = "Couldn't load the numbers. Reload the page to try again.";
  }
  return (
    <AdminShell>
      {error && <p className="text-sm text-amber-200">{error}</p>}
      {o && <OverviewView o={o} />}
    </AdminShell>
  );
}
