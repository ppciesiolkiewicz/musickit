"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAccount } from "@/features/account/useAccount";
import { STUDENT_WORDS as W } from "../model/words";
import MyBookings from "./MyBookings";

/**
 * `/bookings` for whoever opens it. A teacher (`can("students")`) doesn't book lessons, so they go to `/booking` on its
 * Bookings tab, the lessons students booked with them; everyone else sees their own lessons (`MyBookings`). Nothing but
 * the loading line until the account is known, so a teacher never sees the student list flash first.
 */
export default function BookingsHome() {
  const { account, loaded, can } = useAccount();
  const router = useRouter();
  const teacher = loaded && !!account && can("students");
  useEffect(() => {
    if (teacher) router.replace("/booking?tab=bookings");
  }, [teacher, router]);
  if (!loaded || teacher) return <p className="text-sm text-slate-500">{W.loadingMine}</p>;
  return <MyBookings />;
}
