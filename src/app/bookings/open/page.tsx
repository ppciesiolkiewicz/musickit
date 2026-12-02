import type { Metadata } from "next";
import PageShell from "@/components/PageShell";
import { STUDENT_WORDS } from "@/features/booking/model/words";
import OpenBookings from "@/features/booking/ui/OpenBookings";

export const metadata: Metadata = { title: "Your bookings · attunr", robots: { index: false }, referrer: "no-referrer" };

/** The link a booking mails to the account it made (`/bookings/open?token=`). Public: the person isn't logged in yet. */
export default async function OpenBookingsPage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const q = await searchParams;
  return (
    <PageShell centered title={STUDENT_WORDS.openTitle} active="/bookings/open">
      <OpenBookings token={typeof q.token === "string" ? q.token : ""} />
    </PageShell>
  );
}
