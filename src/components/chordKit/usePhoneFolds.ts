"use client";

import { useState } from "react";
import usePhone from "@/components/usePhone";

/**
 * Which sections of a long page are open. On a computer, and in the server's HTML, all of them; on a phone only those
 * `openOnPhone` keeps, so the page is a list to pick from. A section the player opens or closes stays that way.
 */
export function usePhoneFolds(openOnPhone: (id: string) => boolean) {
  const phone = usePhone();
  const [own, setOwn] = useState<Record<string, boolean>>({});
  const isOpen = (id: string) => own[id] ?? (!phone || openOnPhone(id));
  const set = (ids: readonly string[], open: boolean) => setOwn((o) => ({ ...o, ...Object.fromEntries(ids.map((id) => [id, open])) }));
  return { isOpen, set, flip: (id: string) => set([id], !isOpen(id)) };
}
