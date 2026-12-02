"use client";

import { useState } from "react";
import { Button, Modal, toast } from "@/components/ui";
import { postCancel } from "../client";
import { PAGE_LIMITS } from "../model/page";
import type { BookingView } from "../model/types";
import { BOOKINGS_WORDS as W } from "../model/words";
import { errorLine, help, input, primary } from "./parts";
import { longWhen } from "./SlotPicker";

/** What the Cancel question needs of a booking: the other person's name and whether a refund is owed. */
export function askText(b: BookingView, as: "teacher" | "student", zone: string) {
  const other = as === "teacher" ? b.studentName : b.teacherName;
  return {
    other,
    lesson: W.askLesson(b.offerName, other, longWhen(b.start, zone)),
    mail: W.askMail(other),
    // a lesson of a package owes no refund of its own: it goes back to an active package; a held (unpaid) or closed
    // (refunded, or owed a refund) package gets nothing back, so nothing is said
    refund: b.package ? (b.package.active ? W.askBack : null) : b.paid ? (as === "teacher" ? W.askRefund.teacher(b.studentName) : W.askRefund.student) : null,
  };
}

/**
 * The question before a cancel, in the app's `Modal`: the lesson, what happens, and an optional line the other person
 * reads in their email. `zone` is the zone the times are shown in; a student's is also sent for the time in their email.
 */
export default function CancelModal({ booking, as, zone, onClose, onDone }: { booking: BookingView; as: "teacher" | "student"; zone: string; onClose: () => void; onDone: (b: BookingView) => void }) {
  const [line, setLine] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const t = askText(booking, as, zone);
  const cancel = async () => {
    setBusy(true);
    setError(null);
    const r = await postCancel(booking.id, line, as === "student" ? zone : "");
    if (!r.ok) {
      setBusy(false);
      return setError(r.error);
    }
    toast(r.mail === "failed" ? W.doneMailFailed : W.done);
    onDone(r.booking);
  };
  return (
    <Modal title={W.askTitle} narrow onClose={onClose}>
      <div className="flex flex-col gap-3 text-sm text-slate-300">
        <p className="wrap-break-word">{t.lesson}</p>
        <p>{t.mail}</p>
        {t.refund && <p>{t.refund}</p>}
        <label className="flex flex-col gap-1">
          <span className="text-slate-200">{W.lineLabel(t.other)}</span>
          <textarea value={line} maxLength={PAGE_LIMITS.cancelLine} rows={3} onChange={(e) => setLine(e.target.value)} className={`${input} resize-y`} />
          <span className="flex justify-between gap-2"><span className={help}>{W.lineHelp}</span><span className={help}>{W.count(line.length, PAGE_LIMITS.cancelLine)}</span></span>
        </label>
        {error && <p role="alert" className={errorLine}>{error}</p>}
        <div className="flex flex-wrap gap-2">
          <Button className={primary} disabled={busy} onClick={() => void cancel()}>{busy ? W.cancelling : W.confirm}</Button>
          <Button disabled={busy} onClick={onClose}>{W.keep}</Button>
        </div>
      </div>
    </Modal>
  );
}
