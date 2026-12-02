import type { Metadata } from "next";
import PageShell from "@/components/PageShell";
import { STUDENT_WORDS } from "@/features/booking/model/words";
import MyBookings from "@/features/booking/ui/MyBookings";

export const metadata: Metadata = { title: "My bookings · attunr", robots: { index: false } };

/** The signed-in person's own booked lessons. Needs a login (the proxy); an account with no plan opens it too. */
export default function BookingsPage() {
  return (
    <PageShell active="/bookings" column title={STUDENT_WORDS.mineTitle} intro={STUDENT_WORDS.mineIntro}>
      <MyBookings />
    </PageShell>
  );
}
