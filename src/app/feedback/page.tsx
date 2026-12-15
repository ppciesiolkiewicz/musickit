import type { Metadata } from "next";
import PageShell from "@/components/PageShell";
import FeedbackPage from "@/features/messages/ui/FeedbackPage";

export const metadata: Metadata = { title: "Feedback · attunr", robots: { index: false } };

/** `?thread=<id>` opens the Messages tab on that thread (our reply email links here); `?tab=messages` opens Messages. */
export default async function Feedback({ searchParams }: { searchParams: Promise<{ tab?: string; thread?: string }> }) {
  const { tab, thread } = await searchParams;
  return (
    <PageShell title="Feedback" active="/account">
      <FeedbackPage initialTab={tab === "messages" ? "messages" : "send"} initialThread={typeof thread === "string" && thread ? thread : null} />
    </PageShell>
  );
}
