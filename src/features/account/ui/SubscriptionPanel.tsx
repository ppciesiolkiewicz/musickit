"use client";

import { useAccount } from "../useAccount";
import { SignedOut } from "./AccountPanel";
import PlanPicker from "./PlanPicker";
import type { Audience } from "./planPitch";
import { Card } from "./parts";

/** /account/subscription (Subscription in the account menu): the plans, the one you are on, and Manage billing for a subscriber. */
export default function SubscriptionPanel({ start }: { /** the plans' side asked for in the address (`?for=teachers`) */ start?: Audience | null }) {
  const { account, loaded } = useAccount();
  if (!loaded || !account) return <SignedOut loaded={loaded} />;
  return (
    <Card fill>
      <PlanPicker account={account} start={start} />
    </Card>
  );
}
