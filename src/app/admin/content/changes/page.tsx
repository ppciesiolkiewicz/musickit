import type { Metadata } from "next";
import ContentShell from "@/features/devtools/ContentShell";
import { ChangeList, ChangePreviewPage } from "@/features/devtools/changes/ChangesPage";
import { contentTitle } from "@/features/devtools/registry";
import { listChangePreviews, readChangePreview } from "@/features/devtools/server/changePreviews";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: contentTitle("/admin/content/changes") };

// `?set=<name>`: the preview in tmp/changes/<name>.json; without it, the list. The files are read on every request, so a
// preview rewritten by an agent shows on reload.
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { set } = await searchParams;
  if (typeof set === "string") {
    const r = await readChangePreview(set);
    if (r?.ok) return <ContentShell><ChangePreviewPage preview={r.preview} /></ContentShell>;
    if (r) return <ContentShell><p role="alert" className="text-sm text-rose-300">tmp/changes/{set}.json doesn&apos;t read: {r.error}</p></ContentShell>;
    return <ContentShell><ChangeList previews={await listChangePreviews()} missing={set} /></ContentShell>;
  }
  return <ContentShell><ChangeList previews={await listChangePreviews()} /></ContentShell>;
}
