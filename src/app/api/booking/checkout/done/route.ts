import { NextResponse } from "next/server";
import { baseUrl } from "@/features/account/server/http";
import { bookingHttp } from "@/features/booking/server/deps";
import { checkoutDoneRoute } from "@/features/booking/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Stripe sends the student here after paying for a lesson (?session_id). Confirms the payment and redirects to the teacher's page; never answers anything else. */
export async function GET(req: Request) {
  const h = bookingHttp();
  return h ? checkoutDoneRoute(h, req) : NextResponse.redirect(new URL("/bookings", baseUrl(req)), 303);
}
