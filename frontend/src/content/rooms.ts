import { isOwnerUnlocked } from '../lib/owner';
import type { ContentType, RoomId } from './types';

export type { RoomId } from './types';

/**
 * Room registry — THE config file for the archive: the full room list, every
 * route and alias, and the catalogue binding for each room (which content
 * types it holds and which component renders it).
 *
 * Navigation order (public book):
 *   Articles · The Study of Self · The Discipline of the Body · Creative
 *   Writing · Notes · Book Collections · Intellectual Genealogy · The Red
 *   Thread · Collaborations · Members' Library · Index · About
 *
 * The protected names stay exact — The Foyer · The Study of Self · The
 * Discipline of the Body · Intellectual Genealogy · The Red Thread · Unfinished
 * Archive — and the author's own renames are applied on top of them:
 *   Essays → Articles · The Exchange → Collaborations · The Private Study →
 *   Members' Library · Books + Collections → Book Collections.
 *
 * Old routes keep working: every superseded path is listed in `aliases` and
 * redirected by the router (including reading views, via `aliasRoutePairs`).
 */

/** How a room renders. */
export type RoomRender =
  | 'foyer'
  | 'list'
  | 'shelf'
  | 'cabinet'
  | 'genealogy'
  | 'red-thread'
  | 'unfinished'
  | 'index'
  | 'exchange'
  | 'about';

/**
 * The ambient ornament a room is dressed with — decorative texture and slow
 * motion layered behind the content (see `styles/ambient.css`). Purely
 * visual: `aria-hidden`, never interactive, and disabled entirely when motion
 * is reduced.
 */
export type RoomOrnament =
  | 'lamplight'
  | 'window'
  | 'curtain'
  | 'shelf'
  | 'glass'
  | 'paper'
  | 'thread'
  | 'ledger';

export type Room = {
  id: RoomId;
  /** canonical path */
  path: string;
  /** superseded paths that redirect here (room level) */
  aliases: string[];
  /** position in the book — used for page-turn distance and the index */
  index: number;
  /** short label in chrome + index */
  navLabel: string;
  /** room name — exact for the protected rooms (see the file header) */
  title: string;
  /** kicker line above the room title */
  kicker: string;
  /** one-line description, used for meta description only (never shown in-room) */
  description: string;
  /** accent used for room chrome, rules and focus details */
  accent: string;
  /** ambient decoration layered behind the room's content */
  ornament: RoomOrnament;
  /** owner-only: kept out of public navigation and the page-turn order
   *  until the passphrase gate at `/unfinished` has been opened */
  ownerOnly?: boolean;
  /** members-only: listed everywhere, but its pieces sit behind the
   *  members' passphrase gate at its own path */
  membersOnly?: boolean;
  /** kept out of public navigation lists (still routable by path) */
  navHidden?: boolean;
  /** which component renders the room */
  render: RoomRender;
  /** catalogue: the content types this room holds (empty = holds none) */
  contentTypes: readonly ContentType[];
  /** placeholder shown while a room has no content */
  emptyTitle: string;
  emptyMessage: string;
};

function waiting(title: string): { emptyTitle: string; emptyMessage: string } {
  return {
    emptyTitle: title,
    emptyMessage: title,
  };
}

const TO_SUPPLY = 'Description to be supplied by the author.';

