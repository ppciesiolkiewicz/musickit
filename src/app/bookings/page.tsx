import type { Metadata } from "next";
import PageShell from "@/components/PageShell";
import AccountNav from "@/features/account/ui/AccountNav";
import { STUDENT_WORDS } from "@/features/booking/model/words";
import BookingsHome from "@/features/booking/ui/BookingsHome";

export const metadata: Metadata = { title: "My bookings · attunr", robots: { index: false } };

/**
 * The signed-in student's own booked lessons, Booking in the account menu. Needs a login (the proxy); an account with no plan opens it too. A teacher
 * doesn't book lessons: `BookingsHome` sends them to `/booking`, where the lessons booked with them are.
 */
export default function BookingsPage() {
  return (
    <PageShell active="/bookings" title="Your account">
      <AccountNav current="booking">
        <section aria-labelledby="bookings-heading" className="flex max-w-3xl flex-col gap-4">
          <div>
            <h2 id="bookings-heading" className="text-lg font-semibold text-slate-100">{STUDENT_WORDS.mineTitle}</h2>
            <p className="mt-1 text-sm text-slate-400">{STUDENT_WORDS.mineIntro}</p>
          </div>
          <BookingsHome />
        </section>
      </AccountNav>
    </PageShell>
  );
}
