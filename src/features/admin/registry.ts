import { ADMIN_WORDS } from "@/features/booking/model/words";

/** One page under /admin/admin. */
export interface AdminPage {
  href: string;
  label: string;
  desc: string;
}

/** The /admin/admin index; a new page is one entry here and one page under src/app/admin/admin. */
export const ADMIN_PAGES: AdminPage[] = [
  { href: "/admin/admin/messages", label: "Messages", desc: "Messages from signed-in players (the chat bubble and Send feedback) and the contact form: read, reply, close." },
  { href: "/admin/admin/users", label: "Users", desc: "Every account, newest first, with its role and permissions." },
  { href: "/admin/admin/bookings", label: ADMIN_WORDS.label, desc: ADMIN_WORDS.desc },
  { href: "/admin/admin/invites", label: "Invites", desc: "Links that put a teacher or a player on a free demo plan: make one, see who joined." },
];
