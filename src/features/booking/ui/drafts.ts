import type { Availability } from "../model/availability";
import type { PageSettings } from "../model/types";
import { sameAvailability } from "./AvailabilityEditor";
import { draftOf, sameDraft, type PageDraft } from "./PageSettings";

/**
 * What the hours draft is compared with, and what Discard changes goes back to: before there is a page, the draft as it
 * opened (the server's default hours with this device's zone, which no edit made); once there is one, the saved hours.
 */
export function hoursBaseline({ hasPage, savedAv, firstAv }: { hasPage: boolean; savedAv: Availability; firstAv: Availability | null }): Availability {
  return !hasPage && firstAv ? firstAv : savedAv;
}

/**
 * Which tab has changes the teacher made and hasn't saved: what decides the Availability Save bar and whether leaving
 * asks first. A first visit counts only edits, never the drafts it opened with.
 */
export function unsaved({ page, pageDraft, firstPageDraft, avDraft, savedAv, firstAv }: {
  page: PageSettings | null;
  pageDraft: PageDraft;
  /** a first visit's page draft as it opened (the handle from the name), or null */
  firstPageDraft: PageDraft | null;
  avDraft: Availability;
  savedAv: Availability;
  /** a first visit's hours draft as it opened (in this device's zone), or null */
  firstAv: Availability | null;
}): { page: boolean; hours: boolean; any: boolean } {
  const pageEdited = page ? !sameDraft(pageDraft, draftOf(page)) : !!firstPageDraft && !sameDraft(pageDraft, firstPageDraft);
  const hoursEdited = !sameAvailability(avDraft, hoursBaseline({ hasPage: !!page, savedAv, firstAv }));
  return { page: pageEdited, hours: hoursEdited, any: pageEdited || hoursEdited };
}
