import type { Metadata } from "next";
import { contentTitle } from "@/features/devtools/registry";
import ContentShell from "@/features/devtools/ContentShell";
import VoiceStudio from "@/features/intro/VoiceStudio";

export const metadata: Metadata = { title: contentTitle("/admin/content/tour-voice") };

/** Record the quick tours' narration by hand, scene by scene (src/features/intro). */
export default function TourVoicePage() {
  return <ContentShell wide><VoiceStudio /></ContentShell>;
}
