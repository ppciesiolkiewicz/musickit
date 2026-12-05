import type { SingerVoice } from "@/features/theory/voiceRange";
import type { BlockKey } from "@/features/plan/model/blockId";
import type { DayTime } from "@/features/plan/model/planTime";
import type { ProgressEntry } from "@/features/progress/log";
import { planComments } from "../planComments";
import { dropMovedVideos } from "./curatedVideos";
import type { BlockSlot, BlockSource, CuratedChoice, DroppedVideo, Provenance, ShareRow, UserDataRepo, VideoRow } from "./repo";

/** A `blocks` row, as the memory repo keeps it. */
interface StoredBlock {
  kind: "curated" | "hashed";
  key: BlockKey;
  parentId: string | null;
  provenance: Provenance;
  /** only once a slot has been written */
  slot?: BlockSlot;
  /** `blocks.revision`: 1 when first stored, one more each time the seed changes the block or its choices */
  revision: number;
  /** `blocks.videos`: only the seed's drop writes it; kept as it is otherwise */
  videos?: unknown;
  /** `riff_edit`, `riff_edited_at`, `riff_edited_by`: only `saveRiff` writes them */
  riff?: { edit: unknown; at: Date; by: string };
}

const NO_PROVENANCE: Provenance = { model: null, promptVersion: null, docsAgents: null, docsTeaching: null };
/** Two block rows that store the same, their `revision` aside. */
const sameRow = (a: StoredBlock, b: StoredBlock) => JSON.stringify({ ...a, revision: 0, videos: 0, riff: 0 }) === JSON.stringify({ ...b, revision: 0, videos: 0, riff: 0 });
const isBare = (p: Provenance) => p.model === null && p.promptVersion === null && p.docsAgents === null && p.docsTeaching === null;

/** A `choices` row, as the memory repo keeps it. */
interface StoredChoice extends CuratedChoice {
  blockId: string;
  updatedAt: Date;
}

/** A `block_owners` row, as the memory repo keeps it. */
interface OwnerRow {
  userId: string | null;
  blockId: string;
  source: BlockSource;
}

/**
 * The repo in memory, for tests. Same rules as Postgres: one document per player and kind, one entry per player and exercise,
 * and the cascades (deleting a video or a share drops its `share_videos` and `plan_claims` rows).
 */
