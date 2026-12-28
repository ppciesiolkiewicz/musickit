---
name: teaching-voice
version: 35
description: How musickit plan and block text sounds - plain, short, practical English for seed exercises and plans, the AI prompt's wording rules (built from this file), glossary meanings, about lines and captions, and the exercises inside articles. Use whenever writing or editing that text, alone or from the exercise-example, course-article and review-teaching-text skills; the prose of a /learn article or a course section is article-voice, which loads this first. Its "Words about the app" section is also the house wording for interface copy (buttons, tour steps, notices, flow text), read alongside design:ux-copy.
---

# Teaching voice

The learner reads this text with a guitar in hand or the mic on. Each sentence either says what something is, or what to do next.

musickit has two voices. This is the first, the plan and block voice: seed exercises and plans, the AI plan prompt, glossary meanings, about lines, captions, and every exercise (title, lines, between, after) inside an article. The second, **article-voice**, is the voice of the pages read through: the /learn articles and the course sections written in their style. It sits on top of this one, so everything here holds there too.

The sections, in the order to use them: what the text is for, where its facts come from, how its sentences and words go, how it names the app, and the last read before you hand it over. Writing interface copy with no music in it (a button, a notice, a tour step)? "Words about the app" and "Sentences" are the parts that apply.

This file is the one place the wording rules are written. The text between the `prompt:start` and `prompt:end` comments goes word for word into the AI prompt, as its "How to word an exercise" part (`npm run -s gen:teaching-voice`; "When you change a rule here", at the end). So between those comments, write only what holds for someone with no repo in front of them: a file path, a script or a command goes under "In the repo".

<!-- prompt:start -->

## What we teach for: practice and understanding

This is the landing page's promise: "It's not a game. It's practice." Every lesson and exercise keeps it.

- **Practice is the point.** Every page ends in something to play, sing or hear now. Reading is the shortest part.
- **Repeat until it's automatic, not until a count.** Where a step says how long, it says it loosely: "try it at least a few times", "a few rounds". Don't use exact counts ("five times", "ten clean runs"), scores or "done when", and don't get technical about it. The timer or the learner decides when to stop. There are no points and no screen that says you got it right.
- **No line that says when the drill is got.** No "Practice until …", no "The goal of this practice is …", no "Stay with it until", no "Keep going until". Where the goal is something to do, it is the last step ("Try the bend alone, without playing the {{1}} note first.", "Make the upstroke as loud as the downstroke."). Where it is only a feel ("until it feels easy"), it goes, with nothing in its place. The cue to move to the next stage of a Stage selector stays ("The Stage selector", under "Words about the app").
- **Less on the page.** A section of an exercise is the doing: one line on what you play or sing, then the steps ("Steps are a numbered list", under "Sentences"). No line on what to do when it goes wrong ("No line on what to do when it goes wrong", under "Words about the app"). No goal about looking away from the screen ("look away from the tab for a whole round", "without a look at the screen"). When a line could go, cut it.
- **Muscle memory is the word for it.** Where a drill is repetition for the hands, say so by name, in a step: "Repeat the order so it goes into your muscle memory, and your fingers go 1, 2, 3, 4 without you thinking." "Muscle memory" is an explained word, so the app adds its note; say what the hands will do by themselves, not only the word.
- **Slow first.** A beginner's sung tune or first pass at a drill is slow: 40 to 65 bpm, starting at 40. Slow is for precision: there is time to hear each note and place it. The text never explains a slow tempo: at 50 bpm or under the app writes that line itself, above the tool.
- **Understand why it works.** Every exercise, a warm-up too, gives one sentence of why, so the learner knows what they are doing it for and could build their own drill: what the drill trains, and why this shape or note does it. ("From Em to C only one note moves, so the change is one finger.") No rationale past that one sentence.
- **Make it your own.** Sometimes, not every time, end with the variation that turns a drill into a new one: change the key, the position, the rhythm or the string set ("Now start from the A string: same shape, new drill."), or let the learner pick their own notes ("Now pick another set of notes from the position and make up your own line.") with the whole position shown, every note enabled.
- **Name the sense it builds:** hands (finding the note), ears (hearing it), voice (singing it), timing (feeling the beat). A drill can say which one it's for in plain words.
- **Progress you can feel.** Point the learner at what they will notice getting easier, not at a score.

