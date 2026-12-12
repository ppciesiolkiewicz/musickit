import { ADMIN_WORDS } from "@/features/booking/model/words";

/** One page under /admin/admin. */
export interface AdminPage {
  href: string;
  label: string;
  desc: string;
}

/** The /admin/admin index; a new page is one entry here and one page under src/app/admin/admin. */
export const ADMIN_PAGES: AdminPage[] = [
  { href: "/admin/admin/overview", label: "Overview", desc: "The business at a glance: accounts, subscriptions and payments, who is practicing, the inbox, teachers and sign-ups by week." },
  { href: "/admin/admin/health", label: "Health", desc: "Checks that the app is in shape: stuck accounts, failed payments, messages waiting, reminders, the exercise library and the server's settings." },
  { href: "/admin/admin/messages", label: "Messages", desc: "Messages from signed-in players (the chat bubble and Send feedback) and the contact form: read, reply, close." },
  { href: "/admin/admin/users", label: "Users", desc: "Every account, newest first, with its role and permissions." },
  { href: "/admin/admin/transactions", label: "Transactions", desc: "Who paid for a plan, how much and when, and how many accounts are on each plan." },
  { href: "/admin/admin/bookings", label: ADMIN_WORDS.label, desc: ADMIN_WORDS.desc },
  { href: "/admin/admin/class-invites", label: "Class invites", desc: "Email the free class invite with the booking link: edit the words, preview the email, tick who gets it." },
  { href: "/admin/admin/invites", label: "Invites", desc: "Links that put a teacher or a player on a free demo plan: make one, see who joined." },
];
