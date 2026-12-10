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
import { easePage, easePageOut } from '../../lib/easing';
import { hasWebGL } from '../../lib/capabilities';
import { useReducedMotionPref } from '../../lib/prefs';
import type { CurlSession } from './curl';
import { warmSlot } from './curl/warmSlot';
import {
  classifyMove,
  classifyWheel,
  commitDuration,
  createTurnGate,
  directionForDelta,
  grabZoneFor,
  progressFor,
  pushSample,
  returnDuration,
  shouldCommit,
  slopForZone,
  spanForGrab,
  SWIPE_IDLE_MS,
  SWIPE_TURN_PX,
  velocityOf,
  type GateDecision,
  type GrabZone,
  type TurnGate,
  type VelocitySample,
} from './gesture';

/* ---------------------------------------------------------------------------
   Page-turn engine — full-screen page curl, finger-driven.

   Drag anywhere on the page: once horizontal intent locks, the target room's
   URL is pushed and the WebGL sheet's progress tracks the pointer exactly —
   pause midway and the page underneath shows through. The span is derived
   from the grab point so the fold sweeps at finger speed and reaching the
   opposite edge finishes the turn. Edge and corner grabs lock sooner with a
   shorter sweep, so a tablet finger resting on the page edge needs only a
   small flick. Release commits past a threshold (or a flick) or springs the
   sheet back. Arrow keys, the side arrows and browser history still run a
   short automatic turn.

   Reduced motion, a missing WebGL context, or a failed capture fall back to
   a short crossfade. Navigation is never blocked.
   --------------------------------------------------------------------------- */

const TURN_MS = 480;
const FADE_MS = 180;
const FRAMES_BEFORE_SWAP = 1;

type View = {
  key: string;
  pathname: string;
  roomId: RoomId | null;
  historyIndex: number | null;
  current: ReactNode;
};

type PendingTurn = {
  adopted: View;
  /** Where the finger started — restored if the turn springs back. */
  originPath: string;
  dir: 1 | -1;
  distance: number;
  /** finger-driven turn: resolve when the gesture releases */
  gate?: TurnGate;
};

