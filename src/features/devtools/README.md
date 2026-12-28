# Dev tools

Pages for working on the app: under `/admin/dev` the autoplan prompt (studio), player data, the code; under `/admin/content`
the tools for writing and recording lessons (the library, the learning path, the tools videos (its page is
`src/features/contentVideos`'s, `ui/ToolVideos.tsx`), the stories, the views (its page is `src/features/guide`'s, `ViewsTable.tsx`), the riff maker, the video
studio, the copy notes, the social research (`social/SocialResearchPage.tsx`, with its Instagram section), the first posts (`social/FirstPostsPage.tsx`, data in `social/firstPosts.ts`: starter Reels about the Ultimate Guitar extension), the brand pictures (`brand/BrandPage.tsx`: every file in the repo's `brand/`, imported so the build serves it, listed in `model/brandPictures.ts`; a test fails when the folder and the list differ; with each platform's pictures, by section (its profile, its posts), its words to copy, `social/brandText.ts`, each with its length against the platform's limit, which a test holds; the logo and the app icon come last)). Spec: `docs/superpowers/specs/2026-10-31-prompt-devtools-design.md`.

## Rules

- **Development, or the dev permission.** `src/app/admin/dev/layout.tsx` calls `notFound()` unless `permissionPage("dev")`
  (`server/access.ts`): in production only a signed-in account with the `dev` permission gets in (`users.permissions`,
  set on /admin/admin/users). Every `src/app/api/dev/*` handler starts with `await permissionGate(req, "dev")` (or `["dev", "content"]` for the routes the content pages call: `nam`, `commit`, `source`, `riffs` GET; `riffs` PUT uses `permissionCheck(req, CONTENT_EDIT)`, `content` or `admin`, as every route that changes exercise content does, and needs a signed-in account), except `mcp`, a local MCP server for agents, which stays on `devGate()`
  (`gate.ts`). The dev overlays on real pages (`devUi`, `DevOnly`) stay development only. In development no login is needed: `/admin` is a public
  path (`src/lib/publicPaths.ts`). `/admin` is not in the sitemap and robots.txt disallows it.
- **The content tools live at `/admin/content`, behind `content`.** `src/app/admin/content/layout.tsx` calls `notFound()`
  unless `permissionPage("content")`; each page there is framed by `ContentShell.tsx` (title "Content", the `ContentNav.tsx`
  tabs from `CONTENT_TOOLS` in `registry.ts`) and titled with `contentTitle`. They moved from `/dev`; the Sampler stayed with the rest of the dev tools, now at `/admin/dev`.
  The old `/dev/<tool>` addresses redirect (the rest of `/dev` to `/admin/dev`) (`moves.ts`, read by `next.config.ts`), and a copy note made on an old address
  reads back on the new one (`readCopyNotes` through `movedPath`). The tab bars link across (/admin/dev, /admin/content, the
  /admin hub, /admin/admin), each link only when the viewer may open it (`openPermissions()`, read by the shells).
- **Imports.** Dev tools may import plan internals (`@/features/plan/model/*`, its UI). Nothing outside this folder,
  `src/app/admin/dev`, `src/app/admin/content` and `src/app/api/dev` imports dev tools, except `gate.ts`, which any file may
  import, and `moves.ts` (plain data, no imports), which `next.config.ts` imports for its redirects.
- **`server/` is Node only** (`child_process`, `fs`) and is imported only by route files, and `server/access.ts` also by
  the page frames (`DevShell`, `ContentShell`, the admin `AdminShell`) for `openPermissions()`. Pure logic in `model/`, with tests.
- **Dev notes.** `copy/CopyNotes.tsx` is the one exception to the import rule: the root layout mounts it as a floating "Notes" button: in development (unless `NEXT_PUBLIC_DEV_UI=off`), and in production for a signed-in account with the `notes`, `dev` or `content` permission (`notesUi` and `NOTES_PERMISSIONS` in `gate.ts`, the same permissions `/api/dev/notes` checks; `notes` opens no /admin page, so such an account adds notes but can't open `/admin/content/notes`), so notes can be added on the live site and on a phone. The button keeps clear of the other fixed controls in its corner (`copy/useClearCorner.ts`): each second and on resize it looks at what is pinned under its bottom-right place and moves left past a narrow control (the Rec tab, the day timer, the looper's add button) or up over a wide bar, so it never covers one. In production a note keeps no `source:` or `components:` file lines (React keeps no JSX stacks there) and HEAD shows "Commit not known" where git is not there. It opens the notes bar, the same on every page: all notes' count, this page's, how many are on changed seed sections (on /admin/content/library), HEAD (or "Commit not known" where git gives none, with *Re-pin all to HEAD* disabled), *Note a text*, *Re-pin all to HEAD*, *Clear all*, *Copy all notes*. *N on this page* opens a modal with this page's notes, each linking to its entry on `/admin/content/notes`; a page's notes show only there, not on the page. Opening the bar turns on note mode (*Note a text* toggles it, and so does the A key outside a text box); in note mode a click on any text opens a note, in a box six lines tall. A click that ends a text selection selects, it does not pick, and while the box holds text a click on the page leaves it as it is (Save or Cancel first). Every note, wherever it shows (under its section, in the bar, on /admin/content/notes), is one `copy/NoteBar.tsx`: the note, `@commit` (the example file's for a section note, else the HEAD it was made at), edit and delete. Every note, on any page or on an example's section, is in one registry shared by everyone: the database table `dev_notes` (the note as JSON, and `author_id`: the signed-in account that first saved it, kept through edits, null without a session; GET gives its name as the note's `by`, and the copied Markdown says `by <name>` after the note's place), read and changed through `/api/dev/notes` (GET all; POST `{ put, remove }`, behind `notes`, `dev` or `content`) by `copy/store.ts` (`model/copyNotes.ts`), each with the HEAD it was made at. The store changes its copy at once and sends the change (`notesDiff`), shows a toast and reloads when a save fails, and reads the list again on window focus and every 30 seconds, so *Copy all notes* copies everyone's. Notes a browser still keeps in `localStorage` (`musickit.dev.copyNotes`, and the older `musickit.dev.comments`) are sent up once and removed there. A page's notes are kept by its route: the path, and the hash where there is one, since some pages move by it (each `/admin/content/stories#<group>~<n>` has its own notes; `routeOf`, followed through `history.replaceState` too). Section notes are kept by the path alone. A text note also keeps its context (`copy/context.ts`): the labelled regions and headings it sits under, the app's React components that render it (from React's dev fiber, up to the router), each with the file and line of its JSX round the text, the line of JSX that renders the noted element, and the text round it; the copied Markdown gives them as `under:`, `components:`, `source:` and `around:` lines. Files and lines come from the stack React keeps of each JSX call in dev, mapped back to the source by `/api/dev/source` (Next's own `/__nextjs_original-stack-frames`, Turbopack only), so an AI tool can find what to change. A note links to its place with `<path>?note=<id><hash>` (`noteHref`; the older `#note-<id>` still opens): the page opens the notes modal, marks the note there and scrolls to its text, and a section note opens its seed item on /admin/content/library. `/admin/content/notes` (`copy/NotesPage.tsx`) lists every page's notes in the order of `/sitemap.xml`, each with *Open →*, with copy, re-pin and clear for one page or all. The bar needs no plan code: /admin/content/library hands it its section hashes and a `repin` (`useShowSections`).
- **A new tool** is one entry in its group in `registry.ts` (`DEV_GROUPS`: AI plan, Sound, Player data, Code, Pitch) and one page under `src/app/admin/dev`; the index and the tab bar (`DevNav.tsx`) both read the registry and show the groups, each in its colour. A new content tool is one entry in `CONTENT_TOOLS` and one page under `src/app/admin/content`. The block page (`/admin/content/block`) is opened from Library and Learning path and is in neither list.
- **Not here: running the app.** Reading and answering what players send (the messages inbox) is `/admin/admin`, `src/features/admin`. The tab bars link over to the `/admin` hub.

## History

Runs of the prompt are kept in `tools/prompt-history/` at the repo root, one JSON file per run (gitignored).

A record (`model/history.ts` `RunRecord`) holds when, mode, model (or `"pasted"`), the answers, part overrides and part
list, the prompt, the reply or error, time, cost, and the plan's title and warning count when the reply parses.

## Prompt studio (`/admin/dev/prompt`)

Inputs (answers JSON, first or next week; next week takes a past run as last week, with the ticks made on its preview),
every prompt part (`promptParts` in the plan model) as a row to switch off or edit in place, the composed prompt with *Copy prompt*, a box to paste the reply from whichever AI it was run
in (*Keep in history*), and the result: the reply rendered with the plan's real `WeekView`, its parse warnings and the raw
text, beside the history. The page doesn't run the prompt itself; `scripts/compare-models.ts` does, from the command line.
Its state stays in `localStorage` key `musickit.dev.prompt`; "Load my /plan answers" only reads `musickit.plan`.

The parts are drawn as a map of the prompt (`prompt/PartList.tsx`, from `promptOutline` in `model/outline.ts`, tested): cut
into sections where `PromptPart.group` changes (Plan-writing, Block-writing: building, Block-writing: wording, then
Plan-writing again for the answer format), each section with what it decides, the file its text is written in, and its
share of the prompt as sent. A sticky outline on the left lists every part with its size and the headings inside it
(`partChunks`: a part's text cut at its `##` to `####` lines). A part is called by its id, shown on its row (pressing it
copies it); `#part-<id>` links to a part and `#part-<id>--<heading slug>` to a heading inside it, and either opens the part.

## Keys on the path (`/admin/content/path` → "Keys")

`path/KeysView.tsx`: the key ladders of the plan model (`KEY_LADDERS`, `RUNG_OF_LEVEL` in `plan/model/keys.ts`) against the levels: areas down, levels across, each cell the keys that level adds (bright) and the earlier ones it keeps (faint), then the two rungs only the keys question reaches, and under it what each answer opens in.

`path/KeyStages.tsx` (under the Path view): the key stages of each track of the area that states its own key order
(`Track.keys`; today pentatonic positions: A, then G and E, then B and C, D and F, the rest), from
`plan/model/keyStages.ts`. With "Me" chosen, each step shows the keys open on it and the keys earned on the track are
ringed; a track picked on the path is shown alone.

## Plan algorithm (`/admin/dev/compose`)

Stage 6, "The exercise versions": for every pick whose block has `moves`, how its exercise version was rolled (`TracedPick.roll`,
`plan/model/roll.ts`): the last play and its stars, the odds that rating gave, the dice, the moves in with their
weights, the outcome and the version given; and, in five more columns, the roll the composer would make next if the
version shown were rated 1 to 5 (`nextVersion` in `model/composeLab.ts`, the composer's own `versionFor`). The
numbers come from `ROLL`. Stage 5, "The keys", is now only for blocks of the older shape (a Key selector, no moves). The picks (stage 4) and the versions (stage 6) show each pick's
choice id under its block id: the composer picks choices (`seedCandidates` gives one candidate per choice of a seed file), and
a version is rolled from the player's ratings of that choice.

How one day's plan is built, stage by stage (`compose/ComposeLab.tsx`): the player, the steps of the day, the library, every pick with its stage and reason, the keys, the day; stage 2 lists each section's warm-up run (DayShape2) with the keys its warm-ups turn through and the key each opens in and stage 7 marks the warm-ups. The composer is the real one (`explainDay` in the plan model); `model/composeLab.ts` stands in the rest: `seedCandidates` (the seed block files as candidates, not the database) and `simulate` (seven days in a row for a persona, each seeing the days before, with every exercise rated Solid, Hard or not at all). Controls: the player, minutes, the keys question, the rating, the first day, the seed.

The page is written to be read cold: each stage says its rule in full before its result, the controls are explained under the bar, and "Words used on this page" (`Words`) says each term once (step, topic, line, block, choice, solid, known, within reach, open, ahead, exercise version: the page's one name for it, never a bare "version" at a first mention, to keep it apart from a seed file's `versions` and `PROMPT_VERSION`), then the composer's data shapes by their type names (`SHAPES`: `ComposeInput`, `Candidate`, `PlanExercise`, `ProgressEntry`, `DaySteps`, `Moves`, `Given`, `RollTrace`, `TracedPick`, `ComposeTrace`, `ComposedDay`). A new term on the page gets a row there, and a changed type gets its row changed in the same commit. Stage 4 starts with "Step through the picks" (`PickStepper`): one pick at a time with First, Back, Next and Last: the pass and the step it asked for, every choice that fitted (`TracedPick.fitted`: minutes, the player's newest rating, everyone's use), the one picked and why, and the day after the pick.

**Architecture** (the second view, `compose/Architecture.tsx`): how the algorithm is put together, written by hand from the code it names. Who asks for a plan (a player's day through `useTodayPlan`, `requestDay`, `composeRoute` and `composeToday`; a teacher's week through `postStudentPlan`, `planRoute`, `makeWeek`, `composeStudentWeek` and `composeWeek`; this page through `simulate`), all ending in `composeDay`, and who stores what comes back; the ten fields of `ComposeInput` with where the server gets each; the calls inside `composeDay` (`daySteps`, `withinReach`, `fill`, then `versionFor` twice: to `keysFor` and to `rollVersion`; and what each calls), numbered by the stage of the first view that shows them; the rules that hold; the files. Keep it true in the same commit as a change to any file it lists.

## Questionnaire (`/admin/dev/questionnaire`)

Every screen of the first questionnaire stacked (`questionnaire/QuestionnaireLab.tsx`, from `questionSteps`), with *Reset answers*, and beside it what the answers do: topic rungs, area levels, each skill's steps marked known, within reach, open or ahead by `reach`, and the `startOutcome` scores. Under both, **Plan** (`questionnaire/PlanPreview.tsx`): today's plan for the answers shown, made by the real composer over the seed blocks (the compose lab's `seedCandidates` and `simulate`, a new player with no ratings) and drawn read-only with `DayPanel`, kept in memory; *Another plan* is the next try of the day.

**Teacher sliders** (the second view, `questionnaire/TeacherSlidersLab.tsx`, `model/teacherSliderLab.ts`): the real `TopicSliders` of a teacher's student page on three made-up students (brand new; a few weeks in; many ratings, all from `EXAMPLE_STUDENTS`), each opening at the topic's score today with its start-of-plan tick. "Now" is the day after the newest rating, never the clock. Moving a slider shows what the plan maker receives for each topic: the rung from `raisedAnswers` and the `outcome()` score, before and after the teacher's value (`receive`). It writes nothing.

## API routes (`/admin/dev/api`)

Every `route.ts` under `src/app/api`, read from disk on each load (`server/apiRoutes.ts`, parsed by `model/apiRoutes.ts`):
the URL, each exported method with the `/** */` comment just above it (a method without one is marked), *signed in* when
the file calls `signedIn(` and *dev only* when it calls `devGate(`, *dev permission* (or *admin permission*, *content permission*) when it calls `permissionGate(req, "dev")`, and the file as a `vscode://` link. A route's docs are
its handler comments, so keep them saying what it takes and returns. There is no OpenAPI spec.

## Compare AI models for autoplan (`npm run compare-models`)

A first-week plan for each made-up player (`model/personas.ts`) from each model, to compare models and what they would
cost. `scripts/compare-models.ts` writes them (`npm run -s compare-models -- help`): Claude models through the local
claude CLI (the subscription; by default Haiku 5.5, Sonnet 5.5 and Opus 5.5, three at a time; Fable 5.2 only when named),
Ollama models through the local Ollama (`server/ollama.ts`, one at a time, with a context just large enough for the prompt and a plan, about 64k: the context's cache is what fills the memory;
`ollama` names every local model). It skips a player and model that already has a plan (a reply that parses) unless `--redo`; `--dry` lists the
runs and their estimate. Each run is saved to the history with its `persona` and token `usage`.

`npm run -s publish-model-plans` (`scripts/publish-model-plans.ts`) copies the newest run per player and model (`latestByCell`, `model/compare.ts`) and their assessments out of the gitignored history into `compare/published.json`, for the token figures on /admin/dev/costs. Every cost is as if through the API (`model/pricing.ts`): before a run the composed prompt as input and a reply the
size of the demo plans × 1.5 for thinking as output; after, the run's tokens at list prices with no caching (`runCost`;
the CLI's `total_cost_usd` is not used, it doesn't match the list prices). A local Ollama model is priced at what OpenRouter charges for the same open model (a fine-tune as its base); one with no price in `API_PRICES` shows its token count instead.

**Assessments.** `npm run -s compare-models -- assess [--players a,b]` has the judge (`JUDGE_MODEL` in `model/assess.ts`, Fable 5.2;
`--judge` names another Claude model) mark every other model's newest plan for a player against its own newest plan for that
player, the reference. A player the judge has no plan for is skipped, so write that first (`--models claude-fable-5-2 --players <id>`).
The judge gets the prompt both plans were written from, the two plans as "reference" and "candidate" (not which model wrote
which) and the parser's warnings for each, and answers with JSON (`assessPrompt`, `parseVerdict`): a score out of 10 where 10
is as good as the reference or better, a summary, a mark out of 5 for each of `CRITERIA` (fits the player, shape of the week,
music facts, use of the tools, teaching text), and lists of what is stronger, weaker and wrong. One file per judged run in
`tools/prompt-history/assessments/<run id>.json` (`server/assessments.ts`); a reply
that doesn't parse is kept with its error. An assessment is skipped when one against today's reference exists, unless
`--redo`. An assessment made against an older reference plan says so (`isCurrent`).

## Data (`/admin/dev/data`)

What the practice plan keeps in this browser, read-only (`data/DataPage.tsx`, rows from `model/dataView.ts`): the first
questionnaire's answers (each topic with the line picked), the plans (current and history, with how many exercises are
rated), time per exercise (what the day timer counted while each card was in view, against its planned minutes;
`spentRows`), the progress log (`musickit.progress`: one row per rated exercise, newest first, with a topic filter), and the
progress summary the AI returned with each plan, which the app shows nowhere else. Every block has its raw JSON, folded,
with a copy button. Below those, everything else this site keeps: every localStorage and sessionStorage key (sorted, with
size and its value, JSON unfolded; `model/dataView.ts` `storageRows`) and each IndexedDB database's stores with record
counts only (sampler audio, NAM models). It reads through `localPlanStore` and `localProgressStore` and writes nothing, apart from what
loading a plan always does (ids for exercises stored without one).

## Progress (`/admin/dev/progress`)

The progress outcome (`outcome()` in `plan/model/outcome.ts`) of whoever is signed in, or of this browser without a
database, as bare tables (`progress/ProgressPage.tsx`): first its inputs (the questionnaire answers history, the plans, the
progress entries with each one's block and choice, the day-timer records with the date each is counted on), then its outputs (streak and time, per area, per
topic, per concept). A date field sets `asOf` (today at first); a date before an entry drops it out. It reads through
`usePlan`, `useProgress` and `useAllPlanTimes` and writes nothing.

## Learning path (`/admin/content/path`)

The learning path (`plan/model/path.ts`, NEW13: every concept is a track with steps), in three views: **Path**, **Slope**
and **Keys**. The area buttons are shared, and *Student on the path* is on Path and Slope; on Slope a step's ring is its state, the step the student is on bold.
`?concept=<id>` opens Path on that skill's area with the skill picked (/admin/content/library links here).

**Path** (`path/JourneyView.tsx`, the first view, made to show to studios). Four figures for the area (skills, steps,
skills that span levels, steps read from the tools), then the topics down and the levels across. Every skill is a row
with a block in each level its steps reach, holding that level's steps (a filled dot: a tool's level stands for it; a
dashed one: not yet), and a ribbon joins its blocks; a level its steps skip shows "keeps going". Hovering or picking a
block lights the skill, what it builds on (blue) and what builds on it (violet), and dims the rest; picking one also
opens its detail below: what it builds on and leads to, its course page, its seed blocks and plans, and its steps,
each with its blocks. With a student on the path, a block's edge is the skill's state and each step has a square. Under
it, a closed list has the ladder steps in the code that no step of the path stands for.

**Slope** (`path/SlopeView.tsx`; design in `docs/superpowers/specs/2026-11-16-path-slope-design.md`). Every step of the
area placed by its level and its depth (`depthOf`/`slope` in `plan/model/path.ts`: how deep its chain of steps to learn
first runs), one column per depth inside a level, rows sorted by where a track's first step falls. *As it is* draws
`PATH`; *Proposed* draws `model/slopeProposal.ts` (empty today: the agents' links moved into `PATH` on 2026-11-19), with new links
dashed orange and each step that moved marked +N. Hovering or picking a step lights its whole chain both ways; the
detail below counts the chain under it. The picture zooms and pans (drag or scroll to move, ctrl/⌘ + scroll or pinch
to zoom, *Fit* shows the whole area); the track names follow the zoom and the vertical pan. Once the proposal is settled it moves into `PATH` and the file goes. A genre's block (a seed block with `genre`, today the riffs) is a dead end: a coloured block in its genre's row under the tracks (`genreMarks` in `model/stepBlocks.ts`; blues blue, rock red, funk pink, jazz green), one column after the step it comes out of and joined to it by a line of the genre's colour, with nothing coming out of it; dashed while it is switched off. It opens the block on `/admin/content/block`, and hovering it lights the step's chain.

**Steps inside a skill** (`model/steps.ts`, read from `plan/model/path.ts`). The lines in a skill are its
track's steps, easiest first, each with its own level. Blue ones are read from a ladder the code already has
(`plan/model/ladders.ts`: the tools' levels in `exercises/basics/levels.ts`, the ear game's interval and chord-change levels, double-stops-neck's interval and frets, the tune and run
stages), named on the step as `ladder: "ladderId:key"`. Amber ones are "not implemented" until a tool has a level for
them.

**A student on the path** (`model/stepProgress.ts`). *Student on the path* lays one player's progress over the path:
the player in this browser (read through `usePlan` and `useProgress`, nothing written) or a made-up one, from new players to advanced ones (a lead and a chord guitarist, a singer, theory and ear, a guitarist back after a break)
(`EXAMPLE_STUDENTS`). It is the teacher's view of a student, tried here first (NEW12, NEW13 in `tasks.txt`). A skill's
edge turns green when its newest rating is 4 stars or more and amber when it is less, as the progress outcome has it.
Each step gets a square: green solid, amber working, empty not started, dashed for a planned step, which can't be
tracked. For a made-up student the step a rating counts for is read from the rated exercise's own tools (`stepOf` in
`plan/model/path.ts`: the `level` kept on a tool, or the stage of the tune or run), the hardest one when several are in
it; a solid step makes the easier ones under it solid. The player in this browser is read by the composer's rule, so the
page that checks the composer shows what it works on (`entryProgress`): a rating counts for the steps its exercise names
and every step before them, and a step is solid exactly when `solidRatedAt` (`plan/model/daySteps.ts`) has it, so a
newer low rating on an easier step stays amber. The bold step is the one the student is on, with the whole weeks since its first rating
while it is not solid: time on a step is shown as a number, and nothing is called stuck. Picking a skill lists each
tracked step's ratings and dates. On Slope the student's steps also carry their reach marks (from `reach()` in
`plan/model/reach.ts`): their questionnaire answers (each persona has its own `topics`; the player in this browser their
last ones) and their solid steps (`studentReach` for a made-up student; `playerReach` for the player in this browser, as the
composer gets them: their answers raised by their ratings, `raisedAnswers`, and `solidRatedAt(entries)`). A step within reach is dashed blue and says "next" (or "start" where the
questionnaire puts them), a known step not rated solid says "known", and a step ahead is faded. Nothing is written by
hand: the page (`src/app/admin/content/path/page.tsx`) builds the nodes on the server from `CONCEPTS`, the course and the
library's seed files, so the diagram changes when they do. It writes nothing.

Tests (`plan/model/path.test.ts`) keep the path whole: every old concept in exactly one track, levels never go down,
ladder steps real and used once, `after` never pointing at a higher level.

**Blocks for a step.** Every Slope step carries a badge with how many blocks practise it (amber `!`: none), and each
step in the Path detail a link; both open `/admin/content/block?step=<trackId:n>` in a new tab, which renders each block
as the player sees it in a plan (`block/BlockPage.tsx`, `src/app/admin/content/block`; `?id=<block id>` renders one). The blocks
come from the code, not the database (`model/stepBlocks.ts`), one per choice of each seed block (a seed plan's days
name blocks, so its exercises are among them): by the steps the choice names, then any whose tools say the step
(`stepOf`), then those that only tag the track at the step's level, marked "level match only". A test holds that every step has a block.

## Change previews (`/admin/content/changes`)

What a set of content changes will look like before any file is changed. An agent writes one JSON file per set to
`tmp/changes/<name>.json` at the repo root (gitignored) and the page draws it: each change as what the page says now beside
what it will say, then the rules that change, the other places the same fix lands, and what was read one way and could be
wrong. `?set=<name>` opens one; without it the page lists them, newest first. The files are read on every request
(`server/changePreviews.ts`), so a rewritten preview shows on reload; where there is no `tmp/changes` (production) the list
is empty.

- The file's shape and its checks: `model/changePreview.ts` (`ChangePreview`, `parseChangePreview`; a file that doesn't read
  says what is wrong with it). A side is one part or several: a seed block on disk by id or a whole seed file as it will be
  (both drawn as the plan's exercise card, `prompt/ExamplePreview.tsx`), article blocks (drawn by `ArticleBody`), plain text
  with `~~gone~~` and `++new++` words (`changeRuns`), or a small table.
- The page: `changes/ChangesPage.tsx`. Two text sides sit beside each other; a side with a card takes the page's width.
  A contents list (a sticky column on wide screens, a *Contents* fold under the title on narrow ones) numbers every change,
  links to it (`#change-<n>`) and to the sections after the changes, marks the one on screen, and narrows with *Find a
  change* and *Hide applied*.
- What differs is marked on both sides (`changes/useChangeMarks.ts`, `model/wordDiff.ts`): the words that go in red, the new
  ones in green, and a line round each diagram that differs. It reads the drawn cards and paints with CSS highlights, so it
  works for any card. A side with a table is not compared: mark its cells by hand. Using a card stops the comparing.
- How to write one, and when: the `change-preview` skill (`.claude/skills/change-preview`).

## Stories (`/admin/content/stories`)

Every learning component in many set-ups (`stories/`). The sidebar has three sections: *AI Autoplan Tools* (every tool in
`TOOLS`, with hand-written stories in `stories.ts` and every tool cell of the seed), *Components* (`uiStories.tsx`, React
components that are not AI tools) and *Missing tools (stubs)*: the new tools of tasks.txt's MissingTools series, not built
yet (none today: the six of 2026-11-18 are built, so the section is not drawn until `stubs.ts` has one again). A stub (`stubs.ts`, drawn by `stubStories.tsx`) is a card with what the tool is for, which seed steps wait on it, what
is still open and its planned props; it is not in `TOOLS`, so the prompt never offers it and no seed file can use it (a
test holds this). Building the tool means adding it to `TOOLS` and deleting its stub.

## Library (`/admin/content/library`)

Three subpages under one tab row (`LibraryTabs`), each a page of `src/app/admin/content/library`:

- **Overview** (`/admin/content/library`, `OverviewPage`): coverage by topic and level (each topic links to its blocks) and by concept (blocks, times, minutes), from the database through the same query functions as the MCP tools (`features/library/server`; `loadCoverage`).
- **Plans** (`/plans`, `PlansPage`): the seed plans read from their files (`PlansTable`: title, tags, model, versions, days; no plan is stored in the database). Needs no database.
- **Blocks** (`/blocks?topic=`, `BlocksPage`): every topic with blocks as a chip (`loadBlocks`, `topicCounts`), then the blocks of the chosen one (title, choices (each a link that opens it, an inactive one amber), level, concepts, model, versions, times, minutes, ratings per star). With `?item=` and no topic, the open block's own topic is listed. An opened exercise has a video line under each tool: the video players see there, Play and Record (`ui/LibraryStrip.tsx` in `src/features/contentVideos`).

The pages always read with `include_not_enabled`, so every block is listed. Each title has tags (`blockTags` in `item.ts`): *Seed* (from a seed file) or *Database only* (no seed file; a player's own blocks are listed only with `?player=`), plus *Off* on a curated block with no active choice (a hashed block is never Off); a plan is always *Seed* (plans are files only, with no on/off flag), plus *Demo*, a link to its `/demo/<slug>` page, when `DEMO_PLANS` shows it (`demoSlugOf` in `item.ts`), and the versions are badges (`VersionBadges.tsx`, also in an opened item's header): `prompt 24/25`, the version written to over the current one (`PROMPT_VERSION`, `DOC_VERSIONS`), green when current, amber when behind, grey `—/25` when not recorded, so files written to older rules stand out. `?player=<user id>` is passed through `devScope` and carried across the tabs, but only for a viewer with `dev` or `admin` (`allowedParams` in `params.ts`): a `content`-only viewer's `player` is dropped, since it shows that player's private blocks, ratings and play times (`?include_not_enabled` is ignored). Without a database, or when the query fails (for example migration 0019 is not applied), the Overview and Blocks say so in a line.

**Near-copy groups (TEMPORARY, while the library is thinned).** The Blocks page has a *Near-copy groups* row under the topics (`library/nearCopies.ts`, from `src/features/library/seed/nearCopies.json`, which `scripts/near-copies.ts` writes): seed blocks in one area with the same kinds of tools whose words a local Ollama embedding model (`nomic-embed-text`) rates at or above 0.93 cosine, joined into groups. `?group=g04` lists one group's blocks whatever their topic, and each listed block in a group carries its group as a tag linking there. A block's title in the list is drawn with its first choice's params. Delete the script, the JSON, `nearCopies.ts` and the two pickers once the folding is done.

**An item opened in its row.** A plan's or block's title (▸) opens it in a row right under its own (`OpenRow`, `id="item"`), like opening a section, and the open title (▾) closes it; a choice link opens its block's row with that choice drawn. Links don't scroll (`scroll={false}`): `library/ScrollToItem.tsx` scrolls to the row on a page load from a link (unless the address has a hash), and after a click only when the row went off the screen. The open row is as wide as the screen however wide the table (`@container` and `100cqw`). An item no row holds (a seed block not in the database, a block of another topic, an unknown id) is drawn above the table with *close*. An older `/admin/content/library?item=<id>…` link (seed files, section notes' `noteHref`, chats) is redirected with its whole query to the item's subpage (`itemRedirect`, `tabOfItem` in `params.ts`: a seed plan's id to Plans, anything else to Blocks).
(`library/LibraryItem.tsx`; `loadItem` in `library/load.ts`, `library/item.ts`). A plan row draws from the seed plan with
that id. A block id (a curated block's is its seed file's id) lists the block's choices above it (`ChoicesTable`: name,
level, steps, minutes, active or inactive; a seed `draft` is inactive) and draws its first; a choice id
(`<block id>/<name>`) draws that choice, its level, steps, moves and minutes on the exercise. From the seed file when
there is one (an older hashed id is matched by `blockIdOf(blockKeyOf(parseExercise(...).block))` of each choice), else
from the database block's content and choices (`getBlock`, under the page's scope; a choice the scope does not list,
such as one the page cannot read, is not found; a database choice draws with its moves, as the seed copy does). With
neither, a line says it was not found. Seed items draw without the database. The head shows the versions it was written
to as pills against the current ones (`teaching`, `agents` against `DOC_VERSIONS`, `prompt` against `PROMPT_VERSION`;
`v—` when not recorded, amber when older), the model, a showcase's feature, the note, and the tools it uses. Under it,
the concepts its exercises are tagged with (`model/exampleSteps.ts`), each a link to `/admin/content/path?concept=<id>` and each
with the step its tools are on, read with `stepOf` as a player's rating is: the step's name, "no step" (the concept has a
ladder but no tool sets a level or stage) or "no ladder". A plan gathers them over its exercises and says how many tag
no concept. The body renders it (`model/preview.ts`): an exercise as the plan's `ExerciseCard`, a plan in the real week
view, with the parser's warnings.

**Section notes.** Every section of a drawn seed item has a pencil at its end (`library/Comments.tsx`, through the plan's
`CellAsideContext`, `ui/reader/aside.ts`): a shortcut to a dev note (see *Dev notes*) with a `section` anchor: the seed
file's id, the exercise's address (`ex`, or `d2.e1` in a plan) and the section's index, a hash of the section
(`model/comments.ts` `sectionHash`) and the file's last commit from `GET /api/dev/commit` (`server/git.ts`: HEAD, and each
seed file's last commit and uncommitted state; `null` on a server without git, such as production). When the section's hash no longer matches, the note turns orange
("section changed", with *keep* to re-pin it); a section that is gone shows rose. The page hands the Notes bar every seed
item's sections (`SeedSections`, `exampleSections`), open or not, so *Re-pin all to HEAD* here also re-pins every section
note and *Copy all notes* warns on outdated ones. A section note links to `/admin/content/library?item=<seed id>&note=<id>#item`
(`noteHref`), whatever route it was made on, which goes on to the item's subpage. A block with no seed file is drawn without pencils.

Code: `library/load.ts` (the loaders), `library/params.ts` (address parameters, subpage links, the old-link redirect, minutes), `library/item.ts` (the item to
draw), `library/LibraryPage.tsx` (tabs, tables, the three pages), `library/LibraryItem.tsx`, `src/app/admin/content/library` (and `/plans`, `/blocks`).

## Kickstarter (`/admin/dev/kickstarter`)

Two pages under one nav (`kickstarter/KickstarterNav.tsx`: *Students*, *Teachers*); the Kickstarter tab of the dev nav is lit on both.

**Students** (`/admin/dev/kickstarter`, `kickstarter/StudentOfferPage.tsx`): the offer to a person who practises on their own, with no AI brief (ads are written from it later). `model/kickstarterStudents.ts` holds it: `STUDENT_OFFER_LINE`; `PILLARS`, the three things it stands on, each with a promise and the facts true today (the daily plan fitted to the student, put together from the library with no AI and unlimited, with why "friendly" is true; the change, which is the daily reminder, short focused practice and progress tracking, with the learning path under it; the engaging, interactive exercises, with why "engaging" is true); `STUDENT_TERMS` (free in beta, signing up is leaving a few details, the first 500 pay half the yearly price, locked in, when paid plans open; no payment exists, so nobody is counted and no date is given; the numbers are in `src/lib/studentOffer.ts`, read from `PRICING.player`); `STUDENT_NEVER` (what nothing written for a student says). The page shows the line with *Copy offer* (`studentOffer`: all of it as one text), the pillars, *The terms*, *Never say*, *Pages to show, strongest first* (`STUDENT_DEMOS`: the demo plans and the tools, no lesson notes) and *The full offer as text*.

**Teachers** (`/admin/dev/kickstarter/teachers`). Replies to music schools that could become founding partners. `model/kickstarter.ts` holds what an email may say (`FACTS`: weekly plans put together from the library with no AI and steered by a slider per topic, a student's progress on the learning path as /admin/content/path draws it (every skill a row of steps across the four levels; told as the vision),
what attunr is and what is coming (scheduling, profiles, courses to sell), the locked-in price, the 90-day trial, the 20 partners
the project needs, a say in what gets built, the video call with the founder (`CALL_MINUTES`: a live demo and a talk about being a founding partner), that it is still in demo mode (what isn't built is told as "the vision for attunr"), that it is an Australian business; the price, the trial length and the 20 come from `src/lib/foundingOffer.ts`, which the public page `/kickstarter` reads too) and how it sounds
(`VOICE`, plus reply-only and first-email-only rules); change the offer there. The next step an email asks for is that call: offered once, as a question, with the booking link (`CALL_URL`, the Calendly page "Attunr founding partner chat"; `GENERAL_CALL_URL` is for a call about anything else) and no invented time; a first email leads with why attunr is being built (a love of music, and looking for ways to help teachers, students and schools), leaves out the price and the trial, and ends on the call, and a reply offers it when they show interest and not again once it was offered. The brief also lists the enabled rows of the `plans` table (`plansSection`, read from the database by the page; none without one): what anyone pays outside the offer, named only when they ask what attunr costs, never in a first email. The page (`kickstarter/KickstarterPage.tsx`)
shows the brief as plain text with *Copy brief* (`outreachBrief`: the facts, the voice, the rules for a reply and for a first email, the sample emails, and the links an email may use, with public `SITE_URL` links), then what goes into it: *Voice*, *Facts*, *Plans*, *Sample emails* (each in full, with *Copy email*), *Links, strongest first*, *Never link*. The links are `TEACHER_DEMOS` in `kickstarter/demos.ts`, each in a `LINK_GROUPS` group (*Lead with*: `/demo`, every demo plan and preset note; then singers, guitarists, any instrument) and in order of strength within it; the brief numbers them and tells the AI to pick from the top down and link nothing else. `LINKS_TO_AVOID` (the tuner, the chord pages, the metronome, the circle of fifths, the looper, /teach and /teachers) are listed with why, so the AI leaves them out even where a sample email links one. The brief is pasted into an AI chat, with the thread when there is one; the details about the school come from the thread, and so does the sender: a reply keeps the name and persona attunr's earlier emails used (they may go out from an outreach tool such as Explee), and signs as the founder only when there are none. With no thread the AI writes a first email with a subject line. `SAMPLE_EMAILS` are emails that went out (the first: Piotr taking over the Evia Music thread from Alex); the brief carries them for tone and shape only.

## Search research (`/admin/dev/search`)

Who ranks on Google for what each persona searches, for the public articles of NEW21 in `tasks.txt` (`search/SearchResearchPage.tsx`, page `src/app/admin/dev/search/page.tsx`). Everything on it is in `model/searchResearch.ts`, written by hand from a US-only web search and the free Ahrefs traffic checker (`SEARCH_CHECKED`): `SEARCHES`, one row per search with the persona, who ranks, what kind of page wins, how hard it looks and a top page to check; `SITE_TRAFFIC`, whole-site visits a month (the free checker gave the root domain for every page URL, so no figure is a page's); `PHRASES_TO_CHECK` and `TOOLS`, what to put into the keyword tools next. Then for singers: `SINGING_SITES`, what singing apps and courses publish, counted from each site's sitemap.xml (`SITES_CHECKED`; page counts, not traffic); `SINGING_IDEAS`, pages attunr could make for singers, best first; `NOT_TO_COPY`, what was seen and left out, with why. *How hard* is a guess from who holds the first page, not Ahrefs' keyword difficulty. No search volumes yet. Change it in the model when a search is checked again.

## Social research (`/admin/content/social`)

What goes viral in guitar and voice practice on TikTok, Instagram and YouTube, how the learning apps fare there, and what attunr could post (`social/SocialResearchPage.tsx`, page `src/app/admin/content/social/page.tsx`). Everything on it is in `social/socialResearch.ts`, written by hand from ScrapeCreators through Firecrawl Alexandria (TikTok search and profile videos, Instagram reels, YouTube search) on `SOCIAL_CHECKED`: the summary figures, attunr's own channels (`OWN_CHANNELS`: none found), the top videos of each set of searches (`VIRAL_GROUPS`, with a bar for views against the group's top), what the breakouts share (`PATTERNS`), the apps and creator-teachers with their TikTok followers and median plays of their last 10 videos (`COMPETITORS`), `GAPS` and `THREATS`, `CONTENT_IDEAS` (each with the outliers it builds on), `QUICK_WINS`, `WEBSITE_NOTES` and `CAVEATS`. Public counts only: no watch time or traffic sources. Change it in the model when the platforms are read again.

Its subpage `/admin/content/social/ideas`, linked from the top of the page, holds the founder's own content ideas (`social/MyIdeasPage.tsx`, data in `social/myIdeas.ts`): the main message about the Ultimate Guitar extension, its shots and caption, and the same message song by song.

## AI costs (`/admin/dev/costs`)

What autoplans cost us, apart from the founding-partner emails on /admin/dev/kickstarter (`costs/CostsPage.tsx`, page `src/app/admin/dev/costs/page.tsx`). It reads `compare/published.json` (the newest run per cell, written by `npm run -s publish-model-plans`) for its tokens, and the `plans` table.

First, *Plans* (`costs/PlanCosts.tsx`, `planYear` in `model/unitEconomics.ts`): every row of the `plans` table (read by the page from the database; without one it says so), with its price, students, allowance and delivery (Batch or at once), and what a year on it costs us at a share of its allowance (the slider; 100% is every autoplan, every month), every autoplan written by the AI (none reused), and what is left after the payment fee per payment (twelve on a monthly plan): every plan uses the one `SUBSCRIPTION_MODEL` (Haiku 5.5, `features/account/plans.ts`), an autoplan costed on it from the same median tokens, halved with Batch, AI notes costed as autoplans. Each plan has a row paid monthly and one paid yearly. Plans are changed in the database, not here.

Then *What one player costs* (`costs/CostPerPlayer.tsx`, `model/unitEconomics.ts`): one paying account's year on every plan of the `plans` table, with attunr's AI writing every autoplan, in one chart: x is the share of each plan's allowance used (0 to 150%, so a plan of 8 autoplans and one of 300 sit side by side), y is what is left of the price a year or the margin (a switch), one line per plan, on the model picked (default `SUBSCRIPTION_MODEL`). A plan's tokens are the median per model of the published compare-models runs (`compare/published.json`, every input token, cached or not), priced at `API_PRICES` (Haiku 5.5 at its higher rate over a 100k prompt), with the daily emails, the payment provider's fee (once per payment, twelve on a monthly plan) and hosting, against the price. Running costs are shared; a switch costs every plan paid monthly or yearly. Each plan is a tab with its own sliders (price a month, price a year, allowance, *Plans reused*, Batch), started from its row (reuse at 0%), and an S button that solos it: with any plan soloed, only soloed plans are drawn. A dashed *Mix of all plans* line is one average paying account: each plan as it is on its tab now (price, allowance, reuse, Batch) weighted by a share per plan (sliders, started from the same mix as *Over time*, `startMix` in `model/growth.ts`: Student 73, Teacher Basic 18, Teacher Pro 9; a disabled plan at 0); left is the weighted average, margin the weighted left over the weighted price. It is drawn whatever is soloed and can be turned off. Without a database it shows the one Student offer of `src/features/account/pricing.ts`. Then a year at N accounts on the open tab's plan, and a table of every plan on every model. Nothing is saved.

Then *Over time* (`costs/OverTime.tsx`, `model/growth.ts`): what the business is worth month by month, from the enabled plans with their monthly and yearly prices and free trial. Sliders for the trials started in month 1 and their growth, the share that pays, the share paying yearly, monthly churn, yearly renewal, the plan mix of new payers, the allowance used, fixed costs, the months and a value multiple. `project` runs the months: a paying trial starts paying in its month, a monthly payer pays each month until they leave, a yearly payer at each year they stay; each account costs its AI on `SUBSCRIPTION_MODEL` (none reused) and a daily email, a trial that doesn't pay costs the same for its days, payment fees per payment, fixed costs a month. It shows paying accounts, monthly and yearly revenue, a value (yearly revenue × the multiple), profit to date and the month from which it stays in profit, a chart (money a month, profit to date, or accounts), and each plan's lifetime value paid monthly and yearly (`lifetimeValue`). A projection from the sliders, not a forecast.

The payment provider is chosen once at the top of the page (`costs/CostsPage.tsx`) and used by every section, and so are the fixed costs: a list of the services that cost the same whatever the number of accounts (Vercel, Supabase, Resend, Google Workspace, the domain, PostHog, and ElevenLabs for the dev sampler, off at first), each with a checkbox, at list prices for one seat with the date checked (`model/fixedCosts.ts`). Their total is the fixed costs of the year at N accounts and of *Over time*.

Last, *Other models on OpenRouter* (`costs/OpenRouterModels.tsx`, `model/openRouter.ts`): cheaper and comparable models to weigh against Haiku 5.5, at OpenRouter's list prices (with the date they were checked). None has been run on the plan prompt, so each is costed on Haiku 5.5's measured tokens: a plan's cost, how many times Haiku's, a year at the autoplans a month on the slider, and what is left of the Student price. A price comparison, not a quality one. Models that suit a step of the autoplan recipe carry a badge (`fit` and `ROLES` in `model/openRouter.ts`): *Assess* (a cheap call that judges the seed-library matches and picks the writer), *Write* (most new plans) and *Hard plans* (the few sent up); a switch shows one step's picks, a column costs one assess call (`PICK_TOKENS`), and the recipe itself is behind the (i) by the heading. The picks are from price and description, not runs.

**No plan library.** Autoplans are costed as written by the AI: the `practice_plans` library and `plans.new_plan_percent` were dropped (migration `0045_drop_practice_plans`), so *Plans*, *What one player costs* and *Over time* start every plan at 0% reused. The *Plans reused* slider under *What one player costs* is a what-if.

## Code structure (`/admin/dev/structure`, `npm run structure`)

How `src` is built, scanned from disk on every load with the TypeScript parser (`model/structure.ts`, read by
`server/structure.ts`; test files left out). Four layers, top down: `app` (routes), `features/<x>`, `components/<x>`, `lib/<x>`;
a package is one folder under a layer (loose files in `src/components` or `src/lib` make one package each). An import that
points up a layer is listed as upward. *Packages*: every package by layer; picking one colours what it imports and what
imports it, and lists its folders and files. *Render tree*: what a page renders, file by file, from the JSX tags resolved
through imports, barrels (`export … from`) and namespaces. *File*: a file's components, imports, imported by, renders,
rendered by, and `extends` both ways (interfaces, classes, `type A = B & …`). The terminal version is
`scripts/structure.ts` (`npm run -s structure -- help`: `packages`, `pkg <id>`, `tree <route|file> [N]`, `file <path>`,
`upward`, `routes`). For a drawn graph, `npm run deps:packages` writes `.deps/packages.mmd` (Mermaid, one box per package, through
dependency-cruiser's `--collapse`; open it in a Mermaid preview or mermaid.live), and `npm run deps:check` lists the imports
that break the layer rules in `.dependency-cruiser.cjs`. The SVG scripts (`deps:svg`, `deps:archi`) need Graphviz
(`brew install graphviz`).

## Running the prompt

`scripts/compare-models.ts` runs the local `claude` CLI (`server/claude.ts`) in print mode with no built-in tools, no MCP servers but the library's (`--mcp`, default `http://localhost:3000/api/dev/mcp`, so the dev server must be running), no
saved session, only project settings, from the temp folder, and with a plain system prompt in place of Claude Code's (that
one brings auto-memory, and the model "reads its memory" instead of answering; `--bare` would avoid it but fails login).
The child also drops the `CLAUDE_CODE_*` variables of any Claude session the dev server runs in. It also drops `ANTHROPIC_API_KEY` and `ANTHROPIC_AUTH_TOKEN`, so a run always uses the CLI's subscription login and never bills the API. It sets `CLAUDE_CODE_MAX_OUTPUT_TOKENS` to 64000: at the CLI's default a long plan runs over, the CLI continues in a second reply, and its `result` keeps only that last part. So the model sees the
prompt and the library tools, as an agent planning in Claude Code does.

10 minutes kills a run. Every run is saved, failed ones too.
`POST /api/dev/history` keeps a reply pasted from another AI; `GET /api/dev/history` lists runs, `GET /api/dev/history/<id>`
returns one.

## Code map

- `server/access.ts`: `permitted(p, account)`, `permissionPage(p)` (a layout), `permissionGate(req, p)` (a route), `viewerAccount()` (the signed-in account of a server page): development, or a signed-in account with permission `p` (`hasPermission` in `features/account/model.ts`); a non-GET in production must come from this site (`sameOrigin`).
- `gate.ts`: `devOnly`, `devGate`, `devUi`: the one dev flag. No file reads `NODE_ENV` to ask "is this development?" on its own; it calls `devOnly()` (anything, a route included), `devGate()` (an `/api/dev` handler) or `devUi()` (something drawn on a real page). A dev-only control on a real page goes inside `DevOnly` (`src/components/DevOnly.tsx`), which gates on `devUi()` and draws the fuchsia `dev` tag and a dashed outline; `DevName` is the same mark for a component's name. `src/app/admin/dev/layout.tsx`: the page gate (the overlays on real pages; `npm run dev:clean` sets `NEXT_PUBLIC_DEV_UI=off` to hide them).
- `versionDocs.ts`, `VersionLine.tsx`, `PageVersions.tsx`, `SectionVersions.tsx`: the dev version line (`devUi`). `VersionLine` draws an id and the versions something was written to, one behind shown with the version now (`teaching 13 → 16`); hovering a label lists the files responsible for that version (`versionTitle`: the rules, where the number now is kept, the file that records the written-to number, the changelog section). `VERSION_DOCS` is that list of files, for prompt, agents, teaching and voice; the admin badges (`library/VersionBadges.tsx`) use the same hover text. `PageVersions` puts the line at the top of a /learn article (`ArticleVersions`, read from `articles/seeds/<slug>.json`, server only). `SectionVersions` draws a course section's (the lessons file's `versions`, or "course blocks" / "planned" with none recorded) at the top of its page and, `compact`, under each title in the course index (`components/course/CourseIndex.tsx`). A seed block's card uses it through `plan/ui/BlockVersions.tsx`.
- `registry.ts`: the tools listed on `/admin/dev` (`DEV_GROUPS`) and the tabs of `/admin/content` (`CONTENT_TOOLS`, titled with `contentTitle`).
- `model/models.ts`: the Claude models a run can use: the CLI aliases and the pinned `DEMO_MODELS`.
- `model/pricing.ts`, `model/personas.ts`, `model/compare.ts`, `compare/published.json`, `server/ollama.ts`, `scripts/compare-models.ts`, `scripts/publish-model-plans.ts`: comparing AI models from the command line.
- `src/app/api/dev/mcp`: the library tools (`features/library`) as a local MCP server, `POST /api/dev/mcp` (stateless, plain JSON; `GET` answers 405, production 404). `.mcp.json` at the repo root registers it as `musickit-library` for Claude Code, so the dev server must be running. It reads the database the dev server is configured with, which must have migration 0019 applied. Every tool also takes `player` (a user id) and `include_not_enabled` (also inactive choices, the app's old example and AI blocks, and plans not enabled for reuse); only this route and `/admin/content/library` read them, both through `devScope`.
- `model/assess.ts`, `server/assessments.ts`: plans judged against the judge model's own plan.
- `model/history.ts`: run records, summaries, ids, the pasted-reply check (`readRunInput`), `describeReply`.
- `model/compose.ts`: `composePrompt` (overrides on parts), answers from text, a past run as last week, the studio's saved state.
- `server/claude.ts`: `claudeArgs`, `childEnv`, `parseClaudeResult`, `runClaude`.
- `server/history.ts`: `saveRun`, `readRun`, `listRuns` over `tools/prompt-history/`.
- `model/preview.ts`: a seed item's JSON made parseable and parsed for display; `whyOf`.
- `model/copyNotes.ts`: the notes registry: shape, Markdown, re-pin, clear, section state, links, the old comments' migration.
- `model/comments.ts`: what section notes need from the plan model: hashes, `exampleSections`, `repinSectionNotes`.
- `server/git.ts`: `exampleCommits` (HEAD and the seed files' commits), for `GET /api/dev/commit`.
- `prompt/`: `PromptStudio` (state), `StudioInputs`, `PartList` (the outline and the parts; `model/outline.ts`), `PastePanel`, `PlanPreview`, `HistoryList`, `api.ts` (fetches), `storage.ts` (saved state, `useMounted`).
- `library/`: /admin/content/library: the tables, one item drawn, its section notes.
- `kickstarter/KickstarterPage.tsx`, `model/kickstarter.ts`: the founding-partner email brief for teachers; its facts, voice and samples. `kickstarter/StudentOfferPage.tsx`, `model/kickstarterStudents.ts`, `src/lib/studentOffer.ts`: the offer to students. `kickstarter/KickstarterNav.tsx`, `kickstarter/demos.ts`: the nav between the two and the pages each may link.
- `search/SearchResearchPage.tsx`, `model/searchResearch.ts`: /admin/dev/search, who ranks for each persona's searches.
- `costs/CostsPage.tsx`: /admin/dev/costs.
- `costs/CostPerPlayer.tsx`, `model/unitEconomics.ts`: what one paying player costs a year on each AI model.
- `costs/PlanCosts.tsx`: the plans table with what a year on each costs and leaves (`planYear`).
- `costs/OpenRouterModels.tsx`, `model/openRouter.ts`: other OpenRouter models priced on Haiku 5.5's tokens.
- `structure/StructureView.tsx`, `model/structure.ts`, `server/structure.ts`, `scripts/structure.ts`: the code structure map.
- `progress/ProgressPage.tsx`: the progress outcome's inputs and outputs.
- `data/DataPage.tsx`, `model/dataView.ts`: the data page and its rows (`planRows`, `spentRows`, `logRows`).
- Routes: `src/app/api/dev/history`, `src/app/api/dev/history/[id]`; pages `src/app/admin/dev`.

## Riff maker (`/admin/content/riff`)

`riff/RiffLab.tsx`: write a riff note by note in a key and scale. Its sound (`riff/sound.ts`) is the piano, the clean guitar samples, or those samples into a NAM amp model. The amp picker lists the models in this browser (the same library the looper adds to), the amp library, and the `.nam` files on this machine's disk: `/api/dev/nam` reads `tmp/nam-upload` and `nam` at the repo root (both gitignored), so there are models to pick in development, where the amp library has no store token. The route also answers `onThisMachine` (false when neither folder exists, as in production); the picker then says "No amp models here. Pick one from the amp library or add a .nam file." A model picked from the disk is copied into the browser's library. The models in the browser and on the disk are listed by the gear they capture (`riff/ampCatalog.ts`, tested: rules on the file name, amps before pedals, the capturer's name and the training error left out, so "Tim R Magnatone Super 59 Mkii Ch1 Norm" shows as "Ch1 Norm" under "Magnatone Super 59 Mk II"; the full file name is the option's tooltip), and two controls in front of the picker narrow them: Amps / Pedals / All models (Amps to start) and a "Find a model" search over the file and gear names. Only what is shown changes: a riff still saves the model's file name as its amp, and the model playing now is always listed. Each name in the picker ends with its licence, from the route (`licenceOf`): "(CC0)" for a file under a folder named `cc0` (`nam/cc0/<tone>/<file>.nam`: given to the public domain, so it may ship with the app), "(GPL-3)" for a file under `nam/gpl3` (the community models from github.com/pelennor2170/NAM_models, GNU GPL v3, with its `COPYING` and `README.md` beside them: they may ship unchanged with the creator's name, the GPL text and a link to the repo on a credits page; the two Axe-FX captures in that repo are left out, being captures of another maker's models), "(T3K)" for the files whose TONE3000 page was read and showed that licence (use only, the file can't be passed on), and "(licence not known)" for the rest. A model already in the browser gets the tag by its name.

The riffs are not kept in the browser: each one lives in a seed block (`src/features/library/seed/blocks`), as the `riff` shape of its guitar-play-along tool, and the side list is those blocks by genre (`genre` in the block file), a switched-off one (every choice a draft) marked. Picking one opens its riff; changes stay in the page until **Save** writes the key, scale, notes, tempo and amp into the block in the database, in development and production alike (spec §5a), and **Reload** drops them. Both go through `/api/dev/riffs`. GET lists the seed files' riffs (in development read from disk, not the bundle; in production the bundled seed) with each riff saved in the app laid over its file's (`keptRiff`), marked `edited` (when, by whom, and `inFile`: whether the seed file holds it yet), and `saving: false` when the site has no database (the page then says riffs can't be saved there). PUT (`content` or `admin` permission, signed in) lays the edit over the seed file (`withRiff`: the block's words, genre and choices are left alone, and a tempo range in `moves` moves with the tempo), makes it a curated block as the seed would (`curatedBlocks`), and `saveRiff` writes the block's `content`, its choices' `moves`, and `blocks.riff_edit`, `riff_edited_at`, `riff_edited_by`. Players get the riff in plans made from then on; a plan already made keeps its copy. The seed file is not written: `npm run -s db:pull-riffs` (`scripts/db-pull-riffs.ts`) writes every saved riff into its file in development, and `db:seed-blocks` keeps a saved riff over its file's (`keepRiff`) and prints `riff kept`. Under the title the page says where the riff is: "Same as the seed file", or saved in the app (date, who) and whether the seed file has it yet; the side list adds "edited in the app" to a riff its file doesn't hold yet, and the library's Blocks tab tags that block **Edited in the app** (`riffEdited` from `loadBlocks`). Each riff also comes with its block's own video for the riff's cell (`video`, from `forLookup`), and when the riff has changed since that video was recorded (`riffChangedSince`: a video with an overlay by its copy's key, scale and notes, one without by the riff's save time against the video's), an amber line under the title says the video plays the older riff and to record it again. `riff/blocks.ts` (`riffBlockOf`, `withRiff`, `keptRiff`, `riffInFile`, `riffChangedSince`, `checkEdit`) is tested. A block's `amp` is the name of the amp model its riff is heard through: with the sound on the amp, opening the riff plays it through the model of that name in this browser, copying it in from `nam/` on disk when it isn't there yet (a note says so when neither has it), and picking another model in the amp picker makes that the riff's amp, saved with the rest. The genre riffs start on GPL-3 models from `nam/gpl3`, picked for little high end since there is no cabinet after the amp: jazz the Magnatone Super 59 Ch1 Norm, funk the Fender Twin Norm Bright, blues the Magnatone Bridged Driven, rock the JCM2000 Crunch. These files carry no loudness, so it is measured when a model is read (`measureLoudness` in `src/features/nam/info.ts`) and the amp evens out their level like any other. The browser keeps only which riff was open, the sound and the last model picked (`musickit.dev.riffPrefs`). A new riff is a new seed block, written with the `exercise-example` skill; the riff maker makes none. A new riff block reaches the database with `npm run -s db:seed-blocks`, which must have run before its riff can be saved in the app.

**Take** records the riff with the shared recorder, `RecordVideo` from `src/features/contentVideos` (see its README for the recorder itself: the cameras, the Input list, the click with Count-in and Length, kept takes, Back to the previous take, Save file, Delete take, Read the neck, Export with overlay and Save for players). `RiffRecorder` in `riff/RiffLab.tsx` hands it the riff in the editor, unsaved edits included, as the guitar-play-along tool a block holds (`riffTool` in `riff/blocks.ts`, tested), drawn over the camera with the plan's `Tool` and over the take with `drawToolOverlay`; the target is the riff block's cell (`RiffBlock.cell`, `guitar-play-along:riff`), so **Save for players** starts on This block only. The click plays at the riff's tempo, on by default (`tempo.click`), and Length starts at its bars. Its kit (`RecordKit`) adds the riff's own views to the **View** list after Tool: **Sliding tab**, **Bar by bar** and **Chord box** (`RiffView` in `riff/NoteOverlay.tsx`, each filling the tool's box; Chord box, taller than wide, stands no taller than a placed panel allows, `--kit-max-h` from `panelClass`, at `t = beat * 60 / bpm`, the beat wrapped by the riff's length so the views loop as the tool does; stopped, the riff stands at beat 1), with **Bars shown** (1, 1½ or 2, kept in this browser as `musickit.riff.windowBars`) beside the Take heading for Bar by bar. The recorder here also offers **Segment the guitar** (`segment`; see the neckFx README): the neck, body and headstock coloured over the camera and the take. Pick **Chord box** and tick **Read the neck (OpenCV)** to see both while recording: the chord box in the tool's box and each note lit on its place on the neck, both on the click. The kit's notes for the neck readers and the detection log come from the tool (`useToolNotes` in `exercises/play-along/useToolNotes.ts`), each fretted note without a finger given one by the hand position (`fingerFor`), and its key is the riff's key and scale. A take is kept under `<block id>:<cell>`; one the old Take panel kept under the riff's block id (IndexedDB `musickit-dev-riff-takes`) still opens (`oldTakeKey`). `/admin/content/riff?riff=<block id>` opens that riff, and the record page (`/admin/content/videos/record?block=…&cell=…`) sends a riff block's cell there. **How takes work**, under the recorder, says how to record, film with an iPhone, and print and place the markers. The printable sheets are in `public/riff`: `neck-markers-a4.pdf` and `neck-markers-a3.pdf` (40 to 25 mm, ids 0-50), and `neck-markers-frets-a3.pdf` (40 to 12 mm, ids 51-118, each size fitting inside a fret space up to a given fret; one row each of 40 and 30 mm, wider than any fret, for testing; 16, 14 and 12 mm share one row), printed by `node scripts/neck-markers-frets.mjs`, which checks every marker decodes with js-aruco2. **How takes work** links only the fret sheet, and the colour dots (`neck-dots-a4.pdf`, `neck-dots-a3.pdf`, printed by `node scripts/neck-dots.mjs`: one page each: green for the near edge, cyan for the far edge, magenta, lime and violet for landmark frets, blue for the bridge, white and black for dark and maple boards, 5 to 20 mm dots filling the page with two each of 3 and 4 mm to try, bands of 2 to 5 mm stripes down the page in green, cyan and magenta, and two calibration cards; and `neck-dots-strat-a3.pdf`, a kit for a 25.5" neck: a dot in each fret space and at the nut on both edges, cyan and magenta taking turns so each fret has one of each, small and big, lines across the board at the nut (blue) and on the inlay-fret wires (3, 5, 7, 9, 12, 15, 17, 19), each told apart by colour and one, two or three lines (and a green set), each labelled with where it goes, six bridge dots, two calibration cards, five fret covers for testing (frets 1, 3, 5, 7 and 12, each filling the fret space, in six colour bands, one per string, a set with magenta at both edges and no green, one with magenta, one with green at both edges, no white or black) and spares, 8 to 20 mm in seven colours, mostly green and magenta, filling the page; and `neck-dots-strat-spares-a3.pdf`, two calibration cards, a coloured and a green set of lines, the edge dots again in green and magenta, and dots from 6 to 20 mm in seven colours, with little text), six bridge dots, two calibration cards and spares filling the page), which no reader reads yet.

## Sampler (`/admin/dev/sampler`)

The sample library of this browser (`src/features/sampler`, IndexedDB `musickit-sampler`): generate a sound from a description with ElevenLabs, upload or drop audio files, play, rename, find the note a sample sounds at, delete. Generating goes through `/api/dev/sampler` (development only), which uses the server's `ELEVENLABS_API_KEY`; there is no password and no key of a person's own. Nothing else in the app uses the library: the looper's instruments play the built-in sounds only.
