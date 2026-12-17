# Chord card over MCP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven-development (recommended) or executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An AI chat that is asked about a chord can show the chord: drawn in the chat where the client runs MCP Apps, and as a link to a public chord page everywhere.

**Architecture:** One pure model (`chordCard`) turns a typed chord ("Am7", "Bb maj7") into names, notes and up to four placed guitar shapes, using the chordKit code the app already draws with. A public, stateless MCP route (`/api/mcp`) offers one tool, `show_chord`. It answers with text for the model (with the page link) and `structuredContent` that a `ui://` MCP App, a single HTML page with plain JS and inline SVG, draws in the chat. A new public page, `/chords/<name>`, shows the same chord with the app's own `ChordDiagram`, so it plays, and links on to the chord explorer and lessons.

**Tech Stack:** Next.js 16 route handlers and pages (read `node_modules/next/dist/docs/01-app` first), `@tonaljs/tonal` (already used by chordSearch), `node:test` through `tsx --test`, MCP streamable HTTP (stateless, plain JSON), the MCP Apps extension spec 2026-01-26.

**Spec:** This conversation's research. The facts it relies on are below; check them against the stable spec (https://github.com/modelcontextprotocol/ext-apps/blob/main/specification/2026-01-26/apps.mdx) in Task 1, because the research read the draft.

## Global Constraints

- MCP Apps extension id: `io.modelcontextprotocol/ui`. UI resource URI starts with `ui://`; resource mimeType is exactly `text/html;profile=mcp-app`.
- The tool links to its UI with `_meta: { ui: { resourceUri } }`. Do not use the deprecated flat key `_meta["ui/resourceUri"]`.
- The app gets the tool result through `ui/notifications/tool-result` (params: a `CallToolResult`). Draw from `structuredContent`; `content` is the text for the model and for hosts without MCP Apps.
- The app loads nothing from outside: no `_meta.ui.csp` domains, so the host's default CSP (`default-src 'none'`, inline script allowed) is enough. Opening the full page goes through `ui/open-link` with `{ url }`.
- Every answer must stand on its own as text (`content`), so a host without MCP Apps (Claude Code in a terminal, Claude in Chrome if it turns out not to draw apps) shows the chord as a tab line and the link.
- No sign-in. Chord data is public; the route reads no cookie and sets none.
- Frets come from chordKit (`parseChordQuery`, `chordLabel`, `shapesForTones`, `shapeFingers`, `shapeSemitones`, `intervalLabel`, `diagramLowFret`). No fret worked out by hand anywhere.
- Words: the page copy and the tool's text answers are written with `design:ux-copy` plus "Words about the app" in `teaching-voice`, loaded before the first word (AGENTS.md). Text a player reads says "position", never "box". No exclamation marks.
- Commits in the main checkout go through `scripts/commit.sh "message" <paths>`; never `git add`.
- The feature lives in `src/features/chordCard/` with a `README.md` and `CLAUDE.md` kept true in the same commit as each change.

## Review Focus

1. **A chord name the app has no shape for** ("C13#11b9", "Gadd11", "hello"): the tool answers `isError: false` with a plain sentence saying no shape was found and a link to the chord explorer; the page answers 404 for text that is not a chord and a "no shapes yet" page for a real chord with no shape. Tests: Task 2 `unknown chord`, Task 4 `no shape answer`, Task 5 `not a chord is 404`.
2. **Sharps, flats and spaces in the URL** ("F#m", "B♭maj7", "bb maj7"): the link a tool writes must open the same chord on the page. Test: Task 2 `link round-trips`.
3. **A host that never sends a tool result, or sends it before the handshake ends:** the app shows "Loading…" and never throws; a result that arrives early is still drawn. Test: Task 3 `draws a result sent before initialized`.
4. **A huge or broken body to the public route:** 413 past 100 kB without reading on, a JSON-RPC parse error for bad JSON, and a 403 for a browser `Origin` that is not the site's own. Test: Task 4 `route guards`.
5. **Dark and light host themes:** the app reads `hostContext.theme` and draws readable dots in both. Test: Task 3 `theme from host context`.

---

### Task 1: Spike: does the drawn card show up, and where

Throwaway check that decides nothing is built on a false premise. No commit of the spike code.

**Files:**
- Create (scratch, not committed): `src/app/api/mcp/route.ts` returning a hard-coded tool and a hard-coded `ui://attunr/chord.html` that writes "hello from attunr" and the received tool input.

