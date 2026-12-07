import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useReducedMotionPref } from '../../lib/prefs';
import { site } from '../../content/site';

type Stage = 'idle' | 'opening' | 'done';

const OPEN_MS = 1100;
const FAST_OPEN_MS = 520;
const REDUCED_OPEN_MS = 280;

/**
 * The entrance: a full-screen antique-ivory cover carrying the pink BARBIE
 * wordmark, "The Mysteries of a Philosopher" beneath it, gold ornamental
 * borders, and a single ENTER control.
 *
 * On ENTER the cover opens like a heavy book board from the left edge —
 * perspective, a travelling shadow, a continuous ease — revealing the foyer
 * already mounted underneath. No fade-out alone, no split panels, no doors.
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
    if (stage !== 'opening') return undefined;

    onReveal();
    const openMs = reduced ? REDUCED_OPEN_MS : fast ? FAST_OPEN_MS : OPEN_MS;
    const timer = window.setTimeout(() => setStage('done'), openMs);
    return () => window.clearTimeout(timer);
  }, [stage, reduced, fast, onReveal]);

  useEffect(() => {
    if (stage !== 'done') return undefined;
    const timer = window.setTimeout(onEnter, 40);
    return () => window.clearTimeout(timer);
  }, [stage, onEnter]);

  const enter = useCallback(() => {
    if (stage !== 'idle') return;
    setStage('opening');
  }, [stage]);

  const enterFast = useCallback(() => {
    if (stage !== 'idle') return;
    setFast(true);
    setStage('opening');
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
