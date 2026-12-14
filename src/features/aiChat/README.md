# AI chat on tool pages

A page tells the player's own AI (ChatGPT, Claude, the browser's AI) what it shows, and the AI answers with links that
open other views of the same page. Started on `/theory/triads`; other pages join by reporting their view.

## Parts

- `model/view.ts`: `PageView` (the page, its view now as a query, the parameters it reads, the facts on the screen,
  example links), `aiPrompt` (the text the button copies) and `CHAT_SITES` (chat sites that take a prompt in the address).
- `model/triads.ts`: the triads page's view: `readTriadsQuery` (address → view, what it couldn't read), `triadsQuery`
  (view → address, only what differs from the defaults), `triadsPageView` (the facts: every shape's frets and notes from
  `triadVoicings`, the same code the page draws with). Tested in `triads.test.ts`.
- `ui/currentView.ts`: one store for the page's view; `useCurrentView(view, apply)` reports it while mounted.
- `ui/useTriadsAddress.ts`: `TriadsExplorer` with `address` (the triads page only) reads `?root=&quality=&strings=` after
  mount, writes the address on every change (`history.replaceState`), and reports its view.
- `ui/ChatWithAi.tsx`: the "Chat with AI" button in `PageShell`'s title row, shown only while a view is reported. Copy
  prompt, Open in ChatGPT, Open in Claude (the prompt goes in the address and is copied too).
- `ui/CurrentViewTools.tsx`: WebMCP tools in `PageShell`: `get_current_view` (the prompt's words) and `set_view`
  (changes the page through `apply`).

## Adding a page

1. A `model/<page>.ts` with read, write and `<page>PageView`, and tests that its facts match `npm run theory`.
2. The page's tool keeps its view in the address and calls `useCurrentView` (only on the page, never embedded).

## Next

A public MCP server whose tools return a view and draw it inline in the chat (MCP Apps).
