import type { Metadata } from "next";
import { redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import AccountNav from "@/features/account/ui/AccountNav";
import AccountPanel from "@/features/account/ui/AccountPanel";
import AboutEditor from "@/features/booking/ui/AboutEditor";
import { paymentsEnabled } from "@/features/account/server/paymentsEnabled";

export const metadata: Metadata = { title: "Your account · attunr", robots: { index: false } };

/** Profile, the first page of the account menu. An old `?for=teachers` link goes on to the plans, on Subscription. */
export default async function AccountPage({ searchParams }: { searchParams: Promise<{ for?: string }> }) {
  const q = await searchParams;
  if (q.for) redirect(`/account/subscription?for=${encodeURIComponent(q.for)}`);
  return (
    <PageShell title="Your account" active="/account">
      <AccountNav current="profile">
        <AccountPanel payments={paymentsEnabled()} about={<AboutEditor />} />
      </AccountNav>
    </PageShell>
  );
}
