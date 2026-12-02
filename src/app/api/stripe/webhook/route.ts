import type Stripe from "stripe";
import { auth, json } from "@/features/account/server/http";
import { recordInvoice, stripe, syncSubscription } from "@/features/account/server/stripe";
import { bookingHttp } from "@/features/booking/server/deps";
import { bookingStripeEvent } from "@/features/booking/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Stripe's webhook: keeps each account's subscription, status and plan in step, from the subscription as Stripe has it
 * now, never the copy in the event. Signed with STRIPE_WEBHOOK_SECRET.
 * Events to send: customer.subscription.created, .updated, .deleted, checkout.session.completed, invoice.paid
 * (each paid invoice is kept as an order in `payments`), and for lessons paid through attunr (Pay here)
 * checkout.session.expired, checkout.session.async_payment_succeeded and checkout.session.async_payment_failed.
 *
 * A Checkout session with `metadata.kind` "booking" is a lesson: it goes to the booking feature (`bookingStripeEvent`)
 * and nowhere else, before the subscription branches, which never see it.
 */
const BOOKING_EVENTS = new Set(["checkout.session.completed", "checkout.session.async_payment_succeeded", "checkout.session.async_payment_failed", "checkout.session.expired"]);

export async function POST(req: Request) {
  const deps = auth();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!deps || !secret) return json({ error: "Not set up." }, 503);
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(await req.text(), req.headers.get("stripe-signature") ?? "", secret);
  } catch {
    return json({ error: "Bad signature." }, 400);
  }
  if (BOOKING_EVENTS.has(event.type) && (event.data.object as Stripe.Checkout.Session).metadata?.kind === "booking") {
    const h = bookingHttp();
    if (!h) return json({ error: "Not set up." }, 503);
    return bookingStripeEvent(h, req, event.type, (event.data.object as Stripe.Checkout.Session).id);
  }
  try {
    if (event.type.startsWith("customer.subscription.")) {
      // Stripe sends events in no set order, and each carries the subscription as it was when the event was made (a
      // trial_will_end can come after the update that ended the trial). So the event says only which subscription
      // changed; what is stored is how it is now.
      const id = (event.data.object as Stripe.Subscription).id;
      await syncSubscription(deps, await stripe().subscriptions.retrieve(id));
    } else if (event.type === "invoice.paid") {
      // the price comes as an id on the invoice; fetched with its metadata, which names the plan
      const invoice = await stripe().invoices.retrieve((event.data.object as Stripe.Invoice).id!, { expand: ["lines.data.pricing.price_details.price"] });
      await recordInvoice(deps, invoice);
    } else if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      if (typeof session.subscription === "string") await syncSubscription(deps, await stripe().subscriptions.retrieve(session.subscription));
    }
  } catch (e) {
    console.error("[stripe webhook]", event.type, e);
    return json({ error: "Failed." }, 500);
  }
  return json({ ok: true }, 200);
}
