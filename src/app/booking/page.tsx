import type { Metadata } from "next";
import PageShell from "@/components/PageShell";
import { PAGE_WORDS } from "@/features/booking/model/words";
import BookingApp from "@/features/booking/ui/BookingApp";

export const metadata: Metadata = { title: "Booking · attunr", robots: { index: false } };

/** A teacher's booking: the Bookings, Availability and Booking page tabs. Needs a login (the proxy). */
export default function BookingPage() {
  return (
    <PageShell active="/booking" column title={PAGE_WORDS.title} intro={PAGE_WORDS.intro}>
      <BookingApp />
    </PageShell>
  );
}
