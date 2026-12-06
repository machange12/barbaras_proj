import { allArchiveConcepts, allArchiveItems } from './allEntries';
import type { ArchiveItem, Concept, RoomId } from './types';

export { site } from './site';
export type {
  ArchiveItem,
  Concept,
  ContentType,
  ItemStatus,
  MarginalNote,
  RelatedRef,
  RoomId,
  TitleRecord,
} from './types';

/**
 * The catalogue — `content/allEntries.ts` gathers every file under
 * `content/entries/` — plus the selectors the rooms, the reading view and the
 * relationship features read. Selectors take an optional `source` so tests can
 * run them against fixtures; every call site in the app uses the archive's own
 * arrays.
 *
 * Nothing in the shell imports this module: the route title and announcement
 * read the generated `content/titles.ts` instead, which is what keeps the
 * bodies out of the entry chunk (see `docs/BUNDLE_REPORT.md`).
 */

export const allItems: readonly ArchiveItem[] = allArchiveItems;
export const allConcepts: readonly Concept[] = allArchiveConcepts;

/* Dev only: every structural mistake in the archive is reported to the
   console as soon as the app starts. Build strips the branch. */
if (import.meta.env.DEV) {
  void import('./validate').then(({ reportContentIssues }) => {
    reportContentIssues(allItems, allConcepts);
  });
}

function byDateDescending(a: ArchiveItem, b: ArchiveItem): number {
  return new Date(b.date).getTime() - new Date(a.date).getTime();
}

/** Editorial status: only published work appears, except in the Unfinished Archive. */
export function isPublished(item: ArchiveItem): boolean {
  return item.status === 'published';
}

/** Drafts and anything catalogued in the Unfinished Archive. */
export function isUnfinished(item: ArchiveItem): boolean {
  return item.status === 'draft' || item.room === 'unfinished';
}

/**
 * Rooms whose pieces stay inside their own room: the Members' Library keeps
 * its exclusive articles, reflections and reading materials apart from the
 * public catalogue, and the private archive keeps drafts and unfinished work
 * for its owner. Everything else may surface in the Foyer and the Index.
 */
const EXCLUSIVE_ROOMS: ReadonlySet<RoomId> = new Set(['private-study', 'unfinished']);

/** True for a piece that belongs to an exclusive room. */
export function isExclusivePiece(item: ArchiveItem): boolean {
  return EXCLUSIVE_ROOMS.has(item.room);
}

/**
 * What the public aggregates (Foyer "Selected writing" / "Recent", the Index)
 * may list: published work from the open rooms.
 */
export function isPublicPiece(item: ArchiveItem): boolean {
  return isPublished(item) && !isExclusivePiece(item);
}

/** What a room lists: its own published work — or, for the Unfinished Archive, everything unfinished. */
export function getItemsByRoom(
  roomId: RoomId,
  source: readonly ArchiveItem[] = allItems,
): ArchiveItem[] {
  if (roomId === 'unfinished') {
    return [...source].filter(isUnfinished).sort(byDateDescending);
  }
  return [...source]
    .filter((item) => item.room === roomId && isPublished(item))
    .sort(byDateDescending);
}

export function getUnfinishedItems(
  source: readonly ArchiveItem[] = allItems,
): ArchiveItem[] {
  return [...source].filter(isUnfinished).sort(byDateDescending);
}

/**
 * A piece by room + slug.
 *
 * An ordinary room only ever resolves its own published work, so a draft can
 * never be read at the address it would have had. The Unfinished Archive is
 * the exception: it resolves *any* unfinished piece by slug, including drafts
 * filed under another room, which is the one place they are meant to be read.
 */
export function getItem(
  roomId: RoomId,
  slug: string,
  source: readonly ArchiveItem[] = allItems,
): ArchiveItem | undefined {
  if (roomId === 'unfinished') {
    return source.find((item) => item.slug === slug && isUnfinished(item));
  }
  const found = source.find((item) => item.room === roomId && item.slug === slug);
  return found && isPublished(found) ? found : undefined;
}

/** A piece by its stable id, wherever it lives. */
export function getItemById(id: string): ArchiveItem | undefined {
  return allItems.find((item) => item.id === id);
}

export function getRecentEntries(
  limit = 5,
  source: readonly ArchiveItem[] = allItems,
): ArchiveItem[] {
  return [...source].filter(isPublicPiece).sort(byDateDescending).slice(0, limit);
}

export function getFeaturedEntry(
  source: readonly ArchiveItem[] = allItems,
): ArchiveItem | undefined {
  const publicPieces = source.filter(isPublicPiece);
  return (
    publicPieces.find((entry) => entry.featured) ?? getRecentEntries(1, publicPieces)[0]
  );
}

export function getAdjacentEntries(
  roomId: RoomId,
  slug: string,
  source: readonly ArchiveItem[] = allItems,
): { previous?: ArchiveItem; next?: ArchiveItem } {
  const entries = getItemsByRoom(roomId, source);
  const index = entries.findIndex((entry) => entry.slug === slug);

  if (index === -1) {
    return {};
  }

  return {
    previous: entries[index + 1],
    next: entries[index - 1],
  };
}

/** Published questions, newest first — the Question Room. */
export function getQuestions(
  source: readonly ArchiveItem[] = allItems,
): ArchiveItem[] {
  return [...source]
    .filter((item) => item.type === 'question' && isPublished(item))
    .sort(byDateDescending);
}

export function getConcepts(
  source: readonly Concept[] = allConcepts,
): Concept[] {
  return [...source].sort((a, b) => a.name.localeCompare(b.name));
}
