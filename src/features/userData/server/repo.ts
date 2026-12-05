import type { SingerVoice } from "@/features/theory/voiceRange";
import type { DocKind } from "../model";
import type { BlockKey } from "@/features/plan/model/blockId";
import type { Area } from "@/features/plan/model/concepts";
import type { ChoiceSet } from "@/features/plan/model/choiceSet";
import type { Moves } from "@/features/plan/model/moves";
import type { Block } from "@/features/plan/model/types";
import type { DayTime } from "@/features/plan/model/planTime";
import type { ProgressEntry } from "@/features/progress/log";

/** A player's uploaded video: the `videos` row. `blobPath` is where its file is in the private Blob store. */
export interface VideoRow {
  id: string;
  userId: string;
  title: string;
  type: string;
  seconds: number;
  width: number;
  height: number;
  size: number;
  blobPath: string;
  createdAt: Date;
}

/**
 * A frozen copy of a note or a plan, opened by its link: the `shares` row. `itemId` is "note" for the note, the plan's id
 * for a plan. `stoppedAt` is set when the owner stops sharing. The id is long and random (`newShareId`), never a sequence.
 */
export interface ShareRow {
  id: string;
  userId: string;
  kind: "note" | "plan";
  itemId: string;
  snapshot: unknown;
  createdAt: Date;
  stoppedAt: Date | null;
}

/** Where an owner got a block (`block_owners.source`): the AI, the player's edit, the app's seed, a hand-written example. */
export type BlockSource = "ai" | "edit" | "seed" | "example";

/** Who wrote a block and to which rules: the model, the AI prompt's version and the two documents' versions. Each null when unknown. */
export interface Provenance {
  model: string | null;
  promptVersion: number | null;
  docsAgents: number | null;
  docsTeaching: number | null;
}

/** What a block needs to stand in a plan on its own. */
export interface BlockSlot {
  minutes: number;
  why?: string;
  learnBefore?: string[];
  exploreMore?: string[];
}

/** A block to put in the library and the owner row to give it. `parentId` is only ever a block the saver owns. */
export interface NewBlock {
  id: string;
  key: BlockKey;
  parentId: string | null;
  source: BlockSource;
  /** Filled once, where the stored block has none (all four columns null); a block with a parent and none takes the parent's. */
  provenance?: Provenance;
  /** Filled once, while the stored block has no `minutes`. */
  slot?: BlockSlot;
}

/** A curated block's choice as the seed writes it (`choices`): its id is `<block id>/<name>`, `place` its index in the file. */
export interface CuratedChoice {
  id: string;
  name: string;
  level: string | null;
  steps: string[];
  moves: Moves | null;
  /** what the choice changes in its block: tool props and params (`ChoiceSet`, `plan/model/choiceSet.ts`); `{}` for none */
  set: ChoiceSet;
  minutes: number;
  /** false for a choice marked `draft` in its file */
  active: boolean;
  place: number;
}

/** A seed block file as a curated block (`blocks.kind` 'curated'): the id is the file's, `content` holds no moves, and level, steps, moves and minutes sit on its choices. */
/** A riff saved in the riff maker, on its curated block: the edit as stored (check it before use), when and by whom. `byName` is null once that account is gone. */
export interface RiffEditRow {
  blockId: string;
  edit: unknown;
  at: Date;
  by: string | null;
  byName: string | null;
}

/** What saving a riff writes into its curated block: the content with the riff in it, and the moves of each of its choices (by choice id). */
export interface RiffSave {
  id: string;
  content: Block;
  moves: { id: string; moves: Moves | null }[];
}

/** A block's own video the seed took off a tool cell whose tool moved. */
/** What `upsertCurated` deleted because the seed no longer has it: curated blocks, choices, and saved plan documents naming either. */
export interface CuratedDeleted {
  blocks: number;
  choices: number;
  plans: number;
}

export interface DroppedVideo {
  blockId: string;
  cell: number;
  videoId: string;
}

