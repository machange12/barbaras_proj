import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { EmptyState } from '../editorial/EmptyState';
import { Markdown } from '../editorial/Markdown';
import { allConcepts, allItems, getAdjacentEntries, getItem } from '../../content';
import { buildGraph, neighbors } from '../../content/graph';
import { pathForNode } from '../../content/links';
import {
  getRoom,
  normalizePath,
  parseReadingPath,
  pathForSlug,
  readHistoryIndex,
} from '../../content/rooms';
import { PublishedResponses } from '../../pages/exchange/PublishedResponses';
import { formatDate, getReadingTime } from '../../lib/format';
import { setTextSize, usePrefs } from '../../lib/prefs';

/* The catalogue never changes at runtime, so the relationship graph is built
   once and shared by the connections block here and by the feature rooms. */
const archiveGraph = buildGraph(allItems, allConcepts);

const CLOSE_MS = 340;
const TEXT_MIN = 0.8;
const TEXT_MAX = 2;
const TEXT_STEP = 0.12;

/** Where on the page the sheet appears to lift from. */
function findOrigin(slug: string): string {
  if (typeof document === 'undefined') return '50% 40%';
  const trigger = document.querySelector<HTMLElement>(`[data-entry-slug="${cssEscape(slug)}"]`);
  if (!trigger) return '50% 40%';
  const rect = trigger.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return '50% 40%';
  const x = ((rect.left + rect.width / 2) / window.innerWidth) * 100;
  const y = ((rect.top + rect.height / 2) / window.innerHeight) * 100;
  return `${x.toFixed(2)}% ${y.toFixed(2)}%`;
}

