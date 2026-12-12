import AdminShell from "@/features/admin/AdminShell";
import ClassInvitesAdmin from "@/features/admin/classInvites/ClassInvitesAdmin";
import { bookingUrl } from "@/features/admin/classInvites/email";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

/**
 * Class invites: email the free class invite, with the Calendly booking link (CALENDLY_CLASS_BOOKING_URL), to the
 * accounts ticked. `?user=<id>` comes ticked (Send class invite on the health page).
 */
export default async function ClassInvitesPage({ searchParams }: { searchParams: Promise<{ user?: string }> }) {
  const { user } = await searchParams;
  return (
    <AdminShell>
      <ClassInvitesAdmin bookingUrl={bookingUrl(process.env)} origin={SITE_URL} emailOn={!!process.env.RESEND_API_KEY?.trim()} preselect={user ?? null} />
    </AdminShell>
  );
}
