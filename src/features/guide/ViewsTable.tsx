import { LEVEL_LABEL } from "./levels";
import { areaOf, unnamed, viewRows, type ViewRow, type ViewTag } from "./viewTags";
import { scanSrcViewTags } from "./viewTagsScan";

/** A row's name: the file's, or its folder's for an `index.tsx` or `settings.tsx`. */
function nameOf(file: string): string {
  const parts = file.replace(/\.tsx?$/, "").split("/");
  const base = parts[parts.length - 1];
  return base === "index" ? parts[parts.length - 2] : base === "settings" ? `${parts[parts.length - 2]} settings` : base;
}

function Tags({ tags, simple = false }: { tags: ViewTag[]; simple?: boolean }) {
  if (!tags.length) return <span className="text-slate-600">–</span>;
  return (
    <ul className="flex flex-col gap-1">
      {tags.map((t) => (
        <li key={`${t.line}-${t.what}`} className="leading-snug">
          <span className="text-slate-100">{t.what ?? <em className="text-rose-300">no name</em>}</span>
          <span className="ml-1.5 font-mono text-[11px] text-slate-500">:{t.line}</span>
          {simple && <span className="ml-1.5 text-xs text-slate-500">({LEVEL_LABEL[t.min ?? "standard"]}, while <code className="text-amber-200/80">{t.force}</code>)</span>}
        </li>
      ))}
    </ul>
  );
}

function Rows({ rows }: { rows: ViewRow[] }) {
  return rows.map((r) => (
    <tr key={r.file} className="border-t border-slate-800 align-top">
      <td className="px-3 py-2">
        <div className="font-medium text-slate-200">{nameOf(r.file)}</div>
        <div className="font-mono text-[11px] text-slate-500">{r.file}</div>
        <div className="mt-2"><Tags tags={r.simple} simple /></div>
      </td>
      <td className="border-l border-slate-800 px-3 py-2"><Tags tags={r.standard} /></td>
      <td className="border-l border-slate-800 px-3 py-2"><Tags tags={r.advanced} /></td>
    </tr>
  ));
}

/**
 * /admin/content/views: what each view adds, per file, from the view tags in the code, read from the source on each
 * request (`scanSrcViewTags`, so it needs the `src` folder on disk: the dev server). Simple is everything untagged, so its column can only list what stays in view there while it is
 * set (`force`).
 */
export default function ViewsTable() {
  const tags = scanSrcViewTags();
  const rows = viewRows(tags);
  const areas = [...new Set(rows.map((r) => areaOf(r.file)))];
  const missing = unnamed(tags);
  const count = (l: "standard" | "advanced") => tags.filter((t) => t.min === l).length;

  return (
    <div className="flex flex-col gap-4">
      <p className="max-w-3xl text-sm text-slate-400">
        What each view shows, by file, from the view tags in the code. Simple shows every control with no tag, so its
        column lists only the controls kept in view there while they are set, so they can be turned off. Standard adds
        the controls in its column ({count("standard")}), and Advanced adds those in its column too ({count("advanced")}).
        The number after a name is the line in the file.
      </p>
      {missing.length > 0 && (
        <p className="rounded-lg bg-rose-500/15 px-3 py-2 text-sm text-rose-200">
          {missing.length} tags have no name. Name them in the code.
        </p>
      )}
      <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/60">
        <table className="w-full min-w-[48rem] table-fixed text-left text-sm">
          <thead className="sticky top-0 bg-slate-900 text-xs uppercase tracking-wider text-slate-400">
            <tr>
              <th className="w-1/3 px-3 py-2 font-medium">{LEVEL_LABEL.simple}</th>
              <th className="w-1/3 border-l border-slate-800 px-3 py-2 font-medium">{LEVEL_LABEL.standard} adds</th>
              <th className="w-1/3 border-l border-slate-800 px-3 py-2 font-medium">{LEVEL_LABEL.advanced} adds</th>
            </tr>
          </thead>
          {areas.map((a) => (
            <tbody key={a}>
              <tr>
                <th colSpan={3} className="border-t border-slate-700 bg-slate-800/50 px-3 py-1.5 font-mono text-xs font-medium text-sky-200">{a}</th>
              </tr>
              <Rows rows={rows.filter((r) => areaOf(r.file) === a)} />
            </tbody>
          ))}
        </table>
      </div>
    </div>
  );
}
