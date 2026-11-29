"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { parseKeySlug } from "@/features/theory/keySlug";
import { scaleTabTitle, scaleTitle } from "@/features/theory/pentatonics";

/** The heading of a scale page: "Scale explorer: A minor". The scale page writes the key it is in to the address bar, and this reads it back from there, so the heading and the tab title follow the key picker. */
export default function ScaleHeading({ slug, initialKey }: { slug: string; initialKey: number }) {
  const pc = parseKeySlug(usePathname()?.split("/").filter(Boolean).pop()) ?? initialKey;
  const name = scaleTitle(slug, pc);
  // the tab's title is written for the key the page opened in: keep it true after the key picker moves
  useEffect(() => {
    if (name) document.title = scaleTabTitle(name);
  }, [name]);
  return <>Scale explorer: {name}</>;
}
