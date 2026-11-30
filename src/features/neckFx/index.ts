/**
 * Neck effects: reads the neck from printed markers and the hands (NeckView), works out where the frets are, and draws test
 * effects over a video, live or a take. Used by the content video recorder
 * (`contentVideos/ui/RecordVideo`), on the record page and the riff maker. See README.md.
 */
export { default as NeckView } from "./ui/NeckView";
export { default as NeckCvView } from "./ui/NeckCvView";
export { default as CvLiteView } from "./ui/CvLiteView";
export { default as CvControls, useCv } from "./ui/CvControls";
export { default as FxControls, useFx } from "./ui/FxControls";
export { default as LayoutControls } from "./ui/LayoutControls";
export { default as SegmentView } from "./ui/SegmentView";
export { default as SegmentControls, useSeg } from "./ui/SegmentControls";
export { layoutOf } from "./model/layouts";
export { fretAt, gridOf, parsePlaced, placeByHand, type Grid, type NeckRead, type Placed, type Pt } from "./model/grid";
export type { FxSettings } from "./model/fx";
export { openCvFrames, READS_PER_SECOND, type CvFrames } from "./client/cvProcess";
export type { CvSettings } from "./model/cvFx";
