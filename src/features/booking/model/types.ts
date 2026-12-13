import type { Availability } from "./availability";

export type Audience = "anyone" | "students";
export type Pay = "here" | "teacher";
export type OfferKind = "lesson" | "package";

export type PageSettings = {
  handle: string;
  enabled: boolean;
  audience: Audience;
  photoUrl: string | null;
  bio: string;
  styles: string[];
  levels: string[];
  tags: string[];
};

/** The lesson lengths an offer can have, in minutes. */
export const OFFER_LENGTHS = [30, 45, 60, 90] as const;

/** One length of an offer and its price: Australian dollars in cents, GST included. A package's is for the whole package. */
export type OfferLength = { minutes: number; priceCents: number };

export type Offer = {
  id: string;
  kind: OfferKind;
  name: string;
  description: string;
  /**
   * The lengths a student can book it in, shortest first, each from `OFFER_LENGTHS` once, each with its own price. A
   * single lesson has 1 to 4; a package has exactly 1. A booking or a purchase copies the one chosen.
   */
  lengths: OfferLength[];
  lessons: number;
  pay: Pay;
  /** A student can buy it once. */
  once: boolean;
  enabled: boolean;
  sort: number;
};

export type BookingState = "held" | "booked" | "cancelled";

export type BookingView = {
  id: string;
  teacherName: string;
  studentName: string;
  studentEmail: string;
  offerName: string;
  minutes: number;
  /** UTC instants, ISO. */
  start: string;
  end: string;
  state: BookingState;
  pay: Pay;
  priceCents: number;
  paid: boolean;
  note: string;
  receiptUrl: string | null;
  refund: "none" | "owed" | "done";
  cancelledBy: "teacher" | "student" | "system" | null;
  /**
   * A lesson of a package: the package's name, this lesson's number by start time among the package's live (booked or
   * held) bookings, and how many lessons the package has. `lesson` is 0 for a cancelled lesson, which counts for none.
   * `active`: the purchase is active, so a cancelled lesson goes back to it (a held package is unpaid, a closed one was
   * refunded or is owed a refund: neither gets a lesson back). `priceCents` and `pay` of such a booking are the
   * package's; `paid` is whether the package is paid.
   */
  package: { name: string; lesson: number; of: number; active: boolean } | null;
};

/** A lesson's package in the booked answer and emails: the lessons left after this booking, and whether this booking bought the package. */
export type PackNote = { left: number; bought: boolean };

/** A package a student holds, on the teacher's Bookings tab. */
/** `priceCents` and `pay` are the package's, shown once here and never on its lessons. */
export type HeldPackage = { studentName: string; studentEmail: string; name: string; left: number; of: number; priceCents: number; pay: Pay };

/** A package the signed-in person holds, on `/bookings`, with the teacher's page to book from. */
export type MyPackage = { teacherName: string; handle: string | null; name: string; left: number; of: number; priceCents: number; pay: Pay };

export type TeacherSetup = {
  page: PageSettings | null;
  offers: Offer[];
  availability: Availability;
  canTakePayment: boolean;
  aiChange: { line: string; at: string } | null;
  /** Booked lessons that fall outside the current hours. */
  outside: number;
};

/**
 * What `POST /api/booking/availability/link` answers the teacher: the token of a new link for their AI agent (the only
 * place it is ever sent), when it stops working, today in their zone and the set-up (the page a first link makes).
 */
/** `card`: the hours card (`hoursCard`) of the hours now, for the prompt. */
export type AiLinkAnswer = { token: string; expiresAt: string; today: string; card: string; setup: TeacherSetup };

export type PublicPage = {
  teacherName: string;
  page: PageSettings;
  /**
   * The enabled offers. For a signed-in viewer holding a package of this teacher with lessons left, its entry is what
   * they bought (name, length, lessons, price from the purchase), with `lessonsLeft` and `purchaseId`, even when the
   * offer is off or gone. Else both are null.
   */
  offers: (Offer & { used: boolean; lessonsLeft: number | null; purchaseId: string | null })[];
  zone: string;
  signedIn: boolean;
  /** The viewer is the page's teacher: they see it as students do, and can't book it. */
  own: boolean;
  /** The teacher is looking at their own page while it is off: students are told it isn't taking bookings. */
  preview: boolean;
};

/**
 * What `POST /api/book/<handle>` answers. `account`: `signed-in`, or `email` for a booking made signed out, where the
 * account is the one of the typed email, made now or there before: the answer never says which (an email's account is
 * not a stranger's to learn). `mail`: whether the student's email went (`off`: the site sends no email).
 */
export type BookedAnswer = { booking: BookingView; account: "signed-in" | "email"; mail: "sent" | "off" | "failed"; package: PackNote | null };

/** The signed-in person's own bookings (`/bookings`): upcoming soonest first, past and cancelled newest first. */
export type MyBookings = { upcoming: BookingView[]; past: BookingView[]; packages: MyPackage[] };

/** The teacher's bookings (`/booking`, Bookings tab): upcoming soonest first, past and cancelled newest first. */
export type TeacherBookings = { upcoming: BookingView[]; past: BookingView[]; cancelled: BookingView[]; packages: HeldPackage[] };

/**
 * One paid booking or package in the admin list (`GET /api/admin/bookings`): who paid whom, what, when, the Stripe
 * payment id, and the refund (`owed` after a cancel, `done` once the admin marked it). `start` is a booking's; a
 * purchase has none. Amounts in cents.
 */
export type AdminPaid = {
  kind: "booking" | "purchase";
  id: string;
  teacherName: string;
  teacherEmail: string;
  studentName: string;
  studentEmail: string;
  name: string;
  minutes: number;
  lessons: number;
  /** A purchase's lessons booked or held now (past ones included); null for a booking. */
  used: number | null;
  start: string | null;
  state: string;
  paidCents: number;
  currency: string;
  paidAt: string;
  paymentId: string | null;
  receiptUrl: string | null;
  refund: "none" | "owed" | "done";
  refundOwedAt: string | null;
  refundedAt: string | null;
};

/** What `POST /api/book/<handle>` answers for a Pay here lesson: Stripe's Checkout page to go to. */
export type CheckoutAnswer = { checkout: string };

/** What `POST /api/booking/bookings/<id>/cancel` answers. `mail`: `failed` when any of the three emails did not go, `off` when the site sends none. */
export type CancelledAnswer = { booking: BookingView; refundOwed: boolean; mail: "sent" | "off" | "failed" };
