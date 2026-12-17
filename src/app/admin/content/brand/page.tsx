import type { Metadata } from "next";
import ContentShell from "@/features/devtools/ContentShell";
import BrandPage from "@/features/devtools/brand/BrandPage";
import { contentTitle } from "@/features/devtools/registry";

export const metadata: Metadata = { title: contentTitle("/admin/content/brand") };

/** The brand pictures in brand/, to download (src/features/devtools/brand). */
export default function Brand() {
  return <ContentShell wide><BrandPage /></ContentShell>;
}
