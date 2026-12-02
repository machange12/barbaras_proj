import { collections } from './entries/collections';
import { concepts as conceptCatalogue } from './entries/concepts';
import { creativeWork } from './entries/creativeWork';
import { disciplineOfBody } from './entries/disciplineOfBody';
import { essays } from './entries/essays';
import { library } from './entries/library';
import { notes } from './entries/notes';
import { privateStudy } from './entries/privateStudy';
import { questions } from './entries/questions';
import { studyOfSelf } from './entries/studyOfSelf';
import { unfinished as unfinishedEntries } from './entries/unfinished';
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
} from './types';

/**
 * The catalogue: every file under `content/entries/` gathered here, plus the
 * selectors the rooms, the reading view and the relationship features read.
 * Selectors take an optional `source` so tests can run them against fixtures;
 * every call site in the app uses the archive's own arrays.
 */

const catalogue: readonly ArchiveItem[] = [
  ...essays,
  ...notes,
  ...library,
  ...collections,
  ...creativeWork,
  ...studyOfSelf,
  ...disciplineOfBody,
  ...privateStudy,
  ...unfinishedEntries,
  ...questions,
];

export const allItems: readonly ArchiveItem[] = catalogue;
export const allConcepts: readonly Concept[] = conceptCatalogue;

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
  return [...source].filter(isPublished).sort(byDateDescending).slice(0, limit);
}

export function getFeaturedEntry(
  source: readonly ArchiveItem[] = allItems,
): ArchiveItem | undefined {
  const published = source.filter(isPublished);
  return (
    published.find((entry) => entry.featured) ?? getRecentEntries(1, published)[0]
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
