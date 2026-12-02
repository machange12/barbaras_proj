import type { ArchiveItem } from './types';

/**
 * Catalogue helpers for the Books shelf: filtering and ordering over the
 * book records, as pure functions so the room component only holds UI state
 * and the test suite can run them against fixtures.
 */

export type BookSort = 'recent' | 'title' | 'author';

export type BookFilters = {
  /** free text over title, author, summary, tags and categories */
  query: string;
  /** exact author name, or null for every author */
  author: string | null;
  sort: BookSort;
};

export const DEFAULT_BOOK_FILTERS: BookFilters = {
  query: '',
  author: null,
  sort: 'recent',
};

/** Every author present in the records, alphabetically. */
export function authorsOf(items: readonly ArchiveItem[]): string[] {
  const names = new Set<string>();
  for (const item of items) {
    const author = item.author?.trim();
    if (author) names.add(author);
  }
  return [...names].sort((a, b) => a.localeCompare(b, 'en'));
}

function haystack(item: ArchiveItem): string {
  return [
    item.title,
    item.author ?? '',
    item.summary ?? '',
    item.year ?? '',
    ...item.tags,
    ...item.categories,
  ]
    .join(' ')
    .toLowerCase();
}

/**
 * Every whitespace-separated word must appear somewhere in the record, so
 * "arendt violence" finds the book about both rather than either.
 */
export function matchesBookQuery(item: ArchiveItem, query: string): boolean {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const text = haystack(item);
  return words.every((word) => text.includes(word));
}

const collator = new Intl.Collator('en', { sensitivity: 'base' });

/** The records that survive the filters, in the chosen order. Never mutates. */
export function filterBooks(
  items: readonly ArchiveItem[],
  filters: BookFilters,
): ArchiveItem[] {
  const visible = items.filter((item) => {
    if (filters.author && (item.author?.trim() ?? '') !== filters.author) return false;
    return matchesBookQuery(item, filters.query);
  });

  switch (filters.sort) {
    case 'title':
      return visible.sort(
        (a, b) => collator.compare(a.title, b.title) || collator.compare(b.date, a.date),
      );
    case 'author':
      return visible.sort(
        (a, b) =>
          collator.compare(a.author ?? '—', b.author ?? '—') ||
          collator.compare(a.title, b.title),
      );
    case 'recent':
    default:
      return visible.sort(
        (a, b) => Date.parse(b.date) - Date.parse(a.date) || collator.compare(a.title, b.title),
      );
  }
}

/** True when any control differs from the defaults (the shelf is "unfiltered"). */
export function isFiltered(filters: BookFilters): boolean {
  return filters.query.trim() !== '' || filters.author !== null;
}
