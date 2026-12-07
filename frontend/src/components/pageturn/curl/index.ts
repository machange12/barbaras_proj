import { easePage, type EasingFunction } from '../../../lib/easing';
import {
  beginWarmCapture,
  captureShell,
  invalidateWarmCapture,
  takeWarmCapture,
  warmCaptureFonts,
} from './capture';
import { createCurlRenderer, type CurlRenderer } from './gl';

/* ---------------------------------------------------------------------------
   The turn itself: one session = one canvas mounted over the viewport for
   the length of a single room-to-room turn.

      prepareCurl       rasterise the outgoing shell (warm bitmap if the
                        gesture already started one), spin up WebGL, paint
      mount             push the canvas over the live page (visually identical)
      captureIncoming   rasterise the shell again — now showing the new room
      animate           ease 0 → 1, then resolve          (automatic turns)
      render/settle     drive the sheet by hand            (drag gestures)
      destroy           remove the canvas, release the GL context

   Everything here lives in a lazy chunk; the caller falls back to a plain
   crossfade if any step returns null or rejects.
   --------------------------------------------------------------------------- */

export { beginWarmCapture, invalidateWarmCapture, warmCaptureFonts };

export type CurlSession = {
  mount(): void;
  captureIncoming(): Promise<boolean>;
  animate(durationMs: number): Promise<void>;
  /** Paint the sheet at an exact progress. Tracks the finger immediately;
      the incoming floor swaps in whenever its rasterise finishes. */
  render(progress: number): void;
  /** Ease the sheet from wherever it is to `to`, then resolve. */
  settle(to: 0 | 1, durationMs: number, easing: EasingFunction): Promise<void>;
  /** Current sheet progress, even while the floor is still pending. */
  progress(): number;
  abort(): void;
  destroy(): void;
};

export async function prepareCurl(dir: 1 | -1): Promise<CurlSession | null> {
  if (typeof document === 'undefined') return null;

  let outgoing: HTMLCanvasElement | null = null;
  try {
    /* Prefer the bitmap the gesture warmed on pointerdown — the common
       path for finger turns — and only rasterise live when missing. */
    outgoing = await takeWarmCapture();
    if (!outgoing) outgoing = await captureShell();
  } catch {
    return null;
  }
  if (!outgoing) return null;

  const canvas = document.createElement('canvas');
  canvas.className = 'pt__gl';
  canvas.setAttribute('aria-hidden', 'true');

  let renderer: CurlRenderer | null;
  try {
    renderer = createCurlRenderer(canvas, dir);
  } catch {
    renderer = null;
  }
  if (!renderer) return null;

  renderer.setOutgoing(outgoing);
  renderer.render(0);

  let mounted = false;
  let aborted = false;
  let current = 0;
  let frame = 0;
  let onResize: (() => void) | null = null;

  /* Paint as soon as the outgoing sheet exists — the finger must never wait
     for the incoming floor rasterise. Before the floor arrives the renderer
     clears to page ivory, so an early peel still reads as paper lifting. */
  const paint = (progress: number) => {
    current = progress;
    if (!aborted) renderer?.render(progress);
  };

  const session: CurlSession = {
    mount() {
      if (mounted || aborted) return;
      mounted = true;
      renderer?.resize();
      document.body.appendChild(canvas);
      document.body.dataset.turning = '1';
      onResize = () => renderer?.resize();
      window.addEventListener('resize', onResize);
      window.addEventListener('orientationchange', onResize);
    },

    async captureIncoming() {
      if (aborted) return false;
      try {
        const incoming = await captureShell();
        if (aborted) return false;
        renderer?.setIncoming(incoming);
        /* Repaint at the finger's current progress — never snap to 0.
           Resetting here made the sheet jump flat the moment the floor
           arrived mid-drag. */
        renderer?.render(current);
        return true;
      } catch {
        return false;
      }
    },

    animate(durationMs) {
      return new Promise<void>((resolve) => {
        if (aborted || !mounted) {
          resolve();
          return;
        }
        cancelAnimationFrame(frame);
        const from = current;
        const startedAt = performance.now();
        const step = (now: number) => {
          if (aborted) {
            resolve();
            return;
          }
          const t = Math.min(1, (now - startedAt) / Math.max(1, durationMs));
          paint(from + (1 - from) * easePage(t));
          if (t < 1) {
            frame = requestAnimationFrame(step);
            return;
          }
          paint(1);
          resolve();
        };
        frame = requestAnimationFrame(step);
      });
    },

    render(progress) {
      if (aborted) return;
      cancelAnimationFrame(frame);
      paint(Math.min(1, Math.max(0, progress)));
    },

    settle(to, durationMs, easing) {
      return new Promise<void>((resolve) => {
        if (aborted || !mounted) {
          resolve();
          return;
        }
        cancelAnimationFrame(frame);
        const from = current;
        if (from === to || durationMs <= 0) {
          paint(to);
          resolve();
          return;
        }
        const startedAt = performance.now();
        const step = (now: number) => {
          if (aborted) {
            resolve();
            return;
          }
          const t = Math.min(1, (now - startedAt) / Math.max(1, durationMs));
          paint(from + (to - from) * easing(t));
          if (t < 1) {
            frame = requestAnimationFrame(step);
            return;
          }
          paint(to);
          resolve();
        };
        frame = requestAnimationFrame(step);
      });
    },

    progress() {
      return current;
    },

    abort() {
      aborted = true;
      cancelAnimationFrame(frame);
    },

    destroy() {
      aborted = true;
      cancelAnimationFrame(frame);
      if (onResize) {
        window.removeEventListener('resize', onResize);
        window.removeEventListener('orientationchange', onResize);
        onResize = null;
      }
      if (mounted) {
        canvas.remove();
        delete document.body.dataset.turning;
        mounted = false;
      }
      renderer?.destroy();
      renderer = null;
    },
  };

  return session;
}
