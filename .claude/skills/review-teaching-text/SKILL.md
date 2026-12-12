---
name: review-teaching-text
version: 33
description: Audit learner-facing music text in musickit - a course section, a stage, a seed exercise or plan, glossary meanings - for wrong music facts, text that disagrees with its picture or tool, and breaks from the teaching voice. Reports findings, does not rewrite unless asked. Use when asked to review, check, proofread or audit lessons, articles, exercises or examples, and before finishing course-article or exercise-example work.
---

# Review teaching text

Find what is wrong, show the proof, and propose the smallest fix. Don't rewrite text that is fine.

This skill is for text that teaches music. Interface copy with no music in it (a button, a notice, an error) is checked with `design:ux-copy` and check 6 below.

## What to check, most serious first

1. **Wrong facts.** For every key, chord, note, scale, interval, position and fret, run `npm run -s theory -- …` and compare. Also check dots by hand: in course `neck` blocks, string 0 is low E, and `pcAt(string, fret)` in `src/features/course/model.ts` gives the pitch class. A wrong fact is always a finding, however small.
2. **Text and picture disagree.**
   - A note the text names that isn't lit or drawn in the visual or tool after it.
   - A caption that describes something else.
   - The tempo or key in the text differs from the tool's `bpm` or `key`.
   - `highlight` lights a degree that isn't the note the text means (for example `b3` is C in A, not C♯).
   - Chords named in the text appear in no chord tool.
3. **Order of ideas.** The text uses a word or idea before the course or the exercise has explained it. Or it defines again something that an earlier section, or the glossary (in plan text), already explains.
4. **Rules.**
   - Seed exercises and plans: the wording is the **teaching-voice** skill, the one place it is written; how a block is built is the `rules`, `moves` and `mistakes` parts of `src/features/plan/model/blockGuide.ts`, and `src/features/library/seed/README.md` ("Writing rules").
   - Seed exercises: an exercise that names another day or week in its title, headings, text or why ("day 2", "yesterday", "this week"). The app hands a block out alone, so it must read on any day.
   - Course sections: `src/features/course/content.test.ts` and the course-article skill.
   - /learn articles and course sections written in their style: the **article-voice** skill for the prose; their exercises are held to teaching-voice like a seed exercise.
5. **Practice and understanding.** The page is reading with no drill. Or there's a drill with no why, or a why the learner couldn't use to make up their own. Or "done" is a count or a score instead of a feel.
6. **App words.** "Words about the app" in the **teaching-voice** skill. Open the tool's component and compare:
   - A control named differently from its label on the screen, or a game answer named differently from its button.
   - A bare "Press the Play button." that doesn't say what starts or where it is, or two controls in one sentence.
   - A step that says which chip to tap or lists a selector's options ("tap G in the Key row", "tap Stage 2"), or names a selector that sits above the text.
   - In a block file with several choices: read every choice drawn (its `set` and `params` applied, `/admin/content/library?item=<id>`): each must read true against its own tools, a param must fit every sentence it sits in, and a choice whose words differ by more than a phrase or two belongs in its own block.
   - In an exercise with `moves`: a selector mentioned at all, a choice that sets a key or a tempo, or a key or tempo written as a value in the title, a heading or the text where `{{=key}}` or `{{=bpm}}` belongs.
   - In an exercise with `moves`: a line about another key or tempo with no `{{?key}}` or `{{?bpm}}` opening it, or a sentence explaining why the tempo is slow (the app writes it at 50 bpm or under).
   - Two names for one thing on the screen (ringed and circled, "the band" or "the backing" for the backing track).
   - A heading that could sit on any block ("Warm-up", "Step 2").
