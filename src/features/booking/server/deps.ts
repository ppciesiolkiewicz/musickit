import { get, put } from "@vercel/blob";
import { auth } from "@/features/account/server/http";
import { sendMail } from "@/features/account/server/mail";
import { getDb } from "@/lib/db/client";
import { blobToken } from "@/lib/blob";
import { drizzleBookingRepo } from "./repo.drizzle";
import type { BookingHttpDeps, PhotoStore } from "./http";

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

/** The real deps of the booking routes, or null when the site has no database or accounts. */
export function bookingHttp(): BookingHttpDeps | null {
  const a = auth();
  const db = getDb();
  if (!a || !db) return null;
  return { auth: a, repo: drizzleBookingRepo(db), env: process.env, newId: () => crypto.randomUUID(), photos: blobPhotos(process.env), sendMail };
}
