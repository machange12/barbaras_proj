import { describe, expect, it } from 'vitest';
import {
  classifyMove,
  classifyWheel,
  commitDuration,
  CORNER_SLOP_PX,
  createTurnGate,
  directionForDelta,
  EDGE_SLOP_PX,
  FLICK_MIN_P,
  FLICK_MIN_V,
  gestureSpan,
  grabZoneFor,
  progressFor,
  pushSample,
  returnDuration,
  shouldCommit,
  slopForZone,
  spanForGrab,
  SWIPE_DOMINANCE,
  SWIPE_TURN_PX,
  velocityOf,
} from './gesture';

describe('gestureSpan', () => {
  it('scales with the viewport but stays within practical bounds', () => {
    expect(gestureSpan(400)).toBe(248);
    expect(gestureSpan(1200)).toBe(640);
    expect(gestureSpan(100)).toBe(200);
  });
});

describe('grabZoneFor', () => {
  it('labels corners, edges and the centre', () => {
    expect(grabZoneFor(10, 10, 1024, 768)).toBe('corner');
    expect(grabZoneFor(10, 400, 1024, 768)).toBe('edge');
    expect(grabZoneFor(1010, 760, 1024, 768)).toBe('corner');
    expect(grabZoneFor(512, 384, 1024, 768)).toBe('center');
  });

  it('widens the band for touch pointers', () => {
    /* 70px from the left is centre with a mouse, edge with a finger. */
    expect(grabZoneFor(70, 384, 1024, 768, false)).toBe('center');
    expect(grabZoneFor(70, 384, 1024, 768, true)).toBe('edge');
  });

  it('scales the edge band with a large laptop viewport', () => {
    /* At 1920 the mouse edge band is ~90px (56 × 1.6), so 80px is an edge. */
    expect(grabZoneFor(80, 400, 1920, 1080, false)).toBe('edge');
    /* …but the centre of a wide screen is still centre. */
    expect(grabZoneFor(960, 540, 1920, 1080, false)).toBe('center');
  });
});

describe('slopForZone', () => {
  it('locks sooner on edges and corners than in the centre', () => {
    expect(slopForZone('corner')).toBe(CORNER_SLOP_PX);
    expect(slopForZone('edge')).toBe(EDGE_SLOP_PX);
    expect(slopForZone('center')).toBeLessThan(EDGE_SLOP_PX + 4);
    expect(slopForZone('corner')).toBeLessThan(slopForZone('center'));
  });
});

describe('spanForGrab', () => {
  it('uses the default sweep when the grab has full travel', () => {
    /* Right edge, dragging left: room = width, capped by gestureSpan. */
    expect(spanForGrab(1200, 1200, 1)).toBe(gestureSpan(1200));
    /* Left edge, dragging right (back): room = width. */
    expect(spanForGrab(1200, 0, -1)).toBe(gestureSpan(1200));
  });

  it('shrinks so a sweep to the opposite edge completes the turn', () => {
    /* Grabbed a third of the way from the left, turning forward. */
    expect(spanForGrab(1200, 400, 1)).toBe(400);
    /* Grabbed two-thirds in, turning back. */
    expect(spanForGrab(1200, 800, -1)).toBe(400);
  });

  it('never demands an impossibly short or long drag', () => {
    expect(spanForGrab(1200, 4, 1)).toBe(110);
    expect(spanForGrab(1200, 1196, -1)).toBe(110);
    expect(spanForGrab(320, 320, 1)).toBeGreaterThanOrEqual(110);
  });

  it('shortens the sweep for edge and corner grabs', () => {
    const centre = spanForGrab(1200, 600, 1, 'center');
    const edge = spanForGrab(1200, 600, 1, 'edge');
    const corner = spanForGrab(1200, 600, 1, 'corner');
    expect(edge).toBeLessThanOrEqual(centre);
    expect(corner).toBeLessThan(edge);
  });
});

