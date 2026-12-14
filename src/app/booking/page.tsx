import type { Metadata } from "next";
import PageShell from "@/components/PageShell";
import AccountNav from "@/features/account/ui/AccountNav";
import { PAGE_WORDS } from "@/features/booking/model/words";
import BookingApp from "@/features/booking/ui/BookingApp";

export const metadata: Metadata = { title: "Booking · attunr", robots: { index: false } };

/** A teacher's booking, Booking in the account menu: the Bookings, Availability and Booking page tabs. Needs a login (the proxy). */
export default function BookingPage() {
  return (
    <PageShell active="/booking" title="Your account">
      <AccountNav current="booking">
        <section aria-labelledby="booking-heading" className="flex max-w-3xl flex-col gap-4">
          <div>
            <h2 id="booking-heading" className="text-lg font-semibold text-slate-100">{PAGE_WORDS.title}</h2>
            <p className="mt-1 text-sm text-slate-400">{PAGE_WORDS.intro}</p>
          </div>
          <BookingApp />
        </section>
      </AccountNav>
    </PageShell>
  );
}
