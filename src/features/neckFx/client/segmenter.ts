import type { BrushMode, InteractiveSegmenter } from "@mediapipe/tasks-vision";
import { followSeed, maskCut, maskMiddle, strokeAround, type PartId, type Seed } from "../model/segment";

/** The runtime and MediaPipe's Magic Touch model (split: the picture read once, then each part cut from it), fetched on first use. */
const WASM = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm";
/** BrushMode.POSITIVE: the enum is in the types only, not in the bundle (`BrushMode.POSITIVE` would be undefined there, read as 0, no brush) */
const POSITIVE = 1 as BrushMode;
const MODEL = "https://storage.googleapis.com/mediapipe-models/interactive_segmenter_v2/magic_touch/int8/1/interactive_segmentation.task";

/** One part cut out of a frame: its mask, 1 where the part is, at the mask's own size. */
export type PartMask = { part: PartId; w: number; h: number; on: Uint8Array };

export type Segmenter = {
  /** Reads `image` (`aspect` wide to 1 high) once and cuts each seed's part out of it; each seed comes back moved to its part's middle when `follow`. */
  read: (image: TexImageSource, aspect: number, seeds: readonly Seed[], follow: boolean) => { masks: PartMask[]; seeds: Seed[]; ms: number };
  close: () => void;
};

let shared: Promise<Segmenter> | null = null;

/** The segmenter, loaded once for the page. */
export function loadSegmenter(): Promise<Segmenter> {
  shared ??= newSegmenter();
  shared.catch(() => { shared = null; });
  return shared;
}

async function newSegmenter(): Promise<Segmenter> {
  const { FilesetResolver, InteractiveSegmenter } = await import("@mediapipe/tasks-vision");
  const files = await FilesetResolver.forVisionTasks(WASM);
  // on the GPU where the browser allows it, else on the CPU
  const model: InteractiveSegmenter = await InteractiveSegmenter.createFromOptions(files, { baseOptions: { modelAssetPath: MODEL, delegate: "GPU" } })
    .catch(() => InteractiveSegmenter.createFromOptions(files, { baseOptions: { modelAssetPath: MODEL, delegate: "CPU" } }));
  return {
    read(image, aspect, seeds, follow) {
      const t0 = performance.now();
      const masks: PartMask[] = [];
      const moved: Seed[] = [];
      if (seeds.length) model.setImage(image);
      for (const seed of seeds) {
        const mask = model.segment([{ brushMode: POSITIVE, point: strokeAround(seed, aspect), isCompleted: true }]);
        try {
          const float = !mask.hasUint8Array() && mask.hasFloat32Array();
          const values = float ? mask.getAsFloat32Array() : mask.getAsUint8Array();
          const w = mask.width, h = mask.height, cut = maskCut(values, float);
          const on = new Uint8Array(w * h);
          for (let i = 0; i < on.length; i++) on[i] = values[i] >= cut ? 1 : 0;
          masks.push({ part: seed.part, w, h, on });
          const inMask = (x: number, y: number) => on[Math.min(h - 1, Math.floor(y * h)) * w + Math.min(w - 1, Math.floor(x * w))] === 1;
          moved.push(follow ? followSeed(seed, maskMiddle(on, w, h, 1), inMask) : seed);
        } finally { mask.close(); }
      }
      return { masks, seeds: moved, ms: performance.now() - t0 };
    },
    close: () => { model.close(); shared = null; },
  };
}