export const rooms: readonly Room[] = [
  {
    id: 'foyer',
    path: '/',
    aliases: [],
    index: 0,
    navLabel: 'Foyer',
    title: 'The Foyer',
    kicker: 'The Foyer',
    description: 'The way in: every room of the archive, and what it holds.',
    accent: '#7d5f2c',
    ornament: 'lamplight',
    render: 'foyer',
    contentTypes: [],
    emptyTitle: 'The first page is blank.',
    emptyMessage: 'The first page is blank.',
  },

  {
    id: 'essays',
    path: '/articles',
    aliases: ['/reading-chamber', '/essays'],
    index: 1,
    navLabel: 'Articles',
    title: 'Articles',
    kicker: '01 · Articles',
    description:
      'Longer arguments and close readings: philosophical essays, analytical writing and criticism, kept for slow attention.',
    accent: '#6b1f33',
    ornament: 'lamplight',
    render: 'list',
    contentTypes: ['essay'],
    emptyTitle: 'No essays yet.',
    emptyMessage: 'No essays yet.',
  },
  {
    id: 'study-of-self',
    path: '/study-of-self',
    aliases: [],
    index: 2,
    navLabel: 'The Study of Self',
    title: 'The Study of Self',
    kicker: '02 · The Study of Self',
    description: TO_SUPPLY,
    accent: '#6b1f33',
    ornament: 'lamplight',
    render: 'list',
    contentTypes: ['essay', 'note'],
    ...waiting('No notes yet.'),
  },
  {
    id: 'discipline-of-the-body',
    path: '/discipline-of-the-body',
    aliases: [],
    index: 3,
    navLabel: 'The Discipline of the Body',
    title: 'The Discipline of the Body',
    kicker: '03 · The Discipline of the Body',
    description: TO_SUPPLY,
    accent: '#7d5f2c',
    ornament: 'window',
    render: 'list',
    contentTypes: ['essay', 'note'],
    ...waiting('No notes yet.'),
  },
  {
    id: 'creative-writing',
    path: '/creative-writing',
    aliases: ['/creative-work', '/theatre'],
    index: 4,
    navLabel: 'Creative Writing',
    title: 'Creative Writing',
    kicker: '04 · Creative Writing',
    description:
      'Stories, imaginative writing, and experiments in form, kept alongside the articles.',
    accent: '#d1146f',
    ornament: 'curtain',
    render: 'list',
    contentTypes: ['creative'],
    emptyTitle: 'No creative work yet.',
    emptyMessage: 'No creative work yet.',
  },
  {
    id: 'notes',
    path: '/notes',
    aliases: ['/observation-room'],
    index: 5,
    navLabel: 'Notes',
    title: 'Notes',
    kicker: '05 · Notes',
    description:
      'Short observations, fragments, and working thoughts: the smaller records that gather around a larger argument.',
    accent: '#d1146f',
    ornament: 'window',
    render: 'list',
    contentTypes: ['note'],
    emptyTitle: 'No notes yet.',
    emptyMessage: 'No notes yet.',
  },
  {
    id: 'books',
    path: '/books',
    aliases: ['/library', '/book-collections'],
    index: 6,
    navLabel: 'Book Collections',
    title: 'Book Collections',
    kicker: '06 · Book Collections',
    description:
      'Reading records and book notes: what certain books made thinkable, questionable, or newly difficult.',
    accent: '#7d5f2c',
    ornament: 'shelf',
    render: 'shelf',
    contentTypes: ['book'],
    emptyTitle: 'No books yet.',
    emptyMessage: 'No books yet.',
  },
  {
    id: 'collections',
    path: '/collections',
    aliases: ['/cabinet'],
    index: 7,
    navLabel: 'Collections',
    title: 'Collections',
    kicker: 'Collections',
    description:
      'Curated groups of related material: references kept together because they belong in the same conversation.',
    accent: '#6b1f33',
    ornament: 'glass',
    render: 'cabinet',
    contentTypes: ['collection'],
    navHidden: true,
    emptyTitle: 'No collections yet.',
    emptyMessage: 'No collections yet.',
  },
  {
    id: 'genealogy',
    path: '/genealogy',
    aliases: ['/intellectual-genealogy'],
    index: 8,
    navLabel: 'Intellectual Genealogy',
    title: 'Intellectual Genealogy',
    kicker: '07 · Intellectual Genealogy',
    description:
      'How ideas are related: thinkers, books, concepts and this archive’s own writing, drawn from one relationship record.',
    accent: '#6b1f33',
    ornament: 'thread',
    render: 'genealogy',
    contentTypes: [],
    ...waiting('No connections yet.'),
  },
  {
    id: 'red-thread',
    path: '/red-thread',
    aliases: ['/the-red-thread'],
    index: 9,
    navLabel: 'The Red Thread',
    title: 'The Red Thread',
    kicker: '08 · The Red Thread',
    description:
      'The visible line between related works and concepts — the same relationship data, drawn.',
    accent: '#d1146f',
    ornament: 'thread',
    render: 'red-thread',
    contentTypes: [],
    ...waiting('No threads yet.'),
  },
  {
    id: 'exchange',
    path: '/collaborations',
    aliases: ['/exchange'],
    index: 10,
    navLabel: 'Collaborations',
    title: 'Collaborations',
    kicker: '09 · Collaborations',
    description:
      'Jointly authored work: responses, interpretations, counterarguments, the Question Room and private correspondence. Nothing is published until it is approved.',
    accent: '#6b1f33',
    ornament: 'paper',
    render: 'exchange',
    contentTypes: ['question'],
    emptyTitle: 'No questions yet.',
    emptyMessage: 'No questions yet.',
  },
  {
    id: 'private-study',
    path: '/members-library',
    aliases: ['/private-study'],
    index: 11,
    navLabel: "Members' Library",
    title: "Members' Library",
    kicker: "10 · Members' Library",
    description:
      'Exclusive articles, private reflections, and reading materials for members, kept apart from the public rooms.',
    accent: '#d1146f',
    ornament: 'lamplight',
    render: 'list',
    contentTypes: ['essay', 'note', 'book'],
    membersOnly: true,
    ...waiting('No notes yet.'),
  },
  {
    id: 'index',
    path: '/index',
    aliases: [],
    index: 12,
    navLabel: 'Index',
    title: 'Index',
    kicker: '11 · Index',
    description: 'Every concept and theme in the archive, searchable, with what connects to it.',
    accent: '#7d5f2c',
    ornament: 'ledger',
    render: 'index',
    contentTypes: [],
    ...waiting('Nothing indexed yet.'),
  },
  {
    id: 'about',
    path: '/about',
    aliases: [],
    index: 13,
    navLabel: 'About',
    title: 'About',
    kicker: 'About the archive',
    description:
      'What this archive is for, and the biographical note the author supplies.',
    accent: '#7d5f2c',
    ornament: 'lamplight',
    render: 'about',
    contentTypes: [],
    emptyTitle: 'A biographical note will appear here.',
    emptyMessage: 'A biographical note will appear here.',
  },
  {
    id: 'unfinished',
    path: '/unfinished',
    aliases: ['/archive', '/private-archive'],
    index: 14,
    navLabel: 'Unfinished Archive',
    title: 'Unfinished Archive',
    kicker: 'Unfinished Archive',
    description: 'Drafts and fragments kept as they are: partial, marked, in progress.',
    accent: '#d1146f',
    ornament: 'paper',
    ownerOnly: true,
    render: 'unfinished',
    contentTypes: ['work-in-progress'],
    emptyTitle: 'Nothing pinned yet.',
    emptyMessage: 'Nothing pinned yet.',
  },
];

