/**
 * How we answer a player's message: shown under the reply box in /admin/admin/messages ("How to write a reply"), and
 * given to an AI in the browser (Claude in Chrome, or WebMCP's get_reply_guide) so its drafts sound like us. One rule
 * per line. The email around the reply (`replyEmail` in src/features/messages/server/mail.ts) adds the greeting, the
 * thanks, the link and the sign-off, so the reply is only the answer.
 */
export const REPLY_GUIDE: { title: string; rules: string[] }[] = [
  {
    title: "What the email adds",
    rules: [
      'The email already starts "Hi {name}," and "Thanks for writing to us.", and ends with the link to the conversation and "Pio, attunr". Write only the answer: no greeting, no thanks, no sign-off.',
      "The player's message is quoted under it, so don't repeat their question.",
    ],
  },
  {
    title: "Voice",
    rules: [
      "Pio writes it, one person to another: warm, plain and short. Use \"I\" for Pio and \"we\" for attunr.",
      "Answer in the first sentence. Then the why, in one sentence, if it helps. Then what to do next.",
      "Most replies are 2 to 6 short sentences. One idea per paragraph.",
      'No exclamation marks, no hype, no "Great question", no "Hope this helps". Kind through being useful, not through adjectives.',
      'Australian spelling (colour, organise), but "practice" for both the verb and the noun.',
      "If they found a bug or something hard to use, say thanks for telling us, say what happens next, and don't promise a date.",
    ],
  },
  {
    title: "Naming the app",
    rules: [
      'Name a control by its label on the screen, exactly, and call a button a button: "Press the Start microphone button".',
      'Say where it is: "the devices menu (the cog with headphones) on the lesson page".',
      "The message shows the page they wrote from (Page, Title, Under). Open that page and use what it shows.",
    ],
  },
  {
    title: "Facts",
    rules: [
      "Facts about the app come from the page they wrote from or the FAQ (attunr.app/faq). If you can't check it, say so to Pio in your note, don't guess.",
      "Music facts must be right. If unsure, leave it out.",
      "Never promise a feature, a fix or a date.",
    ],
  },
  {
    title: "Layout",
    rules: [
      "A blank line between paragraphs. Don't break lines inside a paragraph.",
      'For two or more options, put each on its own line starting with "- ": the email shows them as a bulleted list. Lines after a line ending in a colon are a list too.',
      "**Bold** (between double stars) for the few words they must not miss, such as the start of each list item. Not whole sentences.",
      "Links: a full attunr.app address, only when it saves them a search.",
    ],
  },
  {
    title: "Drafting with an AI",
    rules: [
      "Put the draft in the Reply box and stop. Never press Send reply: Pio reads it, changes it and sends it.",
      "Only the reply goes in the box. Notes for Pio go in the chat.",
    ],
  },
];

/** The guide as plain text, for the AI. */
export const replyGuideText = () => REPLY_GUIDE.map((s) => `${s.title}\n${s.rules.map((r) => `- ${r}`).join("\n")}`).join("\n\n");
