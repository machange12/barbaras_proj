import { useLocation } from 'react-router-dom';
import { getItem } from '../content';
import { site } from '../content/site';
import {
  documentTitleFor,
  getRoom,
  isExchangeScreenPath,
  normalizePath,
  parseReadingPath,
  roomKeyForPath,
} from '../content/rooms';
import { useDocumentTitle } from '../lib/useDocumentTitle';

/**
 * One title/description for the whole shell, derived from the current route.
 * Living here (rather than in the pages) keeps the title correct even while a
 * reading overlay and the room behind it are mounted at the same time.
 */
export function useRouteDocumentTitle(): void {
  const location = useLocation();
  const canonical = normalizePath(location.pathname);
  const reading = parseReadingPath(canonical);
  const item = reading ? getItem(reading.roomId, reading.slug) : undefined;
  const room = getRoom(roomKeyForPath(location.pathname) ?? undefined);

  let title: string;
  let description: string | undefined = site.description;

  if (item) {
    title = `${item.title} — ${site.masthead}`;
    description = item.summary ?? site.description;
  } else if (reading && !isExchangeScreenPath(location.pathname)) {
    /* A reading-view-shaped path with nothing behind it: a genuine miss. */
    title = `Page not found — ${site.masthead}`;
  } else if (room) {
    title = documentTitleFor(room, site.masthead);
    description = room.id === 'foyer' ? site.description : room.description;
  } else {
    title = `Page not found — ${site.masthead}`;
  }

  useDocumentTitle(title, description);
}

/** Text for the shell's polite live region: what the reader has arrived at. */
export function useRouteAnnouncement(): string {
  const location = useLocation();
  const canonical = normalizePath(location.pathname);
  const reading = parseReadingPath(canonical);

  if (reading) {
    const entry = getItem(reading.roomId, reading.slug);
    if (entry) return `Reading ${entry.title}.`;
    if (!isExchangeScreenPath(location.pathname)) {
      return 'That piece is not in the archive.';
    }
  }

  const room = getRoom(roomKeyForPath(location.pathname) ?? undefined);
  return room ? `Now in ${room.title}. ${room.description}` : 'Page not found.';
}
