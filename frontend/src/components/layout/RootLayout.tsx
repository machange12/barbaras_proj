import { useEffect, useState, type CSSProperties } from 'react';
import { useLocation, useOutlet } from 'react-router-dom';
import { preloadPath } from '../../app/preload';
import { getRoom, normalizePath, roomKeyForPath } from '../../content/rooms';
import { useReducedMotionPref } from '../../lib/prefs';
import { useAuthorView } from '../../lib/ownerSession';
import { useRouteAnnouncement, useRouteDocumentTitle } from '../../app/useRouteDocumentTitle';
import { PageTurnStage } from '../pageturn/PageTurnStage';
import { RoomChrome } from './RoomChrome';
import { RoomIndexOverlay } from './RoomIndexOverlay';
import { ShellFooter } from './ShellFooter';

/**
 * The room shell: a full-viewport frame that never scrolls itself. Chrome on
 * top, one room in the middle behind the page-turn engine, colophon below, and
 * a polite live region that announces where the reader has arrived.
 */
export function RootLayout() {
  const location = useLocation();
  const outlet = useOutlet();
  const reduced = useReducedMotionPref();
  const authorView = useAuthorView();
  const [indexOpen, setIndexOpen] = useState(false);
  /* The path whose page is actually on screen. During a page curl the URL
     has already moved while the outgoing sheet is still being captured, so
     the chrome follows the stage rather than the router. */
  const [displayPath, setDisplayPath] = useState(location.pathname);

  useRouteDocumentTitle();
  const announcement = useRouteAnnouncement();

  /* Author's View is a mode flag on the document — same design either way. */
  useEffect(() => {
    const root = document.documentElement;
    if (authorView) root.setAttribute('data-author-view', 'author');
    else root.removeAttribute('data-author-view');
  }, [authorView]);

  /* The room a path belongs to — including a reading view inside it, and the
     Exchange's own screens. `getRoomBySegment` alone goes blind one level
     below the room. */
  const room = getRoom(roomKeyForPath(normalizePath(displayPath)) ?? undefined);

  useEffect(() => {
    if (!location.hash) return;
    const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    target?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  }, [location.pathname, location.hash, reduced]);

  /* Warm the room a link points at the moment it is hovered or focused, so
     following it never waits on a chunk. One listener for every link in the
     shell rather than a handler on each of them. */
  useEffect(() => {
    const warm = (event: Event) => {
      const from = event.target instanceof Element ? event.target : null;
      const anchor = from?.closest('a[href]') as HTMLAnchorElement | null;
      if (!anchor || (anchor.target && anchor.target !== '_self')) return;
      const href = anchor.getAttribute('href') ?? '';
      if (!href.startsWith('/') || href.startsWith('//')) return;
      preloadPath(href);
    };
    document.addEventListener('pointerover', warm, true);
    document.addEventListener('focusin', warm, true);
    return () => {
      document.removeEventListener('pointerover', warm, true);
      document.removeEventListener('focusin', warm, true);
    };
  }, []);

  const shellStyle = {
    '--room-accent': room?.accent ?? '#7d5f2c',
  } as CSSProperties;

  return (
    <div className="shell" style={shellStyle}>
      <a className="shell__skip" href="#main-content">
        Skip to content
      </a>

      <RoomChrome onIndex={() => setIndexOpen(true)} />

      <main className="shell__main">
        <PageTurnStage onDisplayPath={setDisplayPath}>{outlet}</PageTurnStage>
      </main>

      <ShellFooter />

      <p aria-live="polite" className="shell__live" id="shell-announcement" role="status">
        {announcement}
      </p>

      {indexOpen ? (
        <RoomIndexOverlay activeRoom={room} onClose={() => setIndexOpen(false)} />
      ) : null}
    </div>
  );
}
