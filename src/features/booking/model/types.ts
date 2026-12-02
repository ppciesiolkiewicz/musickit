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
};
