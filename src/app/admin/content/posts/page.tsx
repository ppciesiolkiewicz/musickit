import type { Metadata } from "next";
import ContentShell from "@/features/devtools/ContentShell";
import FirstPostsPage from "@/features/devtools/social/FirstPostsPage";
import { contentTitle } from "@/features/devtools/registry";

export const metadata: Metadata = { title: contentTitle("/admin/content/posts") };

/** attunr's first Instagram posts, about the Ultimate Guitar extension (src/features/devtools/social). */
export default function Posts() {
  return <ContentShell wide><FirstPostsPage /></ContentShell>;
}
