import {
  adjacentRoomPath,
  isExchangeScreenPath,
  normalizePath,
  parseReadingPath,
  pathForRoom,
  roomKeyForPath,
} from '../content/rooms';

export type PageLoader = () => Promise<unknown>;

/**
 * Chunk preloading.
 *
 * Every route component in the router is a `React.lazy` module, so arriving at
 * a room that has not been fetched yet shows the page-turn's pending sheet for
 * a moment. The loaders are registered here once, and the shell warms the
 * chunks a reader is most likely to want next:
 *
 *   * the two neighbouring rooms, shortly after arriving anywhere;
 *   * any room a link points at, as soon as it is hovered or focused;
 *   * the target of a page turn, as soon as the turn is committed.
 *
 * All of it is best-effort and silent: a failed fetch drops the loader from the
 * started set so a later attempt can try again, and nothing here surfaces to
 * the reader. Already-fetched chunks are never fetched twice.
 */

const roomLoaders = new Map<string, PageLoader>();
const screenLoaders = new Map<string, PageLoader>();
const patternLoaders: { test: (path: string) => boolean; load: PageLoader }[] = [];
let readingLoader: PageLoader | null = null;

const started = new Set<PageLoader>();

function run(load: PageLoader | null | undefined): void {
  if (!load || started.has(load)) return;
  started.add(load);
  void load().catch(() => {
    started.delete(load);
  });
}

/** Room routes: canonical path and every alias resolve to the same chunk. */
export function registerRoomLoader(paths: readonly string[], load: PageLoader): void {
  for (const path of paths) roomLoaders.set(path, load);
}

/** A screen with its own path inside a room (The Exchange's sub-screens). */
export function registerScreenLoader(path: string, load: PageLoader): void {
  screenLoaders.set(path, load);
}

/** A screen addressed by pattern rather than a fixed path (the respond form). */
export function registerPatternLoader(
  test: (path: string) => boolean,
  load: PageLoader,
): void {
  patternLoaders.push({ test, load });
}

/** The reading view, shared by every room that holds entries. */
export function registerReadingLoader(load: PageLoader): void {
  readingLoader = load;
}

/** Warm the chunks a path needs. Idempotent; never throws; never awaited. */
export function preloadPath(pathname: string): void {
  /* Links may carry a hash or query (`/index#concept-x`); neither addresses a
     different chunk, so both are dropped before matching. */
  const path = normalizePath(pathname.split(/[?#]/)[0]);

  run(screenLoaders.get(path));
  for (const entry of patternLoaders) {
    if (entry.test(path)) run(entry.load);
  }

  /* A reading view sits under the room it belongs to, so both chunks are
     needed — except The Exchange's reserved screens, which live in a room
     that holds entries but are never reading views. */
  const reading = parseReadingPath(path);
  if (reading && !isExchangeScreenPath(path)) {
    run(roomLoaders.get(pathForRoom(reading.roomId)));
    run(readingLoader);
    return;
  }

  const segments = path.split('/').filter(Boolean);
  const prefix = segments.length > 0 ? `/${segments[0]}` : '/';
  run(roomLoaders.get(path) ?? roomLoaders.get(prefix));
}

/**
 * The two neighbouring rooms of wherever the reader has landed — the idle
 * warm-up after an arrival. Works for a room path (`/essays`), the Foyer (`/`)
 * and a reading-view deep link (`/essays/some-slug`), because the room is
 * resolved through `roomKeyForPath` rather than by counting segments.
 */
export function preloadAdjacentPaths(pathname: string): void {
  const path = normalizePath(pathname.split(/[?#]/)[0]);
  const roomId = roomKeyForPath(path);
  if (!roomId) return;

  const previous = adjacentRoomPath(roomId, -1);
  const next = adjacentRoomPath(roomId, 1);
  if (previous) preloadPath(previous);
  if (next) preloadPath(next);
}
