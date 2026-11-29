# OpenCV lite and processing a take: design

Date: 2026-11-29. Status: approved in chat, before planning.

## Why

The OpenCV neck reader (`src/features/neckFx`, **Read the neck (OpenCV)**) takes 55 to 70 ms a frame and runs inside the
drawing loop (`ui/NeckCvView.tsx`, `requestAnimationFrame`). Live, the camera view drops to about 15 fps; on a take,
playback with the effects is as choppy, and **Export with overlay** (`contentVideos/client/burn.ts`) records the screen in
real time, so the exported video is choppy too. The recorded take itself is fine: MediaRecorder takes the camera's frames
(the camera now asks for 60 fps; an iPhone through Continuity Camera is the camera in use).

The user's words: "too little fps". They want to record with light feedback on detection, and to process the video
afterwards: the effort moves from live reading to reading the take after it is recorded.

## What gets built

Two parts, in the recorder (`contentVideos/ui/RecordVideo.tsx`), so on both pages that record: the record page
(`/admin/content/videos/record`) and the riff maker (`/admin/content/riff`).

### 1. OpenCV lite (while recording)

- A new tick, **OpenCV lite**, beside **Read the neck** and **Read the neck (OpenCV)**. One of the three at a time (ticking
  one unticks the others), as the two readers already behave. *(My call: same rule as today.)*
