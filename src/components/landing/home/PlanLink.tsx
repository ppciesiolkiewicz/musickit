"use client";

import Link from "next/link";
import Icon from "@/components/Icon";
import { useAccount } from "@/features/account/useAccount";

/**
 * The home pages' button to /plan. A visitor reads "Start your plan"; a logged-in person, who has one already (or is a
 * step from it), reads "Open your plan", so the page they come back to is not the one that asks them to begin. The page
 * itself is built once for everyone, so the words change in the browser, once the session is read.
 */
export default function PlanLink({ className }: { className: string }) {
  const { account } = useAccount();
  return (
    <Link href="/plan" className={className}>
      {account ? "Open your plan" : "Start your plan"} <Icon name="chevron-right" size={16} />
    </Link>
  );
}
