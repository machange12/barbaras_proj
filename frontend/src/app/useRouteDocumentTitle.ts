import { useLocation } from 'react-router-dom';
import { getEntry } from '../content';
import { site } from '../content/site';
import {
  documentTitleFor,
  getRoomBySegment,
  normalizePath,
  parseReadingPath,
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

  let title = `Page not found — ${site.masthead}`;
  let description: string | undefined = site.description;

  if (reading) {
    const entry = getEntry(reading.section, reading.slug);
    if (entry) {
      title = `${entry.title} — ${site.masthead}`;
      description = entry.summary ?? site.description;
    }
  } else {
    const room = getRoomBySegment(canonical);
    title = documentTitleFor(room, site.masthead);
    description = room && room.id !== 'foyer' ? room.description : site.description;
  }

  useDocumentTitle(title, description);
}

/** Text for the shell's polite live region: what the reader has arrived at. */
export function useRouteAnnouncement(): string {
  const location = useLocation();
  const canonical = normalizePath(location.pathname);
  const reading = parseReadingPath(canonical);

  if (reading) {
    const entry = getEntry(reading.section, reading.slug);
    return entry ? `Reading ${entry.title}.` : 'That piece is not in the archive.';
  }

  const room = getRoomBySegment(canonical);
  return room ? `Now in ${room.title}. ${room.description}` : 'Page not found.';
}