7. **Voice.** The **teaching-voice** skill: repeat counts, poetic lines, hype, a paragraph of why, more than two steps chained, a word used for two things, the stock line "The notes change, the pattern doesn't." where the drill's own thing should be named, a line that says when the drill is got ("Practice until …", "The goal of this practice is …", "Stay with it until", "Keep going until"), two or more steps run together in one text where a numbered list cell belongs or a list of one, more than one line after the list, the tool's verdict quoted ("until you see Yes"), "the two chords" where the chords can be named, chords counted from a key the text never named, the big chord diagram with no line on what its circles are, the staff explained ("the five lines of music"), a chord by its bare number ("the 1 chord", "the 1, 4 and 5") or counted with no long form the first time, a chord letter where a `{{chord:…}}` token belongs, a tune with no stages (with the tune, Tune off, a cappella) or "a cappella" over chords, a beginner's sung tune or backing track above 65 bpm, text about a row the tool isn't set to show, what to notice run into the sentence of what to do, "box" or "pattern" for a scale position, a mental shortcut left unspelled the first time ("play position 1", "the pentatonic", "up and down" with no start or turn), a bare position number ("position 1") with no scale named or as the name of the one position on the screen, a singing step that doesn't say what to sing on or hangs the sound inside another instruction instead of its own "sing it on" clause, a vague "once you know it" where the feel to reach should be spelled out, an underlined line (`_…_`) that is not a care line for the voice (don't reach for high notes, don't push), a care line for hands, wrists or fingertips ("stop when your hand aches"), the picture of the neck called anything but "the neck diagram", a technique not named by its explained word ("hammer finger 3 on"), a picture introduced without naming what it shows ("one major chord twice"), a change asked for without naming what to change to ("now play another chord"), a diagram on the screen with no step or more than one of them in an exercise, "Then" twice in a row ("…, then play it. Then press…"), a beginner paragraph that spells out a whole key or scale or names many more notes than one chord's worth, a bare letter for a note, a chord or a string where its token belongs (`{{note:A}}`, `{{chord:A}}`, `{{string:A}}`), the word "string" written after a string token ("the {{string:A}} string": the token draws "A string"), strings listed as separate tokens where one `{{strings:G,B,e}}` belongs, a sentence nobody would say aloud: a phrase hung on the end after a comma ("singing the note you hear, right on it"), a clipped verdict after a colon ("E is Mi: it can rest"), notes with the verbs dropped where a sentence belongs ("on each string, frets 5, 6, 7 and 8 with fingers 1, 2, 3 and 4, one note per beat"), more on the page than the doing needs: a line on what to do when it goes wrong, button or not ("If a shape comes late, let it go and catch the next bar", "If a note won't come, press the Show me button below"), a goal about looking away from the screen ("look away from the tab for a whole round").
8. **Machine habits.** Read the prose with the **humanizer** skill's list of patterns (`.claude/skills/humanizer`) and report what it finds as a voice finding. The teaching voice wins where the two disagree: "Before you hand it over" in **teaching-voice** lists what to keep against its advice.

Run the relevant tests too. A failing test is a finding.

```
TSX=$(ls ~/.npm/_npx/*/node_modules/.bin/tsx | head -1)
$TSX --test src/features/course/*.test.ts
$TSX --test src/features/library/seed/*.test.ts src/features/plan/model/*.test.ts
npm run -s seed -- check <file>   # for a seed plan or block
```

Crowded text: run `python3 scripts/dense-text.py` and read every hit in the text you review against "Few note names in a paragraph" in **teaching-voice** (rule 7). To find more paragraphs like one the author flagged, add `--like "<the paragraph>"`: it ranks the rest by an Ollama embedding (`nomic-embed-text`; `ollama serve` first).

## Report

One line per finding, most serious first:

```
<file>:<line> [fact|mismatch|order|rule|practice|app|voice] <what's wrong> → <fix>
  proof: <calculator output, the conflicting prop, or the label in the component>
```

The seven kinds are the first seven checks above, in the same order; check 8 reports as voice. The fix is the new wording itself, not advice ("→ 'Press the Play button below to start the metronome.'", not "→ say what starts").

End with the count per kind, and one line on what you could not check (a page the dev server wouldn't draw, a fact the calculator can't answer). If nothing is wrong, say so in one line. Only edit files when the user asks you to fix the findings.
