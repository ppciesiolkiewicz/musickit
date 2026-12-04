# Guide: rules

The guide is what helps a player find their way on a page: the view (how much shows), the page and tool tours, the hints.

## The view: Simple, Standard, Advanced

One setting for the whole app (`levels.ts`, `useLevel.tsx`), kept in the player's "about me" document. A new player starts in Simple.

- **Every control has a view.** A new control on a tool or a page is tagged with the lowest view it shows at: `<Tier min="standard" what="Labels row">` round the JSX, or `useLevelAtLeast("advanced", "A4 calibration", force)` at the top of the component. Untagged means Simple, so leave a control untagged only on purpose.
  - **Simple**: only what the page's one job needs. The picture or tool, Play / Start / Stop, the picker of what is practised (the key, the chord, the exercise), the tempo of a timed tool, the volume, the mic. If in doubt, it is not Simple.
  - **Standard**: the everyday options: labels, a second look at the same thing (tab, staff, neck), a loop, accuracy, a sound or a style, the play-along extras.
  - **Advanced**: rare or expert: calibration, input channels and devices, exact numbers beside a simpler control, export, statistics, editing a plan's day.
- **Every tag is named.** `what` is the control's label on the screen, exactly (several joined with "and"; a section by its heading), and `min` and `what` are string literals, so the scan can read them. After adding, naming or moving a tag run `npm run view-tags`: it writes `viewTags.json`, which `/admin/content/views` (`ViewsTable`) draws as Simple / Standard adds / Advanced adds per file. `viewTags.test.ts` fails on an unnamed tag or an out-of-date `viewTags.json`.
- **Hiding never changes what the tool does.** A hidden setting keeps its saved value. So a control stays (`force`) while hiding it would strand the player: something on that can only be turned off there (a recording, a set loop, a filter), or a control an exercise's props ask for (`useLevelAtLeast("standard", "Cross on", !!crossProp)`). A plan's text names controls by label: whatever a block's props or `moves` put on the screen shows in Simple.
- **Tag rows and sections, not single chips**, and hide a section that would be left empty. A tour step for a tagged control carries the same `minLevel`.
- **The View switch is one component** (`ViewSwitch.tsx`), so its words are the same everywhere: `card` in the style picker, `row` as the first row of every `SettingsPanel` (`ViewInPanels` in the root layout fills the panel's `SettingsPanelTop`), `inline` in the plan's header. Don't draw the three chips by hand. On the screen the setting is "View" and the row of chips is "the View selector".
- **The view moves by itself only once, and only up**: when the plan's answers are saved, to the view of the player's strongest area (`levelAfterAnswers`; new and beginner Simple, intermediate Standard, advanced Advanced), unless the player has picked a view by hand (`levelPicked`). After that the app only offers: `ViewOffer` on the plan page, once per view, after `OFFER_AFTER_DAYS` practice days. The screen never changes under a player who did not ask.
- A place with no switch that must show its tools whole (the teacher studio's stage) pins the view: `<LevelPin level="advanced">`.
- `/admin/content/onboarding` (`CoverageView`) lists which views each page and tool is tagged with; a page with no tags there is a page nobody has gone through. `/admin/content/views` lists every tag by name.

## The tour button

- **Every page with a tour shows the same button**: "Show me around" (`TOUR_LABEL`) in the title row, from `PageHelp`. Until it is first pressed on that page it is filled in the accent colour and wobbles (`AttentionRing`, `useTourSeen`); after that it keeps its words and turns neutral. Don't make a page's tour button icon-only: a new player has to see it.
- PageShell's "New here?" notice under the intro names the button by `TOUR_LABEL`, so the label lives in one place.
- An exercise tool's tour (`ToolTour`) stays a small compass on the tool's frame: a page can hold many tools.
- `/admin/content/onboarding` shows each page's tour button state in this browser, with Highlight again to bring the wobble back.

## Checks

`tsx --test src/features/guide/*.test.ts`, `tsc --noEmit`, eslint on the feature.