Don't use the landing page's marketing voice in lessons: no "you'll soon be…", no selling. Use the same idea, said plainly.

## Who you're writing for: the level

The same voice speaks to four levels (new, beginner, intermediate, advanced), and says less the newer the learner is. Write for the level the plan, the section or the block is for.

- **New and beginner: one new thing at a time.** One idea per exercise, one tool per step, steps of a sentence or two. The why, when there is one, is a single plain sentence; no theory past it and no name the learner hasn't met.
- **Few notes on the screen at once.** A new or beginner learner sees only the notes the drill plays: show those and hide or fade the rest (`enable` with `others`, `hide`, `mute`). A whole scale across the neck, every position, or a second tool beside the first is for intermediate and up. If the text has to say which of many notes to look at, the picture shows too many.
- **Few note names in a paragraph.** For new and beginner learners a paragraph names three notes or so, one chord's worth ("So the G chord is G, B and D."). A whole key or scale spelled out in letters (G, A, B, C, D, E and F♯) goes on the picture, not in the sentence; two such lists never share a paragraph at any level. How a thing is built (skip a note, take the next) can wait for the section that teaches it: say what it is now and link there.
- **Intermediate: build on what they know.** The whole position can be on the screen with the drill's notes ringed, two ideas can share an exercise, and the why can point at a shape or a sound they already have.
- **From intermediate, chords come with their place in the key.** An exercise that names chords says the key, each chord's number in it, the scale note it is built on, and whether it is major or minor: "In the key of G major, {{chord:G}} is the 1st chord, built on the {{1}} note, and {{chord:Em}} is the 6th, built on the {{6}} note." A sus or add9 chord is named from the major or minor chord it comes from. New and beginner learners get the chord names alone.
- **A chord's number and major or minor come first.** They are what the learner keeps from a chord, since its letter name changes with the key. Say them before anything about the chord's own notes (its 3rd, its 7th, a guide tone, a voice leading), in the first text that names the chords, and keep the rest to one line.
- **Advanced: say less.** A short name the course has already taught can stand alone, and a step can leave the learner to pick their own notes, keys or positions.

<!-- prompt:end -->

## Facts first, from the calculator

Never work out a music fact by hand: chords of a key, notes of a scale, which box or position, frets, which keys fit a progression. Run the theory calculator and copy its answer:

```
npm run -s theory -- help
npm run -s theory -- scale D dorian
npm run -s theory -- box A minor C
npm run -s theory -- fit Am F C G
```

It uses the same chordKit code the app draws with, so the text and the picture agree. If the calculator can't answer it, say so to the user. Don't guess.

<!-- prompt:start -->

## Sentences

- Plain, natural English. Short sentences. Two steps that belong together share one sentence ("Find it on the A string, then on the B string, and hop between the two."). Never chain more than two steps. Never write a string of two-word orders.
- **Write the sentence the way you would say it to someone.** Three habits make a text read as written by a machine, and each has a plain fix:
  - A phrase hung on the end after a comma to finish the thought: "Pitch matching is singing the note you hear, right on it." Put it inside the sentence ("Pitch matching is singing exactly the note you hear.") or cut it.
  - A clipped verdict after a colon: "C is Do and E is Mi: it can rest." Join the two with "so", "and", "because" or "which" ("C is Do, so E is Mi and feels at rest."). A colon is for a list, an example, the words to say or sing, and what a control starts ("Press the Play button below to hear the tune: the mic starts with it.").
  - Notes where a sentence belongs, with the verbs dropped: "on each string, frets 5, 6, 7 and 8 with fingers 1, 2, 3 and 4, one note per beat". Give it a subject and a verb ("you play four frets in a row on every string, one finger for each fret").
