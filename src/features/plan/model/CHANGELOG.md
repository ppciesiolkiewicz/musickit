# Versions of the writing rules

Three documents carry a version, each raised by one when a rule changes what an AI writes (see "Version" in `AGENTS.md`):

- **Prompt**: the AI plan prompt (`prompt.ts`), the authoring guide built from it (`agentBlocks.ts`) and the page's tools for the browser's AI (`agentTools.ts`, `ui/useBlockAgentTools.ts`). `PROMPT_VERSION` in `prompt.ts`. Examples don't carry it.
- **Teaching**: the four teaching skills (`teaching-voice`, `course-article`, `exercise-example`, `review-teaching-text`), one shared `version:`. `DOC_VERSIONS.teaching` in `library/seed/versions.ts`.
- **AGENTS.md**: `Version:` in `AGENTS.md`. `DOC_VERSIONS.agents`.

Add an entry here in the same commit that raises a version, newest first: the version, the date, what changed. A test holds the newest entry of each section to its number in code.

## Prompt

### 46 (2026-12-28)

- "How to word an exercise" follows teaching 35: a section opens with "Play …", not "You play …", and the first step says "to hear the exercise".

### 45 (2026-12-13)

- "How to word an exercise" follows teaching 34: "A" never opens a sentence before a word a letter could name.

### 44 (2026-12-13)

- The explained words the prompt lists gain "root position", "1st inversion" and "2nd inversion".

### 43 (2026-12-12)

- "How to word an exercise" follows teaching 33: every exercise has its one sentence of why; a chord is "built on the {{1}} note", never a bare "built on {{1}}"; a step that points at something says "Note that", never "Check that".

### 42 (2026-12-12)

- finger-pattern: the spider is 1 2 3 4 at every level. "intermediate" and "advanced" no longer change the finger order (they were 1324 and 1423), since another order is no harder; the next step is a faster `bpm`. The path's spider ends at the beginner step.

### 41 (2026-12-12)

- "How to word an exercise" follows teaching 32: a chord's number in the key and whether it is major or minor come first, before its 3rd, 7th or guide tones.

### 40 (2026-12-06)

- "How to word an exercise" follows teaching 31: from intermediate, an exercise that names chords gives each one's number in the key, the scale note it is built on, and whether it is major or minor.

### 39 (2026-12-05)

- A rating reads as its place on the How hard was it? scale and its label ("2/5 Hard"), not stars ("2★ Struggling"); the labels are Too hard, Hard, Just right, Easy, Too easy. "Build on this" names them: 1-2 (too hard, hard) make it easier, 3 (just right) keep the level, 4-5 (easy, too easy) move on.

### 38 (2026-12-05)

- "How to word an exercise" follows teaching 30: steps are a numbered list cell under one opening line; no "Practice until" line; no line on what to do when it goes wrong; the tool's verdict is never quoted; the key is named before chords are counted from it; chords are named, never "the two chords"; the big chord diagram is introduced before its first step.

### 37 (2026-12-05)

- A shorter prompt with every rule said once; no rule about what is written changed except the three dropped below.
- "Exercise format" is a list. What it said about tags and steps is beside the fields in the `Exercise` interface, and what it said about moves, choices and "pinned" is in "Moves and choices".
- "Moves and choices" holds everything on moves and choices, which was spread over "Exercise format", "Which tool for what" and "Levels": first what to use for which change (key or tempo: moves; position, scale or level: a choice; a new task: a later section), then moves, then choices. The stage example carries `"label": "stage"`.
- "Which tool for what" names the tool for each job and no longer repeats how to set it (song-chart's sections and form, the interval shape's props, interval-ears' levels, clap-along's and staff-reading's levels, vowel-guide's climb): each tool's own entry says that. "Levels" no longer lists the twelve tools that take a `level`.
- "Rules for building an exercise": the rules on lit notes, the tools agreeing with the text, notes outside the scale and showing only what the exercise is about are one rule with its parts. Gone, because the tool's entry or the wording rules say the same: what a strum-along is, the breathwork counts by level and what each drill is for, string-singer's drills, melody-singer's tempo for a beginner, the tool of a make-it-your-own block.
- Dropped: a title ending in hashtags that stand for the area and tags (the fields are the one way); "leave interval-singer's `picker` out" (it is off unless set); the common mistake about stating the minutes per block in the text (the timer shows them, and the wording rules ask for a feel, not a count).
- The line that a game's answers are named as its buttons show them is in the wording rules only; the copy under "Which tool for what" said "the 4 chord", which those rules forbid.
- Headings no longer carry rules in brackets ("Cells", "Tools", "Links", "Which tool for what"): the rule is the line under the heading.
- "How to plan": the progress summary rule is a list.
- Teaching-voice text (no rule changed, so no new teaching version): what to sing on getting its own clause is said with the singing rule; the buttons for when it goes wrong are named in the one rule about them; the theory calculator is no longer named in the prompt.

### 36 (2026-12-05)

