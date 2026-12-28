---
name: change-preview
description: Show what a set of content changes will look like before any file is changed - a page on the dev server, /admin/content/changes, that draws each change as what the page says now beside what it will say, with the app's own exercise card and article blocks. Use when asked to "show me what's going to change", for a preview or a mockup of content fixes, or before a wide change to lessons, exercises, articles or interface copy (many files, a new writing rule, a reading of the request that could be wrong). Never a hand-written HTML page or an artifact for this.
---

# Change preview

A preview is one JSON file in `tmp/changes/` (gitignored). The page `/admin/content/changes?set=<name>` reads it on every request and draws it, the same way every time. You write the file; you never write the page.

- The page: `src/app/admin/content/changes/page.tsx`, drawn by `src/features/devtools/changes/ChangesPage.tsx`.
- The file's shape and its checks: `src/features/devtools/model/changePreview.ts` (`ChangePreview`). Read the types there before writing a file: they are the contract.
- The reader: `src/features/devtools/server/changePreviews.ts`.

## When

Before the change, not after. The reader answers the preview, then you change the files. Write one when the user asks to see what will change, and offer one when a request touches many files or sets a new rule.

A fix to one line needs no preview: say old → new in the reply.

## One open preview, added to

Look in `tmp/changes/` first (the list at `/admin/content/changes`). If a preview is still open (it has items without `"applied": true`), add your items to that file: don't start a second one. Other chats add to the same file, so read it, add your items at the end (and your `rules`, `also` and `questions`), and write it straight back in one step. Never rewrite or reorder another chat's items.

Start a new file only when there is none open, or the user asks for a separate one.

When you make a change in the files, set `"applied": true` on its item, and take its answered question out of `questions`. The page then says how many are applied.

## Steps

1. **Find everything the change touches first.** Read the pages the notes point at, then look for the same thing elsewhere (grep; `scripts/dense-text.py` or an Ollama similarity pass for wording that is alike but not the same). The preview says where else the fix lands, with a count of files.
2. **Write the new text as you would for real**, with the skill for that text ("Words on the screen" in `AGENTS.md`) and facts from the theory calculator. A preview with text you would not ship is no preview.
3. **Write `tmp/changes/<name>.json`.** The name is lowercase words joined by hyphens, ending in the date: `content-fixes-2026-12-03`. A script that reads the seed files and writes the JSON is the easy way, kept in the scratchpad, not in the repo.
4. **Open `http://localhost:3000/admin/content/changes?set=<name>`** on the dev server and read it top to bottom: no red "doesn't read" line, no parser warning in an exercise card, every tool drawn.
5. **Give the user the link**, and under it the questions in two or three lines. Then wait for the answer before changing a file.
6. **After the answer**, rewrite the file where the answer changed the plan, so the page stays the record of what was agreed. Leave it in `tmp/changes/` when the work is done.

## The file

```json
{
  "title": "Content fixes from the /plan notes",
  "date": "2026-12-03",
  "summary": "One or two sentences: how many notes, what kind of change.",
  "items": [
    {
      "where": "/plan · A slow trill with two fingers",
      "title": "No hand disclaimer",
      "link": "/admin/content/library?item=guitar-warm-up-hammer-on-and-pull-off",
      "now": { "block": "guitar-warm-up-hammer-on-and-pull-off" },
      "after": { "seed": { "id": "…", "exercise": { }, "choices": [ ] } },
      "note": "Where else it lands, or what it needs.",
      "applied": false
    }
  ],
  "rules": ["**The care line is for the voice only.** …"],
  "also": [{ "what": "Hand disclaimers removed", "where": "guitar course sections", "files": 24 }],
  "questions": ["**Wrist warm-up.** Read as: it stays at every level."]
}
```

One item is one thing the reader can say yes or no to. `link` is where the reader can open it as it is now, a path in the app: `/admin/content/library?item=<id>` for a seed block, `/learn/<slug>` for an article, `/course/<stage>/<section>` for a course section. Give one on every item that has such a page; the page draws it as "Open it as it is now". `where` is the page and the place on it, as the user's note names it. `title` is what changes, in a few words.

A side (`now`, `after`) is one part or a list of parts. Pick the part that shows the change the way the player will see it:

| Part | Draws | Use it for |
| --- | --- | --- |
| `{ "block": "<seed id>" }` | the seed block on disk, as the plan's exercise card | `now` of a seed exercise |
| `{ "seed": { whole seed file } }` | that file as the exercise card, tools and all | `after` of a seed exercise: the file as it will be written |
| `{ "article": [ article blocks ] }` | the blocks as /learn and the course draw them | an article or course exercise, a paragraph, a list |
| `{ "text": "…" }` | plain paragraphs, one per line | a line or two of wording, interface copy, a change that is easier to read as a diff |
| `{ "rows": [["Heading", "…"], ["cell", "…"]] }` | a small table | who gets what, which level, counts |

In `text` and in table cells: `~~words~~` are words that go, `++words++` are new words, `**words**` lead. Mark only the words that change, not the whole sentence. The page compares the two sides itself and marks what differs on both, in cards and text alike. Only tables are not compared, so mark the cells that change on both sides by hand.

Two text sides sit beside each other; a side with a card or article blocks takes the page's width, with After under Now.

## What makes a good one

- **Brief.** The changed sentence and the one before it, not the whole page. Use a whole exercise card once, where the change is to how the exercise reads as a whole.
- **Real drawing over description.** If the change is to a chord box, a tab or a tool's settings, draw it (`seed`, `article`); don't describe the picture in text.
- **Say what the page can't show yet.** When the After card needs code that isn't written (a new tool setting), the `note` says so in a sentence.
- **`rules`** holds each writing rule that changes, as it will be written into the skill, and the version bump that goes with it.
- **`also`** holds the other places the same fix lands, with a count. Zero is a count: "read each, none found".
- **`questions`** holds every place you read the request one way and could be wrong, each with the reading you will go with. No question the code can answer.
- The page's own words (its headings, the list page) are interface copy: "Words about the app" in `teaching-voice`.
