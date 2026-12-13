import type { Metadata } from "next";
import Link from "next/link";
import Icon from "@/components/Icon";
import PageShell from "@/components/PageShell";
import { Notice } from "@/components/ui";
import { STUDENT_WORDS } from "@/features/booking/model/words";
import MyBookings from "@/features/booking/ui/MyBookings";
import TeacherOnly from "@/features/students/ui/TeacherOnly";

export const metadata: Metadata = { title: "My bookings · attunr", robots: { index: false } };

/**
 * The signed-in person's own booked lessons. Needs a login (the proxy); an account with no plan opens it too. A teacher
 * also gets a line pointing to their own page, Booking, where the lessons booked with them are.
 */
export default function BookingsPage() {
  return (
    <PageShell active="/bookings" column title={STUDENT_WORDS.mineTitle} intro={STUDENT_WORDS.mineIntro}>
      <TeacherOnly>
        <Notice icon={<Icon name="calendar" size={14} />}>
          <span className="flex flex-col items-start gap-2">
            <span>{STUDENT_WORDS.mineTeacher}</span>
            <Link href="/booking" className="font-medium text-sky-300 underline-offset-2 hover:underline">{STUDENT_WORDS.openBooking}</Link>
          </span>
        </Notice>
      </TeacherOnly>
      <MyBookings />
    </PageShell>
  );
}
