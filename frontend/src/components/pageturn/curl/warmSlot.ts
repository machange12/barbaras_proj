/* ---------------------------------------------------------------------------
   Shared slot for the warm outgoing page rasterise.

   Kept free of html-to-image so the stage can start/abandon a warm capture
   without pulling the curl chunk into the main bundle. The heavy capture
   lives in `capture.ts` and only talks to this slot.
   --------------------------------------------------------------------------- */

let inFlight: Promise<void> | null = null;
let canvas: HTMLCanvasElement | null = null;
let token = 0;

export const warmSlot = {
  /** Promise while a background capture is running. */
  get inFlight(): Promise<void> | null {
    return inFlight;
  },
  set inFlight(value: Promise<void> | null) {
    inFlight = value;
  },

  /** Completed bitmap waiting to be consumed (null when empty). */
  get canvas(): HTMLCanvasElement | null {
    return canvas;
  },
  set canvas(value: HTMLCanvasElement | null) {
    canvas = value;
  },

  /** Monotonic id so a stale capture cannot overwrite a newer one. */
  nextToken(): number {
    token += 1;
    return token;
  },

  /** Current token (compare before writing results). */
  get token(): number {
    return token;
  },

  /** Abandon any warm state (view changed, gesture died). */
  clear(): void {
    token += 1;
    canvas = null;
    inFlight = null;
  },
};