- [ ] **Step 1:** Read the stable spec's "Capability Negotiation" and "Lifecycle" sections. Write down in the feature README draft: the exact `capabilities.extensions` shape the server returns in `initialize`, and the exact `ui/initialize` params the app sends (`appCapabilities`, `appInfo`, `protocolVersion`). Tasks 3 and 4 use these values.
- [ ] **Step 2:** Run the dev server, tunnel it (`cloudflared tunnel --url http://127.0.0.1:3000`), add `<tunnel>/api/mcp` in Claude web as a custom connector (Settings → Connectors → Add custom connector; paid plan).
- [ ] **Step 3:** Ask "show me Am7" in: Claude web, Claude Desktop, Claude in Chrome, Claude Code (VS Code extension and terminal). Record for each: card drawn / text only / tool not offered.
- [ ] **Step 4:** Report the table to the user before Task 2. If no Claude surface the user cares about draws the card, stop and re-plan (the page, Task 5, still stands alone).

### Task 2: The chord card model

**Files:**
- Create: `src/features/chordCard/model/card.ts`
- Test: `src/features/chordCard/model/card.test.ts`
- Modify: `package.json` (add `src/features/chordCard/*/*.test.ts` to `test`)

**Interfaces:**
- Produces:
  ```ts
  export interface CardShape {
    name: string;              // "Am7", from chordLabel
    tab: string;               // "x-0-2-0-1-0", low E first
    frets: (number | null)[];  // absolute frets, low E first
    fingers: (number | null)[] | null; // shapeFingers
    labels: (string | null)[]; // interval per string: "R", "♭3", "5", "♭7"
    lowFret: number;           // diagramLowFret(frets)
    full: boolean;             // from shapesForTones
  }
  export interface ChordCard {
    label: string;             // "B♭maj7"
    notes: string[];           // tonal's notes, ♯/♭ spelled: ["A","C","E","G"]
    formula: string;           // "R · ♭3 · 5 · ♭7"
    shapes: CardShape[];       // at most `max`, best first
    path: string;              // "/chords/Bbmaj7", see chordPath
  }
  export function chordCard(query: string, max?: number): ChordCard | null; // max default 4; null when parseChordQuery is null
  export function chordPath(label: string): string; // "/chords/" + slug: ♭→b, ♯→"sharp" ("F♯m" → "/chords/Fsharpm"), encodeURIComponent on the rest
  export function chordFromSlug(slug: string): string; // inverse of the slug: "Fsharpm" → "F#m"
  ```

- [ ] **Step 1: Write the failing tests** in `card.test.ts`:
  - `Am7`: `label === "Am7"`, `notes` deep-equals `["A","C","E","G"]`, `shapes[0].tab` equals the first `shapesForTones(9, [0,3,7,10])` choice turned into a tab. Get the expected value by running that code once, never by working it out by hand.
  - `max`: `chordCard("C", 2)!.shapes.length === 2`.
  - `unknown chord`: `chordCard("hello") === null`; `chordCard("C13#11b9")` is non-null with `shapes.length` 0 or more and never throws.
  - `link round-trips`: for each of `"F#m"`, `"B♭maj7"`, `"bb maj7"`, `"C"`, `chordCard(chordFromSlug(chordPath(card.label).slice(8)))!.label === card.label`.
  - `labels` of the open Am shape is `[null, "R", "5", "R", "♭3", "5"]`.
- [ ] **Step 2:** Run `npx tsx --test src/features/chordCard/model/card.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement `card.ts`: `parseChordQuery` → `shapesForTones(rootPc, semis)` → slice to `max` → per choice, absolute frets `shape.f[i] + fret`, `shapeFingers(shape, fret)`, labels from `shapeSemitones` + `intervalLabel`. `notes` from `Chord.get(symbol).notes` with `#`→`♯`, `b`→`♭`. `formula` from the chord's own semitones through `intervalLabel` of the first shape, or `BASE_LABEL` when there is no shape.
- [ ] **Step 4:** Run the test. Expected: PASS.
- [ ] **Step 5:** Commit: `scripts/commit.sh "feat(chordCard): a typed chord as names, notes and placed shapes" src/features/chordCard package.json`

### Task 3: The chord box as SVG, and the MCP App page

**Files:**
- Create: `src/features/chordCard/model/svg.ts`, `src/features/chordCard/ui/appHtml.ts`
- Test: `src/features/chordCard/model/svg.test.ts`, `src/features/chordCard/ui/appHtml.test.ts`

**Interfaces:**
- Consumes: `CardShape`, `ChordCard` (Task 2).
- Produces:
  ```ts
  export function chordBoxSvg(shape: CardShape, theme: "dark" | "light"): string; // self-contained <svg>, inline attributes only, no class names
  export const CHORD_APP_URI = "ui://attunr/chord.html";
  export function chordAppHtml(): string; // the whole HTML document, one inline <script>, no external URL
  export interface ChordStructured { card: ChordCard; url: string; svgs: { dark: string[]; light: string[] } }
  ```