- The prompt is two prompts joined. Plan-writing: the student, how to plan, the library, the answer format. Block-writing: how one exercise is built (format, fields, cells, tools, levels, links, rules, moves and choices, mistakes), then how it is worded. The browser's authoring guide is the block-writing prompt.
- "How to write an exercise" is gone. "How to word an exercise" is the teaching-voice skill's text, word for word (`teachingVoice.gen.ts`); no wording rule is written in the prompt's code any more.
- With the skill's text the prompt gains rules it didn't state: one verb per kind of control (press a button, tap a note, use a selector); "ringed", "faded" and "lit"; titles and headings as labels (a heading of five words or fewer, never "Step 1"); what to listen for, not how it sounds; say what they will see next; name who acts, never a bare "it"; no hype and no hedging; solfège (Do is the home note in major and minor; Me, Le, Te); ♯ and ♭.
- The building rules that sat among the wording moved: the singer's range by level, melody-singer's tempo and the tool of a make-it-your-own block are in "Rules for building an exercise"; moves, choices and the second key are a part of their own, "Moves and choices".
- Day and week rules moved from the exercise rules to "How to plan": no two exercises of a kind side by side, a progression practised several ways, breath as its own exercise, which steps an exercise names.
- The `Exercise` interface and the list of topics, concepts and steps moved from "Answer format" to "The exercise's fields", in block-writing: the authoring guide named that list and didn't carry it.
- "Say less the newer the student is" left "Levels": the skill's level section says it.

### 35 (2026-12-05)

- Styles they love are said once, in the student section, as a whole sentence: an exercise may say in one sentence how it fits one ("the scale used in blues"). "Flavour only, never organise the plan around a genre" is gone. The separate planning line that said the same is gone.

### 34 (2026-12-05)

- Less on the page: one line in an exercise says when the drill is got, not one per section. A line on what to do when it goes wrong only where the tool has a button for it, naming the button. No goal about looking away from the screen.

### 33 (2026-12-04)

- `{{string:A}}` is drawn "A string": the text no longer writes "string" after the token. Strings named together are one token, `{{strings:G,B,e}}`, drawn "G, B and high e strings".
- `run-singer` takes `keys: "common"`: the passes go up through the common keys (C, D, E, F, G and A major) under the top of the voice, not a semitone at a time. Its step then says each pass starts in a higher key.

### 32 (2026-12-04)

- A letter is written as what it is: `{{note:A}}` the note, `{{chord:Am7}}` the chord by its name (no key move), `{{string:A}}` the guitar string (`E` low, `e` high). A named chord in a block with a key move is a parser warning.

### 31 (2026-12-04)

- Write each sentence the way you would say it: no phrase hung on the end after a comma ("…, right on it"), no clipped verdict after a colon ("E is Mi: it can rest"), no notes with the verbs dropped where a sentence belongs. A colon is for a list, an example, the words to sing and what a control starts. Short is not clipped.

### 30 (2026-12-04)

- A step opens with one line on what you play in the exercise ("In this exercise you play…"), then the control; never a tour of the picture ("The tab below shows four notes on each string…"). It replaces "say what is on the screen before you give it its name". A picture is placed with "below" or "above", never "under it". A note is called a note ("the ringed {{1}} note"), a chord a chord.
- No line about rest or tired hands ("Rest when your hand gets tired, then go again."): the extra line of a guitar block is a feel to reach.

### 29 (2026-12-04)

- The care line is for the voice only: no line for hands, wrists or fingertips, underlined or plain. A line on how to practice may stay, plain.
- The picture of the guitar neck is "the neck diagram" on every page; "the neck" alone is the guitar's own neck. The position example says "The neck diagram below shows…".
- A picture is introduced by what it shows, named outright ("the G major chord twice", never "one major chord twice"), and what is on the screen comes before its name.
- A step that asks for a change names what to change to, says why those, and shows each on the screen.
- Every diagram on the screen has a step. `caged-neck` takes `panels`: with `shapes`, which of a shape's four diagrams are drawn (`["chord"]` for the chord alone).
- A technique is named by its explained word: "play a hammer-on with finger 3 and a pull-off back to finger 1".
- A warm-up may say the highest level whose run takes it (`warmUpTo` beside `warmUpPart`): down-up picking on the open strings leaves the run above beginner.

### 28 (2026-11-28)

- "Then" once in a while, never twice in a row: the next step joins with "now", "next", a short lead-in, or nothing.

### 27 (2026-11-28)

- New and beginner text names three notes or so, one chord's worth; a whole key or scale spelled out in letters goes on the picture, never in the sentence.

### 26 (2026-11-28)

- A button is called a button: "Press the Play button below", "the Island 1 button", never the bare label ("Press Island 1").
- Say less the newer the student is: new and beginner get one new thing per exercise, one tool per step, and only the notes the drill plays on the screen; a whole scale across the neck is for intermediate and up. The position example introduces the picture as "The fret diagram below shows the notes of…", not "Under it is the neck with…".

### 25 (2026-11-27)

- `caged-neck` `islands` (written by a person, never offered to the AI) takes `"only"`: the islands' notes alone on the whole neck, the chord's other notes left off. The minor E shape's island keeps its ♭3 on the G string.

### 24 (2026-11-26)

- The explained words the prompt lists gain the six string names (low E string, A string, D string, G string, B string, high e string), and "tab" is no longer marked after "new" or "browser" ("opens in a new tab").

### 23 (2026-11-26)

- `scale-neck` `islands`: islands sit by fret 7 when they all fit there and never past fret 12, and the neck is drawn only one fret past the last one; every root is ringed in red; each island plays rising, from the root to the root an octave up (Do Fa Sol Do); `"8"` in `notes` is the root an octave up (an island of Do and the Do above).

### 22 (2026-11-26)

- `scale-neck` has a new prop, `islands` (`notes`, degrees low to high, and `count`): a few groups of those degrees framed on the whole neck, the other roots circled in red, a Play button per island.

