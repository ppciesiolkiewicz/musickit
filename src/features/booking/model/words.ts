/** Wording for the AI change format: the prompt a teacher copies, the reasons `parseChange` gives an agent, and the line read back to the teacher. */

export const OP_NAMES = ["set_weekly", "add_hours", "remove_hours", "add_days_off", "remove_days_off"] as const;

export const DAY_NAMES = { mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday" } as const;
export const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

/** Why a change was refused. Read by an agent, so each says what is wrong and what to send. Change numbers start at 1. */
export const REASONS = {
  notJson: "The request body is not valid JSON. Send { \"changes\": [ ... ] } as JSON.",
  noList: "The request has no \"changes\" list. Send { \"changes\": [ ... ] } as JSON.",
  empty: "\"changes\" is empty. Send at least one change.",
  tooMany: (n: number, max: number) => `"changes" has ${n} changes. Send at most ${max} in one request.`,
  notObject: (i: number) => `Change ${i} is not an object. Each change is an object with an "op".`,
  unknownOp: (i: number, op: unknown) => `Change ${i} has an unknown op ${JSON.stringify(op)}. Use one of: ${OP_NAMES.join(", ")}.`,
  badDay: (i: number, day: unknown) => `Change ${i} has the day ${JSON.stringify(day)}. Use mon, tue, wed, thu, fri, sat or sun.`,
  badRanges: (i: number) => `Change ${i} has "ranges" that is not a list of { "from", "to" } hours. Send [] to clear the day.`,
  badDate: (i: number, field: string, value: unknown) => `Change ${i} has ${field} ${JSON.stringify(value)}, which is not a date. Use YYYY-MM-DD, like 2026-12-09.`,
  badTime: (i: number, field: string, value: unknown) => `Change ${i} has ${field} ${JSON.stringify(value)}, which is not a time. Use HH:MM on a quarter hour, 24-hour, like 15:00.`,
  hoursOrder: (i: number) => `Change ${i} has "from" at or after "to". The start must come before the end.`,
  spanOrder: (i: number) => `Change ${i} has "from" after "to". The first date must not come after the last.`,
} as const;

/** One line a teacher reads back. */
export const LINES = {
  weekly: (day: string, hours: string) => `${day} hours: ${hours}`,
  weeklyCleared: (day: string) => `No weekly hours on ${day}`,
  hoursJoin: " and ",
  timeTo: (a: string, b: string) => `${a} to ${b}`,
  addHours: (date: string, time: string) => `Add hours on ${date}: ${time}`,
  removeHours: (date: string) => `Remove the extra hours on ${date}`,
  daysOff: (span: string) => `Days off: ${span}`,
  removeDaysOff: (span: string) => `Remove the days off inside ${span}`,
  spanJoin: (a: string, b: string) => `${a} to ${b}`,
  spanOne: (a: string) => a,
} as const;

/** The prompt a teacher copies for their AI agent. Plain instructions to an AI. */
export const PROMPT = {
  intro: "You change a music teacher's availability for lessons. Follow the steps below.",
  askHeading: "What the teacher asked for:",
  contextHeading: "Context:",
  today: (today: string) => `Today is ${today}.`,
  zone: (zone: string) => `All dates and times are in the teacher's time zone, ${zone}. Dates are YYYY-MM-DD. Times are HH:MM, 24-hour, on a quarter hour.`,
  link: (link: string, expires: string) => `The link is ${link}. It stops working after ${expires}.`,
  get: "A GET request on the link returns the current availability.",
  currentHeading: "The current availability:",
  stepsHeading: "Steps, in this order:",
  steps: [
    "If anything in the request is unclear, ask the teacher about it before you go on.",
    "Say the change back to the teacher in plain words, with the dates and times written out.",
    "Wait for the teacher to say yes. Do not send anything before that.",
    "POST { \"changes\": [...] } as JSON to the link.",
    "If you cannot send a request, print only the JSON for the teacher to paste, and nothing else.",
  ],
  opsHeading: "Each change is one of these. Send at most 50 changes in one request.",
  ops: [
    "{ \"op\": \"set_weekly\", \"day\": \"wed\", \"ranges\": [{ \"from\": \"15:00\", \"to\": \"19:00\" }] }: replaces that weekday's weekly hours. \"day\" is mon, tue, wed, thu, fri, sat or sun. [] clears the day.",
    "{ \"op\": \"add_hours\", \"date\": \"2026-12-09\", \"from\": \"15:00\", \"to\": \"19:00\" }: adds hours on one date, on top of the weekly hours.",
    "{ \"op\": \"remove_hours\", \"date\": \"2026-12-09\" }: removes every extra hour added on that date.",
    "{ \"op\": \"add_days_off\", \"from\": \"2026-12-01\", \"to\": \"2026-12-20\" }: no lessons from the first date to the last, both included. Use this to remove all availability between two dates.",
    "{ \"op\": \"remove_days_off\", \"from\": \"2026-12-01\", \"to\": \"2026-12-20\" }: removes the days off that sit wholly inside that range.",
  ],
  rangeNote: "For a weekly change over several weeks, send one add_hours for each date.",
} as const;

/** The `error` line of each `{ error, code }` body the teacher's set-up routes send, shown to the teacher as it is. The sign-in ones (logged-out, account-changed) are the students feature's. */
export const SETUP_WORDS = {
  "not-teacher": "Only a teacher's account can have a booking page. Choose a Teacher plan first.",
  handle: "Choose a page address of 3 to 30 letters, numbers or hyphens, with no hyphen at either end. Words like admin and login are kept for the app.",
  "handle-taken": "Another teacher already has that page address. Choose a different one.",
  page: "Check your page details. The bio can be up to 600 characters, and each list can have up to 8 items of up to 24 characters.",
  offer: "Check the offer. It needs a name, a length in quarter hours from 15 to 180 minutes, and a price from $0 to $2,000. A package has 2 to 50 lessons and can't be bought only once.",
  "offers-full": "You can have up to 10 offers. Delete one to add another.",
  "pay-here-closed": "Taking payment through attunr isn't open for your account yet. Set the offer to be paid to you directly.",
  "cannot-enable": "To switch your page on, it needs a page address, at least one offer that is on, and some hours to teach.",
  availability: "Check your hours. Times are on quarter hours, and each start comes before its end.",
  "nothing-to-undo": "There is no change from your AI agent to undo.",
  "not-found": "That offer isn't on your page.",
  "no-page": "Save your page first, then add your hours or a photo.",
  "photo-type": "Choose a JPEG photo.",
  "photo-big": "That photo is over 300 KB. Choose a smaller one.",
  "photo-off": "Photos can't be saved on this site yet.",
  "bad-request": "attunr couldn't read that request. Reload the page and try again.",
  forbidden: "That request didn't come from this site. Reload the page and try again.",
  failed: "attunr couldn't do that. Try again in a moment.",
} as const;
