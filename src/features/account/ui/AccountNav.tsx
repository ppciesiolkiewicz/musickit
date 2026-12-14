"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useAccount } from "../useAccount";

export type AccountSection = "profile" | "subscription" | "booking";

/**
 * The side menu of the account pages: Profile (`/account`), Subscription (`/account/subscription`) and Booking, which is
 * a teacher's `/booking` (`can("students")`) and everyone else's own lessons, `/bookings`. A row of tabs over the page
 * on a narrow screen, a column on the left from `lg`.
 */
export default function AccountNav({ current, children }: { current: AccountSection; children: ReactNode }) {
  const { can } = useAccount();
  const links: { id: AccountSection; href: string; label: string }[] = [
    { id: "profile", href: "/account", label: "Profile" },
    { id: "subscription", href: "/account/subscription", label: "Subscription" },
    { id: "booking", href: can("students") ? "/booking" : "/bookings", label: "Booking" },
  ];
  return (
    <div className="flex w-full flex-col gap-5 lg:flex-row lg:items-start lg:gap-8">
      <nav aria-label="Your account" className="lg:sticky lg:top-24 lg:w-44 lg:shrink-0">
        <ul className="flex gap-1 overflow-x-auto lg:flex-col">
          {links.map((l) => (
            <li key={l.id}>
              <Link
                href={l.href}
                aria-current={l.id === current ? "page" : undefined}
                className={`block whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 ${
                  l.id === current ? "bg-sky-500/15 text-sky-100" : "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                }`}
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
