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
  flipsFor,
  isRoomPath,
  normalizePath,
  readHistoryIndex,
  roomDistance,
  roomKeyForPath,
  type RoomId,
} from '../../content/rooms';
import { has3dSupport } from '../../lib/capabilities';
import { clamp, easePage } from '../../lib/easing';
import { useReducedMotionPref } from '../../lib/prefs';
import { playSound } from '../../lib/sound';

/* ---------------------------------------------------------------------------
   Page-turn engine.

   Two layers: `.pt__layer--under` always carries the live room, and while a turn
   runs a `.pt__layer--leaf` carries the room being left behind and hinges away
   to reveal it. The engine writes the hinge angle, progress, projected width and
   per-slice shading that pageturn.css consumes, so the shading stays tied to
   the angle frame by frame.

   Turns start in two ways:
   * a navigation (click, keyboard, room index) — the outgoing room is captured
     from the previous outlet, direction comes from the history index;
   * a pointer drag — the leaf lifts with the pointer first and only commits the
     navigation when the drag is far enough.
   --------------------------------------------------------------------------- */

const MAX_ANGLE = 96;
const TURN_MS = 620;
const PAPER_MS = 300;
const REDUCED_MS = 240;
const SLICES = 12;
const DRAG_START = 10;
const DRAG_COMMIT = 0.3;
const DRAG_SPAN = 0.45;

type FlipMode = 'auto' | 'drag' | 'settle' | 'cancel';

type Flip = {
  dir: 1 | -1;
  total: number;
  index: number;
  mode: FlipMode;
  fromP: number;
};

type View = {
  key: string;
  pathname: string;
  roomId: RoomId | null;
  historyIndex: number | null;
  current: ReactNode;
};

type Drag = {
  pointerId: number;
  startX: number;
  startY: number;
  dir: 1 | -1;
  target: string;
};

/** Scroll offset of the room currently on screen, so the leaf can inherit it. */
function readScroll(stage: HTMLElement): number {
  return (
    stage.querySelector<HTMLElement>('.pt__layer--under .room__scroll')?.scrollTop ?? 0
  );
}

