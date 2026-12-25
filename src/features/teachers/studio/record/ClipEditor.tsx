"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "@/components/Icon";
import { Button, Modal, Notice } from "@/components/ui";
import { clockTime } from "@/features/recorder/recorder";
import { videoFileName } from "@/features/videos/recording";
import type { Clip } from "./clips";
import { trimToMp4 } from "./convert";
import { isTrimmed, type Trim } from "./trim";
import TrimBar from "./TrimBar";

const save = (blob: Blob, name: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
};

/** One clip: play it, name it, trim its ends, download or delete it. */
export default function ClipEditor({ clip, onChange, onDelete, onClose }: {
  clip: Clip; onChange: (clip: Clip) => void; onDelete: () => void; onClose: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [title, setTitle] = useState(clip.title);
  const [trim, setTrim] = useState<Trim>(clip.trim);
  const [at, setAt] = useState(clip.trim.start);
  const [share, setShare] = useState<number | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const busy = share !== null;

  useEffect(() => {
    const made = URL.createObjectURL(clip.blob);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the address is made and let go with the effect
    setUrl(made);
    return () => URL.revokeObjectURL(made);
  }, [clip.blob]);

  // the name and the trim are saved when the dialog closes
  const close = () => {
    onChange({ ...clip, title: title.trim() || clip.title, trim });
    onClose();
  };

  const seek = (s: number) => {
    setAt(s);
    if (video.current) {
      video.current.pause();
      video.current.currentTime = s;
    }
  };

  const playKept = () => {
    const v = video.current;
    if (!v) return;
    if (!v.paused) return v.pause();
    if (v.currentTime < trim.start || v.currentTime >= trim.end - 0.05) v.currentTime = trim.start;
    v.play().catch(() => setProblem("This clip didn't play. Download it to check it."));
  };

  const download = async () => {
    setProblem(null);
    setShare(0);
    video.current?.pause();
    const name = title.trim() || clip.title;
    try {
      save(await trimToMp4(clip.blob, trim, setShare), videoFileName(name, "video/mp4"));
    } catch {
      setProblem("The MP4 couldn't be made. Press Download original to get the recording as it is.");
    }
    setShare(null);
  };

  return (
    <Modal title="Edit clip" large dismissible={!busy} onClose={close}>
      <div className="flex flex-col gap-2">
        <label className="flex flex-col gap-1 text-xs text-slate-400">
          Name
          <input value={title} onChange={(e) => setTitle(e.target.value)} className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-sm text-slate-200" />
        </label>
        {url && (
          <video
            ref={video}
            src={url}
            playsInline
            onClick={playKept}
            onLoadedMetadata={(e) => (e.currentTarget.currentTime = trim.start)}
            onTimeUpdate={(e) => {
              const v = e.currentTarget;
              setAt(v.currentTime);
              if (!v.paused && v.currentTime >= trim.end) v.pause();
            }}
            className="max-h-[55vh] w-full rounded-lg bg-black"
          />
        )}
        <TrimBar trim={trim} duration={clip.seconds} at={at} onTrim={setTrim} onSeek={seek} />
        <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums text-slate-400">
          <Button onClick={playKept}>Play / pause</Button>
          <span>
            {clockTime(trim.start)} to {clockTime(trim.end)} of {clockTime(clip.seconds)}
          </span>
          {isTrimmed(trim, clip.seconds) && <Button onClick={() => setTrim({ start: 0, end: clip.seconds })}>Undo trim</Button>}
        </div>
        {problem && <Notice icon={<Icon name="info" size={14} />} tone="warn">{problem}</Notice>}
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-800 pt-3">
          <Button onClick={() => void download()} disabled={busy}>{busy ? `Making MP4… ${Math.round((share ?? 0) * 100)}%` : "Download MP4"}</Button>
          <Button onClick={() => save(clip.blob, videoFileName(title.trim() || clip.title, clip.type))} disabled={busy}>Download original</Button>
          <span className="ml-auto flex items-center gap-2 text-xs text-slate-300">
            {asking ? (
              <>
                Delete this clip? This can&apos;t be undone.
                <Button onClick={onDelete}>Delete clip</Button>
                <Button onClick={() => setAsking(false)}>Keep clip</Button>
              </>
            ) : (
              <Button onClick={() => setAsking(true)} disabled={busy}>Delete clip</Button>
            )}
          </span>
        </div>
      </div>
    </Modal>
  );
}