/** Sub-paths Collaborations reserves for its own screens (never reading views). */
export const RESERVED_EXCHANGE_SLUGS = [
  'questions',
  'counterarguments',
  'correspondence',
  'respond',
] as const;

/**
 * True for Collaborations' own screens rather than a reading view:
 * `/collaborations`, `/collaborations/<reserved>`,
 * `/collaborations/respond/<room>/<slug>` — and the same paths under the
 * superseded `/exchange` prefix. Used by titles and announcements so a
 * question or a response form is never mistaken for a missing piece.
 */
export function isExchangeScreenPath(pathname: string): boolean {
  const segments = pathname.split('/').filter(Boolean);
  if (getRoomBySegment(segments[0] ?? '')?.id !== 'exchange') return false;
  if (segments.length === 1) return true;
  if (segments.length === 2) {
    return (RESERVED_EXCHANGE_SLUGS as readonly string[]).includes(segments[1]);
  }
  return segments.length === 4 && segments[1] === 'respond';
}

/* --- lookups -------------------------------------------------------------- */

const byId = new Map<string, Room>(rooms.map((room) => [room.id, room]));
const bySegment = new Map<string, Room>();
for (const room of rooms) {
  bySegment.set(room.path === '/' ? '' : room.path.slice(1), room);
  for (const alias of room.aliases) bySegment.set(alias.slice(1), room);
}

export function getRoom(id: string | undefined | null): Room | undefined {
  return id ? byId.get(id) : undefined;
}

export function getRoomByIndex(index: number): Room | undefined {
  return rooms.find((room) => room.index === index);
}

/**
 * Canonical path for a path that may be an alias — at room level *and* one
 * level below (`/exchange/questions` → `/collaborations/questions`), so the
 * preloader, titles and announcements all speak in canonical paths.
 */
export function normalizePath(pathname: string): string {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const segments = clean.split('/').filter(Boolean);
  if (segments.length === 0) return '/';
  const room = getRoomBySegment(segments[0]);
  if (!room) return clean;
  const rest = segments.slice(1).join('/');
  return rest ? `${room.path}/${rest}` : room.path;
}

export function getRoomByPath(pathname: string): Room | undefined {
  return getRoomBySegment(normalizePath(pathname));
}

/** True when a path addresses a room itself rather than an entry inside it. */
export function isRoomPath(pathname: string): boolean {
  return normalizePath(pathname).split('/').filter(Boolean).length <= 1;
}

/** First path segment, mapped to a room (aliases included). */
export function getRoomBySegment(segment: string): Room | undefined {
  const clean = segment.replace(/^\/+|\/+$/g, '');
  if (!clean) return bySegment.get('');
  return bySegment.get(clean);
}

