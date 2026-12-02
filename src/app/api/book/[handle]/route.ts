import { NO_ACCOUNTS, json } from "@/features/account/server/http";
import { bookingHttp } from "@/features/booking/server/deps";
import { bookRoute, publicPageRoute } from "@/features/booking/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ handle: string }> };
const off = () => json({ error: NO_ACCOUNTS, code: "no-accounts" }, 503);

/** A teacher's public booking page: { teacherName, page, offers, zone, signedIn }. Open to anyone. */
export async function GET(req: Request, { params }: Ctx) {
  const { handle } = await params;
  const h = bookingHttp();
  return h ? publicPageRoute(h, req, handle) : off();
}

/** Books a lesson: JSON { offerId, start, name?, email?, note?, zone? }. Answers { booking, account, mail }. */
export async function POST(req: Request, { params }: Ctx) {
  const { handle } = await params;
  const h = bookingHttp();
  return h ? bookRoute(h, req, handle) : off();
}