describe('classifyMove', () => {
  it('holds inside the slop box', () => {
    expect(classifyMove(3, 2)).toBe('hold');
    expect(classifyMove(0, 0)).toBe('hold');
  });

  it('locks on a horizontal-dominant move past the slop', () => {
    expect(classifyMove(-12, 3)).toBe('lock');
    expect(classifyMove(14, -2)).toBe('lock');
  });

  it('abandons on a vertical-dominant move past the slop', () => {
    expect(classifyMove(3, -14)).toBe('abandon');
    expect(classifyMove(-2, 16)).toBe('abandon');
  });

  it('treats a dead-straight diagonal as abandon, not lock', () => {
    expect(classifyMove(12, 12)).toBe('abandon');
  });

  it('locks with the zone slop once past a shorter travel', () => {
    /* A 3px horizontal nudge is a hold in the centre but a lock on an edge. */
    expect(classifyMove(-3, 1)).toBe('hold');
    expect(classifyMove(-3, 1, EDGE_SLOP_PX)).toBe('lock');
    expect(classifyMove(-2, 1, CORNER_SLOP_PX)).toBe('lock');
    /* Near-immediate edge/corner lock: first pixel past the threshold. */
    expect(classifyMove(-EDGE_SLOP_PX, 0, EDGE_SLOP_PX)).toBe('lock');
    expect(classifyMove(-CORNER_SLOP_PX, 0, CORNER_SLOP_PX)).toBe('lock');
  });
});

describe('directionForDelta', () => {
  it('maps leftward drag to forward and rightward to back', () => {
    expect(directionForDelta(-1)).toBe(1);
    expect(directionForDelta(1)).toBe(-1);
    expect(directionForDelta(-0.1)).toBe(1);
  });
});

describe('classifyWheel', () => {
  it('maps a horizontal-dominant swipe to a turn direction', () => {
    expect(classifyWheel(-SWIPE_TURN_PX, 4)).toBe(1);
    expect(classifyWheel(SWIPE_TURN_PX, -4)).toBe(-1);
  });

  it('ignores vertical-dominant wheel motion (ordinary scroll)', () => {
    expect(classifyWheel(4, -40)).toBeNull();
    expect(classifyWheel(-2, 30)).toBeNull();
    expect(classifyWheel(0, 0)).toBeNull();
  });

  it('ignores negligible horizontal noise', () => {
    expect(classifyWheel(0.4, 0)).toBeNull();
    expect(classifyWheel(-0.5, 0)).toBeNull();
  });

  it('requires horizontal motion to beat vertical by the dominance ratio', () => {
    /* |dx| = 10, |dy| = 8 → 10 < 8 × 1.5 → still a scroll. */
    expect(classifyWheel(10, 8)).toBeNull();
    /* |dx| = 10, |dy| = 6 → 10 ≥ 6 × 1.5 → a swipe. */
    expect(classifyWheel(-10, 6)).toBe(1);
    expect(SWIPE_DOMINANCE).toBeGreaterThan(1);
  });
});

describe('progressFor', () => {
  it('is 0 at the origin and 1 at a full sweep', () => {
    expect(progressFor(0, 1, 400)).toBe(0);
    expect(progressFor(-400, 1, 400)).toBe(1);
    expect(progressFor(400, -1, 400)).toBe(1);
  });

  it('tracks the finger linearly between the ends', () => {
    expect(progressFor(-100, 1, 400)).toBeCloseTo(0.25);
    expect(progressFor(200, -1, 400)).toBeCloseTo(0.5);
  });

  it('clamps past the ends so reverse drag holds at 0 or 1', () => {
    expect(progressFor(80, 1, 400)).toBe(0);
    expect(progressFor(-800, 1, 400)).toBe(1);
    expect(progressFor(-80, -1, 400)).toBe(0);
    expect(progressFor(800, -1, 400)).toBe(1);
  });

  it('is safe for a degenerate span', () => {
    expect(progressFor(-50, 1, 0)).toBe(0);
  });
});

describe('velocityOf / pushSample', () => {
  it('returns 0 with fewer than two samples', () => {
    expect(velocityOf([])).toBe(0);
    expect(velocityOf([{ t: 0, advance: 10 }])).toBe(0);
  });

  it('measures advance-signed speed across the window', () => {
    const samples = pushSample([], 0, 0);
    const later = pushSample(samples, 50, 100);
    expect(velocityOf(later)).toBeCloseTo(2);
  });

  it('drops samples older than the velocity window', () => {
    let samples = pushSample([], 0, 0);
    samples = pushSample(samples, 40, 40);
    samples = pushSample(samples, 200, 200);
    /* The t=0 sample falls outside the 100ms window once t=200 arrives. */
    expect(samples.some((s) => s.t === 0)).toBe(false);
    expect(samples.length).toBeLessThanOrEqual(6);
    expect(Number.isFinite(velocityOf(samples))).toBe(true);
  });

  it('caps retained samples', () => {
    let samples: ReturnType<typeof pushSample> = [];
    for (let i = 0; i < 20; i += 1) {
      samples = pushSample(samples, i * 5, i * 10);
    }
    expect(samples.length).toBeLessThanOrEqual(6);
  });
});

