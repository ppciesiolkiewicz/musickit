import { Fragment } from "react";

/**
 * A message's text, line breaks kept. In our replies (`bold`), **text** between double stars is bold, as in the reply
 * email (`rich` in src/features/account/emailHtml.ts). What a player wrote is shown as typed.
 */
export default function MessageText({ body, bold }: { body: string; bold: boolean }) {
  if (!bold) return <p className="whitespace-pre-wrap">{body}</p>;
  const parts = body.split(/\*\*(\S(?:[^*]*?\S)?)\*\*/g);
  return (
    <p className="whitespace-pre-wrap">
      {parts.map((p, i) => (i % 2 ? <strong key={i} className="font-semibold text-white">{p}</strong> : <Fragment key={i}>{p}</Fragment>))}
    </p>
  );
}
