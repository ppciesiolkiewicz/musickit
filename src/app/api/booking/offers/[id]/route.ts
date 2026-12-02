import { NO_ACCOUNTS, json } from "@/features/account/server/http";
import { bookingHttp } from "@/features/booking/server/deps";
import { offerDeleteRoute, offerRoute } from "@/features/booking/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

const off = () => json({ error: NO_ACCOUNTS, code: "no-accounts" }, 503);

/** Changes one of the teacher's offers (same JSON as adding). Answers the set-up. */
export async function PUT(req: Request, { params }: Ctx) {
  const { id } = await params;
  const h = bookingHttp();
  return h ? offerRoute(h, req, id) : off();
}

/** Deletes one of the teacher's offers; the page goes off if it was the last one on. Answers the set-up. */
export async function DELETE(req: Request, { params }: Ctx) {
  const { id } = await params;
  const h = bookingHttp();
  return h ? offerDeleteRoute(h, req, id) : off();
}