export function PageTurnStage({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const reduced = useReducedMotionPref();
  const [has3d] = useState(has3dSupport);

  const stageRef = useRef<HTMLDivElement>(null);
  const slicesRef = useRef<HTMLElement[]>([]);
  const flipRef = useRef<Flip | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const gestureRef = useRef(false);

  const [flip, setFlipState] = useState<Flip | null>(null);
  const [leaf, setLeafState] = useState<{ content: ReactNode; scrollTop: number } | null>(null);

  const setFlip = useCallback((next: Flip | null) => {
    flipRef.current = next;
    setFlipState(next);
  }, []);

  const setLeaf = useCallback((content: ReactNode, scrollTop: number) => {
    setLeafState(content === null ? null : { content, scrollTop });
  }, []);

  const [view, setView] = useState<View>(() => ({
    key: location.key,
    pathname: location.pathname,
    roomId: roomKeyForPath(normalizePath(location.pathname)),
    historyIndex: readHistoryIndex(window.history.state),
    current: children,
  }));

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

    if (gestureRef.current) {
      setView(adopted);
    } else if (
      view.roomId !== null &&
      roomId !== null &&
      roomId !== view.roomId &&
      isRoomPath(location.pathname) &&
      isRoomPath(view.pathname)
    ) {
      const scrollTop = stageRef.current ? readScroll(stageRef.current) : 0;
      setView(adopted);
      setLeaf(view.current, scrollTop);
      setFlip({
        dir: directionFor(view.historyIndex, historyIndex),
        total: flipsFor(roomDistance(view.roomId, roomId)),
        index: 0,
        mode: 'auto',
        fromP: 0,
      });
    } else {
      setView(adopted);
      setLeaf(null, 0);
      setFlip(null);
    }
  }

  /* --- shading + the flip loop --------------------------------------------- */

  const applyProgress = useCallback((progress: number) => {
    const stage = stageRef.current;
    const active = flipRef.current;
    if (!stage || !active) return;

    const magnitude = MAX_ANGLE * easePage(progress);
    const radians = (magnitude * Math.PI) / 180;

    stage.style.setProperty('--pt-p', progress.toFixed(4));
    stage.style.setProperty('--pt-a', (active.dir * magnitude).toFixed(3));
    stage.style.setProperty('--pt-dir-sign', String(active.dir));
    stage.style.setProperty('--pt-cos', Math.abs(Math.cos(radians)).toFixed(4));

    const slices = slicesRef.current;
    for (let i = 0; i < slices.length; i += 1) {
      const across = (i + 0.5) / slices.length;
      const fromHinge = active.dir === 1 ? across : 1 - across;
      // the free edge is pulled first; the paper bows behind it
      const local = radians * (0.6 + 0.4 * fromHinge);
      const lit = Math.max(0, Math.cos(local));
      const dark = clamp((1 - lit) * (0.35 + 0.55 * fromHinge) * 0.85, 0, 0.8);
      const gloss =
        clamp(lit * lit * (0.35 - 0.25 * fromHinge), 0, 0.5) * clamp(magnitude / 24, 0, 1);
      slices[i].style.setProperty('--d', dark.toFixed(3));
      slices[i].style.setProperty('--g', gloss.toFixed(3));
    }
  }, []);

  const clearStage = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;
    stage.style.setProperty('--pt-p', '0');
    stage.style.setProperty('--pt-a', '0');
    stage.style.setProperty('--pt-cos', '1');
    for (const slice of slicesRef.current) {
      slice.style.setProperty('--d', '0');
      slice.style.setProperty('--g', '0');
    }
  }, []);

  const finish = useCallback(
    (committed: boolean) => {
      clearStage();
      gestureRef.current = false;
      dragRef.current = null;
      setLeaf(null, 0);
      setFlip(null);
      if (!committed) return;
      const active = document.activeElement;
      if (!active || active === document.body) stageRef.current?.focus();
    },
    [clearStage, setFlip, setLeaf],
  );

  useEffect(() => {
    if (!flip) return undefined;

    slicesRef.current = Array.from(
      stageRef.current?.querySelectorAll<HTMLElement>('.pt__slice') ?? [],
    );

    const audible = flip.mode === 'settle' || (flip.mode === 'auto' && flip.index === 0);
    if (audible) playSound('page-turn');

    if (flip.mode === 'drag') return undefined;

    let frame = 0;
    const from = flip.fromP;
    const cancel = flip.mode === 'cancel';
    const to = cancel ? 0 : 1;
    const span = Math.abs(to - from);
    const base = reduced ? REDUCED_MS : flip.index === 0 ? TURN_MS : PAPER_MS;
    const duration = Math.max(90, base * Math.max(0.3, span));
    const startedAt = performance.now();

    applyProgress(from);

    const step = (now: number) => {
      const t = clamp((now - startedAt) / duration, 0, 1);
      applyProgress(from + (to - from) * (reduced ? t : easePage(t)));

      if (t < 1) {
        frame = requestAnimationFrame(step);
        return;
      }

      if (cancel) {
        finish(false);
        return;
      }

      const current = flipRef.current;
      if (current && current.index < current.total - 1) {
        setFlip({ ...current, index: current.index + 1, mode: 'auto', fromP: 0 });
        return;
      }

      finish(true);
    };

    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [flip, reduced, applyProgress, finish, setFlip]);

  useEffect(() => {
    if (!leaf) return;
    const surface = stageRef.current?.querySelector<HTMLElement>(
      '.pt__layer--leaf .room__scroll',
    );
    if (surface) surface.scrollTop = leaf.scrollTop;
  }, [leaf]);

  /* --- warming the next room ---------------------------------------------- */

  /* The two neighbouring rooms, fetched shortly after every arrival, so the
     common turn lands on a room that is already there. */
  useEffect(() => {
    if (!view.roomId) return undefined;
    const timer = window.setTimeout(() => {
      preloadAdjacentPaths(view.pathname);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [view.pathname, view.roomId]);

  /* --- gestures ------------------------------------------------------------- */

  const targetFor = useCallback(
    (dir: 1 | -1): string | null =>
      view.roomId === null ? null : adjacentRoomPath(view.roomId, dir),
    [view.roomId],
  );

  const turnTo = useCallback(
    (dir: 1 | -1) => {
      const target = targetFor(dir);
      if (!target || flipRef.current) return;
      preloadPath(target);
      navigate(target);
    },
    [navigate, targetFor],
  );

  const handlePointerDown = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || flipRef.current) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('a, button, input, textarea, select')) return;
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      dir: 1,
      target: '',
    };
  }, []);

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const pending = dragRef.current;
      const stage = stageRef.current;
      if (!pending || pending.pointerId !== event.pointerId || !stage) return;

      const dx = event.clientX - pending.startX;
      const dy = event.clientY - pending.startY;

      if (!gestureRef.current) {
        if (Math.abs(dx) < DRAG_START || Math.abs(dx) < Math.abs(dy)) return;
        const dir: 1 | -1 = dx < 0 ? 1 : -1;
        const target = targetFor(dir);
        if (!target) {
          dragRef.current = null;
          return;
        }
        gestureRef.current = true;
        pending.dir = dir;
        pending.target = target;
        preloadPath(target);
        stage.dataset.dragging = 'true';
        stage.setPointerCapture(event.pointerId);
        setLeaf(view.current, readScroll(stage));
        setFlip({ dir, total: 1, index: 0, mode: 'drag', fromP: 0 });
      }

      applyProgress(clamp(Math.abs(dx) / (stage.clientWidth * DRAG_SPAN), 0, 1));
    },
    [applyProgress, setFlip, setLeaf, targetFor, view],
  );

  const endDrag = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const active = dragRef.current;
      const stage = stageRef.current;
      if (!active || active.pointerId !== event.pointerId) return;

      dragRef.current = null;
      stage?.removeAttribute('data-dragging');

      const current = flipRef.current;
      const progress = stage
        ? clamp(Math.abs(event.clientX - active.startX) / (stage.clientWidth * DRAG_SPAN), 0, 1)
        : 0;

      if (!gestureRef.current || !current) {
        gestureRef.current = false;
        return;
      }

      if (progress >= DRAG_COMMIT) {
        playSound('page-turn');
        setFlip({ ...current, mode: 'settle', fromP: progress, index: 0, total: 1 });
        navigate(active.target);
      } else {
        setFlip({ ...current, mode: 'cancel', fromP: progress });
      }
    },
    [navigate, setFlip],
  );

  /* --- keyboard ------------------------------------------------------------- */

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const active = document.activeElement as HTMLElement | null;
      if (active?.closest('.entrance, .reading, .toc')) return;
      if (active?.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (flipRef.current) return;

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
  }, [turnTo]);

  const nextRoom = targetFor(1);
  const previousRoom = targetFor(-1);
  const dir = flip?.dir ?? 1;

  /* Shown wherever a chunk has not arrived yet — under the turning leaf, and
     on the leaf itself when a turn overtakes a room still being fetched. */
  const pending = <div className="pt__loading">Setting the page…</div>;

  return (
    <div
      aria-label="Archive pages"
      className="pt"
      data-3d={has3d ? 'on' : 'off'}
      data-dir={dir}
      data-motion={reduced ? 'reduced' : 'full'}
      id="main-content"
      ref={stageRef}
      role="region"
      tabIndex={-1}
      onPointerCancel={endDrag}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
    >
      <div
        className="pt__layer pt__layer--under"
        data-idle={flip ? 'false' : 'true'}
        key={view.roomId ?? 'missing'}
      >
        {/* A room that has not been fetched yet suspends here rather than
            taking the whole stage down, so the leaf keeps turning over it. */}
        <ChunkBoundary>
          <Suspense fallback={pending}>{children}</Suspense>
        </ChunkBoundary>
        {flip && flip.mode === 'drag' ? (
          <div aria-hidden="true" className="pt__pageblock" />
        ) : null}
      </div>

      <div aria-hidden="true" className="pt__cast" />

      {flip && leaf ? (
        <div aria-hidden="true" className="pt__layer pt__layer--leaf" data-leaf={dir === 1 ? 'fwd' : 'back'}>
          <div className="pt__face">
            <ChunkBoundary>
              <Suspense fallback={pending}>{flip.index === 0 ? leaf.content : null}</Suspense>
            </ChunkBoundary>
          </div>
          <div className="pt__face pt__face--back" />
          <div className="pt__slices">
            {Array.from({ length: SLICES }, (_, index) => (
              <span className="pt__slice" key={index} />
            ))}
          </div>
          <span className="pt__thickness" />
        </div>
      ) : null}

      {previousRoom && !flip ? (
        <button
          aria-label="Turn back to the previous room"
          className="pt__peel pt__peel--prev"
          onClick={() => turnTo(-1)}
          type="button"
        >
          <span aria-hidden="true" className="pt__peel-face" />
          <span aria-hidden="true" className="pt__peel-glyph">
            ‹
          </span>
          <span className="pt__peel-label">Back</span>
        </button>
      ) : null}

      {nextRoom && !flip ? (
        <button
          aria-label="Turn on to the next room"
          className="pt__peel pt__peel--next"
          onClick={() => turnTo(1)}
          type="button"
        >
          <span aria-hidden="true" className="pt__peel-face" />
          <span aria-hidden="true" className="pt__peel-glyph">
            ›
          </span>
          <span className="pt__peel-label">Onward</span>
        </button>
      ) : null}
    </div>
  );
}
