import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useReducedMotionPref } from '../../lib/prefs';
import { site } from '../../content/site';

type Stage = 'idle' | 'opening' | 'fading';

const OPEN_MS = 420;
const FADE_MS = 320;
const FAST_OPEN_MS = 220;
const FAST_FADE_MS = 200;
const REDUCED_OPEN_MS = 260;
const REDUCED_FADE_MS = 200;

/**
 * The entrance: a full-screen antique-ivory cover carrying the pink BARBIE
 * wordmark, a hairline of gold, and a single ENTER control. Nothing else.
 * The foyer is revealed underneath as the cover fades, then the cover is
 * removed from the DOM for the rest of the session.
 */
export function EntranceCover({
  onReveal,
  onEnter,
}: {
  onReveal: () => void;
  onEnter: () => void;
}) {
  const reduced = useReducedMotionPref();
  const [stage, setStage] = useState<Stage>('idle');
  const [fast, setFast] = useState(false);
  const enterRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (stage === 'idle') return undefined;

    const timers: number[] = [];

    if (stage === 'opening') {
      onReveal();
      const openMs = reduced ? REDUCED_OPEN_MS : fast ? FAST_OPEN_MS : OPEN_MS;
      timers.push(window.setTimeout(() => setStage('fading'), openMs));
    }

    if (stage === 'fading') {
      const fadeMs = reduced ? REDUCED_FADE_MS : fast ? FAST_FADE_MS : FADE_MS;
      timers.push(window.setTimeout(onEnter, fadeMs));
    }

    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [stage, reduced, fast, onReveal, onEnter]);

  const enter = useCallback(() => {
    if (stage !== 'idle') return;
    setStage('opening');
  }, [stage]);

  const enterFast = useCallback(() => {
    if (stage === 'fading') return;
    if (stage === 'idle') setFast(true);
    setStage('fading');
  }, [stage]);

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
      role="dialog"
    >
      <span aria-hidden="true" className="entrance__frame" />

      <div className="entrance__card">
        <span aria-hidden="true" className="entrance__rule entrance__rule--top" />
        <p aria-hidden="true" className="entrance__wordmark">
          {site.masthead}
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
  );
}
