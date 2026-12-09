import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useReducedMotionPref } from '../../lib/prefs';
import { site } from '../../content/site';
import type { CurlSession } from '../pageturn/curl';

type CurlModule = typeof import('../pageturn/curl');

type Stage = 'idle' | 'opening' | 'curling' | 'done';

const OPEN_MS = 1100;
const FAST_OPEN_MS = 520;
const REDUCED_OPEN_MS = 280;

/**
 * The clone is a brand-new node, so `entrance-arrive` and `wordmark-arrive`
 * would replay from opacity 0 while html-to-image walks it and blank the
 * sheet. Restyle it as a reduced-motion cover: still, fully painted.
 */
function freezeCoverClone(clone: HTMLElement) {
  clone.setAttribute('data-motion', 'reduced');
}

/**
 * The entrance: a full-screen antique-ivory cover carrying the pink BARBIE
 * wordmark, "The Mysteries of a Philosopher" beneath it, gold ornamental
 * borders, and a single ENTER control.
 *
 * ENTER lifts the cover with the archive's own page-curl: the cover is
 * rasterised as the leaving sheet, the foyer — already mounted, inert and
 * laid out beneath it — becomes the arriving floor, and the fold eases
 * across the screen. Reduced motion, or a browser without WebGL, falls back
 * to the book board swinging open from the left spine.
 */
export function EntranceCover({ onEnter }: { onEnter: () => void }) {
  const reduced = useReducedMotionPref();
  const [stage, setStage] = useState<Stage>('idle');
  const [fast, setFast] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const enterRef = useRef<HTMLButtonElement>(null);
  const busyRef = useRef(false);
  const sessionRef = useRef<CurlSession | null>(null);
  const curlRef = useRef<Promise<CurlModule> | null>(null);

  /* The cover stays up as long as the reader looks at it: pull the curl
     engine in now and warm the font embed, so Enter costs only the paint. */
  useEffect(() => {
    if (reduced) return;
    curlRef.current = import('../pageturn/curl');
    void curlRef.current.then((curl) => curl.warmCaptureFonts());
  }, [reduced]);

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

  /* Never leave a mounted sheet behind if the reader navigates mid-turn. */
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

  /**
   * Peel the cover away with the real curl. Returns false when the sheet
   * could not be built, so the caller can open the board instead.
   */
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

      /* The floor is `.shell`: it sits *behind* the cover, so it rasterises
         correctly whether or not the cover is still up, and both captures
         run side by side. */
      const session = await curl.prepareCurl(1, {
        outgoing: { root: cover, prepareClone: freezeCoverClone },
        incoming: { root: shell },
      });
      if (!session) return false;

      sessionRef.current = session;
      setStage('curling');
      session.mount();
      /* The canvas now carries an identical picture of the cover — the live
         one can step aside without a frame of difference. */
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
      /* the cover holds one control: keep focus on it while the dialog is open */
      if (event.key === 'Tab' && stage === 'idle') {
        event.preventDefault();
        enterRef.current?.focus();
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
          <p aria-hidden="true" className="entrance__wordmark">
            {site.masthead}
          </p>
          <p aria-hidden="true" className="entrance__subtitle">
            {site.subtitle}
          </p>
          <span aria-hidden="true" className="entrance__rule" />
          <button
            aria-label="Enter the archive"
            autoFocus
            className="entrance__enter"
            onClick={enter}
            ref={enterRef}
            type="button"
          >
            Enter
          </button>
        </div>
      </div>
    </div>
  );
}
