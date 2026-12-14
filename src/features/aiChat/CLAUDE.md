# AI chat on tool pages: rules

What it is and where things live: `README.md`. Keep it true with every change.

- **Facts come from the app's own code**, never written by hand: the frets and notes in a `PageView` are what the page draws. A page's model test checks a few against `npm run theory`.
- **Only the page writes the address.** A tool reports its view and writes the address only with its page's flag (`address` on `TriadsExplorer`); embedded copies stay silent.
- **A link reads what it can.** A parameter the page can't read is left out (the default stays) and named back to the browser AI; the page never fails on a bad link.
- **The default view is the bare path**: queries hold only what differs from the defaults.
- This is not the plan's outside-AI route (NEW15 is about plans only): it describes the page, it never writes a plan.
- Words the player reads (the button, its panel, the prompt) follow "Words about the app" in `teaching-voice`, with `design:ux-copy`.
- Every change: `tsx --test src/features/aiChat/model/*.test.ts`, `tsc --noEmit`, eslint on the feature.
