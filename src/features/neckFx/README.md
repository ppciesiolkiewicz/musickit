# Neck effects

Reads a guitar neck from printed ArUco markers and the hands, works out where the frets are, and draws test effects over a
video: the live camera or a recorded take. Used by the content video recorder (`contentVideos/ui/RecordVideo.tsx`), on the record page and the riff maker, behind its
**Read the neck** tick. It doesn't run while a take records (the hand model would compete with the recorder; the OpenCV reader below does);
it draws over the take as it plays back, and each page's **Export with overlay** (`contentVideos/client/burn.ts`) records the take
with the effects in the picture. `bare` hides the status line for that.

## How it reads the neck

- **Markers** (dictionary ARUCO_MIP_36h12, via js-aruco2) are printed from `public/riff` (`neck-markers-a4.pdf`,
  `neck-markers-a3.pdf`, `neck-markers-frets-a3.pdf`, the last printed by `scripts/neck-markers-frets.mjs`). Colour dots to stick along both board edges (`neck-dots-a4.pdf`, `neck-dots-a3.pdf`, and `neck-dots-strat-a3.pdf`, a kit for a 25.5" neck: a dot in each fret space and at the nut (on the headstock) on both edges, cyan and magenta taking turns so each fret has one of each (top edge, the low E side, cyan at odd frets; bottom cyan at even; no green on the board, so a green screen behind can't pass for it), a small and a big set, and lines right across the board at the nut (one blue line, fretboard side) and on the wires at the inlay frets (under the strings, on the body side, touching the wire; 2 mm short of the board's width there, from a 42 to 56 mm taper), each sticker unlike the others so one seen says its wire: magenta for 3 and 5, cyan for 7, 9 and 12, violet for 15, 17 and 19, with one, two or three lines for which in its colour (and a green set), each labelled with its fret or wire and mm from the nut, intense blue (`#0040ff`) for the bridge, five fret covers for testing (frets 1, 3, 5, 7 and 12, each a sticker filling the whole fret space, wire to wire and edge to edge, cut into six colour bands running along the neck, one per string, two sets: magenta, cyan, violet, cyan, blue, magenta from the low E side (no green, for a green background); no white or black, as the guitar is white and light brown and the background green and bright), and four lines of spares, 8 to 16 mm in seven colours, mostly magenta, blue and cyan with a little green and few white and black, filling the page; `neck-dots-strat-spares-a3.pdf` is two calibration cards, the lines again (coloured and green) and dots from 6 to 20 mm in seven colours; all from `scripts/neck-dots.mjs`) are printed for trying out; no reader reads them yet. Each one placed is
  typed into **Markers** as `id@fret`: fret N is the middle of fret space N, level with the dot inlays; fret 0 is the nut, with
  the marker's size after a slash when its edge is by the nut (`0@0/25`), and how far that edge is past the nut after a plus
  (`0@0/30+8`, in mm).
- **Hands**: MediaPipe Hand Landmarker, its runtime and model fetched from jsDelivr and Google storage on first use.
- **The grid** (`model/grid.ts`): a straight line through the placed markers seen, fitted to where a 25.5" scale puts their
  frets. No perspective and no strings yet: it gives the fret along the neck only. Two placed markers in view are enough.
  `placeByHand` picks the string of a pitch from the fret the fretting hand is at.

## The OpenCV reader

A second reader, behind each page's **Read the neck (OpenCV)** tick (one reader at a time: ticking one unticks the other). It
draws each fret wire across the board and the markers it found (orange: followed from the last frame, not found in this one),
and what its own controls (`ui/CvControls.tsx`, kept under `musickit.neckCv`; `model/cvFx.ts`) tick:

- **Fret numbers**: Dot frets (3, 5, 7, 9, 12, 15, 17, 19, 21), All frets or Off; each number (24 px at 1280 wide) above and
  below the board, in the middle of its fret space.
- **Strings**: the six strings found (`stringsOf`, below).
- **Notes under fingers**: MediaPipe's hand model (`client/hands.ts`, shared with the other reader); each fingertip over the
  board (the hand with most of them is the fretting hand) gets its fret space and nearest string (`placeOnNeck`) and the note
  that place sounds. A note heard (live: the camera's sound through `listenForPicks`; a take: the notes of the tool's kit (the riff, or a play-along on the record page) at their times) is
  placed by `guessPlace`: a finger on a place that sounds it, else the place nearest the fingers, else the open string; it
  rings out there and the status line says where ("Heard: A · D string, fret 7"). Low E is taken to be the string higher on
  the screen (a right-handed player filmed from the front).
- **Neck fire** (with Strength): flames off both of the board's edges, each tongue its own height, flicker and lean (toward the
  body, as if the neck moved through the air) and bending as it rises (drawn in slices, each swaying after the one below), over
  a soft glow; waves of heat roll along the neck from the nut toward the body, and wisps of flame drift along the edges toward
  the body, rising off the board as they go; hottest round the fretting hand and with the playing's energy
  (`heatAt`), leaping on each note heard with the note's colour running through them, licks breaking off where it is hottest.
  A note heard also shakes its string from where it was played to the end of the board, glowing in its colour, and throws
  embers along it.
  The flames grow from the edges themselves and burn behind the hands: they are drawn on a layer of their own, and each hand
  the hand model finds (its palm, and each finger as a line a knuckle's gap wide) is cut out of it before it goes over the
  picture. The embers fly in front.
- **Pick pulse**: on each note played, two rings grow out from its place on the board (bigger when louder) in the note's
  colour; while it sounds, a dot on that place carries its name; and when two or more notes sound together, the chord they make
  (`chordOf`, chordKit's `gripName`: "Am", "E5", "C/E") stands above the board over them, held while they sound and fading
  after. On a take the notes come from the tool's kit (the riff, or a play-along on the record page), on their own strings and frets, and are drawn on the video's clock
  (`pulsesAt`), so a ring lands on the frame its note starts on, through a seek or an export. Live, a note is placed by
  `guessPlace` and counts as sounding for 0.6 s, so picks heard that close together make the chord; the sound gives one
  pitch per pick, so a strum reads as its loudest note.
- **Chord shapes** (on by default; takes only): notes the tool's kit (the riff, or a play-along on the record page) plays together (`chordsAt`: sounding now, the same start) are
  joined in one filled, rounded shape round their places (`roundedHull`), with the chord's name over it. With it on, Pick
  pulse's chord name above the board gives way to it (drawn once); with it off, or live, Pick pulse names the chord as above.
- **Coming next** (on by default; takes only): the places of the next notes (`comingAt`: the next start, within a fixed 0.6 s, `NEXT_LEAD_S`) as
  faint dashed rings, with no label; a chord's joined by a faint outline when Chord shapes is on.
- **Fingers** (off by default; takes only): the finger that plays each sounding note (`TakeNote.finger`, from the tool's kit (the riff, or a play-along on the record page)) as a
  small yellow number beside its place.
- **Labels**: what every note on the neck shows (Notes under fingers, Pick pulse's dots): **Note names**, or **Numbers in the
  key** (`noteLabel`, the app's `degreeLabel`: counted in the page's mode, ♭ and ♯ for a note outside it) when the page gives a
  key (`keyOf`, from the kit); with no key that choice is greyed out, the list reads Note names (its hint says why) and names are shown. The status line keeps the name.

- **What OpenCV sees** (Off by default): for checking why markers, wires or covers aren't found. **Marker search** draws, in
  place of the camera, the black-and-white picture the markers are looked for in (the blurred frame through an adaptive
  threshold, window 15, the middle of the detector's sizes). The others draw the strip (the board as the reader straightens
  it) back over the board where it was read (`CvView.toFrame`), half see-through, so it sits the same way round as the guitar
  and lines up with it, with the board's edges it found in blue: **Straightened board** (grey, what the wires
  and strings are read from), **Wire edges** (the up-down edge strength the wires are snapped to, scaled to each frame) and
  **Cover colours** (each pixel `tint` reads as magenta, cyan or dark blue in that colour, the rest dim grey;
  `tintPicture`). The strip shows whenever two fret markers are seen, even when no frets are found.

Live, only what can be known is drawn: the notes heard, named through Labels; no shapes, fingers or coming notes. Unless the page gives `clock` with `notes` (the recorder does, from its kit: the click's grid while recording to it, else the tool's beat, in seconds): while `clock` reads a time, the camera is drawn as a take is, with the notes at their times on their strings and frets (Pick pulse, Chord shapes, Coming next, Fingers), and the notes heard are dropped. This runs while a take records, so the player sees each note land on the neck in time with the riff; when `clock` reads null (the tool and the click stopped) the notes heard come back.

How it reads: `ui/NeckCvView.tsx` runs it on the wall clock, each animation frame, and `client/cvPaint.ts` (`createCvPaint`) holds the
reading and drawing of one frame at a time given to it (read, hear the notes passed, draw), so a processed take draws the same
thing on the video's time (below); `client/cv.ts` loads OpenCV.js (the
`@techstark/opencv-js` build, from jsDelivr on first use, about 10 MB) and does the image work; `model/cvFrets.ts` is the maths.

- **Markers**: OpenCV's ArUco detector on the frame at full size after a 5 px median blur, which wipes the strings off the
  markers (on the test video it more than doubled how often the fret 1 and 7 markers are found). Too small or not square is
  dropped. A marker missed is followed from the last frame by optical flow for up to 8 frames, if its corners track back.
- **Which markers**: the fret markers in **Markers** (not the nut), sizes from Markers or the A3 layout, without `OFF_BOARD`
  (51, on the body). A marker off the line the others make is left out too.
- **The frets**: the marker centres give the neck's axis and where each fret falls along it, with perspective (`projFit`, two
  markers are enough). The frame is turned so the axis is level (the strip); each fret is snapped to the bright wire nearest it
  and the fit redone on the wires found, so it holds past the last marker. A wire's lean comes from where it is in the board's
  upper and lower halves.
- **The board's edges**: the markers sit on the near edge, so that edge is the strongest one within 25 mm beyond them; the far
  edge is looked for where the board's width (`neckWidthMm`) puts it, a mm across measured from the markers' printed size.
  Each is a line fitted through most of the points (`ransacLine`), so a hand over part of it doesn't move it.
- **The strings**: in the strip, a ridge filter up and down the board (a thin line running along it) in windows of 12 columns,
  looked for near where each string sits on a real board (7.5% in from each edge, evenly between). Each string is a fraction of
  the way across, fitted along the neck through most of what was found (`ransacLine`) and kept within 5% of where it sits, so a
  hand or a marker can't pull it across the board.
- **The fret covers** (`model/cvCovers.ts`, when the layout has them): the strip is warped in colour too; a column is covered
  when most of the board across it is magenta, cyan or dark blue/violet. Magenta is read only from hue 290° to 350° and
  strongly coloured, and a run that is nearly all magenta (under 20% cyan, blue or violet) is not a cover, so a pink hand over
  the board isn't one. Runs of covered columns are matched in order to the
  layout's covers by where the wires found put them (a run that fits no cover is left out). A cover runs wire to wire, so its
  two ends (1.25 mm in from each wire) go into the perspective fit with the markers and the wires are read again: the fit
  holds toward the nut and the body, past the markers. Its bands say which edge the low E string is on (cyan or not, in the
  middle four sixths across the cover, against its order as stuck); the covers vote, and the strings are ordered by it instead
  of by which is higher on the screen. Columns under a cover are skipped when looking for strings (its band edges look like
  strings). The status line lists the covers seen. On the photo of the test Strat (neck upright, markers 97 and 107 only),
  covers 1, 5, 8 and 12 were found (3 was lost to glare) and all four put the low E on the far edge from the markers.
- A frame bigger than 1280 on its long side (Continuity Camera sends 1920 wide, whatever is asked) is read scaled down to it:
  the reader's sizes in px are tuned for that, and it reads faster.
- The status line gives how many frames were read in the last second and the last frame's time in OpenCV and in the hand
  model (both run in the drawing loop, so a slow read slows the drawing too).
- About 55 to 70 ms a frame at 1280 × 720, so it reads about 15 frames a second; the wires are eased between reads and kept
  half a second once the markers are gone.

## A take processed

`client/cvProcess.ts` `openCvFrames({ markers, covers, cv, keyOf, notes })` gives the recorder's **Process**
(`contentVideos/client/process.ts`) the OpenCV reader's drawing for one frame of a take at a time, at the frame's video time:
every frame is drawn, and the neck (OpenCV, and the hand model when a tick wants it) is read `READS_PER_SECOND` (15) times a
second of video, easing between reads as live. It uses a Hand Landmarker of its own (`newHands`), timed on the take, so the
shared one's wall-clock timestamps never run backwards. It draws and never encodes: the frames and the file are the page's.

## OpenCV lite

A third tick, **OpenCV lite** (one reader at a time), for recording: `ui/CvLiteView.tsx` sends a frame (at most 1280 on its
long side) to a worker (`client/cvLite.worker.ts`, which runs the OpenCV reader above, `client/cv.ts`, with OpenCV.js fetched
and run inside it) every 250 ms, one at a time, so nothing is read in the drawing loop and the camera keeps its frame rate. It
draws no effects and uses no hand model or sound. Over the camera:

- **A dot** in the top right corner (`model/cvLite.ts`): green, the frets are found; amber, fret markers seen but no frets;
  red, no fret markers. It moves only when two reads in a row agree. Its hover title says the same in words.
- **Each fret cover found** gets its fret number on it, in a dark circle (`coverAt`: the cover's middle, from `readCovers`).

It is over the camera only: the take records the camera, and Export records the take, so neither has it.

## Segment the guitar

A fourth tick, **Segment the guitar** (one reader at a time), only where the page offers it (`segment` on the recorder: the riff
maker). `ui/SegmentView.tsx` colours the guitar's parts with MediaPipe's interactive segmenter (Magic Touch v2,
`client/segmenter.ts`, its runtime and model fetched on first use, on the GPU where the browser allows it): **Place neck**,
**Place body** and **Place headstock** (`ui/SegmentControls.tsx`, kept under `musickit.neckSeg`; `model/segment.ts`), then a click
on the camera or the take puts that part's point there. Each new frame is read once (`setImage`) and each part cut from it
with a small ring of points round its point (`strokeAround`: a stroke of one point cuts out nothing). With **Follow the
guitar** on, each point then moves to the middle of its part (`followSeed`, only when the part covers 0.2% to 60% of the
picture and its middle is on it), so it stays on the guitar as it moves. **Colour** sets how solid the parts are drawn.
**Clear** removes the points. Over the camera and the take only: Export with overlay records it, Process doesn't draw it.

On the test Strat frame (1548 × 592, headless Chromium with no real GPU) the neck, the body and the headstock came out apart,
the fretting hand left out of the neck; reading the frame took about 80 ms and each part about 600 ms after the first.

## Effects

Ticked in **Effects** (`model/fx.ts` names them, `ui/NeckView.tsx` draws them):

Under **Effects**, on by default. The mood effects: they show how the playing feels, not where it is. `model/mood.ts` works out a **mood** from the
notes heard (live) or passed (a take), and the fretting hand:

- **Energy** (0 to 1): how high up the neck the fretting hand is (fret 14 and above is the top; with no hand on the grid, how
  high the recent notes are), how many notes a second and how loud, over the last 2.5 s. It rises fast and falls slowly.
- **Key**: the key the last 8 s of notes sound most like (Krumhansl–Schmuckler, newer notes count more), once there are three
  different notes. **The colour** (`hueTarget`) is the home note's place on the circle of fifths round the colour wheel (C
  red, G orange, D yellow…), a minor key pulled toward blue and a major one toward amber. Before there is a key it is the
  last note's colour, and with no notes, blue when calm to red when wild. It eases round the wheel, never jumps.
- **Tension**: the last note against that key. The home note is settled, the 5th and 3rd nearly; the 7th more; a note outside
  the key, and the tritone most, is tense. Tension pulls the colour a little toward acid green.

The effects:

- **Mood light**: grades the video (dull and dark when calm, saturated when wild). Lights drift over it in the mood's colour
  and its neighbours (wider apart, faster and bigger as the energy climbs; a tense note brings one from across the wheel), and
  the last note's colour glows from the hand. The edges are dark when calm, else a ring of those colours turning round the
  picture and breathing. A pick washes the picture in its note's colour; landing on the home note gives a soft light. On the
  beat the picture brightens, the lights swell and the edges close in.
- **Neck heat**: flames off both edges of the fretboard from the nut to the fretting hand, the board itself left clear: a
  wide glow, then tongues hotter and paler toward the board, taller toward the hand and the higher up it is, with licks
  breaking off. Where the board is: the fret markers sit just inside its near edge, and it runs `neckWidthMm` (42 mm at the
  nut to 56 mm at fret 22) toward the fretting hand's side. Across the neck a mm is measured from how wide the markers look
  (`acrossPxPerMm`, their printed size from Markers or the A3 layout), since the board is seen at a slant. The flames start
  8 mm out from the board's edges, half see-through and with few licks, so they stay subtle. Between beats they burn low (a quarter, at Beat 100%); on each beat they leap, throw more
  licks and run a couple of frets past the hand. At Beat 0% they burn full all the time.
  The flames flow: slow waves roll along the neck toward the bridge, the tips sway and lean, the beat swells them and lets
  them settle (quick up, slow down), and the licks drift and curl.
- **Hand glow**: the same flames, only round the frets under the fingertips, in the last note's colour.
- **Sparks**: a burst from the note's fret space (or the hand) on each pick, more and faster with energy; calm sparks fall,
  wild ones float up, and embers rise off the picture above half energy.
- **Beat bump**: the picture (video and drawing) jumps a little on each pick, more when wild, and shakes on a tense note.

- **Hide markers**: paints over each marker seen in the colour around it (the median over a ring just outside it, so a
  string or a finger across doesn't tint it), graded like the video, and keeps it covered 0.4 s after it drops out.

Each mood effect has a **Strength** (0 to 200%, 100% the usual look); Mood light, Neck heat and Hand glow also have **Beat**,
how much they jump with it, and **Colour**: Mood (Hand glow: Notes), or Picked, a colour of your own drawn at the mood's
lightness. The beat (`stepBeat` in `model/mood.ts`) jumps on each pick and, live, with how loud the sound is against the
loudest it has been lately (`listenForPicks`' `onLevel`), then falls within a fraction of a second. On a take it comes from
the notes of the tool's kit (the riff, or a play-along on the record page) only.

The status line adds the energy, the key and the tension.

The test effects (under **Test effects**, no settings):

- **Markers and hands**: the markers seen, with their ids, and the hands' points.
- **Fret lines**: wires 0 to 22 across the neck, with the dot frets numbered. The check that the grid lines up.
- **Note flash**: each pick lights its fret space with the note's name. Live, a pick is heard in the camera's sound
  (`client/listen.ts`: the rhythm game's onset detector, then the tuner's `detectPitch` on the 50 ms after it); on a take, the
  notes of the tool's kit (the riff, or a play-along on the record page) at their times. The fret comes from `placeByHand`; with no hand on the grid, only the name shows.
- **Pick pulse**: a ring from the fretting hand on each pick, bigger when louder.
- **Fingertip trails**: fading tails behind the fingertips.

Colours follow the last note heard (one hue per note name). The grid is eased over frames (`easeGrid`) and kept half a
second after its markers drop out.

**Buttons**: covering a marker listed in **Buttons** (`56=mono, 57=neon`) turns on a filter over the video: Mono, Neon,
Warm, Cold, Invert, Blur. A marker counts as covered once it has been missing 0.2 s while another marker is still seen
(`coveredNow`). **Covering**: Hold keeps the filter on while covered; Toggle flips it on each new cover.

**Stickers** (`model/layouts.ts`, `ui/LayoutControls.tsx`, shown with either reader): which set of stickers is on the guitar.
Picking a layout fills Markers and Buttons with its markers and draws it on a small neck (nut on the left, high E edge at the
top; markers, fret covers as stuck, dots), with where each sticker goes under it. Kept in `musickit.neckFx` as `layout`.

- **Fret covers** (the default, as on the test Strat since 2026-11-29): 56 (30 mm) on the headstock, its edge about 20 mm past
  the nut, with a 12 mm magenta dot beside it on the high E side; covers in fret spaces 1, 3, 5, 8 and 12, every second one
  turned round (1, 5 and 12 turned: from the low E edge magenta, blue, cyan, violet, cyan, magenta; 3 and 8 as printed:
  magenta, cyan, violet, cyan, blue, magenta); 97 (18 mm) at fret 7 and 107 (16 mm) at fret 9, by the dots on the high E edge;
  a 15 mm magenta dot on the fret 15 inlay and a 12 mm blue one on fret 17; 51 (40 mm) on the body as below. No buttons.
- **A3 markers**: as below.

**The A3 layout** (`A3_LAYOUT`), as stuck on the test Strat from the fret sheet: 56 (30 mm)
on the headstock, its edge about 8 mm past the nut (the truss-rod nut between them); 62 and 70 (24 mm) in fret spaces 1 and 3,
87 (20 mm) in 5, 97 (18 mm) in 7, 107 (16 mm) in 9; 51 (40 mm) on the body above the neck, level with fret 19; and two buttons under the picking hand, 52 Mono and 53 Neon.
Pick **A3 markers** under **Stickers** to put it back in Markers and Buttons.

Settings are kept in this browser under `musickit.neckFx`, shared by both pages.

## Files

| File | What |
| --- | --- |
| `model/grid.ts` | Pure. Markers to a fret grid, the fret a point is at, the string a pitch was played on. `NeckRead`, a frame's read as logged with a take. |
| `model/mood.ts` | Pure. The mood: energy, key, tension, its colour and video filter; the beat. |
| `model/fx.ts` | Pure. Effects and filters, settings, buttons, where a wire or fret space is on screen, the eased grid, the fretting hand. |
| `model/cvFrets.ts` | Pure. The OpenCV reader's maths: the axis, the perspective fit, the board's edges, the wires and the strings from a strip; where a point is on the neck and where a heard note was played. |
| `model/layouts.ts` | Pure. The sticker layouts: markers, fret covers (which are turned) and dots; each as Markers and Buttons; every marker's printed size and the ones off the board. |
| `model/cvCovers.ts` | Pure. The fret covers in a colour strip: matched to the layout's, their ends along the neck, which edge the low E string is on. |
| `ui/LayoutControls.tsx` | React. Stickers: pick a layout, the neck drawing (`NeckDiagram`), where each sticker goes. |
| `client/cv.ts` | Browser. Loads OpenCV.js; finds and follows the markers, turns the frame into the strip, calls `readStrip`. |
| `model/cvFx.ts` | Pure. The OpenCV reader's settings, which frets are numbered, Neck fire's heat and flicker, Pick pulse's notes on screen and their chord; the chord layers: the chords sounding at a time, the notes coming next, a note's name or degree, the outline round a chord's places. |
| `model/segment.ts` | Pure. Segment the guitar: the parts, their points, the stroke round a point, a mask's middle and how a point follows it, a click on the picture. |
| `client/segmenter.ts` | Browser. Loads MediaPipe's interactive segmenter; reads a frame and cuts each part out of it. |
| `ui/SegmentView.tsx` | React. The parts coloured over a video; a click places the part being placed. |
| `ui/SegmentControls.tsx` | React. Place neck, body and headstock, Clear, Follow the guitar and Colour; `useSeg` keeps them. |
| `model/cvLite.ts` | Pure. OpenCV lite: what a read says (found, markers, none) and how the dot holds still. |
| `client/cvLite.worker.ts` | Worker. OpenCV lite's reads: the OpenCV reader on frames sent from the page. |
| `ui/CvLiteView.tsx` | React. OpenCV lite over the camera: the dot and the covers' numbers. |
| `client/hands.ts` | Browser. MediaPipe's Hand Landmarker, loaded once for both readers; `newHands` makes one of its own for Process. |
| `client/cvPaint.ts` | Browser. `createCvPaint`: the OpenCV reader's read and drawing of one frame, on a time given to it; shared by `NeckCvView` and Process. |
| `client/cvProcess.ts` | Browser. `openCvFrames`: the drawing for a take processed frame by frame, on the video's time. |
| `ui/NeckCvView.tsx` | React. The OpenCV reader's canvas over a video, through `createCvPaint` each animation frame: wires, numbers, strings, notes under fingers, Neck fire, Pick pulse; on a take, Chord shapes, Coming next and Fingers. |
| `ui/CvControls.tsx` | React. Fret numbers, Strings, Notes under fingers, Neck fire and its Strength, Pick pulse, Chord shapes, Fingers, Coming next, Labels and What OpenCV sees; `useCv` keeps them. |
| `client/listen.ts` | Browser. Picks and their notes from a stream's sound, and how loud it is. |
| `ui/NeckView.tsx` | React. The canvas over a video: reads markers and hands each new frame, draws every animation frame. |
| `ui/FxControls.tsx` | React. Markers, Buttons, Covering, Effects (the mood effects with Strength and Beat, and Hide markers) and Test effects; `useFx` keeps them (and the layout). |
| `js-aruco2.d.ts` | Types for the untyped js-aruco2. |

Tests: `tsx --test src/features/neckFx/model/*.test.ts` (the cached tsx).