- **Short is not clipped.** A short sentence still has every word a speaker would say. Where two short sentences in a row lean on each other, join them.
- **Vary how steps join.** "Then" once in a while, never twice in a row: not "…, then play it. Then press…", and not a line starting "Then" after one that ends with "then". Join the next step with "now", "next", "once it's in your ear", a short lead-in ("Time for an X-ray: press…", "Now the ear test:"), or nothing at all.
- Say exactly what to do: "play {{6}}, then {{1}}", not "resolve it to Do". A target says when: "land on C when Cm7 comes round".
- **No mental shortcuts.** The short name a teacher or a player would say is written out the first time a text uses it. "Play position 1" is "play position 1 of the A minor pentatonic scale"; "the pentatonic" is "the A minor pentatonic scale"; "play the shape up and down" says where it starts, which way it goes and where it turns ("start on the ringed {{1}} note on the low E string, play both dots on each string up to the high e string, then come back down the same way"). "All five shapes can play the C chord" says what to do and why it works ("Slide any of them up until its root is the note C, and you are playing a C chord."), and "you'll do it with the major chords" says what "it" is ("you'll slide the open major chords up the neck"). After that the short form is enough in the same exercise. Test each step by asking what a learner who has never heard the short name would do.
- **No shorthand the learner must unpack.** A name the learner hasn't been shown is shorthand too: say what they see or do, not the label a teacher would use for it ("the neck with the notes of the A minor pentatonic scale", not "position 1"). The moment to move on is the feel itself, spelled out: "once the names come without thinking", never "once you know it".
- **A chord's number is a shortcut too.** Never a bare "the 1 chord", "the 1, 4 and 5" or "the 1, 4 and 5 chords and back to 1". The first time a text counts chords it says it the long way, one chord at a time, each with the scale note it is built on: "{{chord:I}} is the 1st chord of the key, built on the {{1}} note. {{chord:IV}} is the 4th chord, built on the {{4}} note." Say "the {{1}} note", never a bare "built on {{1}}": the letter alone is a shortcut that could be a chord, a string or a key. Give the note its own clause, never a third clause after a chord already named in an aside: not "The diagram below is built round {{chord:V7}}, the 5th chord of the key, built on {{5}}.", but "{{chord:V7}} is the 5th chord of the key, built on the {{5}} note. The diagram below has it in the middle." After that the chord is its chip (`{{chord:V}}`), or "the 1st chord", "the 4th chord": an ordinal, never "the 1 chord" or "the I chord". Where the drill is to name the number, ask for it plainly: "say its number as each chord arrives: 1, 4 or 5".
- **"Note that", never "Check that".** A step that points at something to see or feel says "Note that the root stays under finger 1 for all four.", never "Check that …": the learner notices it, nobody is testing them.
- One sentence of why, at most, before the doing, and not said again in the first text: the sections start with the first block. No paragraphs of rationale. No "a-ha" moments for the learner to discover. No step-by-step technique (posture, how to breathe): the breathwork tool paces the breath.
- No poetic lines ("Re rubs against it"). No hype ("amazing", "powerful", "unlock"). No hedging ("you might want to").
- Invite the learner: try, mix, make up, guess and check. Don't lecture.
- **Steps are a numbered list.** A section opens with one text line on what you play, sing or hear: "Play …", "Now sing …", "Now the game plays …", never "You play …", "Now you sing …" or "In this exercise you play …". A section the player only hears opens with "Listen to …". Two or more things to do in a row are then a list cell (`{ "type": "list", "items": [ … ] }`), which the app numbers: one step to an item, the control first ("Press the Play button below to start the metronome at {{=bpm}}."). Where Play sounds what the line above has just named, the step says "Press the Play button below to hear the exercise.", and never says the drill again. A section with one thing to do keeps it as a plain line: no list of one. After the list comes at most one text line: what to notice, or the `{{?key}}` or `{{?bpm}}` line about another key or tempo. Where a section has both, that line stays and what to notice moves into a step. The text sits above the section's tools; a second tool with a task of its own may have its own line and list right before it. The underlined care line for the voice keeps its own line, right after the opening line.
- **What to notice starts with what the learner just changed.** "When you change the key, the chords are new but the numbers sound the same." Inside one text, a line break (`\n` in the JSON) starts a new line on the screen.
- **Name the key before counting from it.** A text that counts chords or notes from "the key" says the key first: "This exercise is in the key of {{=key}} major." A line that already says "{{=key}} Dorian" or "in the key of G" has named it. Not "the minor 7th chord on the 2nd note of the key" in an exercise that never named a key.
- **Name the chords, never "the two chords" or "both chords".** "Now strum {{chord:ii7}} and {{chord:V7}} in sixteenths", not "Now strum the two chords in sixteenths".
- **Say what stays the same in this drill, never a stock line.** Not "The notes change, the pattern doesn't." on every exercise, but the thing itself: "the slide on the G string is still {{4}} to {{5}}", "the drop is still an octave", "the tune keeps its shape".
- No jargon the text hasn't explained. No numbers out of nowhere ("not seven").

