import { describe, expect, it } from 'vitest';
import {
  adjacentRoomPath,
  aliasRoutePairs,
  directionFor,
  documentTitleFor,
  flipsFor,
  getRoom,
  getRoomByIndex,
  getRoomByPath,
  isRoomPath,
  normalizePath,
  parseReadingPath,
  pathForSlug,
  publicRooms,
  readHistoryIndex,
  roomDistance,
  roomHoldsEntries,
  roomKeyForPath,
  rooms,
} from './rooms';

const PROTECTED_ROOMS = [
  'The Foyer',
  'The Study of Self',
  'The Discipline of the Body',
  "Members' Library",
  'Intellectual Genealogy',
  'The Red Thread',
  'Unfinished Archive',
] as const;

/** The public book order the brief requires (twelve rooms, no Foyer). */
const PUBLIC_BOOK_ORDER = [
  'Articles',
  'The Study of Self',
  'The Discipline of the Body',
  'Creative Writing',
  'Notes',
  'Book Collections',
  'Intellectual Genealogy',
  'The Red Thread',
  "Collaborations",
  "Members' Library",
  'Index',
  'About',
] as const;

describe('room registry', () => {
  it('holds fifteen rooms with unique ids and contiguous indexes', () => {
    expect(rooms).toHaveLength(15);
    expect(new Set(rooms.map((room) => room.id)).size).toBe(15);
    expect(rooms.map((room) => room.index)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
    expect(getRoomByIndex(0)?.id).toBe('foyer');
    expect(getRoomByIndex(6)?.id).toBe('books');
    expect(getRoomByIndex(7)?.id).toBe('collections');
    expect(getRoomByIndex(14)?.id).toBe('unfinished');
  });

  it('keeps the seven protected room names exact', () => {
    expect(rooms.map((room) => room.title)).toEqual(expect.arrayContaining([...PROTECTED_ROOMS]));
  });

  it('lists public navigation in the required order', () => {
    expect(publicRooms().map((room) => room.title)).toEqual([...PUBLIC_BOOK_ORDER]);
  });

  it('gives every room a canonical path and a description', () => {
    for (const room of rooms) {
      expect(room.path.startsWith('/')).toBe(true);
      expect(room.path.endsWith('/') && room.path.length > 1).toBe(false);
      expect(room.description.length).toBeGreaterThan(0);
      expect(room.aliases.every((alias) => alias.startsWith('/'))).toBe(true);
    }
  });

  it('dresses every room with a known ambient ornament', () => {
    const known = [
      'lamplight',
      'window',
      'curtain',
      'shelf',
      'glass',
      'paper',
      'thread',
      'ledger',
    ];
    for (const room of rooms) {
      expect(known).toContain(room.ornament);
    }
    expect(new Set(rooms.map((room) => room.ornament)).size).toBeGreaterThanOrEqual(6);
  });

  it('renders the two object rooms as shelf and cabinet', () => {
    expect(getRoom('books')?.render).toBe('shelf');
    expect(getRoom('collections')?.render).toBe('cabinet');
    expect(getRoom('books')?.contentTypes).toEqual(['book']);
    expect(getRoom('collections')?.contentTypes).toEqual(['collection']);
    expect(getRoom('books')?.title).toBe('Book Collections');
    expect(getRoom('collections')?.navHidden).toBe(true);
  });

  it('resolves every alias to its room', () => {
    expect(getRoomByPath('/reading-chamber')?.id).toBe('essays');
    expect(getRoomByPath('/essays')?.id).toBe('essays');
    expect(getRoomByPath('/members-library')?.id).toBe('private-study');
    expect(getRoomByPath('/observation-room')?.id).toBe('notes');
    expect(getRoomByPath('/library')?.id).toBe('books');
    expect(getRoomByPath('/cabinet')?.id).toBe('collections');
    expect(getRoomByPath('/creative-work')?.id).toBe('creative-writing');
    expect(getRoomByPath('/theatre')?.id).toBe('creative-writing');
    expect(getRoomByPath('/intellectual-genealogy')?.id).toBe('genealogy');
    expect(getRoomByPath('/the-red-thread')?.id).toBe('red-thread');
    expect(getRoomByPath('/book-collections')?.id).toBe('books');
  });

  it('never lets an alias collide with a canonical path', () => {
    const paths = rooms.map((room) => room.path);
    expect(new Set(paths).size).toBe(paths.length);
    for (const room of rooms) {
      for (const alias of room.aliases) {
        expect(paths).not.toContain(alias);
      }
    }
  });
});

describe('normalizePath', () => {
  it('maps aliases to the canonical path', () => {
    expect(normalizePath('/reading-chamber')).toBe('/articles');
    expect(normalizePath('/essays')).toBe('/articles');
    expect(normalizePath('/theatre')).toBe('/creative-writing');
    expect(normalizePath('/the-red-thread')).toBe('/red-thread');
  });

  it('strips trailing slashes and keeps the root', () => {
    expect(normalizePath('/articles/')).toBe('/articles');
    expect(normalizePath('/')).toBe('/');
    expect(normalizePath('')).toBe('/');
  });

  it('leaves unknown paths untouched', () => {
    expect(normalizePath('/nope')).toBe('/nope');
    expect(normalizePath('/articles/some-slug')).toBe('/articles/some-slug');
  });
});

describe('isRoomPath', () => {
  it('is true at room level and false inside a reading view', () => {
    expect(isRoomPath('/articles')).toBe(true);
    expect(isRoomPath('/articles/')).toBe(true);
    expect(isRoomPath('/')).toBe(true);
    expect(isRoomPath('/articles/some-slug')).toBe(false);
    expect(isRoomPath('/about/someone')).toBe(false);
    expect(isRoomPath('/nope')).toBe(true);
  });
});

describe('roomKeyForPath', () => {
  it('returns the foyer for the root', () => {
    expect(roomKeyForPath('/')).toBe('foyer');
  });

  it('returns the room for a room path, including via alias', () => {
    expect(roomKeyForPath('/articles')).toBe('essays');
    expect(roomKeyForPath('/essays')).toBe('essays');
    expect(roomKeyForPath('/reading-chamber')).toBe('essays');
    expect(roomKeyForPath('/theatre')).toBe('creative-writing');
    expect(roomKeyForPath('/about')).toBe('about');
    expect(roomKeyForPath('/collaborations')).toBe('exchange');
    expect(roomKeyForPath('/exchange')).toBe('exchange');
    expect(roomKeyForPath('/books')).toBe('books');
  });

  it('returns the room for a reading view inside a content room', () => {
    expect(roomKeyForPath('/articles/some-slug')).toBe('essays');
    expect(roomKeyForPath('/books/a-book')).toBe('books');
    expect(roomKeyForPath('/collaborations/a-question')).toBe('exchange');
  });

  it('returns null for unknown paths and reading views outside content rooms', () => {
    expect(roomKeyForPath('/nope')).toBeNull();
    expect(roomKeyForPath('/about/not-a-room-entry')).toBeNull();
    expect(roomKeyForPath('/index/a-concept')).toBeNull();
    expect(roomKeyForPath('/admin/exchange')).toBeNull();
  });
});

describe('parseReadingPath', () => {
  it('splits a reading view into room and slug', () => {
    expect(parseReadingPath('/articles/some-slug')).toEqual({
      roomId: 'essays',
      slug: 'some-slug',
    });
    expect(parseReadingPath('/creative-writing/a-story')).toEqual({
      roomId: 'creative-writing',
      slug: 'a-story',
    });
  });

  it('returns null for room paths, wrong depths and non-content rooms', () => {
    expect(parseReadingPath('/articles')).toBeNull();
    expect(parseReadingPath('/articles/a/b')).toBeNull();
    expect(parseReadingPath('/about/someone')).toBeNull();
    expect(parseReadingPath('/nope/slug')).toBeNull();
    expect(parseReadingPath('/')).toBeNull();
  });
});

describe('pathForSlug / roomHoldsEntries', () => {
  it('builds the reading path for a room that holds entries', () => {
    expect(pathForSlug('essays', 'some-slug')).toBe('/articles/some-slug');
    expect(pathForSlug('exchange', 'a-question')).toBe('/collaborations/a-question');
  });

  it('knows which rooms open a reading view', () => {
    expect(roomHoldsEntries(getRoom('essays'))).toBe(true);
    expect(roomHoldsEntries(getRoom('genealogy'))).toBe(false);
    expect(roomHoldsEntries(getRoom('index'))).toBe(false);
    expect(roomHoldsEntries(undefined)).toBe(false);
  });
});

describe('aliasRoutePairs', () => {
  it('lists every superseded path with its destination', () => {
    const pairs = aliasRoutePairs();
    expect(pairs).toContainEqual({ alias: '/reading-chamber', to: '/articles' });
    expect(pairs).toContainEqual({ alias: '/essays', to: '/articles' });
    expect(pairs).toContainEqual({ alias: '/exchange', to: '/collaborations' });
    expect(pairs).toContainEqual({ alias: '/theatre', to: '/creative-writing' });
    expect(pairs).toContainEqual({ alias: '/intellectual-genealogy', to: '/genealogy' });
    expect(pairs.length).toBe(
      rooms.reduce((total, room) => total + room.aliases.length, 0),
    );
  });
});

describe('adjacentRoomPath', () => {
  it('walks the public book order', () => {
    expect(adjacentRoomPath('foyer', 1)).toBe('/articles');
    expect(adjacentRoomPath('essays', -1)).toBe('/');
    expect(adjacentRoomPath('essays', 1)).toBe('/study-of-self');
    expect(adjacentRoomPath('study-of-self', 1)).toBe('/discipline-of-the-body');
    expect(adjacentRoomPath('discipline-of-the-body', 1)).toBe('/creative-writing');
    expect(adjacentRoomPath('creative-writing', 1)).toBe('/notes');
    expect(adjacentRoomPath('notes', 1)).toBe('/books');
    expect(adjacentRoomPath('books', 1)).toBe('/genealogy'); /* skips nav-hidden collections */
    expect(adjacentRoomPath('genealogy', 1)).toBe('/red-thread');
    expect(adjacentRoomPath('red-thread', 1)).toBe('/collaborations');
    expect(adjacentRoomPath('exchange', 1)).toBe('/members-library');
    expect(adjacentRoomPath('private-study', 1)).toBe('/index');
    expect(adjacentRoomPath('index', 1)).toBe('/about');
    expect(adjacentRoomPath('about', -1)).toBe('/index');
  });

  it('returns null past the ends and for unknown rooms', () => {
    expect(adjacentRoomPath('foyer', -1)).toBeNull();
    expect(adjacentRoomPath('about', 1)).toBeNull();
    expect(adjacentRoomPath('no-such-room' as never, 1)).toBeNull();
  });
});

describe('roomDistance / flipsFor', () => {
  it('measures absolute index distance', () => {
    expect(roomDistance('foyer', 'foyer')).toBe(0);
    expect(roomDistance('foyer', 'essays')).toBe(1);
    expect(roomDistance('foyer', 'about')).toBe(13);
    expect(roomDistance('about', 'foyer')).toBe(13);
    expect(roomDistance('genealogy', 'red-thread')).toBe(1);
  });

  it('caps the number of leaves turned', () => {
    expect(flipsFor(0)).toBe(1);
    expect(flipsFor(1)).toBe(1);
    expect(flipsFor(2)).toBe(2);
    expect(flipsFor(3)).toBe(3);
    expect(flipsFor(4)).toBe(3);
    expect(flipsFor(99)).toBe(3);
  });
});

describe('readHistoryIndex / directionFor', () => {
  it('reads idx from a react-router history state', () => {
    expect(readHistoryIndex({ idx: 4 })).toBe(4);
    expect(readHistoryIndex({ idx: 0 })).toBe(0);
  });

  it('returns null when idx is missing or not a number', () => {
    expect(readHistoryIndex(null)).toBeNull();
    expect(readHistoryIndex(undefined)).toBeNull();
    expect(readHistoryIndex({})).toBeNull();
    expect(readHistoryIndex({ idx: '3' })).toBeNull();
    expect(readHistoryIndex(7)).toBeNull();
  });

  it('treats forward and equal movement as a forward turn', () => {
    expect(directionFor(2, 3)).toBe(1);
    expect(directionFor(2, 2)).toBe(1);
    expect(directionFor(null, null)).toBe(1);
    expect(directionFor(null, 5)).toBe(1);
  });

  it('treats a smaller index as going back', () => {
    expect(directionFor(3, 2)).toBe(-1);
    expect(directionFor(5, 0)).toBe(-1);
  });
});

describe('documentTitleFor', () => {
  const masthead = 'BARBIE';

  it('titles the foyer with the identity', () => {
    expect(documentTitleFor(getRoom('foyer'), masthead)).toBe(
      'BARBIE — The Mysteries of a Philosopher',
    );
  });

  it('titles rooms by their title alone (no BARBIE suffix)', () => {
    expect(documentTitleFor(getRoom('about'), masthead)).toBe('About');
    expect(documentTitleFor(getRoom('essays'), masthead)).toBe('Articles');
    expect(documentTitleFor(getRoom('exchange'), masthead)).toBe('Collaborations');
    expect(documentTitleFor(getRoom('study-of-self'), masthead)).toBe('The Study of Self');
    expect(documentTitleFor(getRoom('books'), masthead)).toBe('Book Collections');
  });

  it('falls back to a not-found title', () => {
    expect(documentTitleFor(undefined, masthead)).toBe('Page not found');
  });
});
