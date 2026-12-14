import type { Metadata } from "next";
import PageShell from "@/components/PageShell";
import AccountNav from "@/features/account/ui/AccountNav";
import SubscriptionPanel from "@/features/account/ui/SubscriptionPanel";

export const metadata: Metadata = { title: "Subscription · attunr", robots: { index: false } };

/** The plans, in the account menu. `?for=teachers` (from "Become a founding partner") opens them on their Teachers side. */
export default async function SubscriptionPage({ searchParams }: { searchParams: Promise<{ for?: string }> }) {
  const q = await searchParams;
  return (
    <PageShell title="Your account" active="/account">
      <AccountNav current="subscription">
        <SubscriptionPanel start={q.for === "teachers" ? "teachers" : null} />
      </AccountNav>
    </PageShell>
  );
}
