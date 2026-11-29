/**
 * Minimal cubic-bezier solver so the page-turn engine follows the exact
 * easing curves declared in tokens.css (`--ease-page`, `--ease-page-out`).
 * Newton–Raphson with a bisection fallback; deterministic and allocation-free.
 */

export type EasingFunction = (t: number) => number;

export function cubicBezier(x1: number, y1: number, x2: number, y2: number): EasingFunction {
  const sampleX = (t: number) =>
    3 * (1 - t) * (1 - t) * t * x1 + 3 * (1 - t) * t * t * x2 + t * t * t;
  const sampleY = (t: number) =>
    3 * (1 - t) * (1 - t) * t * y1 + 3 * (1 - t) * t * t * y2 + t * t * t;
  const slopeX = (t: number) =>
    3 * (1 - t) * (1 - t) * x1 + 6 * (1 - t) * t * (x2 - x1) + 3 * t * t * (1 - x2);

  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;

    let t = x;
    for (let i = 0; i < 8; i += 1) {
      const error = sampleX(t) - x;
      if (Math.abs(error) < 1e-5) return sampleY(t);
      const slope = slopeX(t);
      if (Math.abs(slope) < 1e-6) break;
      const next = t - error / slope;
      if (next < 0 || next > 1) break;
      t = next;
    }

    let low = 0;
    let high = 1;
    t = x;
    for (let i = 0; i < 24; i += 1) {
      const value = sampleX(t);
      if (Math.abs(value - x) < 1e-5) break;
      if (value > x) high = t;
      else low = t;
      t = (low + high) / 2;
    }

    return sampleY(t);
  };
}

/** `--ease-page`: accelerate into the swing, settle with a slight overshoot. */
export const easePage = cubicBezier(0.36, 0.06, 0.16, 1);

/** `--ease-page-out`: used when a dragged page is released backwards. */
export const easePageOut = cubicBezier(0.22, 0.61, 0.36, 1);

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}