function cssEscape(value: string): string {
  return value.replace(/["\\]/g, '\\$&');
}

/**
 * The reading view: a full-screen ivory sheet with its own URL. It opens from
 * the piece that was chosen, traps focus while it is up, restores that focus
 * when it closes, and hands the reader back to the room they came from.
 */
export function ReadingView() {
  const { slug: paramSlug = '' } = useParams<{ slug: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const prefs = usePrefs();

  const parsed = parseReadingPath(normalizePath(location.pathname));
  const room = parsed ? getRoom(parsed.roomId) : undefined;
  const roomId = parsed?.roomId;
  const slug = parsed?.slug ?? paramSlug;
  const entry = roomId ? getItem(roomId, slug) : undefined;

  const [origin] = useState(() => findOrigin(slug));
  const [closing, setClosing] = useState(false);
  const [progress, setProgress] = useState(0);

  const surfaceRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);
  /* Set once the reader has stepped to another piece: closing from there must
     land in the room, not on the piece they were just reading. */
  const steppedRef = useRef(false);
  const previousSlugRef = useRef(slug);

  const roomPath = room?.path ?? '/';

  useEffect(() => {
    restoreRef.current = document.querySelector<HTMLElement>(
      `[data-entry-slug="${cssEscape(slug)}"]`,
    );
    if (previousSlugRef.current !== slug) {
      steppedRef.current = true;
      /* the sheet is a dialog: stepping to the next piece keeps focus inside it */
      closeRef.current?.focus();
    }
    previousSlugRef.current = slug;
  }, [slug]);

  useEffect(() => {
    closeRef.current?.focus();
    return () => {
      restoreRef.current?.focus?.();
    };
  }, []);

  const close = useCallback(() => {
    setClosing(true);
  }, []);

  useEffect(() => {
    if (!closing) return undefined;
    const timer = window.setTimeout(() => {
      const historyIndex = readHistoryIndex(window.history.state);
      if (!steppedRef.current && historyIndex !== null && historyIndex > 0) navigate(-1);
      else navigate(roomPath, { replace: true });
    }, CLOSE_MS);
    return () => window.clearTimeout(timer);
  }, [closing, navigate, roomPath]);

  /* Escape is handled at the window so the sheet still closes if focus has
     drifted out of it; the index and entrance keep their own Escape handling. */
  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      const active = document.activeElement;
      if (active?.closest('.entrance, .toc')) return;
      event.preventDefault();
      close();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [close]);

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Tab') return;

    const panel = event.currentTarget;
    const focusable = Array.from(
      panel.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'),
    );
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;

    if (!active || !panel.contains(active)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
      return;
    }
    if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const handleScroll = () => {
    const surface = surfaceRef.current;
    if (!surface) return;
    const max = surface.scrollHeight - surface.clientHeight;
    setProgress(max > 0 ? surface.scrollTop / max : 0);
  };

  const style = {
    '--reading-origin': origin,
    '--reading-progress': progress.toFixed(4),
  } as CSSProperties;

  const title = entry?.title ?? 'Not in the archive';
  const adjacent = roomId && entry ? getAdjacentEntries(roomId, entry.slug) : {};
  const readingTime = entry ? getReadingTime(entry) : undefined;
  const connections = entry ? neighbors(archiveGraph, entry.id) : [];

  return createPortal(
    <div
      aria-modal="true"
      className="reading"
      data-state={closing ? 'closing' : 'open'}
      onKeyDown={handleKeyDown}
      aria-labelledby="reading-title"
      role="dialog"
      style={style}
    >
      <div className="reading__bar">
        <span className="reading__bar-title">{title}</span>

        <span aria-hidden="true" className="reading__pct">
          {Math.round(progress * 100)}%
        </span>

        <div className="reading__size">
          <button
            aria-label="Smaller text"
            className="reading__btn"
            disabled={prefs.textSize <= TEXT_MIN}
            onClick={() => setTextSize(prefs.textSize - TEXT_STEP)}
            type="button"
          >
            A−
          </button>
          <button
            aria-label="Larger text"
            className="reading__btn"
            disabled={prefs.textSize >= TEXT_MAX}
            onClick={() => setTextSize(prefs.textSize + TEXT_STEP)}
            type="button"
          >
            A+
          </button>
        </div>

        <button className="reading__btn" onClick={close} ref={closeRef} type="button">
          Close
        </button>
      </div>

      <div className="reading__surface" onScroll={handleScroll} ref={surfaceRef}>
        <div className="reading__measure">
          {entry ? (
            <>
              <header className="reading__header">
                <p className="reading__kicker">{room?.title}</p>
                <h1 className="reading__title" id="reading-title">
                  {entry.title}
                </h1>
                {entry.summary ? <p className="reading__summary">{entry.summary}</p> : null}
                <p className="reading__meta">
                  <time dateTime={entry.date}>{formatDate(entry.date)}</time>
                  {readingTime ? <span>{readingTime}</span> : null}
                  {entry.tags?.length ? <span>{entry.tags.join(' · ')}</span> : null}
                </p>
              </header>

              <div className="reading__body">
                {entry.body.trim() ? (
                  <div className="prose-barbie">
                    <Markdown marginalia={entry.marginalia}>{entry.body}</Markdown>
                  </div>
                ) : (
                  <div className="reading__empty">
                    <EmptyState
                      message="The text of this piece has not been added to the archive yet."
                      title="This page is waiting for its text."
                      tone="paper"
                    />
                  </div>
                )}
              </div>

              {connections.length > 0 ? (
                <section aria-labelledby="reading-connections" className="reading__section">
                  <h2 className="reading__section-title" id="reading-connections">
                    Connected to this piece
                  </h2>
                  <ul className="reading__connections">
                    {connections.map((node) => {
                      const to = pathForNode(node);
                      return (
                        <li key={node.id}>
                          {to ? (
                            <Link className="reading__link" onClick={close} to={to}>
                              {node.label}
                            </Link>
                          ) : (
                            <span>{node.label}</span>
                          )}
                          <span className="reading__connection-kind">
                            {node.kind === 'concept' ? 'concept' : 'piece'}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ) : null}

              <section aria-labelledby="reading-responses" className="reading__section">
                <h2 className="reading__section-title" id="reading-responses">
                  Responses
                </h2>
                <PublishedResponses targetId={entry.id} />
                <p className="reading__respond">
                  <Link
                    className="reading__link"
                    to={`/exchange/respond/${entry.room}/${entry.slug}`}
                  >
                    Send a response for review
                  </Link>
                  <span className="reading__connection-kind">
                    held for approval before it appears
                  </span>
                </p>
              </section>

              <footer className="reading__footer">
                <Link className="reading__link" onClick={close} to={roomPath}>
                  ← Back to {room?.title ?? 'the room'}
                </Link>
                <Link className="reading__link" onClick={close} to="/">
                  Foyer
                </Link>
              </footer>

              {adjacent.previous || adjacent.next ? (
                <nav aria-label="Adjacent pieces" className="reading__footer">
                  {adjacent.previous ? (
                    <Link
                      className="reading__link"
                      to={pathForSlug(roomId!, adjacent.previous.slug)}
                    >
                      ← {adjacent.previous.title}
                    </Link>
                  ) : (
                    <span />
                  )}
                  {adjacent.next ? (
                    <Link
                      className="reading__link"
                      to={pathForSlug(roomId!, adjacent.next.slug)}
                    >
                      {adjacent.next.title} →
                    </Link>
                  ) : (
                    <span />
                  )}
                </nav>
              ) : null}
            </>
          ) : (
            <>
              <header className="reading__header">
                <p className="reading__kicker">404 · Missing page</p>
                <h1 className="reading__title" id="reading-title">
                  This page has slipped from the binding.
                </h1>
                <p className="reading__summary">
                  The piece you asked for is not part of the archive.
                </p>
              </header>
              <div className="reading__body">
                <div className="reading__empty">
                  <EmptyState
                    message="Nothing has been written at this address. Return to the room and choose from the index."
                    title="Not in the archive."
                    tone="paper"
                  />
                </div>
              </div>
              <footer className="reading__footer">
                <Link className="reading__link" onClick={close} to={roomPath}>
                  ← Back to {room?.title ?? 'the room'}
                </Link>
              </footer>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
