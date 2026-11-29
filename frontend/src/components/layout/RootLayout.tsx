import { useEffect, useState, type CSSProperties } from 'react';
import { useLocation, useOutlet } from 'react-router-dom';
import { getRoomBySegment, normalizePath } from '../../content/rooms';
import { useReducedMotionPref } from '../../lib/prefs';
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
  const [indexOpen, setIndexOpen] = useState(false);

  useRouteDocumentTitle();
  const announcement = useRouteAnnouncement();

  const room = getRoomBySegment(normalizePath(location.pathname));

  useEffect(() => {
    if (!location.hash) return;
    const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    target?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  }, [location.pathname, location.hash, reduced]);

  const shellStyle = {
    '--room-accent': room?.accent ?? '#c9a45f',
  } as CSSProperties;

  return (
    <div className="shell" style={shellStyle}>
      <a className="shell__skip" href="#main-content">
        Skip to content
      </a>

      <RoomChrome onIndex={() => setIndexOpen(true)} room={room} />

      <main className="shell__main">
        <PageTurnStage>{outlet}</PageTurnStage>
      </main>

      <ShellFooter room={room} />

      <p aria-live="polite" className="shell__live" id="shell-announcement" role="status">
        {announcement}
      </p>

      {indexOpen ? (
        <RoomIndexOverlay activeRoom={room} onClose={() => setIndexOpen(false)} />
      ) : null}
    </div>
  );
}
