import { get, put } from "@vercel/blob";
import { auth } from "@/features/account/server/http";
import { sendMail } from "@/features/account/server/mail";
import { stripe } from "@/features/account/server/stripe";
import { getDb } from "@/lib/db/client";
import { blobToken } from "@/lib/blob";
import { drizzleBookingRepo } from "./repo.drizzle";
import type { BookingHttpDeps, PhotoStore } from "./http";
import type { StripePort } from "./pay";

const photoKey = (teacherId: string) => `booking/photos/${teacherId}.jpg`;

/** The private Blob store: one file per teacher, overwritten by the next upload. Null when the site has no token. */
function blobPhotos(env: Record<string, string | undefined>): PhotoStore | null {
  const token = blobToken(env);
  if (!token) return null;
  return {
    async put(teacherId, bytes) {
      await put(photoKey(teacherId), Buffer.from(bytes), { access: "private", contentType: "image/jpeg", allowOverwrite: true, addRandomSuffix: false, token });
    },
    async get(teacherId) {
      const res = await get(photoKey(teacherId), { access: "private", token });
      return res && res.statusCode === 200 ? { body: res.stream, type: "image/jpeg" } : null;
    },
  };
}

/**
 * Stripe for Pay here, over `stripe()` (the account feature's client, so the e2e stand-in's STRIPE_API_URL holds here
 * too). Null when the site has no Stripe key. A session is read with its payment and the payment's latest charge, for
 * the receipt link; one Stripe doesn't have is null.
 */
export function stripePort(env: Record<string, string | undefined> = process.env): StripePort | null {
  if (!env.STRIPE_SECRET_KEY) return null;
  return {
    async createSession(input) {
      const s = await stripe().checkout.sessions.create(input);
      if (!s.url) throw new Error(`Stripe gave no Checkout address for ${s.id}`);
      return { id: s.id, url: s.url };
    },
    async session(id) {
      let s;
      try {
        s = await stripe().checkout.sessions.retrieve(id, { expand: ["payment_intent.latest_charge"] });
      } catch (e) {
        if ((e as { code?: string; statusCode?: number }).code === "resource_missing" || (e as { statusCode?: number }).statusCode === 404) return null;
        throw e;
      }
      const intent = s.payment_intent && typeof s.payment_intent === "object" ? s.payment_intent : null;
      const charge = intent?.latest_charge && typeof intent.latest_charge === "object" ? intent.latest_charge : null;
      return {
        id: s.id,
        paid: s.payment_status === "paid",
        paymentId: typeof s.payment_intent === "string" ? s.payment_intent : intent?.id ?? null,
        amount: s.amount_total ?? 0,
        currency: s.currency ?? "",
        receiptUrl: charge?.receipt_url ?? null,
        metadata: { ...(s.metadata ?? {}) },
      };
    },
    async expire(id) {
      await stripe().checkout.sessions.expire(id);
    },
  };
}

/** The real deps of the booking routes, or null when the site has no database or accounts. */
export function bookingHttp(): BookingHttpDeps | null {
  const a = auth();
  const db = getDb();
  if (!a || !db) return null;
  return { auth: a, repo: drizzleBookingRepo(db), env: process.env, newId: () => crypto.randomUUID(), photos: blobPhotos(process.env), sendMail, stripe: stripePort() };
}