/** The repo over memory, for tests. `cascadeUser` stands in for deleting the user row, which the database cascades. */
export function memoryUserDataRepo(): UserDataRepo & {
  cascadeUser(userId: string): void;
  /** Test only: the `blocks` rows. */
  peekBlocks(): Map<string, StoredBlock>;
  /** Test only: the `choices` rows. */
  peekChoices(): Map<string, StoredChoice>;
  /** Test only: sets a stored block's `videos`, as the page that saves a block's video will. */
  pokeVideos(blockId: string, videos: unknown): void;
  /** Test only: the `block_owners` rows. */
  peekOwners(): OwnerRow[];
} {
  const docs = new Map<string, unknown>();
  const docVersions = new Map<string, number>();
  const progress = new Map<string, ProgressEntry>();
  /** `plan_day_times` rows, keyed `${userId}/${planId}/${day}`. */
  const planTimes = new Map<string, DayTime>();
  const voices = new Map<string, SingerVoice>();
  const videos = new Map<string, VideoRow>();
  const shares = new Map<string, ShareRow>();
  /** `share_videos` rows, as `${shareId} ${videoId}`. */
  const shareVideos = new Set<string>();
  /** `plan_claims` rows, as `${shareId} ${userId}`. */
  const claims = new Set<string>();
  /** `blocks` rows, by id; a hashed block's content and tags never change once set, provenance is filled once. A curated block is overwritten by the seed. */
  const blocks = new Map<string, StoredBlock>();
  /** `choices` rows, by id. */
  const choices = new Map<string, StoredChoice>();
  /** `block_owners` rows, keyed `${userId ?? ""} ${blockId}`, so the app's (null) rows of a block are one, like `nulls not distinct`. */
  const owners = new Map<string, OwnerRow>();
  const pair = (a: string, b: string) => `${a} ${b}`;
  const dropShare = (id: string) => {
    shares.delete(id);
    for (const k of [...shareVideos]) if (k.startsWith(`${id} `)) shareVideos.delete(k);
    for (const k of [...claims]) if (k.startsWith(`${id} `)) claims.delete(k);
  };
  const dropVideo = (id: string) => {
    videos.delete(id);
    for (const k of [...shareVideos]) if (k.endsWith(` ${id}`)) shareVideos.delete(k);
  };
  const copy = (v: VideoRow | undefined): VideoRow | null => (v ? structuredClone(v) : null);
  return {
    async getDoc(userId, kind) {
      const v = docs.get(`${userId}/${kind}`);
      return v === undefined ? null : structuredClone(v);
    },
    async listPlanSummaries() {
      const len = (v: unknown) => (Array.isArray(v) ? v.length : 0);
      const out = [];
      for (const [key, v] of docs) {
        const [userId, kind] = key.split("/");
        if (kind !== "plan" || typeof v !== "object" || v === null) continue;
        const r = v as Record<string, unknown>;
        const current = typeof r.current === "object" && r.current !== null ? 1 : 0;
        out.push({ userId, own: current + len(r.history), given: len(r.given), answered: len(r.answersHistory), answers: structuredClone(r.answers ?? null), comments: planComments(v).length });
      }
      return out;
    },
    async getDocVersioned(userId, kind) {
      const v = docs.get(`${userId}/${kind}`);
      return v === undefined ? null : { data: structuredClone(v), version: docVersions.get(`${userId}/${kind}`) ?? 0 };
    },
    async putDoc(userId, kind, data, _now, expect) {
      const key = `${userId}/${kind}`;
      const stored = docVersions.get(key) ?? 0;
      if (expect !== undefined && expect !== stored) return { ok: false, version: stored };
      docs.set(key, structuredClone(data));
      docVersions.set(key, stored + 1);
      return { ok: true, version: stored + 1 };
    },
    async listProgress(userId) {
      return [...progress.entries()].filter(([k]) => k.startsWith(`${userId}/`)).map(([, e]) => structuredClone(e));
    },
    async putProgress(userId, entry) {
      const k = `${userId}/${entry.exerciseId}`;
      // like the coalesce in Postgres: an entry without a block id keeps the stored one (a slot's block never changes)
      const blockId = entry.blockId ?? progress.get(k)?.blockId;
      const choiceId = entry.choiceId ?? progress.get(k)?.choiceId;
      progress.set(k, structuredClone({ ...entry, ...(blockId ? { blockId } : {}), ...(choiceId ? { choiceId } : {}) }));
    },
    async removeProgress(userId, exerciseId) {
      progress.delete(`${userId}/${exerciseId}`);
    },
    async listPlanTimes(userId, planId) {
      return [...planTimes.entries()].filter(([k]) => k.startsWith(`${userId}/${planId}/`)).map(([, t]) => structuredClone(t));
    },
    async listAllPlanTimes(userId) {
      return [...planTimes.entries()].filter(([k]) => k.startsWith(`${userId}/`)).map(([, t]) => structuredClone(t)).slice(0, 1000);
    },
    async putPlanTime(userId, t) {
      const k = `${userId}/${t.planId}/${t.day}`;
      const old = planTimes.get(k);
      // like the coalesce in Postgres: a record without blocks or dates keeps the stored ones
      const blocks = t.blocks ?? old?.blocks;
      const on = t.on ?? old?.on;
      planTimes.set(k, structuredClone({ ...t, ...(blocks ? { blocks } : {}), ...(on ? { on } : {}) }));
    },
    async getVoice(userId) {
      return structuredClone(voices.get(userId) ?? null);
    },
    async putVoice(userId, voice) {
      if (voice) voices.set(userId, structuredClone(voice));
      else voices.delete(userId);
    },
    async ownedBlockIds(userId, ids) {
      return new Set(ids.filter((id) => owners.has(pair(userId, id))));
    },
    async ownCurated(userId, ids) {
      for (const id of ids) {
        const k = pair(userId, id);
        if (blocks.has(id) && !owners.has(k)) owners.set(k, { userId, blockId: id, source: "seed" });
      }
    },
    async addBlocks(userId, list) {
      for (const b of list) if (!blocks.has(b.id)) blocks.set(b.id, { kind: "hashed", key: structuredClone(b.key), parentId: b.parentId, provenance: { ...NO_PROVENANCE }, revision: 1 });
      for (const b of list) {
        const k = pair(userId ?? "", b.id);
        if (!owners.has(k)) owners.set(k, { userId, blockId: b.id, source: b.source });
      }
      // provenance is filled once, only where all four columns are null
      for (const b of list) {
        const row = blocks.get(b.id)!;
        if (b.provenance && isBare(row.provenance)) row.provenance = { ...b.provenance };
      }
      // the slot is filled once, only where minutes is still null
      for (const b of list) {
        const row = blocks.get(b.id)!;
        if (b.slot && !row.slot) row.slot = structuredClone(b.slot);
      }
      for (const b of list) {
        const row = blocks.get(b.id)!;
        const parent = row.parentId ? blocks.get(row.parentId) : undefined;
        if (parent && isBare(row.provenance)) row.provenance = { ...parent.provenance };
      }
    },
    async upsertCurated(list, now) {
      // an empty seed would delete the whole library
      if (!list.length) throw new Error("upsertCurated: no blocks given, nothing written");
      const listed = new Set<string>();
      // the stored blocks this call changed: each one's revision goes up once, at the end
      const changed = new Set<string>();
      const droppedVideos: DroppedVideo[] = [];
      for (const b of list) {
        const key: BlockKey = { content: structuredClone(b.content), ...(b.area ? { area: b.area } : {}), ...(b.topic ? { topic: b.topic } : {}), concepts: [...b.concepts], tags: [...b.tags] };
        // the block's default minutes are its first choice's, as in Postgres
        const slot: BlockSlot | undefined = b.choices.length ? { minutes: b.choices[0].minutes, ...structuredClone(b.slot) } : undefined;
        const was = blocks.get(b.id);
        let videos = was?.videos;
        const out = was ? dropMovedVideos(was.videos, was.key.content, b.content) : null;
        if (out) {
          videos = out.videos;
          for (const d of out.dropped) droppedVideos.push({ blockId: b.id, ...d });
        }
        const row: StoredBlock = { kind: "curated", key, parentId: null, provenance: { ...b.provenance }, ...(slot ? { slot } : {}), revision: was?.revision ?? 1, ...(videos !== undefined ? { videos } : {}), ...(was?.riff ? { riff: was.riff } : {}) };
        // like the `is distinct from` guard in Postgres: an unchanged block is not written
        if (was && !sameRow(was, row)) changed.add(b.id);
        blocks.set(b.id, row);
        const k = pair("", b.id);
        if (!owners.has(k)) owners.set(k, { userId: null, blockId: b.id, source: "seed" });
        for (const c of b.choices) {
          listed.add(c.id);
          const next: StoredChoice = { ...structuredClone(c), blockId: b.id, updatedAt: now };
          const old = choices.get(c.id);
          // an unchanged choice keeps its updated_at
          const same = (x: StoredChoice) => JSON.stringify({ ...x, updatedAt: null });
          if (!old || same(old) !== same(next)) {
            choices.set(c.id, next);
            if (was) changed.add(b.id);
          }
        }
      }
      // a curated block or choice no longer in the seed is deleted, and so is every saved plan that names one
      const ids = new Set(list.map((b) => b.id));
      const goneBlocks = [...blocks].filter(([id, b]) => b.kind === "curated" && !ids.has(id)).map(([id]) => id);
      const named: string[] = [...goneBlocks];
      for (const [id, c] of choices) {
        if (listed.has(id) || blocks.get(c.blockId)?.kind !== "curated") continue;
        choices.delete(id);
        named.push(id);
        if (ids.has(c.blockId)) changed.add(c.blockId);
      }
      for (const id of goneBlocks) blocks.delete(id);
      for (const [k, o] of owners) if (!blocks.has(o.blockId)) owners.delete(k);
      let plans = 0;
      for (const [k, data] of docs) {
        if (!k.endsWith("/plan")) continue;
        const text = JSON.stringify(data);
        if (!named.some((id) => text.includes(JSON.stringify(id)))) continue;
        docs.delete(k);
        docVersions.delete(k);
        plans++;
      }
      for (const id of changed) blocks.get(id)!.revision += 1;
      return { blocks: list.length, choices: listed.size, deleted: { blocks: goneBlocks.length, choices: named.length - goneBlocks.length, plans }, revised: changed.size, droppedVideos };
    },
    async riffEdits() {
      return [...blocks].flatMap(([blockId, b]) => (b.kind === "curated" && b.riff ? [{ blockId, edit: structuredClone(b.riff.edit), at: b.riff.at, by: b.riff.by, byName: null }] : []));
    },
    async saveRiff(save, edit, by, now) {
      const b = blocks.get(save.id);
      if (!b || b.kind !== "curated") return false;
      b.key = { ...b.key, content: structuredClone(save.content) };
      b.riff = { edit: structuredClone(edit), at: now, by };
      for (const m of save.moves) {
        const c = choices.get(m.id);
        if (c && c.blockId === save.id) choices.set(m.id, { ...c, moves: structuredClone(m.moves), updatedAt: now });
      }
      return true;
    },
    async createVideo(row) {
      if (videos.has(row.id) || [...videos.values()].some((v) => v.blobPath === row.blobPath)) return false;
      videos.set(row.id, structuredClone(row));
      return true;
    },
    async listVideos(userId) {
      return [...videos.values()].filter((v) => v.userId === userId).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).map((v) => structuredClone(v));
    },
    async getVideo(id) {
      return copy(videos.get(id));
    },
    async renameVideo(userId, id, title) {
      const v = videos.get(id);
      if (!v || v.userId !== userId) return null;
      v.title = title;
      return copy(v);
    },
    async deleteVideo(userId, id) {
      const v = videos.get(id);
      if (!v || v.userId !== userId) return null;
      dropVideo(id);
      return copy(v);
    },
    async canWatch(viewerId, videoId) {
      const v = videos.get(videoId);
      if (!v) return null;
      if (viewerId !== null && v.userId === viewerId) return copy(v);
      const through = [...shares.values()].some(
        (s) =>
          s.userId === v.userId &&
          shareVideos.has(pair(s.id, v.id)) &&
          ((s.kind === "note" && s.stoppedAt === null) || (s.kind === "plan" && viewerId !== null && claims.has(pair(s.id, viewerId)))),
      );
      return through ? copy(v) : null;
    },
    async createShare(row, videoIds) {
      if (shares.has(row.id)) throw new Error("share id taken");
      shares.set(row.id, structuredClone(row));
      for (const id of videoIds) if (videos.get(id)?.userId === row.userId) shareVideos.add(pair(row.id, id));
    },
    async getShare(id) {
      const s = shares.get(id);
      return s ? structuredClone(s) : null;
    },
    async listShares(userId, kind, itemId) {
      return [...shares.values()]
        .filter((s) => s.userId === userId && s.kind === kind && s.itemId === itemId && s.stoppedAt === null)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .map((s) => structuredClone(s));
    },
    async stopShare(userId, id, now) {
      const s = shares.get(id);
      if (!s || s.userId !== userId || s.stoppedAt !== null) return false;
      s.stoppedAt = now;
      return true;
    },
    async claimPlan(shareId, userId) {
      if (!shares.has(shareId)) throw new Error("no such share");
      if (claims.has(pair(shareId, userId))) return "again";
      claims.add(pair(shareId, userId));
      return "new";
    },
    async videoPaths(userId) {
      return [...videos.values()].filter((v) => v.userId === userId).map((v) => v.blobPath);
    },
    cascadeUser(userId) {
      voices.delete(userId);
      for (const k of [...docs.keys()]) if (k.startsWith(`${userId}/`)) docs.delete(k);
      for (const k of [...progress.keys()]) if (k.startsWith(`${userId}/`)) progress.delete(k);
      for (const k of [...planTimes.keys()]) if (k.startsWith(`${userId}/`)) planTimes.delete(k);
      for (const k of [...claims]) if (k.endsWith(` ${userId}`)) claims.delete(k);
      for (const s of [...shares.values()]) if (s.userId === userId) dropShare(s.id);
      for (const v of [...videos.values()]) if (v.userId === userId) dropVideo(v.id);
      for (const [k, o] of [...owners]) if (o.userId === userId) owners.delete(k);
    },
    peekBlocks() {
      return structuredClone(blocks);
    },
    peekChoices() {
      return structuredClone(choices);
    },
    pokeVideos(blockId, v) {
      blocks.get(blockId)!.videos = structuredClone(v);
    },
    peekOwners() {
      return [...owners.values()].map((o) => ({ ...o }));
    },
  };
}
