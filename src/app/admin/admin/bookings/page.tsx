import AdminShell from "@/features/admin/AdminShell";
import AdminBookings from "@/features/booking/ui/AdminBookings";

export const dynamic = "force-dynamic";

/** Paid lessons: every lesson and package paid through attunr, refund owed first, with Mark refunded. */
export default function PaidLessonsPage() {
  return (
    <AdminShell>
      <AdminBookings />
    </AdminShell>
  );
}
