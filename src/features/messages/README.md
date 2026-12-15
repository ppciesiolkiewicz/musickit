# Messages

Signed-in users write to us, and we answer. Most messages are feedback on the app's text: a step that reads badly, a
section that is wrong. So each message carries where it was sent from. Design:
`docs/superpowers/specs/2026-11-17-messages-design.md`.

## The three ways in

- **The chat bubble** (`ui/Bubble.tsx`, mounted in `src/app/layout.tsx`). Signed-in users only, at the bottom left, away
  from the Rec tab, the day timer and the dev Notes button; on a phone lifted over the day timer by `--corner-stack`. Hidden
  where it would cover a tool (`model/placement.ts`). It opens a panel on the user's newest thread, with a list of
  their threads and New message. A message goes into the thread open in the panel.
- **The Feedback page** (`/feedback`, `ui/FeedbackPage.tsx`, `FEEDBACK_HREF`), in two tabs. Send feedback: each send
  starts a new thread. Messages: the user's threads, each with our replies and a box to answer. `?thread=<id>` opens
  Messages on that thread (our reply email links there), `?tab=messages` on the newest. Linked from the profile menu
  and the beta line on `/account`; `/account#feedback` sends people here.
- **Bold in our replies** (`ui/MessageText.tsx`): the bubble, the Messages tab and the admin inbox show **text** in our
  replies as bold, like the reply email. What a player wrote is shown as typed.
- **The contact form** (`/api/contact`, `src/features/contact`). Anyone can use it. Each message is also saved here as a
  new thread: the sender's when they are signed in, else one with only the email they typed.

## Where each part lives

- `model/message.ts`: the checks (body, context and their limits), the preview line, unread, the 10-minute email gap.
- `model/placement.ts`: where the bubble hides; the course section a message is about (`refOf`).
- `ui/pageContext.ts`: reads the page when the bubble opens: path, title, the headings above the selected text (or
  the middle of the screen), the selected text.
- `server/repo.ts` (+ `repo.memory.ts`, `repo.drizzle.ts`, `store.ts`): the `message_threads` and `messages` tables.
- `server/messages.ts`: what the routes do (post, read, reply, close, contact messages). Tested over the memory repo.
- `server/mail.ts`: the two emails. `messageEmail`, the one we get about a new message, links to
  `/admin/admin/messages?thread=<id>`. `replyEmail`, the one the user gets when we reply, is sent from noreply@attunr.app
  (`REPLY_FROM_EMAIL`) with a bcc to our inbox (`CONTACT_TO_EMAIL`) and no Reply-To, and links to `/feedback?thread=<id>`:
  the user answers there, never by email. It is signed by Pio (`SIGNED`) and has an HTML part in the shared email look
  (`emailPage` in `src/features/account/emailHtml.ts`), with an Open the conversation button. Its subject ends "(ref: <first 5 of the thread id>)" and it carries a
  `References: <thread-<id>@attunr.app>` header, so the player's mail program keeps each conversation together. In the HTML each line of the reply is its own paragraph,
  lines that all start with "- " (or "1.") or follow a line ending in a colon are a bulleted list (`replyBlocks`), **text** between double stars is bold, and a greeting line of its own ("Hi Jo,") is dropped, since the
  email starts with one (`withoutGreeting`).
- Routes: `src/app/api/me/messages` (the user), `src/app/api/admin/messages` (us, the `admin` permission; open to anyone in development).
- Our inbox: `/admin/admin/messages` (`src/features/admin/messages/MessagesInbox.tsx`, see `src/features/admin`).

## Not yet

- Teacher and student threads (`kind` is `support` only).
- The plan day or exercise id in `ref`: those pages don't name it in the URL, so their messages carry the headings.
