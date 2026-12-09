import { getFontEmbedCSS, toCanvas } from 'html-to-image';
import { warmSlot } from './warmSlot';

/* ---------------------------------------------------------------------------
   DOM capture for the page-curl sheet.

   The whole `.shell` (chrome + room + colophon) is rasterised to a canvas
   that the WebGL curl then bends. Three details make the snapshot faithful
   and fast enough to track a finger:

   * scroll offsets — `cloneNode` keeps the layout but not `scrollTop`, and
     html-to-image serialises to a string, so JS state would be lost anyway.
     Every scrolled subtree in the clone gets a paint-only `translateY` on its
     children to reproduce what the reader sees;
   * fonts — the woff2 faces are fetched and base64-inlined once per session
     and passed back in as `fontEmbedCSS`, so later captures cost no font
     work at all;
   * warm start — `beginWarmCapture` rasterises the *outgoing* shell as soon
     as a pointer goes down, so the turn effect can reuse that bitmap instead
     of paying the full html-to-image cost after the URL has already moved.

   The room index overlay (`.toc`) is filtered out: it may still be closing
   when the turn begins, and the sheet must carry the page beneath it.
   --------------------------------------------------------------------------- */

let fontEmbedCss: string | null | undefined;

/** Interactive captures trade a little sharpness for sub-frame latency. */
const CAPTURE_PIXEL_RATIO_CAP = 1.5;
/** Tablets: large coarse screens rasterise slower — cap harder, stay fluid. */
const TABLET_CAPTURE_PIXEL_RATIO_CAP = 1.25;

function shellElement(): HTMLElement | null {
  return document.querySelector<HTMLElement>('.shell');
}

/**
 * What to rasterise, and how to prepare it. Anything but the live `.shell`
 * (the entrance cover, say) is passed in as `root`.
 */
export type CaptureOptions = {
  root?: HTMLElement | null;
  /** Runs on the fresh clone before it is parked in the document. */
  prepareClone?: (clone: HTMLElement) => void;
};

function excludeNoise(node: Element): boolean {
  return !node.classList?.contains('toc');
}

function capturePixelRatio(): number {
  const dpr = window.devicePixelRatio || 1;
  /* Coarse pointer + a short edge ≥ 600px ≈ tablet. Phones keep the normal
     cap so their (already cheap) captures are unchanged. */
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const minSide = Math.min(window.innerWidth, window.innerHeight);
  const tablet = coarse && minSide >= 600;
  /* Large fine-pointer viewports (big laptops / desktops) rasterise the
     whole shell expensively — cap harder there too; small windows and
     phones keep the 1.5 cap. */
  const largeFine = !coarse && minSide >= 900;
  const cap = tablet || largeFine ? TABLET_CAPTURE_PIXEL_RATIO_CAP : CAPTURE_PIXEL_RATIO_CAP;
  return Math.min(dpr, cap);
}

/** Fetch and cache the inlined font CSS once; safe to call repeatedly. */
export async function warmCaptureFonts(): Promise<void> {
  if (fontEmbedCss !== undefined) return;
  const shell = shellElement();
  if (!shell) {
    fontEmbedCss = null;
    return;
  }
  try {
    fontEmbedCss = await getFontEmbedCSS(shell, { filter: excludeNoise });
  } catch {
    fontEmbedCss = null;
  }
}

/** Copy every scroll offset from the original subtree onto its clone. */
function compensateScrolls(original: Element, clone: Element): void {
  const originals: Element[] = [original];
  const clones: Element[] = [clone];

  for (let i = 0; i < originals.length; i += 1) {
    const from = originals[i] as HTMLElement;
    const to = clones[i] as HTMLElement;

    const top = from.scrollTop;
    const left = from.scrollLeft;
    if ((top !== 0 || left !== 0) && to.children.length > 0) {
      for (const child of Array.from(to.children)) {
        const el = child as HTMLElement;
        const shift = `translate(${-left}px, ${-top}px)`;
        el.style.transform = el.style.transform ? `${shift} ${el.style.transform}` : shift;
      }
    }

    const fromChildren = from.children;
    const toChildren = to.children;
    for (let j = 0; j < fromChildren.length; j += 1) {
      originals.push(fromChildren[j]);
      clones.push(toChildren[j]);
    }
  }
}

/** Rasterise the live shell (or a faithful clone of it) to a canvas. */
export async function captureShell(options: CaptureOptions = {}): Promise<HTMLCanvasElement> {
  const shell = options.root ?? shellElement();
  if (!shell) throw new Error('page-curl: nothing to capture');

  /* The clone must be in the document while html-to-image walks it:
     `getComputedStyle` on a detached node returns empty values, which
     would rasterise the shell with no styles at all. Park it behind the
     live shell with `z-index: -1` — `visibility: hidden` and off-screen
     `left` both serialise into the SVG foreignObject and blank the
     raster in Chromium. Nothing flashes because the live shell is opaque. */
  const clone = shell.cloneNode(true) as HTMLElement;
  options.prepareClone?.(clone);
  const width = shell.clientWidth;
  const height = shell.clientHeight;
  clone.style.position = 'fixed';
  clone.style.left = '0';
  clone.style.top = '0';
  clone.style.width = `${width}px`;
  clone.style.height = `${height}px`;
  clone.style.zIndex = '-1';
  clone.style.pointerEvents = 'none';
  clone.setAttribute('aria-hidden', 'true');
  document.body.appendChild(clone);

  try {
    compensateScrolls(shell, clone);
    await warmCaptureFonts();

    return await toCanvas(clone, {
      backgroundColor: '#000000',
      filter: excludeNoise,
      fontEmbedCSS: fontEmbedCss ?? undefined,
      pixelRatio: capturePixelRatio(),
      width,
      height,
    });
  } finally {
    clone.remove();
  }
}

/* --- warm outgoing capture -------------------------------------------------
   Started on pointerdown (before the gesture locks) so prepareCurl can skip
   its own rasterise of the page the finger is already on. State lives in
   warmSlot so the stage can begin/invalidate without importing this module. */

/** Kick off a background capture of the current shell; no-op if one is live. */
export function beginWarmCapture(): void {
  if (warmSlot.inFlight) return;
  const myToken = warmSlot.nextToken();
  warmSlot.inFlight = captureShell()
    .then((canvas) => {
      if (myToken === warmSlot.token) warmSlot.canvas = canvas;
    })
    .catch(() => {
      /* leave the slot empty; prepareCurl falls back to a live capture */
    })
    .then(() => {
      if (myToken === warmSlot.token) warmSlot.inFlight = null;
    });
}

/**
 * Consume the warm bitmap if it is still current, waiting for an in-flight
 * capture when necessary. Returns null when none is available — the caller
 * falls back to a synchronous captureShell().
 */
export async function takeWarmCapture(): Promise<HTMLCanvasElement | null> {
  if (warmSlot.inFlight) await warmSlot.inFlight;
  const canvas = warmSlot.canvas;
  warmSlot.canvas = null;
  return canvas;
}

/** Drop any warm capture (view changed, turn finished, gesture abandoned). */
export function invalidateWarmCapture(): void {
  warmSlot.clear();
}