### 21 (2026-11-25)

- The prompt spells it "practice" for the verb as well as the noun ("they practice with attunr", "the steps it practices"), as the app does.

### 20 (2026-11-25)

- Writing rules: the staff is never explained in the text, at any level ("the staff, the five lines of music" is gone): the app explains the word.
- Writing rules: the line that says when a drill is got starts "Practice until ..." or names the goal, never "Stay with it until" or "Keep going until"; hand repetition names muscle memory.
- Writing rules: the prompt now names the chord token (`{{chord:I}}`), and a chord's number is a shortcut: never "the 1 chord" or "the 1, 4 and 5"; the first time, each chord the long way ("{{chord:I}} is the 1st chord of the key, built on {{1}}"), then the token or an ordinal.
- `melody-singer` has a new prop, `bpm` (40 to 120; the tune plays at 90 with none), and follows a tempo choice or move.
- Writing rules: in an exercise with moves, the line about another key opens with `{{?key}}` (another tempo: `{{?bpm}}`), and the app shows it only when that selector is there. The text never explains a slow tempo: the app writes that line at 50 bpm or under.
- Writing rules: slow first (a beginner's sung tune or backing track at 40 to 65 bpm, starting at 40), and a tune in a melody-singer learned in named stages: with the tune, the tune muted (Tune) over the chords, the chords muted too (Chords), a cappella.
- Writing rules: the tool shows what the text says it shows (a finger-pattern about fingers has no `show: "pick"`).
- "Find models in the library": no more `find_plans` and `get_plan` (the plan library is gone from the database, migration 0045); the library holds blocks only.

### 19 (2026-11-24)

- `interval-singer` has a new prop, `playSwitch`: the tool now shows a Plays switch ("Do", "Do and the note") that starts at `play`, so the student picks what sounds before they sing. `playSwitch: false` leaves the switch out and `play` holds, for an exercise that is about finding the note from Do alone, or about copying it.

### 18 (2026-11-24)

- Writing rules: whatever the app plays under the student (the drums and bass of a backing-band, a backing-track, a song-chart, the chords under a guitar-play-along) is "the backing track" in the text, never "the band" or "the backing". "Which tool for what" says "backing track" where it said "band".
- Writing rules: no mental shortcuts. The short name a teacher would say is written out the first time ("play position 1 of the A minor pentatonic scale", not "play position 1"; where a run starts, which way it goes and where it turns, not "up and down").

### 17 (2026-11-24)

- Writing rules: a position's number is not a description. No bare "position 1": the first time a text names a position it says the scale and what is on the screen; an exercise with one position on the screen names no number, in its title and headings too; a number comes in only where there are two or more positions to tell apart, with its scale the first time.
- The rule that scale shapes are "positions" no longer gives "position 1" as its example.

### 16 (2026-11-22)

- A new shape of `guitar-play-along`, `interval` (LibraryGrowth4): one interval, or a few in turn, as a shape on the neck, its two notes played one after the other, one note a beat, in a major key. Props `key`, `intervals` ("2nd" to "7th", "octave"), `strings` (the lower note's string, then the upper note's: "64" two strings over, "65" the next string, "66" along one string), `direction` ("up", "down", "both"), `walk` ("scale": from every note of the scale along the strings; "note": above and below the key note), `from`, `to`. The app finds every fret; an interval that does not fit its strings within 4 frets is refused with the reason.
- The `melody` shape has a new prop, `octave`: 1 plays the tune an octave higher, and is refused in a key where a note would pass fret 17.
- "Which tool for what": the line for playing a line on the guitar names the interval shape and the melody's `octave`, and says the text names the strings and which note comes first, never the frets.
- The list of each concept's steps is unchanged; `intervals-on-neck:1` to `:4` and `:6` now have an interval shape standing for them, and `guitar-melodies:6` a tune of the book that leaps an octave.

### 15 (2026-11-22)

- A new tool, `vowel-guide` (MissingTools14): a drawn mouth shows the vowel to sing ("ah", "eh", "ee", "oh", "oo") and how its shape opens a little as the note climbs; the note plays, the student holds it on that vowel, and a ring fills while the mic hears the voice on the note. Then the next vowel, and after the last vowel the next note up. Props `level`, `climb`, `vowels`, `seconds`, `voice`.
- "Which tool for what" names it in the singing line: keeping a note steady while the vowel changes is vowel-guide. Its mic checks the note only, so the text never says the app hears or checks the vowel, and says to copy the mouth.
- It is in the list of tools that take a `level` (one easy note for new and beginner, up to the first break, across the break) and in the list of mic tools that make an exercise a singing one.
- The list of each concept's steps has a new track, `vowels` ("Vowels", in the Breath & range topic): Five vowels on one note (beginner), Vowels up to the break (intermediate), Vowels across the break (advanced).

### 14 (2026-11-22)

- A new tool, `staff-reading` (MissingTools15): a game that draws one note on the staff for the student to name, by pressing its letter or, with the mic switched on, by singing or playing it in any octave. It says the note and where it sits and asks the next one; no score, no round. Natural notes only. Props `level`, `notes`, `clef`, `mic`.
- "Which tool for what" has a line for it: reading notes from the staff is staff-reading; the text counts lines and spaces from the bottom as the game does and names the buttons by their letters; a staff never asks for a note's name.
- It is in the list of tools that take a `level` (the lines, the spaces, the notes on ledger lines, then all of them) and in the tools allowed in a singing or a playing exercise alike.
- The list of each concept's steps has a new track, `reading-staff` ("Reading the staff", in the Basics topic): Notes on the lines, Notes in the spaces, Mix: lines and spaces, Ledger lines, Every note, The bass clef. `note-names:3` now comes after `reading-staff:2` and `sight-singing:1` after `reading-staff:1`.

### 13 (2026-11-22)

- A new tool, `song-chart` (MissingTools8): a whole song's chords and form as a chart, each section's bars under its name with every change on a bar line, played by the backing band after a bar of count-in, the bar playing lit. Props `key`, `sections`, `form`, `repeat`, `style`, `bpm`, `parts`, `hide`.
- "Which tool for what" has a line for it: a whole song where the form is the lesson is song-chart, each section written once and the order in `form`; `hide` with the keys always on for working a song's chords out by ear. The song is the writer's own progression, never a real song's title, words, or its chords named as that song, and the text names the sections as the chart does.
- It is in the tools whose chords the text may name, in the tools allowed in a singing or a playing exercise alike, and in the tools that sound the beat for a tempo the text names. A song-chart with no `repeat` has no length of its own.
- A chord the band has no voicing for stays on the chart, marked, and the band rests in its bar; a bar that is not a chord at all refuses the chart with the bar named.
- The list of each concept's steps is unchanged; `open-chords:8` and `hearing-changes:5` now have a tool standing for them.

### 12 (2026-11-22)

- A new tool, `double-stops-neck` (MissingTools1): the 3rds or 6ths of one key as pairs on two strings, walked up the neck, each pair with its chord named and that chord's root ringed; a pair sounds when tapped, and Play runs the walk up and back down. Props `key`, `scale`, `interval`, `strings`, `level`, `from`, `to`.
- "Which tool for what": the line for seeing notes on the guitar names it, and says that double stops in time or mixed into a riff stay guitar-play-along grips.
- It is in the list of tools that take a `level`: new and beginner frets 0 to 7, intermediate frets 0 to 12, advanced frets 0 to 17. The interval and the strings are written beside the level.
- The list of each concept's steps is unchanged; `double-stops:2`, `double-stops:3` and `double-stops:5` now have a tool level standing for them.

### 11 (2026-11-22)

- `interval-ears` has a third `kind`, `"change"` (MissingTools3): the I chord plays, then one other chord of a major key, and the student picks the second chord's numeral. Its `level` is the game's own number 1-5 (1 IV and V, 2 adds vi, 3 ii, 4 iii, 5 vii°) or a word (new and beginner 1, intermediate 2, advanced 5).
- `interval-ears` with `kind` `"chord"` takes `qualities`, the chord kinds to ask: the five it had, and now `dim`, `aug`, `sus2`, `sus4`, `add9`, `9`, `13` and `dim7`. Left out, it asks the first five as before.
- "Which tool for what": the ears line says what each kind is for, that a chord change with the answer checked is interval-ears and not a backing-track, and that the text names the game's answers as its buttons show them.
- The list of each concept's steps is unchanged; `hearing-changes:2` and `hearing-changes:3` now have a tool level standing for them.

### 10 (2026-11-22)

- A new tool, `clap-along` (MissingTools2): a one-bar rhythm to clap, tap or strum on muted strings, each hit marked by how close to the beat it lands. Props `level`, `pattern`, `bpm`, `bars`, `input`.
- "Which tool for what" has a line for it: rhythm with no notes is clap-along, and the text counts the rhythm aloud the way the tool writes it.
- It is in the list of tools that take a `level` (quarters, eighths, sixteenths, then hits off the beat), in the tools allowed in a singing or a playing exercise alike, and in the tools that sound the beat for a tempo the text names.
- The list of each concept's steps is unchanged; `beat:1`, `beat:3`, `beat:4` and `beat:6` now have a tool level standing for them.

### 9 (2026-11-19)

- The showcase blocks are named by their library ids (the seed file's id), the ids `get_block` finds, no longer by a content hash.
- Copying a library block: an exercise written or copied is one block by its content and tags; a library block keeps its own fixed id. It no longer says the library counts the use of a copied block.

### 8 (2026-11-19)

- Moves (ChoiceSplit): an exercise that works in other keys or at other tempos states `moves` (`"key": "any"`, `"bpm": { from, to, step }`), with its tools written at the starting key and tempo. The app gives each player a version and writes the selector's line itself.
- An exercise with moves has no choice that sets a key or a tempo, its text never mentions a selector, and it names its key and tempo only as `{{=key}}` and `{{=bpm}}` in the title, headings and text.
- A choice no longer sets a key or a tempo: it is for a position, a scale or a level. The second key of a sung or played pattern is `moves`, not a Key selector on the section; a tempo ladder is `moves`, not a stage choice.
- The exercise interface lists `moves`.

### 7 (2026-11-18)

- `modes` starts at beginner: a new first step, "Major and minor from one root" (bright and dark, the first two modes), after the major scale. Dorian and the steps after it move up one (`modes:1` is now `modes:2`, up to `modes:6`); the seed blocks and `after` refs moved with them.

### 6 (2026-11-18)

- Five new steps in the list of each concept's steps. `breath` has eight in place of four: "A long held note" (beginner), "Hiss, then buzz" and "A long breath out" (intermediate) and "Longer breaths out" (advanced) join the four count steps, so the count steps for 4 to 10 and 4 to 20 are now `breath:4` and `breath:7` (they were 3 and 4). `intervals` ends with "Wider than an octave" (`intervals:8`).
- The seed plans' refs moved with them (`breath:3` to `breath:4`); no seed block named a renumbered step.

### 5 (2026-11-17)

- Examples out: the prompt pastes no example exercise or plan, and `selectExamples` is gone. The examples are seed plans and blocks in `library/seed`, which agents read from the library database.
- The library part, "Find models in the library": before writing, call `player_progress` when a player is in scope, `find_blocks` by the student's current and next step per concept, `get_block` on the closest two or three and write like them, `find_plans` and `get_plan` for one plan's shape; a block that fits may be used as it is; `library_coverage` shows the steps no block practises yet. It searches with `docs_teaching` set to the current teaching version first; from an older block, plan or showcase the agent takes only the tool use and the shape, and writes the text to the prompt's rules. A block reused as it is keeps its area, topic, concepts, steps and tags.
- Showcases by block id: one line per showcase feature names the seed block that shows it, its id computed from the seed file when the prompt is built.
- No ask-first branch: a player who skipped the questionnaire is planned from the default answers and their ratings, and the answer format has no exception for it.
- The browser AI's plan-writing tools are gone (`get_practice_plan_prompt`, `check_practice_plan`, `submit_practice_plan`), and with them their rule, `PROMPT_VIA_TOOLS` (check the plan, fix it, check again, then send it with the tool). Players have no outside-AI route to a plan; the block tools for editing a running plan or a note stay.

### 4 (2026-11-16)

- An exercise names its `steps`: 1 to 3 steps of the learning path (`trackId:n`), each in one of its concepts' tracks. It no longer writes a `level`; the app sets it from the steps (the highest of their levels). The answer format lists every concept's steps under its topic, numbered, with their levels.
- A new track, `fingerpicking` (guitar, basic chords), takes the fingerpicking step out of `strumming`, so the concepts listed are 46.
- The 117 seed blocks were raised to 4 without a rewrite: they already named their steps.

### 3 (2026-11-16)

- A new track, `double-stops` (guitar, CAGED topic, before `triads`), so the concepts listed under each topic are 45. The first triads, barre chords, the modes and the first positions on the neck now name steps to learn first; the prompt lists ids only, so only the new id shows in it.

### 2 (2026-11-16)

- The concepts listed under each topic are the tracks of the learning path (`path.ts`, NEW13): 44 in place of 67, several old concepts merged into one track (`top-string-triads` and `triads-every-set` are `triads`). The parser still reads an old id, as its track.

### 1 (2026-11-15)

- The page's tools check before they change anything: `check_practice_plan` beside `submit_practice_plan`, and `check_block` beside `write_block` and `insert_block` on the notes creator and the running plan. Each reads the AI's JSON with the same parser as the write and answers with what it would change or leave out, saving nothing.
- The prompt read through the tools, the authoring guide and the write tools' descriptions tell the AI to check, fix what the check reports, check again until it says nothing to fix, and only then send.

### 0

Everything before the prompt had a version.

## Teaching

### 35 (2026-12-28)

- A section opens with what to do: "Play the G major scale", then "Now play …", never "You play …" or "Now you play …". A section that is only heard opens with "Listen to …".
- Where Play sounds what the line above has just named, the step says "to hear the exercise" and doesn't name the drill again.
- "All five shapes can play the C chord" and "you'll do it" join the mental shortcuts to spell out.

### 34 (2026-12-13)

- **"A" never opens a sentence before a letter-like word.** "A chord with its 3rd…" reads as the A chord; start another way, and give a bare letter its noun ("a C chord").

### 33 (2026-12-12)

- **Every exercise has a why.** One sentence, a warm-up too, so the learner knows what the drill is for; it was "never required".
- **"Built on the {{1}} note".** A chord's scale note is said with "the" and "note", in its own clause, never a bare "built on {{1}}" or a third clause after an aside.
- **"Note that", never "Check that"**, for a step that points at something to see or feel.

### 32 (2026-12-12)

- **A chord's number and major or minor come first.** They are what the learner keeps from a chord, since its letter name changes with the key: the first text that names the chords says them before anything about the chord's own notes (its 3rd, its 7th, a guide tone).

### 31 (2026-12-06)

- **From intermediate, chords come with their place in the key.** An exercise that names chords says the key, each chord's number, the scale note it is built on and its quality, major or minor; a sus or add9 chord is named from the chord it comes from. New and beginner learners get the names alone.

### 30 (2026-12-05)

- **Steps are a numbered list.** A section opens with one line on what you play ("You play …", never "In this exercise you play …"). Two or more things to do are a list cell, one step to an item, the control first. At most one text line follows: what to notice, or the `{{?key}}` / `{{?bpm}}` line. A section with one thing to do stays a plain line.
- **No line that says when the drill is got.** "Practice until …" and "The goal of this practice is …" are gone (they were the rule since teaching 12). A goal that is something to do is the last step; a goal that is only a feel goes.
- **No line on what to do when it goes wrong**, button or not. Replaces "What to do when it goes wrong is a button". A fix that is the technique itself is a plain step. Sentences opening with "If" are avoided.
- **The text never quotes the tool's verdict** ("until you see Yes").
- **Name the key before counting from it**, and **name the chords**, never "the two chords".
- **The big chord diagram is introduced before its first step**: what the middle circle, the dots, the brown circles and the outer circles are.
- The third question of the last read asks for the shape of a section, not for one "Practice until".
- `exercise-example` and `review-teaching-text` follow: their steps and their lists of what to look for.
- All 366 seed blocks were rewritten to these rules.

### 29 (2026-12-05)

- `teaching-voice` is the one place the wording rules are written. The text between its `prompt:start` and `prompt:end` comments is the prompt's "How to word an exercise" (`npm run -s gen:teaching-voice`); the seed README no longer repeats it. File paths, scripts and commands moved out of that text to a new section, "In the repo".
- `teaching-voice` gains the wording rules that were only in the prompt: say how to use the app more than how to play; a step with a staff and more to start ("Press the Start exercise button below"; a second staff names whose controls they are); the Stage selector (what comfortable is, what the next stage adds, what to do when a stage is too hard) and the Variant selector (what to look or listen for between the two); no text about a selector after the tools; a climbing run says its range and that each pass starts higher; a change of sound across a phrase ("the call on \"oo\", the answer on \"ee\""); the why is not said again in the first text; no step-by-step technique.
- `exercise-example`, `review-teaching-text`: the building rules are read in `blockGuide.ts`, the wording in `teaching-voice`.

### 28 (2026-12-05)

- `teaching-voice`: "Less on the page": one feel to reach in an exercise, not one per section; what to do when it goes wrong only as a line that names the tool's button for it ("Say what to do when it goes wrong" replaced); no goal about looking away from the screen. `exercise-example` and `review-teaching-text` follow it.

### 27 (2026-12-04)

- `teaching-voice`: `{{string:A}}` is drawn "A string", so the text never writes "string" after it; two or more strings named together are one token, `{{strings:G,B,e}}` ("G, B and high e strings"). `review-teaching-text` reports "string" after a string token and strings listed as separate tokens.

### 26 (2026-12-04)

- `teaching-voice`: "A letter is written as what it is": `{{note:A}}`, `{{chord:A}}` and `{{string:A}}` in place of a bare letter for a note, a chord or a string; a key or a scale stays plain words. `review-teaching-text` reports a bare letter.

### 25 (2026-12-04)

- `teaching-voice`: "Write the sentence the way you would say it to someone": no phrase hung on the end after a comma, no clipped verdict after a colon, no notes with the verbs dropped; "Short is not clipped". A fifth last read: "Would I say this sentence aloud?"
- `teaching-voice`, `review-teaching-text`: the `humanizer` skill (a copy of blader/humanizer in `.claude/skills/humanizer`) is run over the prose as a last pass and is check 8 of a review. The teaching voice wins where the two disagree; what to keep against its advice is listed in "Before you hand it over".

### 24 (2026-12-04)

- `teaching-voice`: a step opens with one line on what you play in the exercise ("In this exercise you play…"), then the control; never a tour of the picture ("The tab below shows…"). "below" or "above", never "under it". A note is called a note, a chord a chord ("the ringed {{1}} note").
- `teaching-voice`: no line about rest or tired hands, plain or underlined ("Rest when your hand gets tired"); the block's extra line goes to a feel to reach.

### 23 (2026-12-04)

- `teaching-voice`: the underlined care line is for the voice only. No care line for hands, wrists or fingertips, underlined or plain ("stop when your hand aches", "shake out your hand"); a line on how to practise may stay, plain.
- `teaching-voice`: one name for the picture of the neck, "the neck diagram". Never "the fret diagram", and never "the neck" alone for the picture.
- `teaching-voice`: a technique is named by its explained word (hammer-on, pull-off, trill), so the app adds its note.
- `teaching-voice`: a picture's sentence names what it shows ("the G major chord twice", "four variants of the G chord"), and says what is on the screen before naming it. A step that asks for a change names what to change to, says why, and shows each on the screen.
- `teaching-voice`: every diagram on the screen has a step in the text; one with none is hidden.
- `review-teaching-text` checks all five. `course-article`: a guitar page has no care block for hands.

### 22 (2026-11-29)

- `teaching-voice`: one solfège rule for minor. Do is always the home note of the key, major or minor; a minor key is Do Re Me Fa Sol Le Te (♭3 Me, ♭6 Le, ♭7 Te). La is the 6th note of a major key, never a minor home: relative keys are "the same notes, a different home note". A chord's notes inside a key are named from the key's Do; counted from the chord's own root they are degree numbers (R, ♭3, 5), never solfège.

### 21 (2026-11-29)

- `course-article`: a section written or rewritten whole records the model that wrote it, `model` in its lessons file ("claude-fable-5-2"), shown in development as a tag beside its versions.

### 20 (2026-11-29)

- The guitar course has no singing: a section in stages 0 to 11 never asks the player to sing or hum and uses no singing tool; the player plays the note, says its name or hears it in their head. The sung sections are stowed in the singing course (`stages/singing.ts`, `/course/singing`), drawn only outside a production build.

### 19 (2026-11-28)

- `teaching-voice`: vary how steps join. "Then" never twice in a row, nor a line starting "Then" after one ending with "then".
- `review-teaching-text`: flags "Then" twice in a row.
- `course-article` and `exercise-example` change only their version.

### 18 (2026-11-28)

- `teaching-voice`: few note names in a paragraph. For new and beginner learners, three notes or so; a whole key or scale spelled out goes on the picture; two such lists never share a paragraph; how a thing is built can wait for the section that teaches it. `scripts/dense-text.py` lists crowded paragraphs, and with `--like` finds paragraphs close to a flagged one (Ollama `nomic-embed-text`).
- `review-teaching-text`: runs `scripts/dense-text.py` on the text it reviews.
- `course-article` and `exercise-example` change only their version.

### 17 (2026-11-28)

- `teaching-voice`: a new section, "Who you're writing for: the level". New and beginner learners get one new thing per exercise, one tool per step, short steps, and only the notes the drill plays on the screen; intermediate can see the whole position; advanced can take the short names already taught.
- `teaching-voice`: a button is called a button ("Press the Play button below", "the Island 1 button"), never the bare label; a picture is named by its kind and place ("The fret diagram below shows…", "under the fret diagram"), never "Under this is the neck with…".
- `exercise-example`, `review-teaching-text` and `course-article`: their examples say "the Play button".

### 16 (2026-11-28)

- `course-article`: a section's lessons file records `versions` (`{ agents, teaching, voice }`), the rules it was written to, beside `updated`. A section behind the rules is found by its `versions`, not by its `updated`. The 32 sections already written carry the versions in force at the commit that wrote them (ten at agents 2, teaching 13, voice 5; twenty-two at 3, 14, 6).
- `teaching-voice`, `exercise-example` and `review-teaching-text` change only their version.

### 15 (2026-11-28)

- `exercise-example`: a choice may say two things of its own. `"set"` lays tool props over the block's tools (by tool type, or `#n` for one tool cell); `"params"` fills `{{=name}}` words in the title, headings and text. The same drill at another level whose tools differ in a setting and whose words differ in a phrase is one block with a choice per level, not a copy. More than a phrase per section, another task or another tool stays a separate block.
- `review-teaching-text`: a block with several choices is read as each choice draws, against its own tools.
- `teaching-voice` and `course-article` change only their version.

### 14 (2026-11-27)

- Two voices. `teaching-voice` is the plan and block voice: seed exercises and plans, the prompt's writing rules, glossary, about lines, captions, and the exercises inside an article. The new `article-voice` skill (what was `src/features/articles/VOICE.md`, version 6) is the voice of /learn articles and course sections, on top of teaching-voice.
- `course-article`: written like a /learn article in `article-voice`, and kept true to the learning path: read the tracks in `plan/model/path.ts` whose course page is the section and teach their first steps in the path's order, reuse the library's blocks tagged with the track, and check `/admin/content/path` shows it written. The course-block steps move under "Old sections written with course blocks".
- `review-teaching-text` checks article prose against `article-voice`. `exercise-example` changes only its version.

### 13 (2026-11-27)

- `course-article`: a planned section is written in the /learn articles' style, not with the course blocks: one file per section in `src/features/course/lessons/<slug>.ts`, a `CourseArticle` of `ArticleBlock`s with live tools, in the voice of `src/features/articles/VOICE.md`, its glossary words marked as on /learn. Its `updated` is the day and the time (Sydney), so a section written to an older /learn style can be found and rewritten.

### 12 (2026-11-25)

From the user's page comments on /demo and /dev/library (tasks.txt SeedWording3 to 8).

- `teaching-voice`, "What we teach for": the line that says when a drill is got starts "Practice until …" or names the goal ("The goal of this practice is …"), never "Stay with it until" or "Keep going until". Hand repetition names muscle memory, a new explained word. Slow first: a beginner's sung tune or first pass is 40 to 65 bpm, starting at 40; the text never explains a slow tempo, since the app writes that line at 50 bpm or under.
- `teaching-voice`, "Sentences": a chord's number is a shortcut too. No bare "the 1 chord" or "the 1, 4 and 5"; the first time, each chord the long way with the scale note it is built on, then the chord token or an ordinal ("the 1st chord").
- `teaching-voice`, "Words": the staff is never explained in the text (the exception for a new or beginner learner, "the staff, the five lines of music", is dropped). A chord in exercise text is a chord token (`{{chord:I}}`). A tune is learned in stages, each said with its button: with the tune, the tune muted (Tune) over the chords, the chords muted too (Chords), a cappella (a new explained word, only for the stage with every sound off).
- `teaching-voice`, "Words about the app", and `exercise-example`, "Moves": the line that says what stays the same in another key opens with `{{?key}}` (another tempo: `{{?bpm}}`), so the app shows it only when that selector is there.
- `teaching-voice`, "Picture and text agree": what the text says the tool shows is what the tool is set to show (fingers in the text, the finger row under the tab).
- `exercise-example` and `review-teaching-text` carry the same in their rules and in what usually fails; `course-article` changes only its version. The seed README's writing rules and the prompt (version 20) say the same.
- `exercise-example`: the library tools it names are `find_blocks` and `get_block`; a whole week is read from a seed plan file (`find_plans` and `get_plan` are gone).

### 11 (2026-11-24)

- Warm-ups (DayShape2): `exercise-example`, "The file: one block and its choices", has the one exception to "every exercise names a concept and a path step". A warm-up block (`"kind": "warm-up"`) names no step (`"steps": []` on its choices) and needs no concept, and says its `warmUpPart` (1 to 3: its place in the run that opens the voice or the guitar part of a day). It is 1 to 2 minutes, its choice's `level` is the lowest level that gets it, and its title names the drill, never "Warm-up". Every other rule holds for it.
- `exercise-example` says what `seed check` passes for a warm-up. The seed README's writing rules and `seed/CLAUDE.md` have said the same since the warm-ups were added. `teaching-voice`, `course-article` and `review-teaching-text` change only their version.

### 10 (2026-11-24)

- `teaching-voice`, "Words about the app": "the backing track" is the one name for whatever the app plays under the learner. It replaces "the band" (a backing-band's drums and bass, a backing-track) and "the backing" (a guitar-play-along). Every seed block, the tool tours, the backing tracks page tour, the teachers' preset notes and the song chart's notice say it.
- `teaching-voice`, "Sentences": no mental shortcuts. The short name a teacher or a player would say is written out the first time a text uses it.
- `review-teaching-text` lists both among what fails; `exercise-example`'s heading example says "Over the backing track". The seed README's writing rules say the same. `course-article` changes only its version.

### 9 (2026-11-24)

- `teaching-voice`, "Words": a position's number is not a description. A bare "position 1" is a shortcut; the first time a text names a position it says the scale and what is on the screen. One position on the screen: no number, in the title and headings too. Two or more to tell apart: the number, with its scale the first time.
- `teaching-voice`, "Sentences": a name the learner hasn't been shown is shorthand too; say what they see or do.
- `review-teaching-text` and `exercise-example` list a bare position number among what fails; `exercise-example`'s example of a title with `{{=key}}` no longer ends in "position 1". The seed README's writing rules say the same. `course-article` changes only its version.

### 8 (2026-11-19)

- Choices: `exercise-example` has "The file: one block and its choices". `exercise` holds what every way of playing a drill shares; each choice in `choices` has its `name`, `level`, `steps`, `moves` and `minutes`. One block per exercise: another level or range of the same drill is a choice, not a copy. Words that must differ by level are separate blocks. Another tool or another drill is a new block: never edit one block into another. A choice that isn't ready is `draft`.
- `exercise-example`: `moves` and `minutes` sit on the choice, not on the exercise; a rewrite keeps the choices' names.
- The seed README's writing rules and `seed/CLAUDE.md` say the same. `teaching-voice`, `course-article` and `review-teaching-text` change only their version.

### 7 (2026-11-19)

- Moves (ChoiceSplit): `exercise-example` has "Moves: other keys, other tempos" (state `moves`, write the tools at the start, no choice that sets a key or a tempo, no selector in the text, `{{=key}}` and `{{=bpm}}` for the values, a heading that names the task and not the tempo); the second key of a pattern is `moves`; a choice is for a position, a scale or a level.
- `teaching-voice`, "The selector": an exercise with `moves` never mentions a selector; the app writes the line under it.
- `review-teaching-text` checks for a selector, a key or tempo choice, or a written-out key or tempo in an exercise with `moves`.
- The seed README's writing rules say the same; the Key selector on a section and the tempo ladder as a stage choice are the older shape, still read, no longer written.

### 6 (2026-11-18)

An exercise stands alone: its title, headings, text and why name no other day or week ("day 2", "yesterday", "this week"), since the app hands out one block at a time. A plan's summary, progress and day themes may. `seed check` fails an exercise that does (exercise-example, review-teaching-text).

### 5 (2026-11-12)

The block format: `cells` and `section` cells in place of `sections` and headings, a `choice` on a section or the block in place of the `step-choice` tool, hashtags in a title, no `focus`.

### 4 (2026-11-10)

"Sing on" gets its own clause; no "once you know it".

### 3 (2026-11-10)

The underlined care line (`_Don't reach for high notes._`).

### 2 (2026-11-10)

The selector, one control to a sentence, line breaks in a text, no stock lines.

### 1 (2026-11-10)

What was once called the "new teaching style".

### 0

The older style, from before the teaching skills.

## AGENTS.md

### 3 (2026-11-27)

"Words on the screen" names the two voices: `teaching-voice` for plans and blocks, `article-voice` for /learn articles and course sections (which reads teaching-voice first). A /learn article has its row in the table; a course section's files include `src/features/course/lessons`.

### 2 (2026-11-15)

A third version, the prompt's, with this changelog beside it; the history of every version moves here from `AGENTS.md`.

### 1 (2026-11-10)

Versions are kept: this file and the teaching skills carry one, and every example records the two it was written to.

### 0

Everything before versions were kept.

## Article voice

The `article-voice` skill, `ARTICLE_VOICE_VERSION` in `src/features/articles/model.ts`. Versions 1 to 5 were `src/features/articles/VOICE.md`.

### 10 (2026-12-04)

- "What every article has": common keys (C, D, E, F, G or A). A run goes up through them (`keys: "common"` on a `run-singer`) and its text says "Each pass starts in a higher key."

### 9 (2026-12-04)

- "What every article has": the care lines are for a page with singing only. A guitar page has no care line for hands, wrists or fingertips.

### 8 (2026-11-28)

- A course section reads on its own: it opens with what the thing is, in the present tense, never "In [X] you sang…". A link to another section calls it a section ("the [Do–Mi–Sol](…) section", "the previous section").
- A diagram is introduced by its kind and place ("The fret diagram below shows…").
- A link that leaves the page draws a new-tab icon, so the text never says "opens in a new tab": "Tune your guitar first — [tuner](/tuner)."

### 7 (2026-11-28)

- A course section records the voice it was written to (`versions.voice` in its lessons file), as an article's seed file does. It is not raised by hand.

### 6 (2026-11-27)

- `VOICE.md` becomes the `article-voice` skill. It says it is the second voice, on top of teaching-voice: an article's exercises are teaching-voice text, the prose around them is this voice. "What every article has" names "Make it your own". New "Course sections in this voice": a section opens from the one before it, has no join card, and uses explained words without defining them.
