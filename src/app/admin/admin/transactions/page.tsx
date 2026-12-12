import AdminShell from "@/features/admin/AdminShell";
import TransactionsView from "@/features/admin/transactions/TransactionsView";
import { transactions, type Transactions } from "@/features/admin/transactions/model";
import { transactionFacts } from "@/features/admin/server/reads";

export const dynamic = "force-dynamic";

/** Who paid, how much and when, and how many accounts are on each plan. Read straight from the database; the layout lets only an admin in. */
export default async function TransactionsPage() {
  let error: string | null = null;
  let view: Transactions | null = null;
  try {
    const facts = await transactionFacts();
    if (facts) view = transactions(facts);
    else error = "No database: set DATABASE_URL.";
  } catch (e) {
    console.error("[admin/admin/transactions] could not read transactions", e);
    error = "Couldn't load the transactions. Reload the page to try again.";
  }
  return (
    <AdminShell>
      {error && <p className="text-sm text-amber-200">{error}</p>}
      {view && <TransactionsView view={view} />}
    </AdminShell>
  );
}
