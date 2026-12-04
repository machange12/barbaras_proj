import {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { preloadAdjacentPaths, preloadPath } from '../../app/preload';
import { ChunkBoundary } from '../ui/ChunkBoundary';
import {
  adjacentRoomPath,
  directionFor,
  isRoomPath,
  normalizePath,
  readHistoryIndex,
  roomDistance,
  roomKeyForPath,
  type RoomId,
} from '../../content/rooms';
import { hasWebGL } from '../../lib/capabilities';
import { useReducedMotionPref } from '../../lib/prefs';
import type { CurlSession } from './curl';

/* ---------------------------------------------------------------------------
   Page-turn engine — full-screen page curl.

   The whole viewport is one sheet of paper. On a room-to-room navigation the
   outgoing shell is rasterised, a WebGL canvas is mounted over the live page
   (pixel-identical, so nothing flickers), the router commits the new room
   underneath, its shell is rasterised as the floor, and the vertex shader
   bends the outgoing sheet around a cylinder that travels across the screen —
   curved edge, perspective, cast shadow, lit front and sheen backside. The
   canvas lives only for the turn; the live DOM carries the site otherwise.

   Turns start from the arrows, a sideways swipe, the arrow keys, the room
   index, or browser back/forward (direction comes from the history index;
   the arrows and swipes announce their own intent). While a turn is being
   prepared or is in flight, navigation is locked and later arrivals either
   retarget the preparation or cancel the sheet outright — never two turns
   at once.

   Reduced motion, a missing WebGL context, or a failed capture fall back to
   a short crossfade of the old room over the new one. Navigation is never
   blocked.
   --------------------------------------------------------------------------- */

const TURN_MS = 780;
const FADE_MS = 240;
const SWIPE_MIN = 56;
const FRAMES_BEFORE_SWAP = 2;

type View = {
  key: string;
  pathname: string;
  roomId: RoomId | null;
  historyIndex: number | null;
  current: ReactNode;
};

type PendingTurn = {
  adopted: View;
  dir: 1 | -1;
  distance: number;
};

/** Scroll offset of the room currently on screen, so a fading leaf keeps it. */
function readScroll(stage: HTMLElement): number {
  return (
    stage.querySelector<HTMLElement>('.pt__layer--under .room__scroll')?.scrollTop ?? 0
  );
}

function nextFrames(count: number): Promise<void> {
  return new Promise((resolve) => {
    const tick = (left: number) => {
      if (left <= 0) resolve();
      else requestAnimationFrame(() => tick(left - 1));
    };
    tick(count);
  });
}

/**
 * Wait until the swapped-in room has actually rendered — not the Suspense
 * fallback (`Setting the page…`). The curl's floor capture must rasterise the
 * real room; capturing the fallback would freeze a blank sheet into the turn.
 * Resolves as soon as the pending sheet is gone, or after `timeoutMs`.
 */
function waitUntilRoomReady(timeoutMs = 2500): Promise<void> {
  return new Promise((resolve) => {
    const started = performance.now();
    const tick = () => {
      const pending = document.querySelector('.pt__layer--under .pt__loading');
      if (!pending || performance.now() - started > timeoutMs) {
        resolve();
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

export function PageTurnStage({
  children,
  onDisplayPath,
}: {
  children: ReactNode;
  onDisplayPath?: (pathname: string) => void;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const reduced = useReducedMotionPref();
  const [webgl] = useState(hasWebGL);

  const stageRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<View | null>(null);
  const pendingRef = useRef<PendingTurn | null>(null);
  const sessionRef = useRef<CurlSession | null>(null);
  const intentDirRef = useRef<1 | -1 | null>(null);
  const warmedRef = useRef(false);
  const swipeRef = useRef<{ pointerId: number; x: number; y: number } | null>(null);

  const [view, setViewState] = useState<View>(() => ({
    key: location.key,
    pathname: location.pathname,
    roomId: roomKeyForPath(normalizePath(location.pathname)),
    historyIndex: readHistoryIndex(window.history.state),
    current: children,
  }));
  const [pending, setPendingState] = useState<PendingTurn | null>(null);
  const [leaf, setLeafState] = useState<{ content: ReactNode; scrollTop: number } | null>(null);

  viewRef.current = view;

  const setView = useCallback((next: View) => {
    viewRef.current = next;
    setViewState(next);
  }, []);

  const setPending = useCallback((next: PendingTurn | null) => {
    pendingRef.current = next;
    setPendingState(next);
  }, []);

  const setLeaf = useCallback((content: ReactNode, scrollTop: number) => {
    setLeafState(content === null ? null : { content, scrollTop });
  }, []);

  /* --- adopt each navigation ------------------------------------------------ */

  if (view.key !== location.key) {
    const historyIndex = readHistoryIndex(window.history.state);
    const roomId = roomKeyForPath(normalizePath(location.pathname));
    const adopted: View = {
      key: location.key,
      pathname: location.pathname,
      roomId,
      historyIndex,
      current: children,
    };
    const dir = intentDirRef.current ?? directionFor(view.historyIndex, historyIndex);
    intentDirRef.current = null;

    const fromRoom = view.roomId;
    const toRoom = roomId;
    const roomChange =
      fromRoom !== null &&
      toRoom !== null &&
      toRoom !== fromRoom &&
      isRoomPath(location.pathname) &&
      isRoomPath(view.pathname);
    const curlable = roomChange && !reduced && webgl;

    if (sessionRef.current) {
      /* A turn is already in flight: drop the sheet, land instantly. */
      sessionRef.current.abort();
      sessionRef.current.destroy();
      sessionRef.current = null;
      setPending(null);
      setLeaf(null, 0);
      setView(adopted);
    } else if (curlable && fromRoom !== null && toRoom !== null) {
      if (pendingRef.current?.adopted.key !== location.key) {
        setLeaf(null, 0);
        setPending({
          adopted,
          dir,
          distance: roomDistance(fromRoom, toRoom),
        });
      }
      /* Same target already prepared — keep the old page on screen while
         the capture finishes. */
    } else if (roomChange && !pendingRef.current) {
      /* Crossfade fallback: old room fades out over the new one. */
      const scrollTop = stageRef.current ? readScroll(stageRef.current) : 0;
      setLeaf(view.current, scrollTop);
      setView(adopted);
    } else {
      if (pendingRef.current) setPending(null);
      setLeaf(null, 0);
      setView(adopted);
    }
  }

  /* --- the turn ------------------------------------------------------------ */

  useEffect(() => {
    if (!pending) return undefined;
    let cancelled = false;

    const landWithFade = () => {
      /* Swap failed before the sheet went up: adopt the new room under a
         leaf that fades away, exactly like the reduced-motion path. If the
         swap already happened, there is nothing left to fade. */
      const stage = stageRef.current;
      const old = viewRef.current;
      if (old && old.key !== pending.adopted.key) {
        const scrollTop = stage ? readScroll(stage) : 0;
        setLeaf(old.current, scrollTop);
        setView(pending.adopted);
      }
      setPending(null);
    };

    const finishWith = async (session: CurlSession, fadeSheet: boolean) => {
      if (fadeSheet) {
        const canvas = document.querySelector<HTMLCanvasElement>('canvas.pt__gl');
        canvas?.classList.add('pt__gl--fade');
        await nextFrames(16);
      }
      session.abort();
      session.destroy();
      if (sessionRef.current === session) sessionRef.current = null;
      setPending(null);
      const active = document.activeElement;
      if (!active || active === document.body) stageRef.current?.focus();
    };

    (async () => {
      try {
        const curl = await import('./curl');
        if (cancelled) return;

        const session = await curl.prepareCurl(pending.dir);
        if (cancelled) {
          session?.destroy();
          return;
        }
        if (!session) {
          landWithFade();
          return;
        }

        session.mount();
        sessionRef.current = session;
        await nextFrames(FRAMES_BEFORE_SWAP);
        if (cancelled || pendingRef.current !== pending) {
          session.abort();
          session.destroy();
          sessionRef.current = null;
          return;
        }

        /* Swap the live DOM to the new room — hidden beneath the sheet,
           which still shows the old one pixel for pixel. */
        setView(pending.adopted);
        await nextFrames(FRAMES_BEFORE_SWAP);
        /* The room may still be a suspended chunk: wait for real content
           before rasterising the floor, or the turn reveals a blank sheet. */
        await waitUntilRoomReady();
        if (cancelled || pendingRef.current !== pending) {
          session.abort();
          session.destroy();
          sessionRef.current = null;
          return;
        }

        const captured = await session.captureIncoming();
        if (cancelled || pendingRef.current !== pending) {
          session.abort();
          session.destroy();
          sessionRef.current = null;
          return;
        }
        if (!captured) {
          /* Outgoing sheet is up but the floor could not be captured:
             fade the sheet away to reveal the live room beneath. */
          await finishWith(session, true);
          return;
        }

        const duration = TURN_MS * (1 + 0.12 * Math.min(pending.distance - 1, 4));
        await session.animate(duration);
        if (cancelled) return;
        await finishWith(session, false);
      } catch {
        const session = sessionRef.current;
        sessionRef.current = null;
        if (session) {
          session.abort();
          session.destroy();
        }
        if (!cancelled && pendingRef.current === pending) landWithFade();
      }
    })();

    return () => {
      cancelled = true;
      const session = sessionRef.current;
      if (session) {
        session.abort();
        session.destroy();
        sessionRef.current = null;
      }
    };
  }, [pending, setView, setPending, setLeaf]);

  /* A fading crossfade leaf removes itself once the fade has run. */
  useEffect(() => {
    if (!leaf) return undefined;
    const surface = stageRef.current?.querySelector<HTMLElement>(
      '.pt__layer--leaf .room__scroll',
    );
    if (surface) surface.scrollTop = leaf.scrollTop;
    const timer = window.setTimeout(() => setLeaf(null, 0), FADE_MS + 60);
    return () => window.clearTimeout(timer);
  }, [leaf, setLeaf]);

  /* Chrome follows the page actually on screen, not the URL mid-turn. */
  useEffect(() => {
    onDisplayPath?.(view.pathname);
  }, [view.pathname, onDisplayPath]);

  /* --- warming the next room and the curl chunk ---------------------------- */

  useEffect(() => {
    if (!view.roomId) return undefined;
    const timer = window.setTimeout(() => {
      preloadAdjacentPaths(view.pathname);
      if (!warmedRef.current) {
        warmedRef.current = true;
        void import('./curl')
          .then((module) => module.warmCaptureFonts())
          .catch(() => undefined);
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [view.pathname, view.roomId]);

  /* --- gestures ------------------------------------------------------------- */

  const targetFor = useCallback(
    (dir: 1 | -1): string | null =>
      view.roomId === null ? null : adjacentRoomPath(view.roomId, dir),
    [view.roomId],
  );

  const turning = pending !== null || leaf !== null;

  const turnTo = useCallback(
    (dir: 1 | -1) => {
      const target = targetFor(dir);
      if (!target || pendingRef.current || sessionRef.current || leaf) return;
      preloadPath(target);
      intentDirRef.current = dir;
      navigate(target);
    },
    [navigate, targetFor, leaf],
  );

  const handlePointerDown = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || pendingRef.current || sessionRef.current) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('a, button, input, textarea, select, [contenteditable="true"]')) return;
    swipeRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
  }, []);

  const handlePointerUp = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const start = swipeRef.current;
      swipeRef.current = null;
      if (!start || start.pointerId !== event.pointerId) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (Math.abs(dx) < SWIPE_MIN || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      turnTo(dx < 0 ? 1 : -1);
    },
    [turnTo],
  );

  const handlePointerCancel = useCallback(() => {
    swipeRef.current = null;
  }, []);

  /* --- keyboard ------------------------------------------------------------- */

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const active = document.activeElement as HTMLElement | null;
      if (active?.closest('.entrance, .reading, .toc')) return;
      if (active?.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (pendingRef.current || sessionRef.current || leaf) return;

      if (event.key === 'ArrowRight' || event.key === 'PageDown') {
        event.preventDefault();
        turnTo(1);
      } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        event.preventDefault();
        turnTo(-1);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [turnTo, leaf]);

  const nextRoom = targetFor(1);
  const previousRoom = targetFor(-1);

  /* Shown wherever a chunk has not arrived yet — beneath the turning sheet. */
  const pendingSheet = <div className="pt__loading">Setting the page…</div>;

  return (
    <div
      aria-label="Archive pages"
      className="pt"
      data-motion={reduced ? 'reduced' : 'full'}
      id="main-content"
      ref={stageRef}
      role="region"
      tabIndex={-1}
      onPointerCancel={handlePointerCancel}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
    >
      <div
        className="pt__layer pt__layer--under"
        data-idle={turning ? 'false' : 'true'}
        key={view.roomId ?? 'missing'}
      >
        {/* A room that has not been fetched yet suspends here rather than
            taking the whole stage down. */}
        <ChunkBoundary>
          <Suspense fallback={pendingSheet}>{view.current}</Suspense>
        </ChunkBoundary>
      </div>

      {leaf ? (
        <div aria-hidden="true" className="pt__layer pt__layer--leaf">
          <div className="pt__face">
            <ChunkBoundary>
              <Suspense fallback={pendingSheet}>{leaf.content}</Suspense>
            </ChunkBoundary>
          </div>
        </div>
      ) : null}

      {previousRoom && !turning ? (
        <button
          aria-label="Turn back to the previous room"
          className="pt__turn pt__turn--prev"
          onClick={() => turnTo(-1)}
          type="button"
        >
          <span aria-hidden="true">‹</span>
        </button>
      ) : null}

      {nextRoom && !turning ? (
        <button
          aria-label="Turn on to the next room"
          className="pt__turn pt__turn--next"
          onClick={() => turnTo(1)}
          type="button"
        >
          <span aria-hidden="true">›</span>
        </button>
      ) : null}
    </div>
  );
}