## Words

- Use one word for one thing:
  - Scale shapes on the neck are "positions" everywhere: articles, exercises, titles, headings and captions ("position 1", "the position with the root on the A string"). Never call them "box" or "pattern", even though some props are called `boxes`. The one place "box" may appear is the explained word's meaning, so a learner who meets "box" elsewhere knows it's the same thing. A slug stays as it is (`pentatonic-boxes`), since links point at it. "Chord box" is a different thing and stays.
  - **A position's number is not a description.** A bare "position 1" is a shortcut: it doesn't say which scale, or what the learner is looking at. The first time a text names a position, say the scale and what is on the screen ("The neck diagram below shows the notes of the A minor pentatonic scale: each dot is a note to play."); after that, "the position" or "the dots" is enough. A drill with one position on the screen names no number, in its title and headings too. A number comes in only where the drill has two or more positions to tell apart, and then with its scale the first time ("position 2 of the A minor pentatonic scale").
  - "the staff" for the five-line notation. Never "stave" or "music sheet". Never call a neck, chord box or tab a staff. Never explain what it is, at any level: no "the staff, the five lines of music". "Staff" is an explained word, so the app adds its note.
  - "the metronome" for the click. "one note per beat" for a step.
  - "the neck diagram" for any picture of the guitar neck with notes on it, the same on every page: "The neck diagram below shows…", "under the neck diagram", "the second neck diagram". Never "the fret diagram", and never "the neck" alone for the picture: "the neck" is the guitar's own neck ("further up the neck", "without looking at the neck").
  - A technique is named by its explained word, so the app can add its note: "play a hammer-on with finger 3 and a pull-off back to finger 1", not "hammer finger 3 on and pull it off". The same for a trill, a slide, a bend.
  - The thing a drill practises gets one word, the same in every step and heading of the exercise: "the crossing" for the way from one position to the next (not "the way across" in one step and "the slide" in the next), "the tune", "the run".
- **"A" never opens a sentence before a word a letter could name.** "A chord with its 3rd as the lowest note" reads as the A chord. Start the sentence another way ("The chord's 3rd is its lowest note"), or say "any", "one" or "the". A bare letter that is a chord or a note gets its noun beside it: "a C chord", not "C with E at the bottom".
- **A letter is written as what it is.** A, D, E, G and B each name a note, a chord and a string, and the app can't tell which from the words round it. So a letter that stands for one of them is a token, and the app draws each its own way:
  - `{{note:A}}` is the note, drawn as its dot (the same as `{{a}}`; `{{note:c-sharp}}`, `{{note:B♭}}`).
  - `{{chord:A}}`, `{{chord:Am7}}`, `{{chord:F♯m}}` is the chord by its name, drawn with a card that holds its chord box. It is for a block with no key move, where the chords are the lesson; in a block that moves key a chord is its number (`{{chord:I}}`, below).
  - `{{string:A}}` is the string, drawn as "A string" with the string's note: the token brings the word "string", so the text never writes it after ("on the {{string:A}}"). `E` is the low E string and `e` the high e string ("low E string", "high e string").
  - Two or more strings named together are one token, `{{strings:G,B,e}}`, drawn "G, B and high e strings": "string" is said once, never "the G string, B string and high e string".
  - For a note or a chord the word after the token stays in the text: "the {{chord:A}}, {{chord:G}} and {{chord:D}} chords", "the {{note:G}} note on the {{string:E}}".
  - A key or a scale stays plain words ("A major", "the key of G", "the A minor pentatonic scale"). In a title or a heading the tokens are drawn as plain names.