/** True when a room's catalogue is open to reading views at `/:room/:slug`. */
export function roomHoldsEntries(room: Room | undefined): boolean {
  return Boolean(room && room.contentTypes.length > 0);
}

/**
 * The room a path belongs to — including reading views (`/articles/some-slug`).
 * Returns null for unknown paths (404).
 */
export function roomKeyForPath(pathname: string): RoomId | null {
  const segments = pathname.split('/').filter(Boolean);
  if (segments.length === 0) return 'foyer';
  const room = getRoomBySegment(segments[0]);
  if (!room) return null;
  if (segments.length === 1) return room.id;
  return roomHoldsEntries(room) ? room.id : null;
}

/** Split a reading-view path into room + slug. */
export function parseReadingPath(
  pathname: string,
): { roomId: RoomId; slug: string } | null {
  const segments = pathname.split('/').filter(Boolean);
  if (segments.length !== 2) return null;
  const room = getRoomBySegment(segments[0]);
  if (!room || !roomHoldsEntries(room)) return null;
  return { roomId: room.id, slug: segments[1] };
}

export function pathForRoom(id: RoomId): string {
  return getRoom(id)?.path ?? '/';
}

/** Reading-view path for a slug inside a room. */
export function pathForSlug(roomId: RoomId, slug: string): string {
  return `${pathForRoom(roomId)}/${slug}`;
}

/** True when a room belongs in the public book order (nav + page turns). */
function isInPublicBook(room: Room): boolean {
  if (room.navHidden) return false;
  if (room.ownerOnly && !isOwnerUnlocked()) return false;
  return true;
}

/**
 * Neighbouring room in the book order; null at the ends.
 *
 * Nav-hidden rooms and the owner-only archive (while locked) are skipped, so
 * ordinary readers page through the twelve public rooms only.
 */
export function adjacentRoomPath(id: RoomId, delta: 1 | -1): string | null {
  const room = getRoom(id);
  if (!room) return null;
  let index = room.index + delta;
  for (;;) {
    const target = getRoomByIndex(index);
    if (!target) return null;
    if (isInPublicBook(target)) return target.path;
    index += delta;
  }
}

/**
 * The rooms public navigation lists — the table of contents, the Foyer index,
 * About and the 404. Exactly the public book: no Foyer (you are there), no
 * nav-hidden side rooms, and the owner-only archive only once its gate has
 * been opened in this tab.
 */
export function publicRooms(): readonly Room[] {
  return rooms.filter(
    (room) => room.id !== 'foyer' && isInPublicBook(room),
  );
}

export function roomDistance(fromId: RoomId, toId: RoomId): number {
  const from = getRoom(fromId);
  const to = getRoom(toId);
  if (!from || !to) return 1;
  return Math.abs(from.index - to.index);
}

/**
 * How many leaves to turn for a jump. A long jump still reads as "several
 * pages in quick succession" but never takes longer than a moment.
 */
export function flipsFor(distance: number): number {
  if (distance <= 1) return 1;
  return Math.min(3, distance);
}

/* --- redirects ------------------------------------------------------------ */

/**
 * Every superseded room path plus its reading views, as `{ alias, to }`
 * pairs the router turns into `<Navigate>` routes.
 */
export function aliasRoutePairs(): { alias: string; to: string }[] {
  return rooms.flatMap((room) =>
    room.aliases.map((alias) => ({ alias, to: room.path })),
  );
}

/* --- history direction ---------------------------------------------------- */

/** `window.history.state.idx` is maintained by react-router. */
export function readHistoryIndex(state: unknown): number | null {
  if (state && typeof state === 'object' && 'idx' in state) {
    const idx = (state as { idx?: unknown }).idx;
    if (typeof idx === 'number') return idx;
  }
  return null;
}

/** +1 when moving forward through history, -1 when going back. */
export function directionFor(
  previousIndex: number | null,
  nextIndex: number | null,
): 1 | -1 {
  if (previousIndex === null || nextIndex === null) return 1;
  return nextIndex >= previousIndex ? 1 : -1;
}

/**
 * Per-room document title. The page title stands alone — the site identity
 * lives in the header and on the Foyer, not repeated beside every title.
 */
export function documentTitleFor(room: Room | undefined, _masthead: string): string {
  if (!room) return 'Page not found';
  if (room.id === 'foyer') return 'BARBIE — The Mysteries of a Philosopher';
  return room.title;
}