type DragState = {
  pointerId: number;
  startX: number;
  startY: number;
  startT: number;
  dir: 1 | -1 | null;
  locked: boolean;
  abandoned: boolean;
  /** Where the finger landed — edges/corners use a shorter slop and span. */
  zone: GrabZone;
  gate: TurnGate | null;
  samples: VelocitySample[];
  span: number;
  target: string | null;
  /** Path at lock time — where a spring-back returns. */
  originPath: string;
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

/** Fire-and-forget warm rasterise of the outgoing shell (lazy curl chunk). */
function beginWarmCapture(): void {
  if (warmSlot.inFlight || warmSlot.canvas) return;
  void import('./curl')
    .then((module) => module.beginWarmCapture())
    .catch(() => undefined);
}

/** Drop any warm bitmap (no-op until the curl chunk has been loaded). */
function invalidateWarmCapture(): void {
  warmSlot.clear();
}

/**
 * Wait until the swapped-in room has actually rendered — not the Suspense
 * fallback (`Setting the page…`). The curl's floor capture must rasterise the
 * real room; capturing the fallback would freeze a blank sheet into the turn.
 */
function waitUntilRoomReady(timeoutMs = 1200): Promise<void> {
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
  const dragRef = useRef<DragState | null>(null);
  const gateRef = useRef<TurnGate | null>(null);
  /** Spring-back and other force-instant lands: skip the curl on the next adopt. */
  const instantNavRef = useRef(false);
  /** One sheet paint per frame — high-Hz mice must not stack GL draws. */
  const paintRafRef = useRef(0);
  const pendingPaintRef = useRef(0);
  /** Trackpad swipe fired a turn; hold until the stage is idle again. */
  const swipeLockRef = useRef(false);
  const swipeAccRef = useRef({ acc: 0, lastT: 0 });

  const [view, setViewState] = useState<View>(() => ({
    key: location.key,
    pathname: location.pathname,
    roomId: roomKeyForPath(normalizePath(location.pathname)),
    historyIndex: readHistoryIndex(window.history.state),
    current: children,
  }));
  const [pending, setPendingState] = useState<PendingTurn | null>(null);
  const [leaf, setLeafState] = useState<{ content: ReactNode; scrollTop: number } | null>(null);
  const [dragging, setDragging] = useState(false);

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
    const instant = instantNavRef.current;
    instantNavRef.current = false;
    const curlable = roomChange && !reduced && webgl && !instant;
    const gate = gateRef.current;

    if (sessionRef.current) {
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
          originPath: view.pathname,
          dir,
          distance: roomDistance(fromRoom, toRoom),
          gate: gate ?? undefined,
        });
      }
    } else if (roomChange && !pendingRef.current) {
      const scrollTop = stageRef.current ? readScroll(stageRef.current) : 0;
      setLeaf(view.current, scrollTop);
      setView(adopted);
      if (gate) {
        /* No WebGL (or an instant land): resolve the finger so the drag does not hang. */
        gate.release({ commit: true, p: 1, v: 0 });
        gateRef.current = null;
      }
    } else {
      if (pendingRef.current) setPending(null);
      setLeaf(null, 0);
      setView(adopted);
      if (gate) {
        gate.release({ commit: false, p: 0, v: 0 });
        gateRef.current = null;
      }
    }
  }

  /* --- the turn ------------------------------------------------------------ */

  useEffect(() => {
    if (!pending) return undefined;
    let cancelled = false;

    const landWithFade = () => {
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
        await nextFrames(8);
      }
      session.abort();
      session.destroy();
      if (sessionRef.current === session) sessionRef.current = null;
      setPending(null);
      invalidateWarmCapture();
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
          if (pending.gate) {
            pending.gate.release({ commit: false, p: 0, v: 0 });
            if (gateRef.current === pending.gate) gateRef.current = null;
          }
          return;
        }

        session.mount();
        sessionRef.current = session;
        /* Hand the sheet to the finger immediately — buffered progress paints
           on attach, and later moves render through sessionRef. The floor
           rasterise runs in the background and never blocks tracking. */
        if (pending.gate) pending.gate.attach(session);

        await nextFrames(FRAMES_BEFORE_SWAP);
        if (cancelled || pendingRef.current !== pending) {
          session.abort();
          session.destroy();
          sessionRef.current = null;
          return;
        }

        setView(pending.adopted);

        if (pending.gate) {
          const gate = pending.gate;
          /* Floor capture races the finger: fail → spring-back; success just
             swaps the texture under the already-tracking sheet. */
          const floorReady = (async () => {
            await nextFrames(FRAMES_BEFORE_SWAP);
            await waitUntilRoomReady();
            if (cancelled || pendingRef.current !== pending) return false;
            const ok = await session.captureIncoming();
            if (!ok && !cancelled && pendingRef.current === pending) {
              gate.release({ commit: false, p: 0, v: 0 });
              if (gateRef.current === gate) gateRef.current = null;
            }
            return ok;
          })();

          const decision: GateDecision = await gate.wait();
          if (gateRef.current === gate) gateRef.current = null;
          if (cancelled) return;

          const floorOk = await floorReady;
          if (cancelled) return;

          if (decision.commit) {
            if (!floorOk) {
              /* No floor bitmap: fade the sheet off the already-swapped room
                 instead of settling a black/ivory peel. */
              await finishWith(session, true);
              return;
            }
            const duration = commitDuration(decision.p, decision.v);
            await session.settle(1, duration, easePage);
            if (cancelled) return;
            await finishWith(session, false);
          } else {
            const duration = returnDuration(decision.p);
            await session.settle(0, duration, easePageOut);
            if (cancelled) return;
            await finishWith(session, false);
            /* Spring-back: restore the room the finger left, without re-curling. */
            instantNavRef.current = true;
            intentDirRef.current = null;
            navigate(pending.originPath, { replace: true });
          }
          return;
        }

        /* Automatic turn (arrow/key/history): needs the floor before animating. */
        await nextFrames(FRAMES_BEFORE_SWAP);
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
        if (pending.gate) {
          pending.gate.release({ commit: false, p: 0, v: 0 });
          if (gateRef.current === pending.gate) gateRef.current = null;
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
      if (pending.gate) {
        pending.gate.release({ commit: false, p: 0, v: 0 });
        if (gateRef.current === pending.gate) gateRef.current = null;
      }
    };
  }, [pending, setView, setPending, setLeaf, navigate]);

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

  const endDragVisual = useCallback(() => {
    const stage = stageRef.current;
    if (stage) {
      /* Hand scrolling back to the room once the finger lifts. */
      stage.style.touchAction = '';
      stage.style.userSelect = '';
      delete stage.dataset.zone;
    }
    if (paintRafRef.current) {
      cancelAnimationFrame(paintRafRef.current);
      paintRafRef.current = 0;
    }
    dragRef.current = null;
    setDragging(false);
  }, []);

  /** Coalesce sheet paints to one GL draw per animation frame. */
  const schedulePaint = useCallback((progress: number) => {
    pendingPaintRef.current = progress;
    if (paintRafRef.current) return;
    paintRafRef.current = requestAnimationFrame(() => {
      paintRafRef.current = 0;
      sessionRef.current?.render(pendingPaintRef.current);
    });
  }, []);

  /** Flush any coalesced paint immediately (release / settle must not lag a frame). */
  const flushPaint = useCallback(() => {
    if (paintRafRef.current) {
      cancelAnimationFrame(paintRafRef.current);
      paintRafRef.current = 0;
    }
    sessionRef.current?.render(pendingPaintRef.current);
  }, []);

  const handlePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (reduced || !webgl) return;
      if (event.button !== 0 || pendingRef.current || sessionRef.current || leaf) return;
      /* One finger at a time — a second contact must not steal the gesture. */
      if (dragRef.current) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('a, button, input, textarea, select, [contenteditable="true"]')) {
        return;
      }
      const stage = event.currentTarget;
      const isCoarse =
        event.pointerType === 'touch' || event.pointerType === 'pen';
      const zone = grabZoneFor(
        event.clientX,
        event.clientY,
        window.innerWidth,
        window.innerHeight,
        isCoarse,
      );
      /* Hover/drag affordance: CSS shows `grab` on edge/corner zones. */
      stage.dataset.zone = zone;
      dragRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startT: performance.now(),
        dir: null,
        locked: false,
        abandoned: false,
        zone,
        gate: null,
        samples: [],
        span: 0,
        target: null,
        originPath: viewRef.current?.pathname ?? '/',
      };
      setDragging(true);
      /* Vertical scroll must stay natural: a centre touch never claims the
         surface, never captures the pointer, and never starts a rasterise.
         Only an edge/corner contact (already claimed by touchstart) or a
         mouse (no touch scroll) takes over here. Horizontal lock upgrades
         the rest in handlePointerMove. */
      if (!isCoarse || zone !== 'center') {
        stage.style.touchAction = 'none';
        stage.style.userSelect = 'none';
        beginWarmCapture();
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          /* capture is a nicety; move/up still fire on the stage */
        }
      }
    },
    [reduced, webgl, leaf],
  );

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const stage = event.currentTarget;
      /* Hover affordance before the button goes down: edge/corner → grab. */
      if (!dragRef.current && event.pointerType === 'mouse') {
        if (!reduced && webgl) {
          const zone = grabZoneFor(
            event.clientX,
            event.clientY,
            window.innerWidth,
            window.innerHeight,
            false,
          );
          if (stage.dataset.zone !== zone) stage.dataset.zone = zone;
        }
        return;
      }

      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId || drag.abandoned) return;
      /* Before lock: another turn owns the stage. After lock: keep tracking
         even while the sheet prepares — the gate buffers until it attaches. */
      if (!drag.locked && (pendingRef.current || sessionRef.current)) return;

      /* Coalesced events give the sheet every intermediate sample on tablets
         that report 120Hz+ touches — the fold follows the finger without
         skipping frames between React's synthetic events. */
      const native = event.nativeEvent as PointerEvent & {
        getCoalescedEvents?: () => PointerEvent[];
      };
      let moves: Array<{ clientX: number; clientY: number; t: number }>;
      try {
        const coalesced = native.getCoalescedEvents?.();
        if (coalesced && coalesced.length > 0) {
          moves = coalesced.map((e) => ({
            clientX: e.clientX,
            clientY: e.clientY,
            t: e.timeStamp,
          }));
        } else {
          moves = [
            { clientX: event.clientX, clientY: event.clientY, t: performance.now() },
          ];
        }
      } catch {
        moves = [
          { clientX: event.clientX, clientY: event.clientY, t: performance.now() },
        ];
      }

      const last = moves[moves.length - 1];
      const dx = last.clientX - drag.startX;
      const dy = last.clientY - drag.startY;

      if (!drag.locked) {
        const kind = classifyMove(dx, dy, slopForZone(drag.zone));
        if (kind === 'abandon') {
          drag.abandoned = true;
          invalidateWarmCapture();
          try {
            event.currentTarget.releasePointerCapture(event.pointerId);
          } catch {
            /* already released */
          }
          endDragVisual();
          return;
        }
        if (kind !== 'lock') return;

        const dir = directionForDelta(dx);
        const target = targetFor(dir);
        if (!target) {
          drag.abandoned = true;
          invalidateWarmCapture();
          try {
            event.currentTarget.releasePointerCapture(event.pointerId);
          } catch {
            /* already released */
          }
          endDragVisual();
          return;
        }

        drag.locked = true;
        drag.dir = dir;
        drag.target = target;
        /* Span from the grab point: a sweep to the opposite edge finishes
           the turn; the fold moves at roughly finger speed. Edges and
           corners use a shorter sweep so a small flick completes. */
        drag.span = spanForGrab(window.innerWidth, drag.startX, dir, drag.zone);
        drag.gate = createTurnGate();
        gateRef.current = drag.gate;
        intentDirRef.current = dir;
        /* Claim the surface only once horizontal intent is proven — a
           centre drag that never locked never stole vertical scrolling. */
        stage.style.touchAction = 'none';
        stage.style.userSelect = 'none';
        beginWarmCapture();
        try {
          event.currentTarget.setPointerCapture(drag.pointerId);
        } catch {
          /* already captured, or capture unavailable */
        }
        preloadPath(target);
        /* Seed the gate with the progress already under the finger so the
           first painted frame is not stuck at 0. */
        drag.gate.buffer(progressFor(dx, dir, drag.span));
        /* Push the URL; the adopt path starts the sheet and attaches the gate. */
        navigate(target);
        return;
      }

      if (!drag.gate || drag.dir === null) return;
      const progress = progressFor(dx, drag.dir, drag.span);
      drag.gate.buffer(progress);
      /* Live sheet: one coalesced paint per frame for zero-lag tracking
         without stacking GL draws on a high-Hz mouse. The gate only stores
         while unattached; once attached both point at the same session. */
      schedulePaint(progress);

      for (const sample of moves) {
        const sampleAdvance =
          drag.dir === 1
            ? -(sample.clientX - drag.startX)
            : sample.clientX - drag.startX;
        drag.samples = pushSample(drag.samples, sample.t, sampleAdvance);
      }
    },
    [navigate, targetFor, endDragVisual, schedulePaint, reduced, webgl],
  );

  const releaseDrag = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      endDragVisual();

      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        /* already released */
      }

      if (!drag.locked || !drag.gate) {
        invalidateWarmCapture();
        return;
      }

      const dx = event.clientX - drag.startX;
      const progress =
        drag.dir !== null ? progressFor(dx, drag.dir, drag.span) : 0;
      const velocity = cancelled ? 0 : velocityOf(drag.samples);
      const decision: GateDecision = cancelled
        ? { commit: false, p: progress, v: 0 }
        : { commit: shouldCommit(progress, velocity), p: progress, v: velocity };

      /* Keep the gate's buffered progress in sync so attach paints the right
         frame, and paint the live sheet once at the release position so
         settle starts under the finger rather than at the last move. */
      drag.gate.buffer(progress);
      flushPaint();
      drag.gate.release(decision);
      if (gateRef.current === drag.gate) gateRef.current = null;

      if (!decision.commit) {
        const live = sessionRef.current;
        const waiting = pendingRef.current;
        if (!live && !waiting) {
          /* Sheet never came up — spring back ourselves. */
          instantNavRef.current = true;
          intentDirRef.current = null;
          navigate(drag.originPath, { replace: true });
        }
        /* Otherwise the turn effect settles to 0 and restores originPath. */
      }
    },
    [navigate, endDragVisual, flushPaint],
  );

  const handlePointerUp = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => releaseDrag(event, false),
    [releaseDrag],
  );

  const handlePointerCancel = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => releaseDrag(event, true),
    [releaseDrag],
  );

  /* Capture can be revoked by the browser (scroll takeover, window blur
     switches). Treat it like a cancel so the gesture never hangs open. */
  const handleLostCapture = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      releaseDrag(event, true);
    },
    [releaseDrag],
  );

  /* Window blur while a finger is down: same as pointer cancel. */
  useEffect(() => {
    if (!dragging) return undefined;
    const onBlur = () => {
      const drag = dragRef.current;
      if (!drag) return;
      if (drag.locked && drag.gate) {
        const progress =
          drag.dir !== null
            ? progressFor(0, drag.dir, drag.span)
            : 0;
        drag.gate.buffer(progress);
        drag.gate.release({ commit: false, p: progress, v: 0 });
        if (gateRef.current === drag.gate) gateRef.current = null;
        if (!sessionRef.current && !pendingRef.current) {
          instantNavRef.current = true;
          intentDirRef.current = null;
          navigate(drag.originPath, { replace: true });
        }
      } else {
        invalidateWarmCapture();
      }
      endDragVisual();
    };
    window.addEventListener('blur', onBlur);
    return () => window.removeEventListener('blur', onBlur);
  }, [dragging, endDragVisual, navigate]);

  /* Claim edge/corner contacts at touchstart — before the browser can begin
     a vertical pan. `touch-action` on pointerdown is one frame late and does
     not bind the gesture already under way; a non-passive preventDefault
     does. Centre taps are left alone so room scrolling keeps working. */
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || reduced || !webgl) return undefined;

    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 1) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('a, button, input, textarea, select, [contenteditable="true"]')) {
        return;
      }
      const touch = event.touches[0];
      const zone = grabZoneFor(
        touch.clientX,
        touch.clientY,
        window.innerWidth,
        window.innerHeight,
        true,
      );
      if (zone !== 'center') event.preventDefault();
    };

    stage.addEventListener('touchstart', onTouchStart, { passive: false });
    return () => stage.removeEventListener('touchstart', onTouchStart);
  }, [reduced, webgl]);

  /* Trackpad / mouse horizontal swipe: accumulate wheel deltaX and turn once
     past SWIPE_TURN_PX. Vertical-dominant wheel events are left alone so
     ordinary scrolling keeps working; horizontal scrollers (graphs, code)
     and interactive targets are exempt. */
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || reduced || !webgl) return undefined;

    const insideHorizontalScroller = (node: Element | null): boolean => {
      let el: Element | null = node;
      while (el && el !== stage) {
        if (el instanceof HTMLElement) {
          const ox = el.style.overflowX || getComputedStyle(el).overflowX;
          if (
            (ox === 'auto' || ox === 'scroll') &&
            el.scrollWidth > el.clientWidth + 1
          ) {
            return true;
          }
        }
        el = el.parentElement;
      }
      return false;
    };

    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey) return; /* pinch zoom */
      if (
        swipeLockRef.current ||
        dragRef.current ||
        pendingRef.current ||
        sessionRef.current ||
        leaf
      ) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (target?.closest('a, button, input, textarea, select, [contenteditable="true"]')) {
        return;
      }
      if (insideHorizontalScroller(target)) return;

      /* Normalise deltaMode: 0 = pixel, 1 = line (~16px), 2 = page. */
      const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerWidth : 1;
      let dx = event.deltaX * scale;
      let dy = event.deltaY * scale;
      /* Some mice report horizontal intent as shift + vertical wheel. */
      if (event.shiftKey && dx === 0) {
        dx = dy;
        dy = 0;
      }

      const kind = classifyWheel(dx, dy);
      const now = performance.now();
      const slot = swipeAccRef.current;
      if (now - slot.lastT > SWIPE_IDLE_MS) slot.acc = 0;
      slot.lastT = now;

      if (kind === null) {
        /* Ordinary scroll: never accumulate, never preventDefault. */
        slot.acc = 0;
        return;
      }

      slot.acc += dx;
      if (Math.abs(slot.acc) < SWIPE_TURN_PX) return;

      const dir = kind;
      slot.acc = 0;
      const stageEl = stageRef.current;
      if (!stageEl) return;
      /* Only claim the gesture once we are actually turning. */
      event.preventDefault();
      swipeLockRef.current = true;
      turnTo(dir);
    };

    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => stage.removeEventListener('wheel', onWheel);
  }, [reduced, webgl, turnTo, leaf]);

  /* Release the swipe lock once the stage is idle again. */
  useEffect(() => {
    if (pending === null && !leaf && !sessionRef.current && !dragRef.current) {
      swipeLockRef.current = false;
      swipeAccRef.current = { acc: 0, lastT: 0 };
    }
  }, [pending, leaf]);

  /* --- keyboard ------------------------------------------------------------- */

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      /* The cover seals the book until the reader enters: focus usually sits
         on its Enter control, but a click can leave it on `body`, so ask
         whether the cover exists rather than where focus landed. */
      if (document.querySelector('.entrance')) return;
      const active = document.activeElement as HTMLElement | null;
      if (active?.closest('.reading, .toc')) return;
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
      data-drag={dragging ? '1' : '0'}
      data-motion={reduced ? 'reduced' : 'full'}
      id="main-content"
      ref={stageRef}
      role="region"
      tabIndex={-1}
      onDragStart={(event) => event.preventDefault()}
      onPointerCancel={handlePointerCancel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onLostPointerCapture={handleLostCapture}
      onPointerLeave={(event) => {
        if (!dragRef.current) delete event.currentTarget.dataset.zone;
      }}
    >
      <div
        className="pt__layer pt__layer--under"
        data-idle={turning ? 'false' : 'true'}
        key={view.roomId ?? 'missing'}
      >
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