- With it on, **a single dot** over the camera view (the user chose a single dot over drawn wires). It says whether the
  reader will be able to use this footage:
  - green: the neck is found (frets found),
  - amber: fret markers seen but no frets (fewer than two, or the board's edges not found),
  - red: no fret markers seen.
  *(My call: the three states and their rule; the builder can tune the thresholds, e.g. holding a state ~1 s so it
  doesn't flicker.)* A hover title says the same in words (interface copy: `design:ux-copy` with "Words about the app").
- It checks a few frames a second, never in the drawing loop: the camera view and the FrameRate line under it
  ("Camera: N fps") must stay at the camera's rate with it on. That is the test of this part.
- No effects, no hand model, no wires drawn, no sound listened to.
- Works before and during a take (unlike the full reader's effects, it is useful while recording).
- The dot is outside the recorded file (the take records the camera only, as now) and outside anything Export captures
  (it is on the camera view, not the take).

### 2. Process (after a take)

The flow, in the user's words: "take video → (select checkboxes) → click process → video processing → I have 2 videos now".

- Under the take, with the OpenCV reader's controls (`ui/CvControls.tsx`: fret numbers, strings, notes under fingers, neck
  fire, pick pulse, chord shapes, coming next, fingers, labels, What OpenCV sees), a **Process** button. These show under
  the take **whenever there is a take, whichever reader tick is on** (none, OpenCV lite, either full reader), so a take
  recorded with OpenCV lite is processed without turning the slow live reader on. *(My call.)* The full reader's tick keeps
  doing what it does today (drawing over the camera and over the take); its controls and Process's are the same settings
  (`musickit.neckCv`).
- **Chrome only**, like Export today: elsewhere Process says this browser can't process a take (as `BURN_WORDS.unsupported`
  does). The takes it reads are Chrome's MediaRecorder WebM. The processed file must still play in Safari for players.
  *(My call: Safari would double the container, codec and test work.)*
- Process steps through the take **frame by frame, offline**: not by playing it in real time and not by screen capture. It
  **draws and encodes every frame** of the take, but **reads the neck (OpenCV, and the hand model when a ticked effect
  needs it) at about 15 reads a second of video time** (every 4th frame at 60 fps, every 2nd at 30), easing the neck and
  fingers between reads as the live view does, since the effects are tuned to that rate. The read rate is one constant, so
  reading every frame later is a one-line change. *(My call: the user left it open; this makes Process about 4× faster
  than reading every frame, roughly the take's length at 60 fps.)* The result is a new video at the take's full frame rate
  and size, with the take's sound copied in. No share dialog. It may run slower than real time, and must keep going in a
  background tab (not timed by `requestAnimationFrame` or timers).
- While it runs: a progress line (percent) and **Stop**. Stop throws the partial result away.
- When done there are **two videos**: the take as recorded, and the processed one, each playable with normal controls.
  The processed one has its own **Save file**.
- Pressing Process again (after changing the ticks) replaces the processed video. *(My call.)*
- The processed video is kept in this browser with the take (`client/takes.ts`, IndexedDB), so a reload after a long run
  keeps it; deleting the take, or a new recording, drops it with the take. *(My call.)*
- **Save for players** sends the processed video when one exists, else the take. *(My call: the user didn't pick.)* It is
  saved like a plain take, with its overlay (the tool drawn over it for players, from the video's time), not like an
  exported (`burned`) take: the processed video has the neck effects in its picture but not the tool, so players see both.
  How this sits with an existing exported take (Export with overlay of the processed video, or of the take) is left to
  the builder, provided players never get the tool twice.
- The effects drawn on the processed video match what the reader draws over the take today (the notes from the tool's kit at
  their times: Pick pulse, Chord shapes, Coming next, Fingers; neck fire; notes under fingers), timed on the **video's
  time**, not the wall clock, so every frame is exact and the run's speed doesn't change the look.

## Goals

- Smooth, full-rate video with the OpenCV effects in it, made from a take.
- Live feedback while recording that costs nothing visible in frame rate.
- A path to later putting the tool into the processed video (below).

## Non-goals (for now)

- **The tool in the processed video.** Later: the user wants "all features but start with OpenCV". The planned way is a
  second, real-time pass: play the processed video with the tool over it and capture the box as Export does now (smooth,
  since nothing is read live). The other way, the two overlay tools drawing onto a canvas, is a rewrite, left for later.
  Nothing in this design should block either.
- The older marker reader (**Read the neck**, `ui/NeckView.tsx`, mood effects): unchanged, not processed.
- The full live OpenCV reader: stays as it is, no tuning.
- Keeping the readings between runs: each Process reads the take again.

## Anti-goals

- OpenCV lite slowing the camera view or the take. If it can't be kept off the drawing path, it isn't done.
- A processed video whose effects drift from the picture or from the notes (wall-clock timing, dropped or doubled frames,
  sound out of step).
- Losing the take: Process never changes or replaces the take's own file.

## Constraints (from the repo)

- `neckFx` draws and listens, never records: no encoder or MediaRecorder there (`neckFx/CLAUDE.md`). The encoding and the
  frame loop belong in `contentVideos` (e.g. `client/process.ts`), which calls into `neckFx` through `index.ts` for reading
  and drawing one frame. Add the new imports to both features' CLAUDE.md lists.
- The drawing in `NeckCvView` today mixes reading, state (embers, wisps, heard notes, easing, energy) and wall-clock time
  (`performance.now()` for `now` and `dt`, `easeNeck` per read). For Process it has to be drawable for a given frame and
  video time. Pull the per-frame step out so the live view and Process share it, with time passed in; the live view's look
  must not change.
- OpenCV.js rules: never `await` the module bare; delete every `cv.Mat` per frame (`client/cv.ts`).
- MediaPipe hands: `detectForVideo` wants rising timestamps; offline it gets the frame's video time (or IMAGE mode).
- A take is a MediaRecorder file (WebM in Chrome, maybe MP4 in Safari), often with no duration or seek index. Decoding it
  frame by frame needs a demuxer plus WebCodecs, or another frame-exact way.
- Every failure shows on the page (memory: always surface errors); every fetch has a timeout.
- Words on screen (the tick, the dot's title, Process, progress, errors): `design:ux-copy` with "Words about the app" in
  `teaching-voice`. A player reads "level", never "step".
- READMEs and CLAUDE.md of `neckFx` and `contentVideos` kept true in the same commit.
- Checks: both features' model tests, `npx tsc --noEmit` (ignore `.next/`), eslint, and a look on both recording pages.

## Left to the builder

- How OpenCV lite reads off the drawing path (a Web Worker with OpenCV.js and frames sent as `ImageBitmap`/`VideoFrame`
  is the likely way; a smaller read size, markers only, is fine) and how often (a few times a second).
- The decode/encode stack (WebCodecs with a demux/mux library such as Mediabunny is the likely way; MP4 or WebM out,
  whatever plays in Chrome and Safari and uploads through the existing save), codec and bitrate.
- How the shared per-frame step is shaped, and how What OpenCV sees behaves in Process (drawn as ticked is fine).
- Layout of the two videos and the Process controls under the take.
- Exact dot thresholds and hold time.