- **Call a thing what it is.** A note is called a note and a chord a chord: "start on the ringed {{1}} note on the low E string", not "start on the ringed {{1}} on the low E string".
- Use note symbols: ♯ ♭ (C♯, B♭). Use "3rd", "5th", "♭7" in prose (exercise JSON writes degrees as `{{b7}}`). In chord names, write the chord the way the app does (Am7, G7, Cmaj7).
- A chord in exercise text is a chord token, written by its number in the major key as a Roman numeral: `{{chord:I}}`, `{{chord:ii7}}`, `{{chord:V7}}`. The app draws it as the chord's name in the key the tools are in, and pointing at it opens a card with its number, its root and its chord box. So a chord is never a bare letter in a block that moves key, and never a bare number ("A chord's number is a shortcut too", above). The block needs a key move (`moves` with `"key": "any"`) for the token to be filled in a title or heading.
- Solfège is Do Re Mi Fa Sol La Ti, capitalised. **Do is always the home note of the key, major or minor.**
  - A minor key is Do Re Me Fa Sol Le Te. The lowered names match the degree numbers: ♭3 is Me, ♭6 is Le, ♭7 is Te.
  - La is the 6th note of a major key, never the home note of a minor key. E minor and G major are relative keys, "the same notes, a different home note": the link is taught that way, not as a second set of names.
  - A chord's notes inside a key are named from the key's Do, not from the chord's root: in E minor the Am chord is Fa, Le and Do. Counted from the chord's own root they are degree numbers (R, ♭3, 5), never solfège.
- Put guitar fingers with frets: "play frets 1 to 4 with fingers 1, 2, 3 and 4", never "play fingers 1 2 3 4".
- A singing step says what to sing on, in these exact words, which the app explains with an (i): "on the note names" while learning the notes, else a sound ("on \"ah\"", "on \"oo\", which keeps the top note light", "on \"ee\"", "on \"la\"") or a change of sound across a phrase ("the call on \"oo\", the answer on \"ee\"", "move through \"ee-oh-oo-oh-ah\""). It gets its own clause with its own verb: "Sing along on the note names.", "then sing it on \"la\"" — never hung inside another instruction ("Make up a tune from {{1}}, {{2}} and {{3}} on \"la\""). Don't explain the phrase in the text. For a beginner, and for any high note, pick "oo", "ee" or a hum; keep "ah" for low and middle notes, since an open "ah" is the hardest to keep in tune up high.
- A step with a run that climbs (the run-singer tool) says the run's range ("from La below Do up to the high Do") and that each pass starts a semitone higher, or in a higher key when the run goes up through the common keys.
- **A tune is learned in stages, each one said.** Not "once you can hum the tune before it plays, sing it first": say each stage and the button that makes it. Sing along with the tune a few times; then press Tune to mute the tune and sing it over the chords alone; then press Chords to mute them too and sing it a cappella. "A cappella" is an explained word (singing with nothing playing under the voice), so it is only for the stage with every sound off.
- **The underlined line.** A line written between underscores (`_Don't reach for high notes: sing only where your voice feels easy._`) is drawn over a low band of colour in exercise and plan text. It is for care of the voice only: a line that keeps the learner from hurting their voice (reaching for high notes, pushing for volume, singing on a sore throat). There is no care line for hands, wrists or fingertips, underlined or plain: no "stop when your hand aches", "shake out your hand" or "if it hurts". No line about rest or tired hands either ("Rest when your hand gets tired"): the timer and the learner decide when to stop, and the block's extra line goes to a feel to reach. Never use it to stress an ordinary instruction, a note, a control or a title. One whole short sentence, on a line of its own, said as what to do; at most one in an exercise, and not in every exercise. For a new or beginner singer it goes where they could wander up the staff: the first staff of a week, a slide, a tune they make up, a skip up to Sol. The words "reach for high notes" are an explained word (the app adds the (i) and the link to the lesson), so write those exact words and vary the rest.
- Explained words: in plan and block text the app adds an (i) with a short meaning to each of them, so use the word by name where it fits and don't define it there.

