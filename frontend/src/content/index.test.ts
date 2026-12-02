import { describe, expect, it } from 'vitest';
import {
  getAdjacentEntries,
  getFeaturedEntry,
  getItemsByRoom,
  getQuestions,
  getRecentEntries,
  getUnfinishedItems,
  isPublished,
  isUnfinished,
} from './index';
import type { ArchiveItem } from './types';

function entry(overrides: Partial<ArchiveItem> = {}): ArchiveItem {
  return {
    id: 'older-piece',
    slug: 'older-piece',
    title: 'Older Piece',
    room: 'essays',
    type: 'essay',
    status: 'published',
    date: '2026-01-01',
    body: 'First.',
    categories: [],
    tags: [],
    related: [],
    ...overrides,
  };
}

const older = entry();
const middle = entry({ id: 'middle-piece', slug: 'middle-piece', title: 'Middle Piece', date: '2026-03-01', body: 'Second.' });
const newer = entry({ id: 'newer-piece', slug: 'newer-piece', title: 'Newer Piece', date: '2026-06-01', body: 'Third.' });

/** Newest first — the order every reading surface shows. */
const newestFirst = [newer, middle, older];
const source = [older, newer, middle];

describe('getItemsByRoom', () => {
  it('sorts date-descending without mutating the source', () => {
    const result = getItemsByRoom('essays', source);
    expect(result.map((item) => item.slug)).toEqual([
      'newer-piece',
      'middle-piece',
      'older-piece',
    ]);
    expect(source.map((item) => item.slug)).toEqual([
      'older-piece',
      'newer-piece',
      'middle-piece',
    ]);
  });

  it('returns a new array each call', () => {
    const a = getItemsByRoom('essays', newestFirst);
    const b = getItemsByRoom('essays', newestFirst);
    expect(a).not.toBe(b);
    expect(a).toEqual(b);
  });

  it('leaves drafts out of ordinary rooms', () => {
    const withDraft = [...source, entry({ id: 'draft-one', slug: 'draft-one', status: 'draft' })];
    expect(getItemsByRoom('essays', withDraft).map((item) => item.slug)).not.toContain(
      'draft-one',
    );
  });

  it('shows drafts in the Unfinished Archive, from any room', () => {
    const withDraft = [
      entry({ id: 'draft-one', slug: 'draft-one', status: 'draft' }),
      entry({ id: 'pinned', slug: 'pinned', room: 'unfinished', type: 'work-in-progress', date: '2026-04-01' }),
      newer,
    ];
    const unfinished = getItemsByRoom('unfinished', withDraft);
    expect(unfinished.map((item) => item.slug)).toEqual(['pinned', 'draft-one']);
  });
});

describe('isPublished / isUnfinished', () => {
  it('treats a draft as unfinished wherever it is filed', () => {
    const draft = entry({ status: 'draft' });
    expect(isPublished(draft)).toBe(false);
    expect(isUnfinished(draft)).toBe(true);
  });

  it('treats anything filed in Unfinished as unfinished even when published', () => {
    const pinned = entry({ room: 'unfinished', type: 'work-in-progress', status: 'published' });
    expect(isPublished(pinned)).toBe(true);
    expect(isUnfinished(pinned)).toBe(true);
  });
});

describe('getUnfinishedItems', () => {
  it('returns drafts plus pinned work, newest first', () => {
    const items = [
      entry({ id: 'a', slug: 'a', date: '2026-01-01' }),
      entry({ id: 'b', slug: 'b', status: 'draft', date: '2026-05-01' }),
      entry({ id: 'c', slug: 'c', room: 'unfinished', type: 'work-in-progress', date: '2026-03-01' }),
    ];
    expect(getUnfinishedItems(items).map((item) => item.slug)).toEqual(['b', 'c']);
  });
});

describe('getRecentEntries', () => {
  it('honours the limit, newest first, published only', () => {
    expect(getRecentEntries(2, source).map((item) => item.slug)).toEqual([
      'newer-piece',
      'middle-piece',
    ]);
  });

  it('returns an empty list for an empty archive', () => {
    expect(getRecentEntries(5, [])).toEqual([]);
  });
});

describe('getFeaturedEntry', () => {
  it('prefers the flagged entry even when it is not the most recent', () => {
    const flagged = [...newestFirst, entry({ id: 'flagged', slug: 'flagged', featured: true })];
    expect(getFeaturedEntry(flagged)?.slug).toBe('flagged');
  });

  it('falls back to the most recent entry when nothing is flagged', () => {
    expect(getFeaturedEntry([older, middle, newer])?.slug).toBe('newer-piece');
  });

  it('never flags a draft', () => {
    expect(
      getFeaturedEntry([entry({ id: 'd', slug: 'd', status: 'draft', featured: true })]),
    ).toBeUndefined();
  });

  it('returns undefined for an empty archive', () => {
    expect(getFeaturedEntry([])).toBeUndefined();
  });
});

describe('getAdjacentEntries', () => {
  it('maps previous to the older piece and next to the newer one', () => {
    const adjacent = getAdjacentEntries('essays', 'middle-piece', newestFirst);
    expect(adjacent.previous?.slug).toBe('older-piece');
    expect(adjacent.next?.slug).toBe('newer-piece');
  });

  it('leaves next undefined at the top of the list', () => {
    const adjacent = getAdjacentEntries('essays', 'newer-piece', newestFirst);
    expect(adjacent.next).toBeUndefined();
    expect(adjacent.previous?.slug).toBe('middle-piece');
  });

  it('leaves previous undefined at the bottom of the list', () => {
    const adjacent = getAdjacentEntries('essays', 'older-piece', newestFirst);
    expect(adjacent.previous).toBeUndefined();
    expect(adjacent.next?.slug).toBe('middle-piece');
  });

  it('returns an empty object for an unknown slug', () => {
    expect(getAdjacentEntries('essays', 'missing', newestFirst)).toEqual({});
  });
});

describe('getQuestions', () => {
  const questions = [
    entry({ id: 'q-one', slug: 'q-one', room: 'exchange', type: 'question', date: '2026-02-01' }),
    entry({ id: 'q-two', slug: 'q-two', room: 'exchange', type: 'question', date: '2026-05-01' }),
    entry({ id: 'q-draft', slug: 'q-draft', room: 'exchange', type: 'question', status: 'draft' }),
    entry({ id: 'not-a-question', slug: 'not-a-question' }),
  ];

  it('keeps published questions only, newest first', () => {
    expect(getQuestions(questions).map((item) => item.slug)).toEqual(['q-two', 'q-one']);
  });
});