export interface CuratedBlock {
  id: string;
  content: Block;
  area: Area | null;
  topic: string | null;
  concepts: string[];
  tags: string[];
  slot: Omit<BlockSlot, "minutes">;
  provenance: Provenance;
  choices: CuratedChoice[];
}

/**
 * For the admin users list: per user with a plan document, how many plans it holds (the running one and the earlier
 * ones; and apart, the plans a teacher gave), how many times they finished the questionnaire, and their latest answers
 * as stored (parse with `migrateAnswers`), and how many comments its plans carry (`planComments` in `../planComments.ts`:
 * a teacher's on a week, the player's notes on a week, an old review's why). Counted in the database, so the documents
 * themselves are never loaded.
 */
export interface PlanSummary {
  userId: string;
  own: number;
  given: number;
  answered: number;
  answers: unknown;
  comments: number;
}

/** Everything a player's documents, progress and videos need from storage. `drizzleUserDataRepo` is Postgres, `memoryUserDataRepo` is for tests. */
export interface UserDataRepo {
  /** The stored document, or null when there is none. */
  getDoc(userId: string, kind: DocKind): Promise<unknown | null>;
  /** The stored document with its version (a document no one has written is version 0), or null when there is none. */
  getDocVersioned(userId: string, kind: DocKind): Promise<{ data: unknown; version: number } | null>;
  /** Every user's plan document, summed up (`PlanSummary`). */
  listPlanSummaries(): Promise<PlanSummary[]>;
  /**
   * Replaces the player's document of this kind and adds 1 to its version, in one statement. With `expect` it writes only when
   * the stored version is `expect` (no row counts as 0); otherwise it answers `ok: false` with the stored version and writes nothing.
   */
  putDoc(userId: string, kind: DocKind, data: unknown, now: Date, expect?: number): Promise<{ ok: true; version: number } | { ok: false; version: number }>;
  listProgress(userId: string): Promise<ProgressEntry[]>;
  /** Replaces the entry for the same exercise. */
  putProgress(userId: string, entry: ProgressEntry, now: Date): Promise<void>;
  removeProgress(userId: string, exerciseId: string): Promise<void>;
  /** The day timer's records of one plan, as stored. */
  listPlanTimes(userId: string, planId: string): Promise<unknown[]>;
  /** The day timer's records of every plan of the user, as stored, newest `updated_at` first, at most 1000. */
  listAllPlanTimes(userId: string): Promise<unknown[]>;
  /**
   * Replaces the record of the same plan and day. A record without `blocks` or `on` keeps the stored ones, so a tab still
   * running code from before them doesn't wipe them.
   */
  putPlanTime(userId: string, time: DayTime, now: Date): Promise<void>;
  /** The player's singing voice (`user_voices`), or null when none is stored. */
  getVoice(userId: string): Promise<SingerVoice | null>;
  /** Stores the player's singing voice, replacing the one before; null removes it (the voice is not known). */
  putVoice(userId: string, voice: SingerVoice | null, now: Date): Promise<void>;
  /** Which of these block ids the user owns (has a `block_owners` row for). */
  ownedBlockIds(userId: string, ids: string[]): Promise<Set<string>>;
  /**
   * The player's owner rows (source `seed`) for these curated block ids, only for an id `blocks` already has and a row the player
   * lacks. It never writes a block: a curated block's row is the seed's. An id `blocks` doesn't have is skipped.
   */
  ownCurated(userId: string, ids: string[], now: Date): Promise<void>;
  /**
   * In one transaction: the blocks not stored yet (a stored block's content and tags are never changed), then the owner
   * rows the user lacks, then provenance: a listed block whose four provenance columns are all null takes its own
   * `provenance`, and one that is still all null and has a stored parent takes the parent's. A block with any column set
   * is left. `null` is the app. Nothing is deleted.
   */
  addBlocks(userId: string | null, blocks: NewBlock[], now: Date): Promise<void>;
  /**
   * In one transaction, the seed's curated blocks: each block upserted by id (`kind` 'curated'; content, tags, slot and
   * provenance overwritten, level null and steps empty), the app's owner row (`seed`) inserted once,
   * each choice upserted by id (written only when a field differs, so `updated_at` moves only on a change), then every
   * curated block and every choice of a curated block that isn't listed deleted (a choice dropped from its file, a file
   * removed), with the block's owner rows, and every saved plan document that names a deleted block or choice id.
   * `deleted` counts them. An empty list throws: it would delete the whole library.
   *
   * A block's `revision` starts at 1 and goes up by one in every call that changes what is stored for it: one of the
   * block's own columns (content, area, topic, concepts, tags, slot, provenance), or any of its choices (one changed,
   * added or deleted). One call raises it once, however much changed; a call that changes nothing leaves it.
   * `revised` counts the blocks already stored whose revision this call raised (a new block is not one).
   *
   * `blocks.videos` (a block's own videos, by tool cell) is never in the insert values nor the update: the seed leaves
   * it. The one write it makes there is a drop: an entry whose cell's tool moved (`keptCells`, compared on the stored
   * content's cells and the new ones) is taken out, with the block's other `videos` fields kept, and listed in
   * `droppedVideos`. The video itself is kept. That write alone doesn't raise `revision`.
   */
  upsertCurated(blocks: CuratedBlock[], now: Date): Promise<{ blocks: number; choices: number; deleted: CuratedDeleted; revised: number; droppedVideos: DroppedVideo[] }>;
  /** Every curated block with a riff saved in the riff maker (`riff_edited_at` set), by block id. */
  riffEdits(): Promise<RiffEditRow[]>;
  /**
   * Saves a riff edited in the riff maker into its curated block, in one transaction: the block's `content`, the `moves`
   * of each named choice of that block (a choice of another block is left), and `riff_edit`, `riff_edited_at` and
   * `riff_edited_by`. No other column, and not `revision` (only the seed writes it). False when no curated block has
   * the id; nothing is written then. `upsertCurated` never writes the three riff columns.
   */
  saveRiff(save: RiffSave, edit: unknown, by: string, now: Date): Promise<boolean>;
  /** Stores a new video row; false when its id (or its path) is taken, and then nothing is changed. */
  createVideo(row: VideoRow): Promise<boolean>;
  /** The user's videos, newest first. */
  listVideos(userId: string): Promise<VideoRow[]>;
  /** A video by id, whoever owns it. Ids reaching here are checked UUIDs (`isVideoId`). */
  getVideo(id: string): Promise<VideoRow | null>;
  /** Renames the user's own video; null when they have no video with this id. */
  renameVideo(userId: string, id: string, title: string): Promise<VideoRow | null>;
  /** Removes the user's own video row and returns it (so its file can be deleted); null when they have no video with this id. */
  deleteVideo(userId: string, id: string): Promise<VideoRow | null>;
  /**
   * The video when this viewer (null: a visitor) may watch it, else null. The owner may; anyone may while it is in a live
   * (not stopped) note share of its owner; a viewer who claimed a plan share of its owner that holds it may, stopped or not.
   */
  canWatch(viewerId: string | null, videoId: string): Promise<VideoRow | null>;
  /** Stores the share and the videos it shows. Only `videoIds` that are videos of `row.userId` are kept, so no one shares another's video. */
  createShare(row: ShareRow, videoIds: string[]): Promise<void>;
  /** A share by id, stopped or not, whoever owns it. */
  getShare(id: string): Promise<ShareRow | null>;
  /** The user's live shares of one item, newest first. */
  listShares(userId: string, kind: ShareRow["kind"], itemId: string): Promise<ShareRow[]>;
  /** Stops the user's own live share; false when they have no live share with this id. */
  stopShare(userId: string, id: string, now: Date): Promise<boolean>;
  /** Records that the user claimed this plan share: "new" the first time, "again" after. Doesn't check the share is live. */
  claimPlan(shareId: string, userId: string, now: Date): Promise<"new" | "again">;
  /**
   * The blob paths of the user's videos, read before the account is deleted: deleting the user row cascades every row of
   * theirs (documents, progress, claims, shares, videos), and the caller then deletes these files. Read first, so a
   * delete that fails strands no file without its row.
   */
  videoPaths(userId: string): Promise<string[]>;
}