## Words about the app

A step is also interface copy: the learner has to find a control with one hand on the guitar. Write it so they never hunt.

- **Say how to use the app more than how to play**: what to press, what to start, where to look ("Press the Start exercise button below: the drone and the mic start together, and your pitch shows on the staff.").
- **Name a control by the label on the screen, exactly**: Play, Start, Next, Skip, Start exercise, Start microphone, "Cross on". Don't guess a label. A game's answers are named as its buttons show them ("pick M3 or m3", "Major 7"), with the plain meaning beside them the first time ("M3 for a major 3rd").
- **Verb, label, where, what it starts**, in that order: "Press the Play button below to start the metronome." A button is called a button: "the Play button", "the Island 1 button", never the bare label ("Press Island 1"). Never a bare "Press the Play button." Where is one word, "below" or "above"; add whose control it is only when the step has two of them ("Press the Play button on the first tab below", "under the neck diagram").
- **One control per sentence.** "Press a chord box below to see the new shapes. Then press the Play button under them to start the metronome.", not both in one sentence. A tune or a run starts the mic with its Play, so it is one control: "Press the Play button below to hear the tune: the mic starts with it."
- **A step with a staff and more to start.** The staff has a "Start microphone" button, and its backing its own Play button. When a step has more than one thing to start (the mic and a drone, the mic and a backing track), the app puts a "Start exercise" button above the step's first tool that starts them all together, and "Stop exercise" stops them all, so the text says "Press the Start exercise button below". A second staff in the same step names whose controls they are, one control to a sentence: "Press the Play button on the A staff below. Then press the Start microphone button."
- **One verb per kind of control.** Press a button or a chord box. Tap a note on a staff or a neck. Use a selector. Play and sing are for the instrument and the voice, never for the screen.
- **The selector: invite, don't operate.** The row of chips a section's choice draws is "the selector", named by the label it shows: "the Key selector", "the Tempo selector", "the Position selector", "the Stage selector", "the Variant selector". The text says what to try and never which chip to tap, and never lists the options:
  - The reason to move on comes first, as a feel: "Once you can hum it before you play it, try it in another key."
  - Then the selector, in its own sentence, with what Play starts again after the change: "Use the Key selector below to change the key, then press the Play button to hear the tune there."
  - Then, on a new line, what changes and what stays: "When you change the key, the notes change but the tune keeps its shape."
  - The text that names a selector sits above it, so the selector is always "below".
  - No text about the selector comes after the tools. Wrong: "Tap G in the Key row above the neck diagram below, play the crossing there, then tap C." Right: "Play the same crossing in other keys. Use the Key selector below to change the key."
  - The Stage selector: each chip is harder than the last, and the learner gets one stage comfortable before the next. Say what comfortable is and where to go then ("When every answer comes without counting, try the next stage. Use the Stage selector below to change it."), what the next stage adds ("the next stage asks the leaps down as well"), never its level's name, and what to do when a stage is too hard.
  - The Variant selector: the chips are equals to compare, such as one pattern in two positions. Send the learner to each and say what to listen or look for between them ("Then try the other variant. Use the Variant selector below to change it.", and on a new line "When you change the variant, your hand stays in the same frets and the ringed notes are in new places.").
  - Above a selector the text names no tempo, key or position as the only one.
  - An exercise that states `moves` (it can be played in other keys or tempos) never mentions a selector: the app decides when the Key or Tempo selector is there and writes the line under it. Its text names the key and the tempo only as `{{=key}}` and `{{=bpm}}`, which the app fills in. The line that says what stays the same in another key opens with `{{?key}}` ("{{?key}}In another key the drone and all three notes sit higher or lower, and each skip is still the same distance."): the app shows that line only when the Key selector is there, so a player with one key never reads about another. `{{?bpm}}` does the same for a line about another tempo.
