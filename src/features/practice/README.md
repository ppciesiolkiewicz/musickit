# Practice

`/practice`: every tool, drill and lesson page as a wall of flat tiles (Windows Phone style). It is the app's third
place, after Practice plan and Interactive notes (the nav, `src/components/SiteNav.tsx`). Design:
`docs/superpowers/specs/2026-11-14-autoplan-centre-design.md`.

- `tiles.ts`: `practiceTiles()` groups `THEORY_SECTIONS` (`src/features/theory/sections.ts`) into Guitar, Singing,
  Play along, Tuning & theory and Learn. The plan and the notes creator are left out (they are in the nav). A page added
  to `THEORY_SECTIONS` gets a tile with no change here; `wide: true` there makes its tile wide. A tool
  the Singing menu also lists (`alsoIn` singing: the pitch roll) has a second tile under Singing.
- `PracticeTiles.tsx`: the tiles, in brushed metal (`.metal-tile` in `src/app/decor.css`) that lifts on hover. One colour per tile from the page's `tone`, the icon at the top, the name at the
  bottom; a wide tile adds its `desc`. For a visitor and a free account, a tile of a tool that needs a paid plan (`isFreeAccountPath` false) turns grey with a lock and Paid pill in the corner (its colour comes back on hover); it still opens, to the login page or the upgrade panel. The open tools keep their colour and get a Free pill, and a key line above the tiles says what the two pills mean. A paid account sees neither.
- The page is open to visitors (`OPEN_HUB` in `src/lib/publicPaths.ts`), indexed and in the sitemap, with the sign-up corner and end section of `features/explore`. `/explore` redirects here.
