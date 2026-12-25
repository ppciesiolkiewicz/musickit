"use client";

/** The studio's recorded clips, kept in this browser (IndexedDB `musickit-studio-clips`). Writes say whether they worked. */
import type { Trim } from "./trim";

export interface Clip {
  id: string;
  title: string;
  blob: Blob;
  type: string;
  seconds: number;
  /** what is kept on download; the recording itself is never changed */
  trim: Trim;
  savedAt: number;
}

const DB = "musickit-studio-clips";
const STORE = "clips";

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await new Promise<IDBDatabase>((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: "id" });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  try {
    // resolved when the transaction commits, so a full disk is reported
    return await new Promise<T>((res, rej) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => res(req.result);
      tx.onabort = tx.onerror = () => rej(tx.error);
    });
  } finally {
    db.close();
  }
}

/** Every clip, newest first; null when the browser won't open its storage. */
export async function listClips(): Promise<Clip[] | null> {
  try {
    return (await run<Clip[]>("readonly", (s) => s.getAll())).sort((a, b) => b.savedAt - a.savedAt);
  } catch {
    return null;
  }
}

export async function putClip(clip: Clip): Promise<boolean> {
  try {
    await run("readwrite", (s) => s.put(clip));
    return true;
  } catch {
    return false;
  }
}

export async function dropClip(id: string): Promise<boolean> {
  try {
    await run("readwrite", (s) => s.delete(id));
    return true;
  } catch {
    return false;
  }
}
