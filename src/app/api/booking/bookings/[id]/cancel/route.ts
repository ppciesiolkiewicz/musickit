import { NO_ACCOUNTS, json } from "@/features/account/server/http";
import { bookingHttp } from "@/features/booking/server/deps";
import { cancelRoute } from "@/features/booking/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

/** Cancels a booking, for its teacher or its student, and mails the student, the teacher and the admin. */
export async function POST(req: Request, { params }: Ctx) {
  const { id } = await params;
  const h = bookingHttp();
  return h ? cancelRoute(h, req, id) : json({ error: NO_ACCOUNTS, code: "no-accounts" }, 503);
}
