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

export type Offer = {
  id: string;
  kind: OfferKind;
  name: string;
  description: string;
  minutes: number;
  lessons: number;
  /** Australian dollars in cents, GST included. */
  priceCents: number;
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
  package: { name: string; lesson: number; of: number } | null;
};

export type TeacherSetup = {
  page: PageSettings | null;
  offers: Offer[];
  availability: Availability;
  canTakePayment: boolean;
  aiChange: { line: string; at: string } | null;
  /** Booked lessons that fall outside the current hours. */
  outside: number;
};

export type PublicPage = {
  teacherName: string;
  page: PageSettings;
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
export type BookedAnswer = { booking: BookingView; account: "signed-in" | "email"; mail: "sent" | "off" | "failed" };

/** The signed-in person's own bookings (`/bookings`): upcoming soonest first, past and cancelled newest first. */
export type MyBookings = { upcoming: BookingView[]; past: BookingView[] };

/** The teacher's bookings (`/booking`, Bookings tab): upcoming soonest first, past and cancelled newest first. */
export type TeacherBookings = { upcoming: BookingView[]; past: BookingView[]; cancelled: BookingView[] };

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