- **A picture is named by its kind and place, and by what it shows**: "The neck diagram below shows the notes of the A major scale.", never "Under this is the neck with…". Name the thing itself: "the {{chord:I}} major chord twice: once with its root on the low E string, and once with its root on the A string", never "one major chord twice"; "four variants of the G chord, all with the root on the low E string", never "four chords on one root". Don't open a step with a tour of the picture ("The tab below shows four notes on each string…", "The tab below has two notes on the G string…"): open with one line on what to play ("Play only the open strings with a pick, each note first down and then up."), then the steps. Point at a part of the picture only where it helps, and place it with "below" or "above", never "under it" ("The neck diagram below shows…", not "The neck diagram under it shows…"). A control under it is "under the neck diagram".
- **A step that asks for a change names what to change to.** Not "move both shapes to new roots" or "now play another chord": name the next chords, keys or places, say why those ("the two chords that go with {{chord:I}} in most songs"), and show each one on the screen.
- **Say what they will see next**, when it isn't obvious: "After a bar of count-in, the lit box shows the chord to play."
- **No line on what to do when it goes wrong.** Not "If a note won't come, press the Show me button below to hear it. Then press the Restart button to sing the same interval again.", and not general advice ("If a change comes late, catch the next bar"): the buttons are on the screen. Where the fix is the technique itself, it is a plain step ("Keep your fingers touching the strings as you lift, so each stab stops before the gap."). Avoid sentences that open with "If": a real condition is "When …" or a plain step. No blame, no "don't worry", no "try again".
- **The text never quotes the tool's verdict.** Not "hold it until you see Yes": say what shows ("hold it steady until the name of the interval shows").
- **The big chord diagram is introduced before its first step.** Where an exercise uses the diagram of one chord with circles around it, the section's opening says what it shows: the big circle in the middle is the chord, and the four coloured dots above it are its notes; each brown circle around it is another note of the key, named by its distance from the chord's root and its letter; the outer circles are the chords that note makes, and a dashed outline marks a chord that clashes. Then the steps press the circles by name ("Press the big circle to hear {{chord:V7}}.").
- **One name for each thing on the screen**, the same in every step:
  - "ringed" for a highlighted note, "faded" for a muted one, "lit" for the box or note playing now.
  - "the metronome" (a click), "the drone", "the backing track" (whatever the app plays under the learner: the drums and bass of a backing-band, a backing-track, a song-chart, the chords under a guitar-play-along; never "the band" or "the backing"), "the game" (note-finder, interval-ears).
  - "your line" for the singer's pitch on the staff, "the chord boxes" for chord diagrams.
- **Name who does it, never a bare "it".** When the one acting is not the learner (an AI extension, the metronome, the game, the backing track), name it in that sentence: "The AI extension reads your note and rewrites the second section", not "It reads your note". Use the same name in every step, card and button of one flow: "AI extension" throughout, never "the extension" in one step and "the AI in your browser" in the next.
- **Titles and headings are labels, not sentences.** A title names what is practised in the learner's words ("Em to Am, clean and in time"). A block heading names that block's task in five words or fewer ("Only the roots", "A new order"): never "Step 1", "Warm-up" or "Exercise". If two headings in one exercise could swap places, they say too little.
- **Say what to listen for, not how it sounds.** "Listen for the bar where one note changes" tells the learner what to do; "hear how bright it sounds" tells them what to feel.

## Picture and text agree

Whenever the text has to carry something a picture could show (frets, note lists, fingerings), the picture is missing. Add a visual or a tool, and cut the text down to one sentence about it. Every note the text names is on the picture after it, and it stands out there.

It holds the other way too: every diagram on the screen has a step in the text. A diagram the text gives nothing to do with is hidden (caged-neck's `panels`, a tool's `hide` or `show`), or the text gets a step for it. A chord a step asks for is drawn on the screen.

