import { DOC_VERSIONS } from "../library/seed/versions";
import { isWritten, type CourseSection, type CourseStage } from "./model";

// Kept out of course.ts: the guide's client code imports that, and must not reach the seed folder.

/**
 * A section search engines may list: a written one, and in a stage still being written only one written to the current
 * teaching rules (checked with review-teaching-text), since a weak page once indexed is slow to lose its first impression.
 */
export const isIndexed = (stage: CourseStage, section: CourseSection): boolean =>
  isWritten(section) && (!stage.inProgress || section.article?.versions.teaching === DOC_VERSIONS.teaching);
