# Neck effects: rules

What it is and where things live: `README.md`. Keep it true in the same commit as a change.

- **`model/` stays pure and tested** (no React, no browser): `tsx --test src/features/neckFx/model/*.test.ts`.
- **It imports only** `@/lib/chordKit/shapeTools` (`OPEN_MIDI`), `@/lib/chordKit/gripName` (a chord's name), `@/features/sound` (`getAudioContext`), `@/features/tuner` (`detectPitch`), `@/features/rhythm` (`createOnsetDetector`), `@/features/theory/theory` (`degreeLabel` and the modes, for degree labels) and `@tonaljs/tonal` (a note's name), plus js-aruco2, MediaPipe and OpenCV.js (a script from jsDelivr, not an npm dependency). Pages import it through `index.ts`; nothing here imports a page's feature.
- **It draws and listens, never records**: no MediaRecorder and no encoder here (Process's frame loop and file are `contentVideos/client/process.ts`; `openCvFrames` only draws a frame) (a page's Export with overlay records the screen it draws on), and the stream it listens to belongs to the page (it never stops its tracks).
- **js-aruco2 loads two ways**: under Turbopack its `AR` is on the module's exports, under webpack on the global; `cv.js` is imported first for webpack. Keep both working.
- **OpenCV.js is a thenable that resolves to itself**: never resolve a promise with the module or `await` it bare (it loops forever); `client/cv.ts` keeps it wrapped as `{ cv }`. Every `cv.Mat` made per frame is deleted.
- Words: control labels and the status line are interface copy (`design:ux-copy` with "Words about the app" in `teaching-voice`).
- Every change: these tests, `npx tsc --noEmit` (ignore `.next/`), eslint on the feature, and a look on both pages that record (the riff maker and the content record page).
