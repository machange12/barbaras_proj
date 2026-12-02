/**
 * The archive content model — one schema for everything that can be catalogued,
 * plus the `Concept` type that the relationship features read from.
 *
 * Invariants are enforced by `content/validate.ts` (dev console report + test
 * suite): unique ids, known room/type/status, parseable dates, and — the one
 * that matters most — every `related[]` / `connections` entry resolving to an
 * item or concept that actually exists.
 */

/** Every room in the registry (`content/rooms.ts`). Kept here so the model
 *  has no import cycle with the registry. */
export type RoomId =
  | 'foyer'
  | 'essays'
  | 'notes'
  | 'books'
  | 'collections'
  | 'creative-writing'
  | 'study-of-self'
  | 'discipline-of-the-body'
  | 'private-study'
  | 'genealogy'
  | 'red-thread'
  | 'unfinished'
  | 'index'
  | 'exchange'
  | 'about';

export type ContentType =
  | 'essay'
  | 'note'
  | 'creative'
  | 'book'
  | 'collection'
  | 'work-in-progress'
  | 'question'
  | 'reader-response';

export type ItemStatus = 'draft' | 'published';

export type RefKind = 'item' | 'concept';

/** A link to another item or to a concept. Resolved by `content/graph.ts`. */
export type RelatedRef = { kind: RefKind; id: string };

/**
 * A margin note filed with a piece. `anchor` is an exact phrase from the
 * piece's `body`; the reading view hangs the note on the paragraph that
 * contains it. Validation fails when the anchor does not appear, because a
 * note that can never be reached is a mistake, not a style choice.
 */
export type MarginalNote = {
  anchor: string;
  note: string;
};

export type ArchiveItem = {
  /** Stable identifier, unique across the whole archive. */
  id: string;
  type: ContentType;
  title: string;
  /** URL segment, unique within its room. */
  slug: string;
  status: ItemStatus;
  room: RoomId;
  categories: string[];
  tags: string[];
  /** Written/published date — a parseable date string. */
  date: string;
  updated?: string;
  summary?: string;
  featured?: boolean;
  readingTime?: string;
  body: string;
  related: RelatedRef[];
  /** margin notes anchored to phrases in `body` (see `MarginalNote`) */
  marginalia?: readonly MarginalNote[];
  /** `book` — author of the book being recorded. */
  author?: string;
  /** `book` — year of the edition being recorded. */
  year?: string;
  /** `collection` — where the curated reference came from. */
  source?: string;
};

/** An idea the archive returns to. Feeds Genealogy, Red Thread and the Index. */
export type Concept = {
  id: string;
  name: string;
  slug: string;
  description: string;
  connections: RelatedRef[];
};

export function isItemRef(ref: RelatedRef): boolean {
  return ref.kind === 'item';
}
