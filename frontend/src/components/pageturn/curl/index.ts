import { easePage } from '../../../lib/easing';
import { captureShell, warmCaptureFonts } from './capture';
import { createCurlRenderer, type CurlRenderer } from './gl';

/* ---------------------------------------------------------------------------
   The turn itself: one session = one canvas mounted over the viewport for
   the length of a single room-to-room turn.

     prepareCurl       rasterise the outgoing shell, spin up WebGL, paint frame 0
     mount             push the canvas over the live page (visually identical)
     captureIncoming   rasterise the shell again — now showing the new room
     animate           ease 0 → 1, then resolve
     destroy           remove the canvas, release the GL context

   Everything here lives in a lazy chunk; the caller falls back to a plain
   crossfade if any step returns null or rejects.
   --------------------------------------------------------------------------- */

export { warmCaptureFonts };

export type CurlSession = {
  mount(): void;
  captureIncoming(): Promise<boolean>;
  animate(durationMs: number): Promise<void>;
  abort(): void;
  destroy(): void;
};

export async function prepareCurl(dir: 1 | -1): Promise<CurlSession | null> {
  if (typeof document === 'undefined') return null;

  let outgoing: HTMLCanvasElement;
  try {
    outgoing = await captureShell();
  } catch {
    return null;
  }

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
  let frame = 0;
  let onResize: (() => void) | null = null;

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
        renderer?.render(0);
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
        const startedAt = performance.now();
        const step = (now: number) => {
          if (aborted) {
            resolve();
            return;
          }
          const t = Math.min(1, (now - startedAt) / Math.max(1, durationMs));
          renderer?.render(easePage(t));
          if (t < 1) {
            frame = requestAnimationFrame(step);
            return;
          }
          resolve();
        };
        frame = requestAnimationFrame(step);
      });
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
