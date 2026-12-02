import type { Metadata } from "next";
import PageShell from "@/components/PageShell";
import { STUDENT_WORDS } from "@/features/booking/model/words";
import BookPage from "@/features/booking/ui/BookPage";

export const metadata: Metadata = { title: "Book a lesson · attunr", robots: { index: false } };

/** A teacher's booking page. Public (`SHARED` in `publicPaths`): a visitor books with their name and email, or logged in. */
export default async function BookHandlePage({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  return (
    <PageShell active="/book" column title={STUDENT_WORDS.title}>
      <BookPage handle={handle} />
    </PageShell>
  );
}