- [ ] **Step 1: Write the failing tests.**
  - `svg.test.ts`: the open Am shape gives an SVG with 5 dots (`<circle` count), one `x` mark, a nut line (lowFret 1), and the root dot filled with `GROUP_SWATCH.root.fill` from `src/components/chordKit/palette.ts`; a barre shape at fret 5 shows the text `5fr` and no nut.
  - `appHtml.test.ts` runs the inline script in a fake window (`node:vm` with a stub `window.parent.postMessage` that records messages and a `dispatchMessage(data)` helper):
    - first message sent is `{ jsonrpc: "2.0", method: "ui/initialize", id: <n>, params: <shape from Task 1 Step 1> }`.
    - after the initialize result, it sends `ui/notifications/initialized`.
    - `draws a result sent before initialized`: a `ui/notifications/tool-result` dispatched before the initialize result is drawn once initialize completes (the `#card` element holds the dark SVGs).
    - `theme from host context`: `hostContext.theme: "light"` draws `svgs.light`.
    - clicking the "Open the chord page" button sends `ui/open-link` with `{ url }`.
    - `chordAppHtml()` loads nothing from outside: `/(src|href)=["']https?:/.test(html) === false`.
- [ ] **Step 2:** Run both tests. Expected: FAIL.
- [ ] **Step 3:** Implement `chordBoxSvg` (strings, frets from `lowFret` for 5 rows, dot per sounding string labelled with the finger when `fingers` is set, else the interval; colours from `palette.ts` swatches; only import from `palette.ts` if it stays free of React, else copy the root swatch value with a comment naming its source).
- [ ] **Step 4:** Implement `chordAppHtml`: a minimal JSON-RPC over `postMessage` client (request ids, a pending map, a notification handler), the handshake from Task 1 Step 1, a `tool-result` handler that keeps the last result and draws it after `initialized`, a `ui/notifications/size-changed` after each draw with `document.body.scrollHeight`, and system font styles for both themes. Copy ("Loading…", the button label, the no-shape line) written with `design:ux-copy` and `teaching-voice` loaded.
- [ ] **Step 5:** Run both tests. Expected: PASS.
- [ ] **Step 6:** Commit: `scripts/commit.sh "feat(chordCard): chord box SVG and the MCP App page" src/features/chordCard`

### Task 4: The public MCP route

**Files:**
- Create: `src/lib/mcpRpc.ts` (the JSON-RPC envelope: validate, `reply`, `fail`, notification → 202), `src/features/chordCard/server/mcp.ts`, `src/app/api/mcp/route.ts`
- Modify: `src/features/library/server/mcp.ts` to use `src/lib/mcpRpc.ts` for its envelope (behaviour unchanged; its tests stay green)
- Test: `src/lib/mcpRpc.test.ts`, `src/features/chordCard/server/mcp.test.ts`

**Interfaces:**
- Consumes: `chordCard`, `chordPath` (Task 2); `chordBoxSvg`, `chordAppHtml`, `CHORD_APP_URI`, `ChordStructured` (Task 3).
- Produces:
  ```ts
  export function handleChordRpc(body: unknown, origin: string): { status: number; body?: unknown }; // origin = "https://attunr.com" style, for links
  export function siteRequest(headers: { origin: string | null }, siteOrigin: string): boolean; // no Origin, or exactly the site's own
  ```

- [ ] **Step 1: Write the failing tests** in `mcp.test.ts`:
  - `initialize` answers `protocolVersion`, `capabilities.tools`, `capabilities.resources` and the `io.modelcontextprotocol/ui` extension in the shape from Task 1 Step 1.
  - `tools/list` has exactly one tool, `show_chord`, input `{ chord: string (required), max?: integer 1–6 }`, `annotations.readOnlyHint: true`, `_meta.ui.resourceUri === CHORD_APP_URI`.
  - `tools/call show_chord {chord:"Am7"}`: `isError: false`; `content[0].text` holds "Am7", the notes, each shape's tab and the absolute page URL `${origin}/chords/Am7`; `structuredContent` matches `ChordStructured` with `svgs.dark.length === card.shapes.length`.
  - `no shape answer`: `{chord:"hello"}` gives `isError: false` and text with the chord explorer URL `${origin}/theory/chords`; `{}` gives `isError: true` with a sentence naming `chord`.
  - `resources/list` lists `CHORD_APP_URI`; `resources/read` returns one content item with `mimeType: "text/html;profile=mcp-app"`, `text: chordAppHtml()` and `_meta.ui.prefersBorder: true`.
  - unknown method → JSON-RPC error `-32601`.
  - `route guards` (call `POST` from the route file with `new Request(...)`): 413 for a 100,001-byte body; parse error `-32700` for `"{"`; 403 for `Origin: https://evil.example`; 200 with no Origin; `GET` is 405 with `allow: POST`.
