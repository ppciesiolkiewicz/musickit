import { freeSignupHref } from "@/features/account/loginGuard";
import { loginHref } from "@/lib/publicPaths";

/** A cover's Create free account: the login page, coming back to `here` (the page with its query and hash) marked as a free sign-up. */
export const freeCoverHref = (here: string): string => loginHref(freeSignupHref(here));
