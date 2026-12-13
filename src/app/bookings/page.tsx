import type { Metadata } from "next";
import PageShell from "@/components/PageShell";
import { STUDENT_WORDS } from "@/features/booking/model/words";
import BookingsHome from "@/features/booking/ui/BookingsHome";

export const metadata: Metadata = { title: "My bookings · attunr", robots: { index: false } };

/**
 * The signed-in student's own booked lessons. Needs a login (the proxy); an account with no plan opens it too. A teacher
 * doesn't book lessons: `BookingsHome` sends them to `/booking`, where the lessons booked with them are.
 */
export default function BookingsPage() {
  return (
    <PageShell active="/bookings" column title={STUDENT_WORDS.mineTitle} intro={STUDENT_WORDS.mineIntro}>
      <BookingsHome />
    </PageShell>
  );
}