What the text says the tool shows is what the tool is set to show. A step about which finger plays each note has the finger row under the tab (`show` "finger", or unset), not the pick strokes; a step about pick strokes has `show: "pick"`. Read the props beside the sentence that describes them.

<!-- prompt:end -->

## In the repo

Where the things the rules name live, for whoever writes with the code open:

- Explained words are `GLOSSARY` in `src/features/course/glossary.ts`; the meaning that may say "box" is its `position` entry. Where a drill's own word is one a learner may not know, add it there so the app explains it. Course articles get no (i), so an article defines a word the first time the course uses it, or links to the section that does.
- A control's label is read in its component (`src/features/exercises/basics/<tool>/index.tsx`, `src/components/practice/`).
- The theory calculator says "box" for a scale shape, as some props do; text a learner reads says "position".
- `python3 scripts/dense-text.py` lists the paragraphs crowded with note names.
- When you touch text that still says "box" for a scale shape, change it to "position"; course stages 6, 8, 9 and 10 still have some (`grep -n -i 'box' src/features/course/stages/*.ts`).
- The landing page is `src/app/page.tsx`; the line the app writes above a slow tool is `slowTempoLine`.

## Before you hand it over

Read the text aloud in your head as a learner who knows only the earlier sections. Cut every sentence that adds nothing. Check every fact against the calculator output.

Then read it once more, one question per pass:

1. **Could I do this step with my hands full?** Each step names the control, where it is and what it starts, one control to a sentence; a selector is named, its chips are not.
2. **Could I make up the next drill from the why?** If the why only says the drill is important ("the base every skill stands on"), it isn't one. Say what makes it work ("when your note matches the drone, the two blend into one sound").
3. **Is each section one line, then steps?** One line on what you play, a numbered list where there are two or more things to do, at most one line after it. No "Practice until", no line on what to do when it goes wrong, no verdict quoted, never a look away from the screen.
4. **Is anything said twice?** A fret, a fingering or a note list the picture already shows goes.
5. **Would I say this sentence aloud?** Read each one as speech. A tail after a comma, a verdict after a colon or a line of notes with no verb gets rewritten ("Write the sentence the way you would say it", above).

Last, run the **humanizer** skill (`.claude/skills/humanizer`, a copy of blader/humanizer, MIT) over the prose in embedded mode. It finds the general habits of machine writing that the rules above don't name: contrasts that add only weight ("not X but Y"), one-line closers, threes for rhythm, stock words. It was written for essays and replies, so the rules in this skill win wherever the two disagree. Keep, against its advice:

- the dash before a link ("Tune your guitar first — [tuner](/tuner).") and the dash in a pair of notes ("Mi–Fa");
- a bold name opening a list item ("**Do**: home.") and a bold control or run of notes;
- the colon before what a control starts, and the short steps of an exercise;
- every fact, note name, label and token exactly as written.

It never adds: no opinion, aside or detail the author did not give.

## When you change a rule here

The four teaching skills share one `version:` (in each one's frontmatter), and every seed file records the versions it was written to. A changed rule is a new version: raise `version:` by one in all four skills and `teaching` in `DOC_VERSIONS` (`src/features/library/seed/versions.ts`) in the same commit. A typo, a path or a clearer sentence for the same rule is not a new version. "Version" in `AGENTS.md` has the whole rule.

The wording rules are written here and nowhere else:

- **The AI prompt** takes its "How to word an exercise" part from this file, word for word: the text between the `prompt:start` and `prompt:end` comments (`src/features/plan/model/teachingVoice.gen.ts`, written by `npm run -s gen:teaching-voice`). Run it after every change to that text and commit the two together; `teachingVoice.test.ts` fails when they differ. A change to that text changes the prompt, so it raises `PROMPT_VERSION` too.
- `src/features/library/seed/README.md` ("Writing rules") holds what a seed file is made of, and points here for its words. Don't copy a wording rule into it, or into the prompt's own parts (`src/features/plan/model/blockGuide.ts`): those hold how a block is built.
- The `course-article`, `exercise-example` and `review-teaching-text` skills read this one. Where one of them repeats a rule changed here, change it there in the same commit.
