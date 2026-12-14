/** Wording for the AI change format: the prompt a teacher copies, the reasons `parseChange` gives an agent, and the line read back to the teacher. */

export const OP_NAMES = ["set_weekly", "add_hours", "add_hours_range", "remove_hours", "add_days_off", "remove_days_off", "add_offer", "update_offer", "remove_offer"] as const;

export const DAY_NAMES = { mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday" } as const;
export const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

/** A value from a change, quoted for a reason: at most 40 characters of it, so a reason never carries the body back. */
const quote = (v: unknown): string => {
  let s: string;
  try {
    s = JSON.stringify(v) ?? String(v);
  } catch {
    s = String(v);
  }
  return s.length > 40 ? `${s.slice(0, 40)}…` : s;
};

/** Why a change was refused. Read by an agent, so each says what is wrong and what to send. Change numbers start at 1. */
export const REASONS = {
  notJson: "The request body is not valid JSON. Send { \"changes\": [ ... ] } as JSON.",
  noList: "The request has no \"changes\" list. Send { \"changes\": [ ... ] } as JSON.",
  empty: "\"changes\" is empty. Send at least one change.",
  tooMany: (n: number, max: number) => `"changes" has ${n} changes. Send at most ${max} in one request.`,
  notObject: (i: number) => `Change ${i} is not an object. Each change is an object with an "op".`,
  unknownOp: (i: number, op: unknown) => `Change ${i} has an unknown op ${quote(op)}. Use one of: ${OP_NAMES.join(", ")}.`,
  badDay: (i: number, day: unknown) => `Change ${i} has the day ${quote(day)}. Use mon, tue, wed, thu, fri, sat or sun.`,
  badRanges: (i: number) => `Change ${i} has "ranges" that is not a list of { "from", "to" } hours. Send [] to clear the day.`,
  badDate: (i: number, field: string, value: unknown) => `Change ${i} has ${field} ${quote(value)}, which is not a date. Use YYYY-MM-DD, like 2026-12-09.`,
  badTime: (i: number, field: string, value: unknown) => `Change ${i} has ${field} ${quote(value)}, which is not a time. Use HH:MM on a quarter hour, 24-hour, like 15:00.`,
  hoursOrder: (i: number) => `Change ${i} has "from" at or after "to". The start must come before the end.`,
  rangeOrder: (i: number) => `Change ${i} has "start_date" after "end_date". The first date must not come after the last.`,
  rangeTooLong: (i: number, max: number) => `Change ${i} covers more than ${max} days. Split it into shorter ranges.`,
  badDays: (i: number, value: unknown) => `Change ${i} has "days" ${quote(value)}. Send a list of mon, tue, wed, thu, fri, sat or sun, or leave "days" out for every date.`,
  noDates: (i: number) => `Change ${i} has no date from "start_date" to "end_date" that falls on its "days". Check the dates against the calendar.`,
  spanOrder: (i: number) => `Change ${i} has "from" after "to". The first date must not come after the last.`,
  tooBig: (l: { rangesPerDay: number; extra: number; off: number }) =>
    `The change leaves more hours than attunr can keep. Keep to ${l.rangesPerDay} sets of hours on one weekday, ${l.extra} sets of extra hours on dates and ${l.off} spans of days off. Send a smaller change.`,
  tooLong: (max: number) => `The change is over ${max} characters. Send a smaller change.`,
} as const;

/** One line a teacher reads back. */
export const LINES = {
  weekly: (day: string, hours: string) => `${day} hours: ${hours}`,
  weeklyCleared: (day: string) => `No weekly hours on ${day}`,
  hoursJoin: " and ",
  timeTo: (a: string, b: string) => `${a} to ${b}`,
  addHours: (date: string, time: string) => `Add hours on ${date}: ${time}`,
  addHoursDaily: (span: string, time: string) => `Add hours every day, ${span}: ${time}`,
  addHoursWeekly: (day: string, span: string, time: string) => `Add hours every ${day}, ${span}: ${time}`,
  /** "Monday", "Monday and Wednesday", "Monday, Wednesday and Friday" */
  dayList: (names: string[]) => (names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`),
  removeHours: (date: string) => `Remove the extra hours on ${date}`,
  daysOff: (span: string) => `Days off: ${span}`,
  removeDaysOff: (span: string) => `Remove the days off inside ${span}`,
  spanJoin: (a: string, b: string) => `${a} to ${b}`,
  spanOne: (a: string) => a,
} as const;

/**
 * The hours card (`hoursCard`): the teacher's hours worked out into dates by attunr, for the agent to show the teacher as
 * it is. Every date carries its weekday and how far from today it is, so neither the agent nor the teacher counts days.
 */
export const CARD = {
  headingNow: "Your booking page now",
  headingAfter: "Your booking page after this change",
  headingSaved: "Your booking page, saved",
  today: (date: string, zone: string) => `Today is ${date} (${zone}).`,
  // before students can book: the same steps as the Booking page settings tab
  stepsHeading: "Before students can book",
  stepOffer: { done: "You have an offer that is on.", todo: "Add an offer, like a 45-minute lesson." },
  stepHours: { done: "Your hours are set.", todo: "Set the hours you teach." },
  stepPage: { done: "Your booking page is on.", todo: "Switch your page on in attunr: Booking page settings tab, Booking page on. Only you can do this." },
  stepProfile: { done: "Your profile has a photo or a bio.", todo: "Add a photo and a bio on the Profile tab in attunr, so students see who they book. Only you can do this." },
  // the offers
  offersHeading: "What students can book",
  noOffers: "No offers yet. An offer is what a student books, like a 45-minute lesson.",
  offerColumns: ["Offer", "Lengths and prices", "Paid", "On"] as const,
  offerKind: { lesson: "single lesson", package: "package" },
  packageOf: (lessons: number, minutes: number, price: string) => `${lessons} lessons of ${minutes} minutes, ${price} in all`,
  lengthPrice: (minutes: number, price: string) => `${minutes} min ${price}`,
  free: "free",
  paid: { teacher: "to you", here: "through attunr" },
  on: { yes: "yes", no: "no" },
  // free times
  firstFree: (minutes: number, date: string, time: string, when: string) => `First free time for a ${minutes}-minute lesson: ${date} at ${time}, ${when}.`,
  noFree: (minutes: number, days: number) => `No free time for a ${minutes}-minute lesson in the next ${days} days.`,
  firstOpen: (date: string, time: string, when: string) => `First open hour: ${date} at ${time}, ${when}. Students can book it once you have an offer.`,
  noOpen: (days: number) => `No open hours in the next ${days} days.`,
  daysHeading: (n: number) => `The next ${n} days`,
  dayColumns: ["Day", "Hours"] as const,
  /** "Sun 13 Dec 2026 (today)" */
  marked: (date: string, when: string) => `${date} (${when})`,
  noHours: "no hours",
  dayOff: "day off",
  offHeading: "Days off ahead",
  offSpan: (span: string, when: string) => `${span}, ${when}`,
  offMore: (n: number) => `and ${n} more`,
  horizon: (date: string, days: number) => `Students can book up to ${date}, ${days} days ahead.`,
  notice: (hours: number) => `A lesson can be booked until ${hours === 1 ? "1 hour" : `${hours} hours`} before it starts.`,
  // how far a date is from today
  isToday: "today",
  tomorrow: "tomorrow",
  inDays: (n: number) => `in ${n} days`,
  inWeeks: (n: number) => (n === 1 ? "in 1 week" : `in ${n} weeks`),
  inMonths: (n: number) => (n === 1 ? "in 1 month" : `in ${n} months`),
} as const;

/** The prompt a teacher copies for their AI agent. Plain instructions to an AI. */
export const PROMPT = {
  intro: "You help a music teacher set up lessons students can book on attunr: what they offer (lessons, their lengths and prices) and the hours they teach. Guide the teacher one question at a time, and follow the steps below.",
  askHeading: "What the teacher asked for:",
  askEmpty: "(Nothing yet. Start with the guide below.)",
  contextHeading: "Context:",
  today: (today: string, weekday: string) => `Today is ${weekday} ${today}.`,
  zone: (zone: string) => `All dates and times are in the teacher's time zone, ${zone}. Dates are YYYY-MM-DD. Times are HH:MM, 24-hour, on a quarter hour.`,
  link: (link: string, minutes: number, until: string) => `The link is ${link}. It works for ${minutes} minutes, until ${until}, and saves one change.`,
  get: "A GET request on the link returns the card, the offers, the current availability, today's date, the calendar and the change format. It changes nothing.",
  cardHeading: "The teacher's booking page now, worked out by attunr. Answer questions about their offers, hours and free times from this card:",
  offersHeading: "The teacher's offers (\"offers\"; an update_offer or remove_offer names one by its \"id\"; prices in cents here, in dollars in a change):",
  payHere: (can: boolean) => (can ? "This teacher can take payment through attunr (pay \"here\")." : "This teacher can't take payment through attunr yet: every offer is paid to the teacher (pay \"teacher\")."),
  calendarHeading: "The calendar, one week to a line. Take every weekday from here, and never work one out yourself:",
  currentHeading: "The current availability (\"closed\" lists start times the teacher took off single dates; a change can't edit them, and they stay):",
  guideHeading: "The guide. Do what the teacher asked first. Then, or when they asked for nothing, walk them through what is still missing under \"Before students can book\" in the card, in this order, one question at a time, and suggest a common answer each time:",
  guide: [
    "Offers: what they teach and how. For each offer: a name, single lesson or package, the lengths (30, 45, 60 or 90 minutes; a single lesson can have several, a package has one) with a price for each in Australian dollars, GST included, and for a package how many lessons. Ask whether students pay the teacher directly or through attunr only when the teacher can take payment through attunr.",
    "Hours: the weekly hours for each day they teach, then hours on single dates if they want any.",
    "Days off ahead: holidays or weeks away.",
    "Then say what only the teacher can do in attunr, as the card says it: switching the page on, and the profile.",
  ],
  guideNote: "Put everything the teacher agrees to into one change: offers and hours go together. Tell the teacher that the change saves only when they say yes.",
  cannot: "The link can't change the page address, who can book, the photo, the bio, the time zone, the notice, how far ahead students can book, the gap between lessons or the switch that turns the page on. When the teacher asks for one, say where it is in attunr: the Booking page settings tab for the switch, the address and who can book; the Profile tab for the photo and bio; the Availability tab for the rest.",
  stepsHeading: "Steps, in this order:",
  steps: (link: string, tries: number) => [
    "If anything the teacher said is unclear, ask about it before you go on.",
    `Preview the change: POST { "changes": [...] } to ${link}?preview=1, with the header Content-Type: application/json. A preview saves nothing. Its answer has "card", the booking page after the change as attunr works it out. Show "card" to the teacher exactly as it is: it is Markdown, so let it show as tables. Then say the change back in plain words, with the times written out and each date with its weekday from the calendar. Say how far away a date is ("in 3 days", "in 2 weeks") only as the card or the calendar gives it, and never work one out yourself.`,
    "If you cannot send a request, say the change back to the teacher in plain words instead, with the times written out and each date with its weekday from the calendar.",
    "Wait for the teacher to say yes. Do not save anything before that.",
    `Save the change: POST the same { "changes": [...] } to ${link}, without ?preview=1. The answer has a "message": read it to the teacher, and show its "card" as it is.`,
    `If the answer is an error, its "message" says what to fix. Fix the change, preview it again and send it again. After ${tries} bad saves the link stops working.`,
    "After a save, say what is still to do under \"Before students can book\" in the card.",
    "If the link no longer works, ask the teacher to press Copy prompt in attunr again and give you the new prompt.",
    "If you cannot send a request, print only the JSON for the teacher to paste into Paste the result in attunr, and nothing else.",
  ],
  opsHeading: (max: number) => `Each change is one of these. Send at most ${max} changes in one request.`,
  ops: [
    "{ \"op\": \"set_weekly\", \"day\": \"wed\", \"ranges\": [{ \"from\": \"15:00\", \"to\": \"19:00\" }] }: replaces that weekday's weekly hours. \"day\" is mon, tue, wed, thu, fri, sat or sun. [] clears the day.",
    "{ \"op\": \"add_hours\", \"date\": \"2026-12-09\", \"from\": \"15:00\", \"to\": \"19:00\" }: adds hours on one date, on top of the weekly hours.",
    "{ \"op\": \"add_hours_range\", \"start_date\": \"2027-01-04\", \"end_date\": \"2027-01-31\", \"days\": [\"mon\", \"wed\"], \"from\": \"15:00\", \"to\": \"19:00\" }: adds the same hours on every date from start_date to end_date, both included, that falls on one of \"days\". Leave \"days\" out for every date. attunr works out the weekdays.",
    "{ \"op\": \"remove_hours\", \"date\": \"2026-12-09\" }: removes every extra hour added on that date.",
    "{ \"op\": \"add_days_off\", \"from\": \"2026-12-01\", \"to\": \"2026-12-20\" }: no lessons from the first date to the last, both included. Use this to remove all availability between two dates.",
    "{ \"op\": \"remove_days_off\", \"from\": \"2026-12-01\", \"to\": \"2026-12-20\" }: removes the days off that sit wholly inside that range.",
    "{ \"op\": \"add_offer\", \"name\": \"Guitar lesson\", \"kind\": \"lesson\", \"lengths\": [{ \"minutes\": 30, \"price\": 35 }, { \"minutes\": 60, \"price\": 60 }] }: a new offer. \"lengths\" has 1 to 4 of 30, 45, 60 or 90 minutes, each once, with \"price\" in Australian dollars, GST included (0 is free). \"kind\" is \"lesson\" (a single lesson) or \"package\" (with \"lessons\" from 2 to 50, exactly one length, and the price for the whole package). Also optional: \"description\" (a line or two), \"pay\" (\"teacher\", the default, or \"here\"), \"once\" (true when each student can book it once: a trial lesson, or an intro package each student can buy once), \"enabled\" (true by default).",
    "{ \"op\": \"update_offer\", \"id\": \"<id from offers>\", \"lengths\": [{ \"minutes\": 60, \"price\": 65 }] }: changes only the fields sent, with the same fields as add_offer. \"lengths\" replaces all of the offer's lengths, so send every length it keeps.",
    "{ \"op\": \"remove_offer\", \"id\": \"<id from offers>\" }: deletes the offer. Lessons already booked stay booked. To stop it for a while, send update_offer with \"enabled\": false instead.",
  ],
  rangeNote: "For the same hours on several dates, send one add_hours_range, not one add_hours for each date.",
  /** When the link stops working, as the prompt says it: the time and date in the teacher's zone. */
  until: (hhmm: string, date: string, zone: string) => `${hhmm} on ${date} (${zone})`,
} as const;

/** Why an offer change was refused. Read by an agent, so each says what is wrong and what to send. Change numbers start at 1. */
export const OFFER_REASONS = {
  lengths: (i: number) => `Change ${i} needs "lengths": a list of 1 to 4 { "minutes", "price" }, like [{ "minutes": 60, "price": 60 }].`,
  minutes: (i: number, v: unknown) => `Change ${i} has a length of ${quote(v)} minutes. Use 30, 45, 60 or 90.`,
  lengthTwice: (i: number, m: number) => `Change ${i} has ${m} minutes twice. Send each length once.`,
  price: (i: number, m: number) => `Change ${i} has no price for ${m} minutes that attunr can use. Send dollars as a number, like 60 or 49.5, from 0 to 2000.`,
  kind: (i: number) => `Change ${i} has a "kind" that is not "lesson" or "package".`,
  name: (i: number, max: number) => `Change ${i} needs a "name" of 1 to ${max} characters.`,
  description: (i: number, max: number) => `Change ${i} has a "description" over ${max} characters. Make it shorter.`,
  lessons: (i: number, max: number) => `Change ${i} has "lessons" that is not a whole number from 1 to ${max}.`,
  pay: (i: number) => `Change ${i} has a "pay" that is not "teacher" or "here".`,
  flag: (i: number, k: string) => `Change ${i} has "${k}" that is not true or false.`,
  noId: (i: number) => `Change ${i} has no "id". Take the offer's id from "offers".`,
  nothingToChange: (i: number) => `Change ${i} changes nothing. Send the fields to change, or leave the change out.`,
  unknownId: (i: number, id: unknown) => `Change ${i} names the offer ${quote(id)}, which is not one of the teacher's offers. Take the id from "offers".`,
  tooMany: (max: number) => `The teacher can have at most ${max} offers. Remove one first, or change one that is there.`,
  packageLength: (i: number) => `Change ${i} makes a package with more or less than one length. A package has exactly one length, and its price is for the whole package.`,
  packageLessons: (i: number, max: number) => `Change ${i} makes a package without "lessons" from 2 to ${max}. Send how many lessons it has.`,
  lessonLessons: (i: number) => `Change ${i} makes a single lesson with "lessons" other than 1. Leave "lessons" out for a single lesson.`,
  payHereClosed: (i: number) => `Change ${i} sets "pay" to "here", but this teacher can't take payment through attunr yet. Use "teacher".`,
  payHereMin: (i: number) => `Change ${i} has a price under 0.50 with "pay": "here". Make it 0 (free) or at least 0.50.`,
  bad: (i: number) => `Change ${i} doesn't make an offer attunr can keep. Check it against the add_offer format.`,
} as const;

/** One line a teacher reads back for an offer change. */
export const OFFER_LINES = {
  add: (name: string, what: string) => `New offer ${name}: ${what}`,
  update: (name: string, what: string) => `${name}: ${what}`,
  remove: (name: string) => `Remove the offer ${name}`,
  lengths: (parts: string[]) => parts.join(", "),
  lengthPrice: (minutes: number, price: string) => `${minutes} minutes ${price}`,
  free: "free",
  packageOf: (lessons: number, minutes: number, price: string) => `${lessons} lessons of ${minutes} minutes, ${price}`,
  renamed: (name: string) => `renamed to ${name}`,
  description: "new description",
  kind: { lesson: "a single lesson", package: "a package" },
  lessons: (n: number) => `${n} lessons`,
  pay: { teacher: "paid to you", here: "paid through attunr" },
  once: { yes: "each student can book it once", no: "students can book it again" },
  enabled: { yes: "on", no: "off" },
  join: ", ",
} as const;

const fallOutside = (n: number) => (n === 1 ? "1 booked lesson now falls" : `${n} booked lessons now fall`);

/**
 * The `message` of each answer of the agent's link (`/api/booking/ai/<token>`), read by an AI agent, which reads it back
 * to the teacher; and every line of the AI box on the Availability tab. Never the body that was sent, never anything
 * about the account.
 */
export const AI_WORDS = {
  read: "This is the teacher's booking page now: the card, the offers, the availability, today's date in their time zone, the calendar of the dates ahead with their weekdays and the change format. Show the teacher \"card\" as it is when they ask about their offers or hours. To change them, preview the change with ?preview=1 at the end of this link, then POST it to this link after the teacher says yes.",
  preview: (changed: string) => `Nothing was saved. The change reads: ${changed}. Show the teacher "card" as it is, and ask them to say yes. Then POST the same change to this link without ?preview=1 to save it.`,
  previewBad: (reason: string) => `${reason} Nothing was saved. Fix the change and preview it again.`,
  saved: (changed: string, outside: number) =>
    `Saved: ${changed}.${outside > 0 ? ` ${fallOutside(outside)} outside the teacher's hours. They stay booked.` : ""} The teacher can undo this change on the Availability tab in attunr. Show the teacher "card" as it is, then say what is still to do under "Before students can book".`,
  badChange: (reason: string, left: number) => `${reason} Nothing was saved. Fix the change and send it again. This link takes ${left} more bad ${left === 1 ? "change" : "changes"}.`,
  tooManyTries: (reason: string, tries: number) => `${reason} Nothing was saved, and after ${tries} bad changes this link has stopped working. Ask the teacher to press Copy prompt in attunr for a new one.`,
  gone: "This link no longer works: it ran out of time, already saved a change, or a newer prompt replaced it. Ask the teacher to press Copy prompt in attunr for a new one.",
  /** The change fitted when checked, but the hours changed before it was saved: the link is used up. */
  spent: (reason: string) => `${reason} Nothing was saved: the teacher's hours changed while this change was being saved, and this link has stopped working. Ask the teacher to press Copy prompt in attunr for a new one.`,
  tooBig: (max: number) => `The request is over ${max} characters. Send a smaller change.`,
  notJson: "Send the change as JSON, with the header Content-Type: application/json.",
  failed: "attunr couldn't save the change, and this link has stopped working. Ask the teacher to check the Availability tab in attunr and press Copy prompt for a new link.",

  // the Availability tab
  heading: "Set hours with AI",
  help: "Write what you want to change, press Copy prompt and paste the prompt into your own AI agent. The agent walks you through your offers and hours, checks the change with you, then saves it. Leave the box empty to start from the beginning. attunr doesn't send anything to an AI.",
  askLabel: "What do you want to change?",
  askPlaceholder: "I'm available for the next 2 weeks on Wednesday 3pm to 7pm",
  copy: "Copy prompt",
  copying: "Preparing the prompt…",
  /** The Copy prompt button once the prompt is on the clipboard, until the sentence changes. */
  copiedButton: "Prompt copied",
  copied: (until: string) => `Prompt copied. Paste it into your AI agent. Its link works until ${until} and saves one change.`,
  copyRefused: (until: string) => `attunr couldn't copy the prompt. Select it below and copy it yourself. Its link works until ${until} and saves one change.`,
  promptLabel: "The prompt",
  pasteLabel: "Paste the result",
  pasteHelp: "If your AI agent can't save the change itself, it prints it. Paste what it printed here.",
  pasteButton: "Save change",
  pasting: "Saving…",
  pasteRefused: (reason: string) => `attunr couldn't use that result, and nothing was saved. Paste everything your AI agent printed, or give it this to fix: ${reason}`,
  pasteSaved: "Change saved.",
  changedHeading: "Changed by your AI agent",
  undo: "Undo",
  undoing: "Undoing…",
  undone: "Your hours are back to how they were before that change.",
  check: "Check for changes",
  checking: "Checking…",
  saveFirstTitle: "Save your changes first?",
  saveFirstBody: "A change from your AI agent replaces your saved hours. Save your changes to the hours first, or discard them.",
  saveFirst: "Save changes",
  discardFirst: "Discard changes",
  keepEditing: "Keep editing",
} as const;

/** The `error` line of each `{ error, code }` body the teacher's set-up routes send, shown to the teacher as it is. The sign-in ones (logged-out, account-changed) are the students feature's. */
export const SETUP_WORDS = {
  "not-teacher": "Only a teacher's account can have a booking page. Choose a Teacher plan first.",
  handle: "Choose a page address of 3 to 30 letters, numbers or hyphens, with no hyphen at either end. Words like admin and login are kept for the app.",
  "handle-taken": "Another teacher already has that page address. Choose a different one.",
  page: "Check your page details. The bio can be up to 600 characters, and each list can have up to 8 items of up to 24 characters.",
  offer: "Check the offer. It needs a name, a length in quarter hours from 15 to 180 minutes, and a price from $0 to $2,000 (with Pay here, $0 or at least $0.50). A package has 2 to 50 lessons.",
  "offers-full": "You can have up to 10 offers. Delete one to add another.",
  "pay-here-closed": "Taking payment through attunr isn't open for your account yet. Choose Pay the teacher for the offer instead.",
  "cannot-enable": "To switch your page on, it needs a page address, at least one offer that is on, and some hours to teach.",
  availability: "Check your hours. Times are on quarter hours, and each start comes before its end.",
  "nothing-to-undo": "There is no change from your AI agent to undo.",
  "not-found": "That offer isn't on your page.",
  "offer-order": "Your offers changed while you were moving them. Reload the page and try again.",
  "photo-type": "Choose a JPEG photo.",
  "photo-big": "That photo is over 300 KB. Choose a smaller one.",
  "photo-off": "Photos can't be saved on this site yet.",
  "bad-request": "attunr couldn't read that request. Reload the page and try again.",
  forbidden: "That request didn't come from this site. Reload the page and try again.",
  failed: "attunr couldn't do that. Try again in a moment.",
} as const;

/** Short weekday names for a date in a list ("Wed 9 Dec"), Monday first like `WEEKDAYS`. */
export const DAY_SHORT = { mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun" } as const;

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Every line of the teacher's `/booking` page. The tabs are Your upcoming bookings, Availability, Profile and Booking page settings; a thing a student books is an offer. */
export const PAGE_WORDS = {
  title: "Booking",
  intro: "Your booking page, what students can book and the hours you teach. Students pick a free time on your page.",
  tabs: { bookings: "Your upcoming bookings", availability: "Availability", profile: "Profile", page: "Booking page settings" },
  tabsLabel: "Booking",

  // who is looking
  loading: "Loading…",
  loadingSetup: "Loading your booking page…",
  tryAgain: "Try again",
  noAccounts: "A booking page needs a teacher's account, and attunr is running without accounts here.",
  loggedOut: "Log in to set up your booking page.",
  logIn: "Log in",
  notTeacher: "Only a teacher's account can have a booking page. To take bookings, choose a Teacher plan on your account page.",
  changePlan: "Change your plan",

  // the Bookings tab with nothing in it
  noBookings: "No bookings yet. When a student books a lesson on your page, it shows here.",
  noBookingsOff: "No bookings yet. Your page is off, so students can't book. Switch it on in the Booking page settings tab.",

  // saving a tab
  unsaved: "You have changes that aren't saved.",
  firstSave: "Your booking page isn't saved yet.",
  save: "Save",
  saving: "Saving…",
  discard: "Discard changes",
  pageSaved: "Booking page saved.",
  /** the toast after Save under About you on Profile in Your account */
  profileSaved: "Profile saved.",
  hoursSaved: "Hours saved.",
  leaveTitle: "Leave without saving?",
  leaveBody: "Some of your changes on this page aren't saved. If you leave now, they're lost.",
  leave: "Leave without saving",
  stay: "Keep editing",

  // the switch
  switchLabel: "Booking page on",
  isOn: "Your page is on. Anyone it's open to can book a time.",
  isOff: "Your page is off. Students who open the link are told you aren't taking bookings.",
  isOffNotReady: "Your page is off. You can switch it on when the steps above are done.",

  // before students can book: the steps the switch waits for
  stepsHeading: "Before students can book",
  stepOffer: "Add an offer, like a 45-minute lesson.",
  stepOfferDone: "You have an offer that is on.",
  stepHours: "Set the hours you teach.",
  stepHoursDone: "Your hours are set.",
  stepSave: "Save your booking page with the Save button below.",
  stepDone: "Done:",
  stepToDo: "To do:",
  openAvailability: "Open Availability",
  profileNudge: "Students see your photo and bio at the top of your page. Add them on the Profile tab.",
  openProfile: "Open Profile",

  // the address
  linkHeading: "Address and who can book",
  handleLabel: "Page address",
  handleHelp: "3 to 30 lower-case letters, numbers or hyphens.",
  linkLabel: "Your page",
  copyLink: "Copy link",
  copied: "Link copied.",
  copyFailed: "attunr couldn't copy the link. Select it and copy it yourself.",
  saveToUse: "Save to use this address.",

  // who can book
  audienceLabel: "Who can book",
  audience: { anyone: "Anyone with the link", students: "Only my students" },
  audienceHelp: { anyone: "Anyone who opens your link can book. They log in or give their name and email.", students: "Only students you've added on the Students page can book, logged in to attunr." },

  // about you
  aboutHeading: "About you",
  aboutHelp: "Students see this at the top of your booking page.",
  photoLabel: "Photo",
  photoHelp: "A square crop of your photo shows on your page.",
  photoAlt: "Your photo",
  choosePhoto: "Choose a photo",
  changePhoto: "Change photo",
  removePhoto: "Remove photo",
  uploading: "Uploading…",
  photoUnread: "attunr couldn't read that file. Choose a JPEG, PNG or WebP photo.",
  bioLabel: "Bio",
  bioHelp: "A few lines for students: how you teach and who you teach.",
  count: (n: number, max: number) => `${n} / ${max}`,
  stylesLabel: "Styles",
  stylesHelp: "The styles you specialise in, up to 8.",
  levelsLabel: "Levels",
  levelsHelp: "The levels you teach.",
  tagsLabel: "Tags",
  tagsHelp: "Anything else you teach, like ear training, up to 8.",
  addChip: "Add",
  addStyle: "Add a style",
  addTag: "Add a tag",
  suggestions: "Suggestions",
  removeChip: (chip: string) => `Remove ${chip}`,
  chipsFull: "That's 8, the most for one list.",
  chipLong: "Keep each one to 24 characters.",

  // offers
  offersHeading: "Offers",
  offersHelp: "What students can book. Your page shows them in this order.",
  noOffers: "No offers yet. Add one, like a 45-minute lesson, so students have something to book.",
  addOffer: "Add an offer",
  editOffer: "Edit offer",
  offerOn: "On",
  moveUp: (name: string) => `Move ${name} up`,
  moveDown: (name: string) => `Move ${name} down`,
  edit: "Edit",
  delete: "Delete",
  deleteTitle: (name: string) => `Delete ${name}?`,
  deleteBody: "Students can't book it any more. Lessons already booked stay booked.",
  deleteOffer: "Delete offer",
  keepOffer: "Keep offer",
  minutes: (n: number) => `${n} minutes`,
  packageOf: (lessons: number, minutes: number) => `${lessons} lessons of ${minutes} minutes`,
  free: "Free",
  once: "Once per student",
  off: "Off",

  // the offer editor
  kindLabel: "Kind",
  kind: { lesson: "Single lesson", package: "Package" },
  nameLabel: "Name",
  namePlaceholder: { lesson: "Trial lesson", package: "Starter pack" },
  nameMissing: "Give the offer a name.",
  descriptionLabel: "Description",
  descriptionHelp: "What the student gets, in a line or two.",
  lengthLabel: "Lesson length",
  lengthsLabel: "Lengths and prices",
  lengthsHelp: "Tick each length students can book, and give it a price in Australian dollars, GST included. 0 makes it free.",
  lengthsMissing: "Tick at least one length.",
  /** The price box beside a ticked length, for a screen reader. */
  priceFor: (minutes: number) => `Price for ${minutes} minutes`,
  priceBadFor: (minutes: number) => `Type a price for ${minutes} minutes in dollars, like 50 or 49.50, up to $2,000.`,
  /** "30 minutes, $35" in an offer's summary line */
  lengthPrice: (minutes: number, price: string) => `${minutes} minutes, ${price}`,
  lessonsLabel: "Lessons in the package",
  priceHelp: "0 makes it free.",
  priceLabelPackage: "Price for the whole package, in Australian dollars, GST included",
  perLesson: (price: string) => `That's ${price} a lesson.`,
  priceBad: "Type a price in dollars, like 50 or 49.50, up to $2,000.",
  /** Stripe's least charge in Australian dollars. */
  payHereMin: "With Pay here the price is at least $0.50, or $0 to make it free.",
  payLabel: "How it's paid",
  pay: { here: "Pay here", teacher: "Pay the teacher" },
  payHelp: { here: "Students pay when they book, through attunr.", teacher: "Students pay you directly. Your page shows the price." },
  payHereClosed: "Taking payment through attunr isn't open yet. To ask about it, send us feedback.",
  contact: "Send feedback",
  onceLabel: "Once per student",
  onceHelp: { lesson: "For a trial lesson: each student can book it once.", package: "For an intro package: each student can buy it once." },
  enabledLabel: "On: students can book it",
  saveOffer: "Save offer",

  // availability
  zoneHeading: "Time zone",
  zoneLine: (zone: string) => `Times are in ${zone}.`,
  zoneFromDevice: (zone: string) => `Times are in ${zone}, the time zone of this device.`,
  changeZone: "Change time zone",
  zoneLabel: "Time zone",
  deviceZoneButton: (zone: string) => `Use ${zone}`,
  deviceZone: (zone: string) => `This device is in ${zone}.`,
  weeklyHeading: "Weekly hours",
  weeklyHelp: "Hours that repeat every week.",
  notTeaching: "Not teaching",
  from: (day: string) => `${day} from`,
  until: (day: string) => `${day} until`,
  to: "to",
  removeRange: (day: string, from: string, to: string) => `Remove ${from} to ${to} on ${day}`,
  addHours: "Add hours",
  addHoursOn: (day: string) => `Add hours on ${day}`,
  copyDay: "Copy to other days",
  copyDayOf: (day: string) => `Copy ${day}'s hours to other days`,
  copyTitle: (day: string) => `Copy ${day}'s hours`,
  copyBody: "Choose the days to get the same hours. Their own hours are replaced.",
  copyHours: "Copy hours",
  rangeOrder: "The end must come after the start.",
  rangeQuarter: "Use quarter hours, like 15:00 or 15:15.",
  tooManyRanges: "That's 6, the most hours for one day.",
  fromLabel: "From",
  untilLabel: "Until",
  extraLine: (date: string, from: string, to: string) => `${date}, ${from} to ${to}`,
  removeExtra: (line: string) => `Remove ${line}`,
  offHeading: "Days off",
  offHelp: "No lessons from the first day to the last, both included.",
  noOff: "No days off.",
  firstDayLabel: "First day",
  lastDayLabel: "Last day",
  addDaysOff: "Add days off",
  offLine: (a: string, b: string) => (a === b ? a : `${a} to ${b}`),
  removeOff: (line: string) => `Remove days off ${line}`,
  dateMissing: "Choose a date.",
  spanOrder: "The last day can't come before the first.",
  past: "past",
  rulesHeading: "Booking rules",
  stepLabel: "Start times every",
  noticeLabel: "Least notice, in hours",
  noticeHelp: "How soon before a lesson it can still be booked.",
  horizonLabel: "Book up to, in days ahead",
  gapLabel: "Break after a lesson",
  noGap: "No break",
  calendarHeading: "Calendar",
  calendarHelp: "The free times a student sees, from your hours, as far ahead as lessons can be booked. Choose a day to take a time off it, take the whole day off or add hours on that date.",
  previewLength: "Lesson length",
  calendarNone: (days: number) => `No free times in the next ${plural(days, "day", "days")}. Choose a day below to add hours on it, or add weekly hours.`,
  calendarDay: (date: string, n: number, today: boolean, off: boolean) => `${date}${today ? ", today" : ""}, ${off ? "day off" : n === 0 ? "no free times" : n === 1 ? "1 free time" : `${n} free times`}`,
  previewOn: (date: string) => `Free times on ${date}`,
  previewNoneOnDay: "No free times on this day.",
  timesHelp: "Press a time to take it off this day. Press it again to put it back.",
  takeTime: (time: string, date: string) => `Take ${time} off ${date}`,
  putBackTime: (time: string, date: string) => `Put ${time} back on ${date}`,
  takenOff: "taken off",
  bookedStay: "Lessons already booked stay booked. To cancel one, use the Your upcoming bookings tab.",
  takeDayOff: "Take the day off",
  dayOffTitle: (date: string) => `Take ${date} off?`,
  dayOffBody: "Students can't book any time on this day.",
  keepDay: "Keep the day",
  dayOffNote: "Day off. Students can't book any time on this day.",
  teachAgain: "Teach on this day",
  dayHoursHeading: "Change hours on this day",
  noHoursOnDay: "No hours on this day.",
  weeklyOnDay: (from: string, to: string, day: string) => `${from} to ${to}, every ${day}`,
  weeklyOnDayHelp: "To change hours that repeat every week, use Weekly hours in Set hours yourself.",
  dateOnly: (from: string, to: string) => `${from} to ${to}, this date only`,
  dayPassed: "This day has passed.",
  pastHorizon: (days: number) => `Lessons can be booked up to ${plural(days, "day", "days")} ahead, so students can't book this day yet.`,
  closedFull: "That's 500 times taken off, the most attunr keeps. Put some back, or take a whole day off.",
  // the two ways to set hours
  howHeading: "How do you want to set your hours?",
  changeHeading: "Change your hours",
  byHand: "Set hours yourself",
  byHandHelp: "Choose your weekly hours, days off and booking rules.",
  withAi: "Set hours with AI",
  withAiHelp: "Say what you teach and when, in a sentence or a chat. Your own AI agent sets up your offers and hours.",
  howLabel: "How to set hours",
  previewBroken: "Some hours in Set hours yourself are wrong. Fix them to see the calendar.",
  outside: (n: number) => (n === 1 ? "1 booked lesson is outside your hours. It stays booked." : `${plural(n, "booked lesson", "booked lessons")} are outside your hours. They stay booked.`),
} as const;

/**
 * The `error` line of each `{ error, code }` body the booking routes send (`/api/book/<handle>`, its slots, the
 * sign-in link): shown on the public page as it is. The person reading may have no account yet.
 */
export const BOOK_WORDS = {
  "not-found": "There's no booking page at this address. Check the link with your teacher.",
  off: "This teacher isn't taking bookings at the moment.",
  "log-in": "This page is for the teacher's own students. Log in to book a lesson.",
  "students-only": "This page is only for the teacher's own students. If you're one of them, log in with the email address your teacher has for you.",
  "own-page": "This is your own booking page, so you can't book a lesson on it.",
  offer: "That lesson isn't on this page any more. Reload the page and choose another.",
  slot: "That time can't be booked. Choose another time.",
  "slot-taken": "Someone else just booked that time. Choose another time.",
  name: "Type your name.",
  email: "Type your email address, like ann@example.com.",
  note: "Keep your note to the teacher to 500 characters or fewer.",
  used: "You've already booked this with this teacher, and each student can book it once.",
  "too-many": "attunr can't take this booking without a login right now. Log in to book, or try again later.",
  "no-lessons": "There are no lessons left on that package.",
  "pay-here-closed": "Paying for a lesson through attunr isn't open yet. Choose another lesson on this page.",
  "checkout-failed": "attunr couldn't open the payment page, so the lesson isn't booked and the time is free again. Try again in a moment.",
  gone: "This link is too old or was already used. If you've opened it before, log in with your email address to see your bookings.",
  "bad-request": SETUP_WORDS["bad-request"],
  forbidden: SETUP_WORDS.forbidden,
  failed: SETUP_WORDS.failed,
} as const;

/**
 * Every line of the student's side: the booking page (`/book/<handle>`), My bookings (`/bookings`) and the page the
 * mailed sign-in link opens (`/bookings/open`). The reader may never have seen attunr. The button is Book lesson; the
 * teacher's own page is Booking; the list is My bookings.
 */
export const STUDENT_WORDS = {
  title: "Book a lesson",
  loading: "Loading the booking page…",
  tryAgain: "Try again",
  logIn: "Log in",

  // the teacher looking at their own page
  own: "This is your booking page as students see it.",
  preview: "Your page is off, so only you can see it. Students who open the link are told you aren't taking bookings.",
  openBooking: "Open Booking",

  // the teacher
  photoAlt: (name: string) => `${name}'s photo`,
  styles: "Styles",
  levels: "Levels",
  tags: "Tags",

  // the offers
  offersHeading: "Choose a lesson",
  minutes: (n: number) => `${n} minutes`,
  /** "30 or 60 minutes", "30, 45 or 60 minutes" for an offer in more than one length */
  minutesOr: (ns: number[]) => `${ns.slice(0, -1).join(", ")} or ${ns[ns.length - 1]} minutes`,
  /** The lowest price of an offer in more than one length. */
  fromPrice: (price: string) => `from ${price}`,
  lengthHeading: "Choose a length",
  lengthOption: (minutes: number, price: string) => `${minutes} minutes, ${price}`,
  free: "Free",
  payTeacher: (teacher: string) => `You pay ${teacher} directly`,
  payHere: "You pay attunr when you book",
  once: { lesson: "Each student can book it once", package: "Each student can buy it once" },
  used: { lesson: "You've booked this already. Each student can book it once.", package: "You've bought this already. Each student can buy it once." },

  // a package
  packageIncludes: (lessons: number, minutes: number) => `${lessons} lessons, ${minutes} minutes each`,
  perLesson: (price: string) => `${price} a lesson`,
  lessonsLeft: (left: number, of: number) => `${left} of ${of} lessons left`,
  packageLogIn: "Bought this package already? Log in to book with your lessons left.",
  /** By Book lesson when buying a package. */
  buyNote: (rest: number) => `Book lesson books your first lesson. You book the other ${rest} later on this page, from your lessons left.`,
  /** By Book lesson for a lesson from lessons left. */
  fromLessonsNote: "This lesson comes from your lessons left, so you don't pay again.",

  // the times
  timesHeading: "Choose a time",
  zoneLine: (zone: string) => `Times are in ${zone}, the time zone of this device.`,
  loadingTimes: "Loading free times…",
  noTimes: "No free times for this lesson at the moment. Choose another lesson, or check again later.",
  prevWeek: "Previous week",
  nextWeek: "Next week",
  daysLabel: "Days",
  day: (day: string, n: number) => (n === 0 ? `${day}, no free times` : n === 1 ? `${day}, 1 free time` : `${day}, ${n} free times`),
  timesOn: (day: string) => `Free times on ${day}`,

  // the form
  detailsHeading: "Your details",
  noteHeading: "Your note",
  nameLabel: "Your name",
  emailLabel: "Your email address",
  emailHelp: "attunr sends the booking details here.",
  noteLabel: (teacher: string) => `Note to ${teacher} (optional)`,
  noteHelp: "Anything they should know before the lesson, like what you'd like to work on.",
  count: (n: number, max: number) => `${n} / ${max}`,
  account: "If this email address has no attunr account yet, booking makes a free one for you, so you can see and cancel your bookings.",
  agree: { lead: "By pressing Book lesson, you agree to the", terms: "terms of use", and: "and the", privacy: "privacy policy" },

  // what is being booked, by the button
  summaryLabel: "You're booking",
  summary: (offer: string, minutes: number, when: string) => `${offer}, ${minutes} minutes, ${when}`,
  chooseTime: "Choose a time above to book this lesson.",
  book: "Book lesson",
  booking: "Booking…",
  /** By Book lesson for a lesson paid through attunr. */
  payNote: "Book lesson opens Stripe's payment page. You pay attunr in Australian dollars, GST included. The time is held for you for 30 minutes while you pay.",
  toPayment: "Opening the payment page…",

  // back from Stripe's payment page
  paidLead: "Your lesson is booked and paid. An email with the details is on its way, and Stripe emails your receipt.",
  unpaidHeading: "Payment not received",
  unpaidLead: "attunr hasn't received your payment yet, so the lesson isn't booked. If the payment goes through, you'll get an email saying the lesson is booked.",
  leftHeading: "Lesson not booked",
  leftLead: "You left the payment page without paying, so the lesson isn't booked and the time is free again.",
  leftChecking: "Freeing the time…",
  leftHeld: "You left the payment page without paying, so the lesson isn't booked. The time stays held for up to 30 minutes, then it's free again.",
  lateHeading: "Lesson not booked",
  lateLead: "Your payment came through after the lesson was cancelled or its time went to someone else, so the lesson isn't booked. attunr will refund you in full. attunr makes refunds by hand, so it doesn't happen straight away. An email with the details is on its way.",
  chooseAgain: "Choose a time",

  // booked
  bookedHeading: "Lesson booked",
  bookedLead: (teacher: string) => `Your lesson with ${teacher} is booked.`,
  /** The email: to the address typed on the form, with the link to their bookings, or to the signed-in account. */
  mailSent: {
    email: (email: string) => `An email is on its way to ${email} with the details and a link to your bookings.`,
    "signed-in": (email: string) => `An email with the details is on its way to ${email}.`,
  },
  mailFailed: {
    email: (email: string) => `attunr couldn't send the email to ${email}. The lesson is still booked. To see it, log in with that email address.`,
    "signed-in": () => "attunr couldn't send the email with the details. The lesson is still booked.",
  },
  mailOff: "This site doesn't send email, so no email went.",
  seeBookings: "See my bookings",
  bookAnother: "Book another lesson",

  // My bookings
  mineTitle: "My bookings",
  mineIntro: "The lessons you've booked with your teachers.",
  loadingMine: "Loading your bookings…",
  mineZone: (zone: string) => `Times are in ${zone}, the time zone of this device.`,
  empty: "No bookings yet. When you book a lesson on a teacher's booking page, it shows here.",
  upcomingHeading: "Upcoming",
  noUpcoming: "No upcoming lessons.",
  pastHeading: (n: number) => `Past and cancelled (${n})`,
  withTeacher: (offer: string, teacher: string) => `${offer} with ${teacher}`,
  packageLesson: (name: string, lesson: number, of: number) => `${name}, lesson ${lesson} of ${of}`,
  packagesHeading: "Your packages",
  /** The package's price, shown once on the package and never on its lessons. */
  packagePrice: (price: string) => `${price} for the package`,
  bookFromPackage: "Book a lesson",
  paidHere: "Paid",
  payTeacherLine: (teacher: string, price: string) => `Pay ${teacher} ${price}`,
  waiting: "Waiting for payment",
  cancelledBy: {
    student: () => "Cancelled by you",
    teacher: (teacher: string) => `Cancelled by ${teacher}`,
    system: () => "Cancelled",
  },
  refundOwed: "Refund on its way",
  refunded: "Refunded",
  receipt: "Receipt",
  yourNote: (note: string) => `Your note: ${note}`,
  cancel: "Cancel",

  // the mailed sign-in link
  openTitle: "Your bookings",
  checking: "Checking the link…",
  openLead: (name: string) => `This link logs you in to ${name}'s attunr account, made with your booking.`,
  signedInAs: (other: string, name: string) => `You're logged in to ${other}'s account in this browser. Pressing See my bookings logs you out of it and in to ${name}'s.`,
  openButton: "See my bookings",
  opening: "Logging you in…",
} as const;

/** The booked emails (`server/mail.ts`): to the student and to the teacher. `time` already names its zone. */
export const MAIL_WORDS = {
  student: {
    subject: (teacher: string) => `Your lesson with ${teacher} is booked`,
    hi: (name: string) => `Hi ${name},`,
    lead: (teacher: string) => `Your lesson with ${teacher} is booked.`,
    footer: "If you didn't book this lesson, open your bookings and cancel it.",
  },
  teacher: {
    subject: (student: string, offer: string) => `New booking: ${student}, ${offer}`,
    hi: (name: string) => `Hi ${name},`,
    lead: (student: string, email: string) => `${student} (${email}) booked a lesson on your booking page.`,
    note: (note: string) => `Their note: ${note}`,
    see: "See all your bookings on your Booking page:",
    button: "Open Booking",
    reply: (student: string) => `Reply to this email to write to ${student}.`,
    footer: "You got this email because your attunr booking page is on.",
  },
  lesson: (offer: string, minutes: number) => `Lesson: ${offer}, ${minutes} minutes`,
  when: (time: string) => `When: ${time}`,
  /** The time line: "Wednesday 9 December 2026, 3:00 pm (Australian Eastern Daylight Time)". */
  time: (date: string, clock: string, zoneName: string) => `${date}, ${clock} (${zoneName})`,
  pay: {
    free: "This lesson is free.",
    studentPays: (teacher: string, price: string) => `Pay ${teacher} ${price} for this lesson. They'll tell you how.`,
    teacherPaid: (student: string, price: string) => `${student} pays you ${price} for this lesson. Tell them how.`,
    paidHere: (price: string) => `Paid through attunr: ${price}.`,
  },
  /** A lesson of a package: which one, the lessons left after it, and the payment only on the booking that bought it. */
  package: {
    lesson: (name: string, lesson: number, of: number) => `Package: ${name}, lesson ${lesson} of ${of}`,
    left: (left: number, of: number) => `${left} of ${of} lessons left.`,
    part: { student: "This lesson is part of your package.", teacher: (student: string) => `This lesson is part of ${student}'s package.` },
    pay: {
      free: "This package is free.",
      studentPays: (teacher: string, price: string) => `Pay ${teacher} ${price} for the package. They'll tell you how.`,
      teacherPaid: (student: string, price: string) => `${student} pays you ${price} for the package. Tell them how.`,
      paidHere: (price: string) => `Paid through attunr: ${price} for the package.`,
    },
    /** In the cancelled email to the student and the teacher. */
    back: "The lesson goes back to the package, so it can be booked again.",
  },
  /** A new account: the link logs them in once. */
  signIn: {
    lead: "Open this link to see your bookings. It logs you in to the free attunr account made for you with this booking:",
    button: "See my bookings",
    life: (days: number) => `The link works for ${days} days, and only once. After that you log in with this email address.`,
  },
  /** An account that was there before: a plain link to log in. */
  logIn: {
    lead: "Log in with this email address to see your bookings:",
    button: "Log in",
  },
  cancel: "To cancel, open your bookings and press Cancel by the lesson. You can cancel any time before it starts.",
  copyLink: (button: string) => `If ${button} doesn't open, copy this link into your browser:`,
  /** The cancelled emails: to the student, the teacher and the admin. The refund lines are only for a lesson paid through attunr. */
  cancelled: {
    subject: {
      student: (teacher: string) => `Your lesson with ${teacher} is cancelled`,
      teacher: (student: string, offer: string) => `Lesson cancelled: ${student}, ${offer}`,
      admin: (student: string, teacher: string) => `Lesson cancelled: ${student} with ${teacher}`,
    },
    hi: (name: string) => `Hi ${name},`,
    lead: {
      /** To the student. */
      student: { student: (teacher: string) => `You cancelled your lesson with ${teacher}.`, teacher: (teacher: string) => `${teacher} cancelled your lesson.` },
      /** To the teacher. */
      teacher: { student: (student: string, email: string) => `${student} (${email}) cancelled their lesson with you.`, teacher: (student: string) => `You cancelled the lesson with ${student}.` },
      /** To the admin. */
      admin: { student: (student: string, teacher: string) => `${student} cancelled their lesson with ${teacher}.`, teacher: (student: string, teacher: string) => `${teacher} cancelled the lesson with ${student}.` },
    },
    line: (who: string, line: string) => `${who} wrote: ${line}`,
    free: "The time is free to book again.",
    refund: {
      student: (price: string) => `You paid ${price} through attunr, so you'll get a full refund. attunr makes refunds by hand, so it doesn't happen straight away.`,
      teacher: (student: string, price: string) => `${student} paid ${price} through attunr for this lesson. attunr will refund them in full.`,
      admin: (student: string, price: string) => `Refund owed: ${student} paid ${price} through attunr for this lesson. Refund them in full.`,
    },
    student: { see: "See your bookings:", button: "My bookings", footer: "You got this email because you have a lesson booked on attunr." },
    teacher: { see: "See your bookings on your Booking page:", button: "Open Booking", footer: "You got this email because your attunr booking page is on." },
    admin: { footer: "You got this email because you're the booking admin address." },
  },
  /** To the admin when a lesson is paid through attunr. */
  paidAdmin: {
    subject: (student: string, teacher: string) => `Lesson paid: ${student} with ${teacher}`,
    lead: (student: string, studentEmail: string, price: string, teacher: string, teacherEmail: string) => `${student} (${studentEmail}) paid ${price} through attunr for a lesson with ${teacher} (${teacherEmail}).`,
    payment: (id: string) => `Stripe payment: ${id}`,
    teacherOwed: "Pay the teacher their share by hand.",
    packageLead: (student: string, studentEmail: string, price: string, name: string, teacher: string, teacherEmail: string) => `${student} (${studentEmail}) paid ${price} through attunr for the package ${name} with ${teacher} (${teacherEmail}).`,
  },
  /** Money that came for a lesson that can't be booked: the hold ended and the time went to someone else, or it was cancelled first. */
  late: {
    subject: {
      student: (teacher: string) => `Your lesson with ${teacher} isn't booked`,
      admin: (student: string) => `Refund owed: ${student} paid for a lesson that isn't booked`,
    },
    lead: {
      student: (teacher: string) => `Your payment for the lesson with ${teacher} came through after the lesson was cancelled or its time went to someone else, so the lesson isn't booked.`,
      admin: (student: string, email: string, teacher: string) => `${student} (${email}) paid for a lesson with ${teacher} after it was cancelled or its time went to someone else. It isn't booked.`,
    },
    again: "To book another time, open the teacher's booking page again.",
    /** A package paid for after its first lesson was cancelled or its time taken: the package isn't bought. */
    packageLead: {
      student: (name: string, teacher: string) => `Your payment for the package ${name} with ${teacher} came through after its first lesson was cancelled or its time went to someone else, so the package isn't bought and the lesson isn't booked.`,
      admin: (student: string, email: string, name: string, teacher: string) => `${student} (${email}) paid for the package ${name} with ${teacher} after its first lesson was cancelled or its time went to someone else. The package is closed: no lessons can be booked from it.`,
    },
  },
  /** To the admin: a Stripe payment that doesn't match its booking. Nothing was booked. */
  problem: {
    subject: (sessionId: string) => `Payment to check: ${sessionId}`,
    lead: "A Stripe payment for a lesson doesn't match its booking, so attunr didn't book the lesson. Check it in Stripe, and refund it if it was paid.",
    session: (id: string) => `Stripe Checkout session: ${id}`,
    payment: (id: string) => `Stripe payment: ${id}`,
    booking: (id: string) => `Booking: ${id}`,
    reason: (why: string) => `What doesn't match: ${why}`,
  },
} as const;

/**
 * The `error` line of each `{ error, code }` body of the cancel route, shown as it is to a teacher or student.
 */
export const CANCEL_WORDS = {
  "not-found": "That booking isn't there any more. Reload the page to see your bookings.",
  cancelled: "That lesson is already cancelled.",
  started: "That lesson has already started, so it can't be cancelled here.",
  "bad-request": SETUP_WORDS["bad-request"],
  forbidden: SETUP_WORDS.forbidden,
  failed: SETUP_WORDS.failed,
} as const;

/**
 * Every line of the Bookings tab on `/booking` and of the Cancel question (also asked on `/bookings`). The teacher
 * reads their bookings in their own zone; a thing a student books is a lesson here.
 */
export const BOOKINGS_WORDS = {
  loading: "Loading your bookings…",
  tryAgain: "Try again",
  zone: (zone: string) => `Dates and times are in ${zone}, the time zone of your hours.`,
  upcomingHeading: "Upcoming",
  noUpcoming: "No upcoming lessons.",
  calendarHeading: "Calendar",
  prevMonth: "Previous month",
  nextMonth: "Next month",
  month: (name: string, year: number) => `${name} ${year}`,
  monthNames: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  weekdaysLabel: "Days of the week",
  day: (date: string, n: number, today: boolean) => `${date}${today ? ", today" : ""}, ${n === 0 ? "no bookings" : n === 1 ? "1 booking" : `${n} bookings`}`,
  dayHeading: (date: string) => `Bookings on ${date}`,
  noneOnDay: "No bookings on this day.",
  withStudent: (name: string, email: string) => `${name} (${email})`,
  lesson: (offer: string, minutes: number) => `${offer}, ${minutes} minutes`,
  packageLesson: (name: string, lesson: number, of: number) => `${name}, lesson ${lesson} of ${of}`,
  fromPackage: (name: string) => `From the package ${name}`,
  packagesHeading: (n: number) => `Packages (${n})`,
  /** The package's price, shown once on the package and never on its lessons. */
  packagePrice: (price: string) => `${price} for the package`,
  heldPackage: (name: string, left: number, of: number) => `${name}: ${left} of ${of} lessons left`,
  paidHere: "Paid here",
  payTeacher: "Pay the teacher",
  free: "Free",
  waiting: "Waiting for payment",
  note: (note: string) => `Their note: ${note}`,
  cancel: "Cancel",
  pastHeading: (n: number) => `Past (${n})`,
  cancelledHeading: (n: number) => `Cancelled (${n})`,
  cancelledBy: { teacher: "Cancelled by you", student: (student: string) => `Cancelled by ${student}`, system: "Cancelled" },
  refundOwed: "Refund owed",
  refunded: "Refunded",

  // the question, for a teacher and for a student
  askTitle: "Cancel this lesson?",
  askLesson: (offer: string, other: string, when: string) => `${offer} with ${other}, ${when}.`,
  askMail: (other: string) => `attunr emails you and ${other}, and the time is free to book again.`,
  askRefund: { student: "You paid for this lesson through attunr, so you'll get a full refund.", teacher: (student: string) => `${student} paid for this lesson through attunr, so a full refund is owed.` },
  askBack: "The lesson goes back to the package, so it can be booked again.",
  lineLabel: (other: string) => `A line for ${other} (optional)`,
  lineHelp: "They read it in the email.",
  count: (n: number, max: number) => `${n} / ${max}`,
  confirm: "Cancel lesson",
  cancelling: "Cancelling…",
  keep: "Keep lesson",
  done: "Lesson cancelled.",
  doneMailFailed: "Lesson cancelled, but attunr couldn't send every email. Tell the other person yourself.",
} as const;

/**
 * Every line of the admin list of paid lessons and packages (`/admin/admin/bookings`), and the `error` line of its two
 * routes. Refunds are made by hand in Stripe; Mark refunded only records it.
 */
export const ADMIN_WORDS = {
  label: "Paid lessons",
  desc: "Every lesson and package paid through attunr, with refunds owed first: who paid whom, what, when and the Stripe payment.",
  loading: "Loading paid lessons…",
  tryAgain: "Try again",
  empty: "No payments yet. When a student pays for a lesson through attunr, it shows here.",
  owedHeading: (n: number) => `Refund owed (${n})`,
  paidHeading: (n: number) => `Paid (${n})`,
  paid: (who: string, price: string, teacher: string) => `${who} paid ${price} to attunr for ${teacher}`,
  what: { booking: (name: string, minutes: number) => `${name}, ${minutes} minutes`, purchase: (name: string, lessons: number, minutes: number) => `${name}, ${lessons} lessons of ${minutes} minutes` },
  lessonAt: (when: string) => `Lesson: ${when}`,
  used: (used: number, of: number) => `${used} of ${of} lessons used`,
  paidAt: (when: string) => `Paid: ${when}`,
  payment: (id: string) => `Stripe payment: ${id}`,
  noPayment: "Stripe payment: not recorded",
  receipt: "Receipt",
  state: { booked: "Booked", held: "Held", cancelled: "Cancelled", active: "Active", closed: "Closed" } as Record<string, string>,
  owed: (since: string) => `Refund owed since ${since}`,
  refunded: (at: string) => `Refunded ${at}`,
  mark: "Mark refunded",
  askTitle: "Mark this payment refunded?",
  askBody: (who: string, price: string) => `Do this after you've refunded ${who} ${price} in Stripe. attunr only records it: no money moves.`,
  askPackage: "A refunded package is closed, so its lessons left can't be booked.",
  confirm: "Mark refunded",
  marking: "Marking…",
  keep: "Not yet",
  done: "Marked refunded.",
  errors: {
    "not-found": "That payment isn't there any more. Reload the page.",
    "bad-request": SETUP_WORDS["bad-request"],
    failed: SETUP_WORDS.failed,
  },
} as const;
