import { permanentRedirect } from "next/navigation";
import { LOOPER_URL } from "@/lib/site";

/** The looper went open source and lives on its own site; every link to /looper lands there. */
export default function LooperPage() {
  permanentRedirect(LOOPER_URL);
}
