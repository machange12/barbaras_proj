import { clamp } from '../../lib/easing';
import type { CurlSession } from './curl';

/* ---------------------------------------------------------------------------
   The arithmetic of a finger-driven page turn — pure, DOM-free, so the
   lock/release decisions can be unit-tested without a browser.

   A gesture starts on pointerdown. It *locks* once horizontal intent beats
   the slop threshold; a vertical-dominant move abandons it (the page was
   scrolling, not turning). Locking records a direction, pushes the target
   room's URL, and from then on the sheet's progress is exactly the finger's
   advance divided by a clamped viewport span — no autoplay while held.

   On release the turn either *commits* (past a progress threshold, or a
   fast enough flick) or springs back to where it started; the caller turns
   that decision into settle + navigation.
   --------------------------------------------------------------------------- */

/** Horizontal travel before a drag counts as a turn rather than a touch. */
export const SLOP_PX = 10;
/** Finger this far across the sheet and the page turn completes. */
export const COMMIT_P = 0.35;
/** …or a flick: barely in, but moving fast enough. */
export const FLICK_MIN_P = 0.12;
export const FLICK_MIN_V = 1.0; // px/ms, signed toward completion
export const VELOCITY_WINDOW_MS = 100;
export const MAX_SAMPLES = 6;

const COMMIT_MIN_MS = 180;
const COMMIT_MAX_MS = 780;
const RETURN_MIN_MS = 160;
const RETURN_MAX_MS = 420;
const FLICK_MAX_V = 4; // px/ms beyond this the flick shortcut is at full speed

export type MoveClass = 'hold' | 'lock' | 'abandon';

/** One advance-signed position sample (px toward completion, not raw x). */
export type VelocitySample = { t: number; advance: number };

/** What the finger decided on release — consumed by the turn effect. */
export type GateDecision = { commit: boolean; p: number; v: number };

/** How far a full sweep travels, so a short drag still reaches the edge. */
export function gestureSpan(viewportWidth: number): number {
  return clamp(viewportWidth * 0.5, 200, 640);
}

/**
 * Classify movement from the gesture origin. Lock and abandon are mutually
 * exclusive by construction: equal-magnitude diagonals abandon (the stricter
 * `>` on the lock side), because a dead-straight drag is the only lock.
 */
export function classifyMove(dx: number, dy: number, slop = SLOP_PX): MoveClass {
  if (Math.abs(dy) >= slop && Math.abs(dy) >= Math.abs(dx)) return 'abandon';
  if (Math.abs(dx) >= slop && Math.abs(dx) > Math.abs(dy)) return 'lock';
  return 'hold';
}

/** Leftward drag turns forward; rightward turns back. */
export function directionForDelta(dx: number): 1 | -1 {
  return dx < 0 ? 1 : -1;
}

/** Sheet progress for a drag of `dx` px since the origin, clamped to 0…1. */
export function progressFor(dx: number, dir: 1 | -1, span: number): number {
  const advance = dir === 1 ? -dx : dx;
  return span <= 0 ? 0 : clamp(advance / span, 0, 1);
}

/** Append a sample, dropping any older than the velocity window or surplus. */
export function pushSample(
  samples: readonly VelocitySample[],
  t: number,
  advance: number,
): VelocitySample[] {
  const next = [...samples, { t, advance }];
  while (next.length > MAX_SAMPLES) next.shift();
  const newest = next[next.length - 1].t;
  while (next.length > 1 && newest - next[0].t > VELOCITY_WINDOW_MS) next.shift();
  return next;
}

/** Advance-signed speed in px/ms from the retained window; 0 when ambiguous. */
export function velocityOf(samples: readonly VelocitySample[]): number {
  if (samples.length < 2) return 0;
  const first = samples[0];
  const last = samples[samples.length - 1];
  const dt = last.t - first.t;
  if (dt <= 0) return 0;
  return (last.advance - first.advance) / dt;
}

/** Commit past the threshold, or with a genuine flick in range. */
export function shouldCommit(progress: number, velocity: number): boolean {
  if (progress >= COMMIT_P) return true;
  if (progress >= FLICK_MIN_P && velocity >= FLICK_MIN_V) return true;
  return false;
}

/** Commit runs out of remaining distance: far to go, more time; plus flick boost. */
export function commitDuration(progress: number, velocity: number): number {
  const base =
    COMMIT_MIN_MS + (COMMIT_MAX_MS - COMMIT_MIN_MS) * (1 - clamp(progress, 0, 1));
  const boost = clamp(velocity, 0, FLICK_MAX_V) / FLICK_MAX_V;
  return Math.max(COMMIT_MIN_MS, base * (1 - 0.25 * boost));
}

/** A spring-back is short: the further dragged, the longer it takes to return. */
export function returnDuration(progress: number): number {
  return clamp(120 + 300 * clamp(progress, 0, 1), RETURN_MIN_MS, RETURN_MAX_MS);
}

/* --- the release gate ------------------------------------------------------
   Created when a gesture locks, before the router commit. The turn effect
   attaches the live session once the sheet is ready and waits for the
   finger's decision; the pointer handlers buffer progress in between. Both
   sides may arrive in either order, and `release` is idempotent. */

export type TurnGate = {
  /** Hand the ready sheet over; applies the buffered progress unless the
      finger already released into a rollback (nothing to show). */
  attach(session: CurlSession): void;
  /** Remember the finger's latest progress while the sheet prepares. */
  buffer(progress: number): void;
  /** The effect's side: resolves with the release decision. */
  wait(): Promise<GateDecision>;
  /** The finger's side: resolves `wait`, once. */
  release(decision: GateDecision): void;
};

export function createTurnGate(): TurnGate {
  let buffered = 0;
  let session: CurlSession | null = null;
  let decision: GateDecision | null = null;
  let resolveWait: ((decision: GateDecision) => void) | null = null;

  return {
    attach(next) {
      session = next;
      if (!decision || decision.commit) next.render(buffered);
    },
    buffer(progress) {
      buffered = progress;
    },
    wait() {
      if (decision) return Promise.resolve(decision);
      return new Promise<GateDecision>((resolve) => {
        resolveWait = resolve;
      });
    },
    release(next) {
      if (decision) return;
      decision = next;
      resolveWait?.(next);
      resolveWait = null;
    },
  };
}

/** Easing each release path settles with — kept here so the pair travels together. */
export const SETTLE_EASINGS: { commit: EasingFunction; rollback: EasingFunction } | null =
  null;
