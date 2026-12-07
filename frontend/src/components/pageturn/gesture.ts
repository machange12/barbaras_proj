import { clamp } from '../../lib/easing';
import type { CurlSession } from './curl';

/* ---------------------------------------------------------------------------
   The arithmetic of a finger-driven page turn — pure, DOM-free, so the
   lock/release decisions can be unit-tested without a browser.

   A gesture starts on pointerdown. It *locks* once horizontal intent beats
   the slop threshold; a vertical-dominant move abandons it (the page was
   scrolling, not turning). Edge and corner landings use a near-zero slop
   and a shorter span so a tablet finger resting on the page border starts
   the peel with the first pixel of travel. Locking records a direction,
   picks a span from the grab point so reaching the opposite edge finishes
   the peel, pushes the target room's URL, and from then on the sheet's
   progress is exactly the finger's advance divided by that span — no
   autoplay while held.

   On release the turn either *commits* (past a progress threshold, or a
   fast enough flick) or springs back to where it started; the caller turns
   that decision into settle + navigation.
   --------------------------------------------------------------------------- */

/** Horizontal travel before a drag counts as a turn rather than a touch. */
export const SLOP_PX = 4;
/** Edge and corner grabs lock almost at once — larger, forgiving targets. */
export const EDGE_SLOP_PX = 2;
export const CORNER_SLOP_PX = 1;
/** Distance from the viewport edge that counts as an edge/corner grab. */
export const EDGE_ZONE_PX = 56;
export const CORNER_ZONE_PX = 72;
/** Finger this far across the sheet and the page turn completes. */
export const COMMIT_P = 0.35;
/** …or a flick: barely in, but moving fast enough. */
export const FLICK_MIN_P = 0.12;
export const FLICK_MIN_V = 1.0; // px/ms, signed toward completion
export const VELOCITY_WINDOW_MS = 100;
export const MAX_SAMPLES = 6;
/** Accumulated horizontal wheel travel before a trackpad swipe turns. */
export const SWIPE_TURN_PX = 96;
/** |dx| must beat |dy| by this ratio — vertical scroll is never a swipe. */
export const SWIPE_DOMINANCE = 1.5;
/** Reset the swipe accumulator after this much idle between wheel events. */
export const SWIPE_IDLE_MS = 200;

const COMMIT_MIN_MS = 140;
const COMMIT_MAX_MS = 520;
const RETURN_MIN_MS = 120;
const RETURN_MAX_MS = 300;
const FLICK_MAX_V = 4; // px/ms beyond this the flick shortcut is at full speed
/** Never require a longer sweep than this, even from a far-edge grab. */
const SPAN_MIN_PX = 110;

export type MoveClass = 'hold' | 'lock' | 'abandon';

/** Where on the stage the finger landed — edges and corners grab easier. */
export type GrabZone = 'center' | 'edge' | 'corner';

/** One advance-signed position sample (px toward completion, not raw x). */
export type VelocitySample = { t: number; advance: number };

/** What the finger decided on release — consumed by the turn effect. */
export type GateDecision = { commit: boolean; p: number; v: number };

/**
 * Default full-sweep length from the viewport alone (used before the
 * direction is known, and as the upper bound for a grab-point span).
 * Tuned so the fold tracks the finger at roughly page speed rather than
 * racing across the sheet in a short half-screen dash.
 */
export function gestureSpan(viewportWidth: number): number {
  return clamp(viewportWidth * 0.62, 200, 640);
}

/**
 * Classify where a pointerdown landed. Corners are within
 * {@link CORNER_ZONE_PX} of both a horizontal and a vertical edge; edges
 * are within {@link EDGE_ZONE_PX} of the left or right side. Touch
 * pointers get a slightly wider band so a fat finger still counts, and
 * the whole band scales with the viewport so a large laptop screen still
 * has an easy-to-hit border without hunting for a fixed 56px strip.
 */
export function grabZoneFor(
  x: number,
  y: number,
  viewportWidth: number,
  viewportHeight: number,
  touch = false,
): GrabZone {
  /* 1200px wide → scale 1; 1920 → 1.6 (mouse edge ≈90px). */
  const scale = clamp(viewportWidth / 1200, 1, 1.6);
  const edge = Math.round((touch ? EDGE_ZONE_PX + 24 : EDGE_ZONE_PX) * scale);
  const corner = Math.round((touch ? CORNER_ZONE_PX + 24 : CORNER_ZONE_PX) * scale);
  const nearSide = x <= edge || viewportWidth - x <= edge;
  const nearEnd = y <= corner || viewportHeight - y <= corner;
  if (nearSide && nearEnd) return 'corner';
  if (nearSide) return 'edge';
  return 'center';
}