describe('shouldCommit', () => {
  it('commits past the progress threshold', () => {
    expect(shouldCommit(0.4, 0)).toBe(true);
    expect(shouldCommit(0.34, 0)).toBe(false);
  });

  it('commits a genuine flick inside the range', () => {
    expect(shouldCommit(FLICK_MIN_P, FLICK_MIN_V)).toBe(true);
    expect(shouldCommit(FLICK_MIN_P, FLICK_MIN_V - 0.01)).toBe(false);
  });

  it('does not commit a reverse flick or a near-zero hold', () => {
    expect(shouldCommit(0.2, -3)).toBe(false);
    expect(shouldCommit(0, 5)).toBe(false);
  });
});

describe('settle durations', () => {
  it('gives a far commit more time than a nearly-done one', () => {
    expect(commitDuration(0, 0)).toBeGreaterThan(commitDuration(0.9, 0));
  });

  it('shortens the commit when flicking', () => {
    const calm = commitDuration(0.4, 0);
    const flick = commitDuration(0.4, 4);
    expect(flick).toBeLessThanOrEqual(calm);
  });

  it('lengthens the spring-back the further it has to travel', () => {
    expect(returnDuration(0.9)).toBeGreaterThan(returnDuration(0.1));
    expect(returnDuration(0)).toBeGreaterThanOrEqual(120);
    expect(returnDuration(1)).toBeLessThanOrEqual(300);
  });

  it('keeps settle times snappy for touch', () => {
    /* Worst case (release at 0 with no flick) must stay well under a second. */
    expect(commitDuration(0, 0)).toBeLessThanOrEqual(520);
    expect(returnDuration(1)).toBeLessThanOrEqual(300);
  });
});

describe('createTurnGate', () => {
  it('resolves wait with the first release and ignores later ones', async () => {
    const gate = createTurnGate();
    const wait = gate.wait();
    gate.release({ commit: true, p: 0.5, v: 1 });
    gate.release({ commit: false, p: 0, v: 0 });
    await expect(wait).resolves.toEqual({ commit: true, p: 0.5, v: 1 });
  });

  it('resolves immediately when release beat wait', async () => {
    const gate = createTurnGate();
    gate.release({ commit: false, p: 0.2, v: 0 });
    await expect(gate.wait()).resolves.toEqual({ commit: false, p: 0.2, v: 0 });
  });

  it('buffers progress and paints it on attach', () => {
    const paints: number[] = [];
    const gate = createTurnGate();
    gate.buffer(0.4);
    expect(gate.attached()).toBe(false);
    gate.attach({
      render: (p: number) => paints.push(p),
    } as never);
    expect(gate.attached()).toBe(true);
    expect(paints).toEqual([0.4]);
  });

  it('flushes the release frame on a commit only', () => {
    const commitPaints: number[] = [];
    const commitGate = createTurnGate();
    commitGate.attach({ render: (p: number) => commitPaints.push(p) } as never);
    /* attach paints the initial buffer (0) */
    expect(commitPaints).toEqual([0]);
    commitGate.buffer(0.6);
    commitGate.release({ commit: true, p: 0.6, v: 0 });
    expect(commitPaints).toEqual([0, 0.6]);

    const rollbackPaints: number[] = [];
    const rollbackGate = createTurnGate();
    rollbackGate.attach({ render: (p: number) => rollbackPaints.push(p) } as never);
    expect(rollbackPaints).toEqual([0]);
    rollbackGate.buffer(0.3);
    rollbackGate.release({ commit: false, p: 0.3, v: 0 });
    /* Rollback must not chase the finger after the decision — settle owns
       the sheet from here, so no extra paint beyond the attach flush. */
    expect(rollbackPaints).toEqual([0]);
  });

  it('stops painting after a rollback decision', () => {
    const paints: number[] = [];
    const gate = createTurnGate();
    gate.attach({ render: (p: number) => paints.push(p) } as never);
    gate.release({ commit: false, p: 0, v: 0 });
    const before = paints.length;
    gate.buffer(0.9);
    gate.attach({ render: (p: number) => paints.push(p) } as never);
    expect(paints.length).toBe(before);
  });
});
