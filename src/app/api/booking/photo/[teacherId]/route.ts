import { bookingHttp } from "@/features/booking/server/deps";
import { photoGetRoute } from "@/features/booking/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ teacherId: string }> };

/** A teacher's photo from the private store: for anyone when their page is on, for the teacher alone when it is off, else 404. */
export async function GET(req: Request, { params }: Ctx) {
  const { teacherId } = await params;
  const h = bookingHttp();
  return h ? photoGetRoute(h, req, teacherId) : new Response(null, { status: 404 });
}
