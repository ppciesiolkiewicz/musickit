import { NO_ACCOUNTS, json } from "@/features/account/server/http";
import { bookingHttp } from "@/features/booking/server/deps";
import { linkOpenRoute, linkPeekRoute } from "@/features/booking/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const off = () => json({ error: NO_ACCOUNTS, code: "no-accounts" }, 503);

/** Whose booking sign-in link `?token=` is, without using it: { name }, or 410. */
export async function GET(req: Request) {
  const h = bookingHttp();
  return h ? linkPeekRoute(h, req) : off();
}

/** Uses the booking sign-in link and signs the account in. JSON { token }. Answers { next } with the session cookies, or 410. */
export async function POST(req: Request) {
  const h = bookingHttp();
  return h ? linkOpenRoute(h, req) : off();
}
