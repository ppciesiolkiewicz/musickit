import { devOnly } from "../devtools/gate";

/** The stage the singing course is stowed in (`stages/singing.ts`): part of the course in development, absent from a production build. */
export const SINGING_STAGE = "singing";

/** True for a link to a section of the stowed singing course in a build that has no page for it: draw no link there. */
export const isStowed = (href: string, dev: boolean = devOnly()): boolean => !dev && href.startsWith(`/course/${SINGING_STAGE}/`);
