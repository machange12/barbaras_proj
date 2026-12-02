import { describe, expect, it } from 'vitest';
import {
  DEFAULT_BOOK_FILTERS,
  authorsOf,
  filterBooks,
  isFiltered,
  matchesBookQuery,
} from './catalogue';
import type { ArchiveItem } from './types';

function book(overrides: Partial<ArchiveItem> = {}): ArchiveItem {
  return {
    id: 'book-one',
    slug: 'book-one',
    title: 'Book One',
    room: 'books',
    type: 'book',
    status: 'published',
    date: '2026-01-01',
    body: 'Notes on it.',
    categories: [],
    tags: [],
    related: [],
    author: 'Author A',
    ...overrides,
  };
}

const one = book();
const two = book({
  id: 'book-two',
  slug: 'book-two',
  title: 'Second Book',
  date: '2025-06-01',
  author: 'Author B',
  tags: ['politics'],
});
const three = book({
  id: 'book-three',
  slug: 'book-three',
  title: 'Another',
  date: '2026-03-01',
  author: 'Author A',
  summary: 'A study of attention.',
});

const source = [one, two, three];

describe('authorsOf', () => {
  it('lists unique authors alphabetically, skipping records without one', () => {
    expect(authorsOf([...source, book({ id: 'anon', slug: 'anon', author: undefined })])).toEqual([
      'Author A',
      'Author B',
    ]);
  });

  it('returns an empty list when nothing has an author', () => {
    expect(authorsOf([book({ author: undefined })])).toEqual([]);
  });
});

describe('matchesBookQuery', () => {
  it('matches every whitespace-separated word against the record', () => {
    expect(matchesBookQuery(three, 'study attention')).toBe(true);
    expect(matchesBookQuery(three, 'study astronomy')).toBe(false);
  });

  it('is case-insensitive and true for a blank query', () => {
    expect(matchesBookQuery(two, 'POLITICS')).toBe(true);
    expect(matchesBookQuery(two, '   ')).toBe(true);
  });

  it('looks at title, author, summary, year, tags and categories', () => {
    expect(matchesBookQuery(book({ year: '1998' }), '1998')).toBe(true);
    expect(matchesBookQuery(book({ categories: ['history'] }), 'history')).toBe(true);
    expect(matchesBookQuery(three, 'author a')).toBe(true);
  });
});

describe('filterBooks', () => {
  it('keeps the default order (newest record first) without mutating the source', () => {
    const result = filterBooks(source, DEFAULT_BOOK_FILTERS);
    expect(result.map((entry) => entry.slug)).toEqual(['book-three', 'book-one', 'book-two']);
    expect(source.map((entry) => entry.slug)).toEqual(['book-one', 'book-two', 'book-three']);
  });

  it('filters by author', () => {
    const result = filterBooks(source, { ...DEFAULT_BOOK_FILTERS, author: 'Author A' });
    expect(result.map((entry) => entry.slug)).toEqual(['book-three', 'book-one']);
  });

  it('combines the author filter with the query', () => {
    const result = filterBooks(source, {
      ...DEFAULT_BOOK_FILTERS,
      author: 'Author A',
      query: 'study',
    });
    expect(result.map((entry) => entry.slug)).toEqual(['book-three']);
  });

  it('sorts by title', () => {
    const result = filterBooks(source, { ...DEFAULT_BOOK_FILTERS, sort: 'title' });
    expect(result.map((entry) => entry.title)).toEqual(['Another', 'Book One', 'Second Book']);
  });

  it('sorts by author, then title', () => {
    const result = filterBooks(source, { ...DEFAULT_BOOK_FILTERS, sort: 'author' });
    expect(result.map((entry) => entry.slug)).toEqual(['book-three', 'book-one', 'book-two']);
  });

  it('returns an empty list when nothing matches', () => {
    expect(filterBooks(source, { ...DEFAULT_BOOK_FILTERS, query: 'no-such-book' })).toEqual([]);
  });
});

describe('isFiltered', () => {
  it('is false only for the defaults', () => {
    expect(isFiltered(DEFAULT_BOOK_FILTERS)).toBe(false);
    expect(isFiltered({ ...DEFAULT_BOOK_FILTERS, query: ' ' })).toBe(false);
    expect(isFiltered({ ...DEFAULT_BOOK_FILTERS, query: 'x' })).toBe(true);
    expect(isFiltered({ ...DEFAULT_BOOK_FILTERS, author: 'Author A' })).toBe(true);
  });
});
