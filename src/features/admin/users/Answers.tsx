import type { PlanAnswers } from "@/features/plan/intake/answers";
import { topicsFor } from "@/features/plan/intake/topics";
import { AREAS } from "@/features/plan/model/concepts";
import { KEY_LINES } from "@/features/plan/model/keys";
import { VOICES } from "@/features/theory/singing";
import { noteName } from "@/features/theory/voiceRange";

/** An area's name as the questionnaire shows it. */
export const areaLabel = (id: string) => AREAS.find((a) => a.id === id)?.label ?? id;

/** Every answer of the latest questionnaire, by area, in the questionnaire's own words. */
export default function Answers({ a }: { a: PlanAnswers }) {
  const voice = a.voice?.type ? VOICES[a.voice.type].label : null;
  const range = a.voice?.range ? `${noteName(a.voice.range.low)} to ${noteName(a.voice.range.high)}` : null;
  const extra: [string, string][] = [];
  if (voice || range) extra.push(["Voice", [voice, range].filter(Boolean).join(", ")]);
  if (a.keys !== undefined) extra.push(["Keys", KEY_LINES[a.keys].name]);
  if (a.styles.trim()) extra.push(["Styles", a.styles.trim()]);
  if (a.notes.trim()) extra.push(["Notes", a.notes.trim()]);
  return (
    <div className="mt-2 grid gap-3 text-xs text-slate-300 sm:grid-cols-2">
      {a.areas.map((area) => {
        const picked = topicsFor(area).filter((t) => a.topics[t.id] !== undefined);
        return (
          <div key={area}>
            <p className="mb-1 font-medium text-slate-200">{areaLabel(area)}</p>
            {picked.length ? (
              <ul className="space-y-0.5">
                {picked.map((t) => (
                  <li key={t.id}><span className="text-slate-400">{t.label}:</span> {t.lines[a.topics[t.id]]}</li>
                ))}
              </ul>
            ) : (
              <p className="text-slate-500">No topics answered.</p>
            )}
          </div>
        );
      })}
      {extra.length > 0 && (
        <ul className="space-y-0.5 sm:col-span-2">
          {extra.map(([k, v]) => (
            <li key={k} className="whitespace-pre-wrap break-words"><span className="text-slate-400">{k}:</span> {v}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
