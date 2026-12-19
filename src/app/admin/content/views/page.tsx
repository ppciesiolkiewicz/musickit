import type { Metadata } from "next";
import { contentTitle } from "@/features/devtools/registry";
import ContentShell from "@/features/devtools/ContentShell";
import ViewsTable from "@/features/guide/ViewsTable";

export const metadata: Metadata = { title: contentTitle("/admin/content/views") };

export const dynamic = "force-dynamic";

export default function ViewsPage() {
  return <ContentShell wide><ViewsTable /></ContentShell>;
}
