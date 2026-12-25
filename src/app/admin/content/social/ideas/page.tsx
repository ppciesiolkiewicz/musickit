import type { Metadata } from "next";
import ContentShell from "@/features/devtools/ContentShell";
import MyIdeasPage from "@/features/devtools/social/MyIdeasPage";

export const metadata: Metadata = { title: "My content ideas" };

/** The founder's own content ideas (src/features/devtools/social). */
export default function Ideas() {
  return <ContentShell wide><MyIdeasPage /></ContentShell>;
}