- [ ] **Step 2:** Run `npx tsx --test src/lib/mcpRpc.test.ts src/features/chordCard/server/mcp.test.ts src/features/library/server/*.test.ts`. Expected: new tests FAIL, library tests PASS.
- [ ] **Step 3:** Extract `src/lib/mcpRpc.ts` from `src/features/library/server/mcp.ts` (`reply`, `fail`, `toolResult`, the envelope checks at the top of `handleRpc`), switch the library to it, rerun its tests: PASS.
- [ ] **Step 4:** Implement `handleChordRpc` and the route: `runtime = "nodejs"`, `dynamic = "force-dynamic"`, body cap 100,000 bytes (header and read length, as the dev route does), `Cache-Control: no-store`, origin for links from `new URL(request.url).origin`. Tool description and answer text written with the skills loaded (Global Constraints). Add a line to `.mcp.json` only if the user wants it in Claude Code.
- [ ] **Step 5:** Run the tests. Expected: PASS.
- [ ] **Step 6:** Commit: `scripts/commit.sh "feat(chordCard): show_chord over a public MCP route, drawn as an MCP App" src/lib/mcpRpc.ts src/lib/mcpRpc.test.ts src/features/library/server/mcp.ts src/features/chordCard src/app/api/mcp`

### Task 5: The chord page `/chords/<name>`

**Files:**
- Create: `src/app/chords/[name]/page.tsx`, `src/features/chordCard/ui/ChordCardPage.tsx`
- Modify: `src/lib/publicPaths.ts` (add `"/chords"` to `OPEN_TOOLS`, with its doc comment updated)
- Test: `src/features/chordCard/ui/ChordCardPage.test.tsx` (if the repo's `.test.tsx` setup covers it; else a test of the page's pure `pageModel(slug)` in `model/page.ts`)

**Interfaces:**
- Consumes: `chordCard`, `chordFromSlug`, `chordPath` (Task 2).
- Produces: `export function pageModel(slug: string): { card: ChordCard } | null` in `src/features/chordCard/model/page.ts` (null → `notFound()`).

- [ ] **Step 1: Write the failing tests** for `pageModel`: `"Am7"` gives the Am7 card with up to 6 shapes; `"Fsharpm"` gives `label "F♯m"`; `not a chord is 404`: `"hello"` → null; a real chord with no shapes gives a card with `shapes: []` (the page shows the no-shape line and the explorer link).
- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3:** Implement `pageModel`, then the page: `PageShell` like `src/app/theory/chords/page.tsx` (`SignUpCorner`, `SignUpEnd`), `generateMetadata` with the chord name in the title and `alternates.canonical` = `chordPath(label)`, the notes and formula, each shape as `ChordDiagram` (`shape`, `rootFret`, `name`, playing on click as the explorer does), and the links: Chord explorer (`/theory/chords`), and the lesson the explorer's `Lesson` points at (`course="2/em-and-am"`, guide `movable-chord-shapes`) shown as links. Read `node_modules/next/dist/docs/01-app/01-getting-started/03-layouts-and-pages.md` for `params` as a Promise. Every word written with `design:ux-copy` and `teaching-voice` loaded.
- [ ] **Step 4:** Run the tests. Expected: PASS. Run `npx tsc --noEmit 2>&1 | grep -v '^.next/'` and eslint on the changed files: clean.
- [ ] **Step 5:** Open `/chords/Am7`, `/chords/Fsharpm`, `/chords/Bbmaj7` and `/chords/hello` on the dev server, logged out, at 320 px and desktop width. Chords draw and play; `hello` is the 404 page.
- [ ] **Step 6:** Commit: `scripts/commit.sh "feat(chordCard): a public page for one chord, the link the MCP answer gives" src/app/chords src/features/chordCard src/lib/publicPaths.ts`

### Task 6: Docs and the end-to-end check

**Files:**
- Create: `src/features/chordCard/README.md` (what it is, where each part lives, the Task 1 support table), `src/features/chordCard/CLAUDE.md` (rules: frets only from chordKit; the app page loads nothing from outside; every answer works as text alone; words through the skills)

- [ ] **Step 1:** Write both files.
- [ ] **Step 2:** Through the tunnel from Task 1, ask "show me Am7" and "what's an F#m7b5 and how do I play it" in Claude web and in each surface the Task 1 table marked as drawing the card. Check: the card draws, the button opens `/chords/...`, the text alone reads well where the card does not draw.
- [ ] **Step 3:** Run `review-teaching-text` on the page copy and the tool's answer text; fix what it finds.
- [ ] **Step 4:** Commit: `scripts/commit.sh "docs(chordCard): README and rules" src/features/chordCard`
