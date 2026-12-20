import type { Metadata } from "next";
import ContentShell from "@/features/devtools/ContentShell";
import SocialResearchPage from "@/features/devtools/social/SocialResearchPage";
import { contentTitle } from "@/features/devtools/registry";

export const metadata: Metadata = { title: contentTitle("/admin/content/social") };

/** What goes viral in guitar and voice practice on TikTok, Instagram and YouTube (src/features/devtools/social). */
export default function Social() {
  return <ContentShell wide><SocialResearchPage /></ContentShell>;
}
