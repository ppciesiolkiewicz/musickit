# Settings

Every tool page has one `SettingsPanel` (`@/components/ui`): a column on the right on wide screens, or a bar above the
page (the panel-position button; one choice for the app). The panel is layout only. What goes in it is here, and each
tool's own controls are next to the tool (`<tool>/settings.tsx`, `<Name>Settings`).

Pickers (what is practised: Lip roll or The hill, Intervals or Chord quality, a chords tab, a drill) stay in the page
above the tool. Settings (how it is practised) go in the panel. A setting is in one place per page.

The panel's first row is the View switch (Simple, Standard, Advanced), drawn by the panel itself on every page: a page
never adds it. Each row a page puts in the panel is tagged with the view it shows at (`src/features/guide/CLAUDE.md`).

## Pieces

- `KeyRow`: the key chips, with `scale` the scale picker before them ("Scale" row). `keyAndScaleName` for the panel's `name`.
- `rows.tsx`: the app-wide settings, each saved for the whole app by its own hook: `LabelsRow`, `AccuracyRow`,
  `MelodyViewRow`, `VolumeRow` (and `Volume`, the speaker and slider).
- `PlayAhead.tsx`: `PlayAheadRow` and `usePlayAhead` (the staff, the singing pages, the lip roll). The one row tagged
  here and not by its page: it is an Advanced row everywhere, in view below that only while it is not the default.
  `LateOutputNotice` (in the sing-along player, one per page): when the sound goes to wireless headphones or a Bluetooth
  speaker (`useLateOutput` in `@/features/sound`, by the output's name or a measured late output), it offers the
  play-ahead that makes up for it (usual lag + the delay, 250 ms for a typical Bluetooth output), at every view. "Not now"
  is remembered per device (`singing.lateDismissed`).
- `savedSetting`: a setting kept in this browser and shared live, so a panel and the tool it hosts agree.
- `PocketSection`: the play-along tools (click, drone, drums, bass) as the panel's `tools`; `side` is the panel's own, so
  they stack in the column. `usePocketStatus` and `ScaleFacts` for the header facts.
- `InputSection` + `HeardNoteProvider`: the mic line; the note it hears lights on the necks inside the provider.
- `ToolSettings`: a tool's settings where there is no panel (the plan): the volume, then the rows in their "menu" look
  behind a sliders button.

Every row and every `<Name>Settings` takes `look`: `"bar"` rows of a `SettingsPanel`, `"menu"` sections of a sliders button.

## A page

```tsx
<HeardNoteProvider>                       {/* only with an InputSection */}
  <SettingsPanel name={...} summary={<ScaleFacts pocket={pocket} />}
    settings={<SettingsSection title="Settings" first><KeyRow .../><LabelsRow /></SettingsSection>}
    tools={<PocketSection keyPc={tonicPc} side onStatus={onPocket} lines={<InputSection />} />}>
    {/* the page's pickers, then the tool with hostSettings */}
  </SettingsPanel>
</HeardNoteProvider>
```

A tool that draws `ToolSettings` takes `hostSettings`: on a page it draws none of it and the page puts the same rows in
its panel. A page that is `full` in `PageShell` has a `SettingsPanel` (`settings.test.ts` checks every page).

On pages whose panel has `PocketSection` (the singing pages), the app's `VolumeRow` stays out of the panel and the tool
keeps its volume: the play-along tools have their own Volume, and two rows of that name would read as one.