/** Lock threshold for a grab zone — edges and corners need less travel. */
export function slopForZone(zone: GrabZone): number {
  if (zone === 'corner') return CORNER_SLOP_PX;
  if (zone === 'edge') return EDGE_SLOP_PX;
  return SLOP_PX;
}

/**
 * Span for a gesture that locked at `startX` heading `dir`. Shrinks when
 * the finger has less room than the default sweep, so dragging to the
 * opposite screen edge always finishes the turn instead of stalling short
 * of progress 1. Edge and corner grabs use a shorter sweep so a small
 * flick completes; never below {@link SPAN_MIN_PX}.
 */
export function spanForGrab(
  viewportWidth: number,
  startX: number,
  dir: 1 | -1,
  zone: GrabZone = 'center',
): number {
  const base = gestureSpan(viewportWidth);
  const toEdge = dir === 1 ? startX : viewportWidth - startX;
  /* Edge/corner: a short drag already means "turn this page". */
  const cap = zone === 'center' ? base : Math.min(base, zone === 'corner' ? 280 : 360);
  return clamp(Math.min(cap, Math.max(toEdge, SPAN_MIN_PX)), SPAN_MIN_PX, cap);
}

/**
 * Classify movement from the gesture origin. Lock and abandon are mutually
 * exclusive by construction: equal-magnitude diagonals abandon (the stricter
 * `>` on the lock side), because a dead-straight drag is the only lock.
 * Sensitivity comes from the zone's slop (edges/corners lock sooner), not
 * from loosening this ratio — a clear vertical move still abandons so a
 * room scroll is never mistaken for a page turn.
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

/**
 * Classify a trackpad/mouse wheel sample. Horizontal-dominant motion maps
 * to a turn direction (same sign convention as {@link directionForDelta});
 * vertical-dominant or negligible horizontal motion returns null so the
 * browser keeps ordinary scrolling.
 */
export function classifyWheel(dx: number, dy: number): 1 | -1 | null {
  if (Math.abs(dx) < 1) return null;
  if (Math.abs(dx) < Math.abs(dy) * SWIPE_DOMINANCE) return null;
  return directionForDelta(dx);
}

/** Sheet progress for a drag of `dx` px since the origin, clamped to 0…1. */
export function progressFor(dx: number, dir: 1 | -1, span: number): number {
  const advance = dir === 1 ? -dx : dx;
  if (span <= 0) return 0;
  /* `+ 0` normalises -0 so callers/tests see a clean +0 at the origin. */
  return clamp(advance / span, 0, 1) + 0;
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
  return clamp(100 + 220 * clamp(progress, 0, 1), RETURN_MIN_MS, RETURN_MAX_MS);
}

/* --- the release gate ------------------------------------------------------
   Created when a gesture locks, before the router commit. The turn effect
   attaches the live session once the sheet is ready and waits for the
   finger's decision; the pointer handlers buffer progress in between. Both
   sides may arrive in either order, and `release` is idempotent. */

export type TurnGate = {
  /** Hand the ready sheet over; paints the buffered progress unless the
      finger already released into a rollback (nothing to show). */
  attach(session: CurlSession): void;
  /** Remember the finger's latest progress while the sheet prepares. */
  buffer(progress: number): void;
  /** The effect's side: resolves with the release decision. */
  wait(): Promise<GateDecision>;
  /** The finger's side: resolves `wait`, once. */
  release(decision: GateDecision): void;
  /** True once a session is attached (the stage may skip redundant paints). */
  attached(): boolean;
};

export function createTurnGate(): TurnGate {
  let buffered = 0;
  let decision: GateDecision | null = null;
  let resolveWait: ((decision: GateDecision) => void) | null = null;
  let live: CurlSession | null = null;

  const paint = () => {
    if (!live) return;
    /* After a rollback decision the sheet is about to settle to 0 — do not
       chase the finger anymore (avoids flicker against settle). */
    if (decision && !decision.commit) return;
    live.render(buffered);
  };

  return {
    attach(next) {
      live = next;
      paint();
    },
    buffer(progress) {
      buffered = progress;
      /* The stage paints the live session on every pointermove for zero-lag
         tracking; this slot only exists so attach/release can flush the
         latest frame without waiting on another move event. */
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
      if (next.commit) paint();
      resolveWait?.(next);
      resolveWait = null;
    },
    attached() {
      return live !== null;
    },
  };
}
