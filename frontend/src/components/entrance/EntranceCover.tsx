import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useReducedMotionPref } from '../../lib/prefs';
import { site } from '../../content/site';
import type { CurlSession } from '../pageturn/curl';

type CurlModule = typeof import('../pageturn/curl');

type Stage = 'idle' | 'opening' | 'curling' | 'done';
/** Journey of the golden star across the cover. */
type StarPhase = 'hidden' | 'cross' | 'sparkle' | 'travel' | 'jump' | 'rest';

const OPEN_MS = 1100;
const FAST_OPEN_MS = 520;
const REDUCED_OPEN_MS = 280;

const CROSS_MS = 1400;
const SPARKLE_MS = 560;
const TRAVEL_MS = 950;
const JUMP_MS = 480;

/**
 * The clone is a brand-new node, so entrance CSS animations would replay
 * mid-rasterise. Restyle it as a reduced-motion cover: still, fully painted.
 */
function freezeCoverClone(clone: HTMLElement) {
  clone.setAttribute('data-motion', 'reduced');
}

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
}

function animateValue(
  from: number,
  to: number,
  durationMs: number,
  ease: (t: number) => number,
  apply: (value: number) => void,
): Promise<void> {
  return new Promise((resolve) => {
    const start = performance.now();
    const tick = (now: number) => {
      const t = durationMs <= 0 ? 1 : Math.min(1, (now - start) / durationMs);
      apply(from + (to - from) * ease(t));
      if (t < 1) requestAnimationFrame(tick);
      else resolve();
    };
    requestAnimationFrame(tick);
  });
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

type StarPoint = { x: number; y: number };

function measureJourney(root: HTMLElement, wordmark: HTMLElement): {
  from: StarPoint;
  to: StarPoint;
  nearCorner: StarPoint;
  rest: StarPoint;
} {
  const r = root.getBoundingClientRect();
  const w = wordmark.getBoundingClientRect();
  /* B is the left edge of the wordmark, E the right — letter positions are
     not measured individually so BARBIE itself never has to animate. */
  const y = w.top - r.top + w.height * 0.48;
  const from = { x: w.left - r.left + w.width * 0.05, y };
  const to = { x: w.left - r.left + w.width * 0.95, y };
  const inset = Math.max(36, Math.min(r.width, r.height) * 0.055);
  const rest = { x: r.width - inset, y: r.height - inset };
  const nearCorner = { x: rest.x - Math.min(72, r.width * 0.1), y: rest.y - Math.min(72, r.height * 0.12) };
  return { from, to, nearCorner, rest };
}

/**
 * The entrance: a full-screen antique-ivory cover carrying the pink BARBIE
 * wordmark, "The Mysteries of a Philosopher" beneath it, gold ornamental
 * borders, and ONE luminous golden star — the only invitation to enter.
 *
 * The star crosses the name from B to E, sparkles at E, then travels to the
 * page-flip corner with a single gentle jump and blinks there. Tapping it
 * lifts the cover with the archive's own page-curl. Reduced motion, or a
 * browser without WebGL, falls back to the book board swinging open.
 */
export function EntranceCover({ onEnter }: { onEnter: () => void }) {
  const reduced = useReducedMotionPref();
  const [stage, setStage] = useState<Stage>('idle');
  const [fast, setFast] = useState(false);
  const [starPhase, setStarPhase] = useState<StarPhase>('hidden');
  const rootRef = useRef<HTMLDivElement>(null);
  const starRef = useRef<HTMLButtonElement>(null);
  const wordmarkRef = useRef<HTMLParagraphElement>(null);
  const busyRef = useRef(false);
  const starBusyRef = useRef(false);
  const sessionRef = useRef<CurlSession | null>(null);
  const curlRef = useRef<Promise<CurlModule> | null>(null);

  /* Pull the curl engine in while the reader looks at the cover. */
  useEffect(() => {
    if (reduced) return;
    curlRef.current = import('../pageturn/curl');
    void curlRef.current.then((curl) => curl.warmCaptureFonts());
  }, [reduced]);

  /* --- the star's journey -------------------------------------------------- */

  useEffect(() => {
    if (stage !== 'idle' || starBusyRef.current) return undefined;
    let cancelled = false;

    const place = (point: StarPoint) => {
      const star = starRef.current;
      if (!star) return;
      star.style.left = `${point.x}px`;
      star.style.top = `${point.y}px`;
    };

    const run = async () => {
      const root = rootRef.current;
      const wordmark = wordmarkRef.current;
      if (!root || !wordmark || cancelled) return;
      starBusyRef.current = true;

      const path = measureJourney(root, wordmark);

      if (reduced) {
        place(path.rest);
        if (!cancelled) setStarPhase('rest');
        starBusyRef.current = false;
        return;
      }

      /* Let the wordmark fade in before the star sets out. */
      await wait(750);
      if (cancelled) {
        starBusyRef.current = false;
        return;
      }

      place(path.from);
      setStarPhase('cross');
      await animateValue(path.from.x, path.to.x, CROSS_MS, easeInOut, (x) => {
        const star = starRef.current;
        if (star) star.style.left = `${x}px`;
      });
      if (cancelled) {
        starBusyRef.current = false;
        return;
      }

      setStarPhase('sparkle');
      await wait(SPARKLE_MS);
      if (cancelled) {
        starBusyRef.current = false;
        return;
      }

      setStarPhase('travel');
      await Promise.all([
        animateValue(path.to.x, path.nearCorner.x, TRAVEL_MS, easeInOut, (x) => {
          const star = starRef.current;
          if (star) star.style.left = `${x}px`;
        }),
        animateValue(path.to.y, path.nearCorner.y, TRAVEL_MS, easeInOut, (y) => {
          const star = starRef.current;
          if (star) star.style.top = `${y}px`;
        }),
      ]);
      if (cancelled) {
        starBusyRef.current = false;
        return;
      }

      /* One gentle jump: rise, then settle onto the page-flip corner. */
      setStarPhase('jump');
      const fromX = path.nearCorner.x;
      const fromY = path.nearCorner.y;
      const toX = path.rest.x;
      const toY = path.rest.y;
      const midX = (fromX + toX) / 2;
      const midY = Math.min(fromY, toY) - 36;
      await animateValue(0, 1, JUMP_MS, easeInOut, (t) => {
        const star = starRef.current;
        if (!star) return;
        /* Quadratic arc through midX/midY. */
        const u = 1 - t;
        const x = u * u * fromX + 2 * u * t * midX + t * t * toX;
        const y = u * u * fromY + 2 * u * t * midY + t * t * toY;
        star.style.left = `${x}px`;
        star.style.top = `${y}px`;
      });
      if (cancelled) {
        starBusyRef.current = false;
        return;
      }

      place(path.rest);
      setStarPhase('rest');
      starBusyRef.current = false;
    };

    void run();

    return () => {
      cancelled = true;
    };
  }, [stage, reduced]);

  /* --- the book-board fallback -------------------------------------------- */

  useEffect(() => {
    if (stage !== 'opening') return undefined;

    const openMs = reduced ? REDUCED_OPEN_MS : fast ? FAST_OPEN_MS : OPEN_MS;
    const timer = window.setTimeout(() => setStage('done'), openMs);
    return () => window.clearTimeout(timer);
  }, [stage, reduced, fast]);

  useEffect(() => {
    if (stage !== 'done') return undefined;
    const timer = window.setTimeout(onEnter, 40);
    return () => window.clearTimeout(timer);
  }, [stage, onEnter]);

  useEffect(
    () => () => {
      sessionRef.current?.destroy();
      sessionRef.current = null;
    },
    [],
  );

  const openBoard = useCallback((isFast: boolean) => {
    setFast(isFast);
    setStage('opening');
  }, []);

  const openSheet = useCallback(
    async (isFast: boolean): Promise<boolean> => {
      const cover = rootRef.current;
      const shell = document.querySelector<HTMLElement>('.shell');
      if (!cover || !shell) return false;

      let curl: CurlModule;
      try {
        curl = await (curlRef.current ?? import('../pageturn/curl'));
      } catch {
        return false;
      }

      const session = await curl.prepareCurl(1, {
        outgoing: { root: cover, prepareClone: freezeCoverClone },
        incoming: { root: shell },
      });
      if (!session) return false;

      sessionRef.current = session;
      setStage('curling');
      session.mount();
      cover.style.visibility = 'hidden';

      const floored = await session.captureIncoming();
      if (!floored) {
        session.destroy();
        sessionRef.current = null;
        cover.style.visibility = '';
        return false;
      }

      await session.animate(isFast ? FAST_OPEN_MS : OPEN_MS);
      session.destroy();
      sessionRef.current = null;
      onEnter();
      return true;
    },
    [onEnter],
  );

  const begin = useCallback(
    (isFast: boolean) => {
      if (busyRef.current) return;
      busyRef.current = true;

      if (reduced) {
        openBoard(isFast);
        return;
      }

      void openSheet(isFast).then((usedSheet) => {
        if (!usedSheet) openBoard(isFast);
      });
    },
    [reduced, openBoard, openSheet],
  );

  const enter = useCallback(() => begin(false), [begin]);
  const enterFast = useCallback(() => begin(true), [begin]);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        enterFast();
        return;
      }
      /* The cover holds one control: keep focus on the star while open. */
      if (event.key === 'Tab' && stage === 'idle') {
        event.preventDefault();
        starRef.current?.focus();
      }
    },
    [enterFast, stage],
  );

  return (
    <div
      aria-label={site.masthead}
      aria-modal="true"
      className="entrance"
      data-fast={fast ? '1' : undefined}
      data-motion={reduced ? 'reduced' : 'full'}
      data-stage={stage}
      data-star-phase={starPhase}
      inert={stage === 'idle' ? undefined : true}
      onKeyDown={handleKeyDown}
      ref={rootRef}
      role="dialog"
    >
      <div className="entrance__leaf">
        <span aria-hidden="true" className="entrance__frame" />
        <span aria-hidden="true" className="entrance__frame entrance__frame--inner" />
        <span aria-hidden="true" className="entrance__corner entrance__corner--tl" />
        <span aria-hidden="true" className="entrance__corner entrance__corner--tr" />
        <span aria-hidden="true" className="entrance__corner entrance__corner--bl" />
        <span aria-hidden="true" className="entrance__corner entrance__corner--br" />
        <span aria-hidden="true" className="entrance__spine" />

        <div className="entrance__card">
          <span aria-hidden="true" className="entrance__rule entrance__rule--top" />
          <p aria-hidden="true" className="entrance__wordmark" ref={wordmarkRef}>
            {site.masthead}
          </p>
          <p aria-hidden="true" className="entrance__subtitle">
            {site.subtitle}
          </p>
          <span aria-hidden="true" className="entrance__rule" />
        </div>

        {/* The single invitation: one golden star that has finished its journey
            rests at the page-flip corner and blinks. Tap → page curl.
            autoFocus puts focus here the moment the dialog opens, so Escape
            works before the first Tab (the keydown handler lives on the
            cover, not the document). */}
        <button
          aria-label="Enter the archive"
          autoFocus
          className="entrance__star"
          data-phase={starPhase}
          disabled={stage !== 'idle'}
          onClick={enter}
          ref={starRef}
          type="button"
        >
          <svg aria-hidden="true" className="entrance__star-glyph" viewBox="0 0 24 24">
            <path
              d="M12 1.2 14.4 9.2 22.4 12 14.4 14.8 12 22.8 9.6 14.8 1.6 12 9.6 9.2 Z"
              fill="currentColor"
            />
          </svg>
        </button>
      </div>
    </div>
  );
}
