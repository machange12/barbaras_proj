import { useMemo } from 'react';
import type { Graph } from '../../content/graph';
import { useReducedMotionPref } from '../../lib/prefs';
import { hashId, starsForGraph, threadPath, VIEW_H, VIEW_W } from './threadGeometry';

/* ---------------------------------------------------------------------------
   The Red Thread as a night sky.

   One field of stars (deterministic positions from each record's id, so the
   sky never jitters between renders) and ONE crimson thread that draws itself
   through them — the constellation forming gradually. The text list beneath
   the sky remains the real content; this is the drawing above it.
   --------------------------------------------------------------------------- */

/** Fixed decorative dust field so the sky is never empty of light. */
function dustField(): { x: number; y: number; o: number; r: number }[] {
  return Array.from({ length: 48 }, (_, i) => {
    const h = hashId(`dust-${i}`);
    const h2 = hashId(`dust-y-${i}`);
    return {
      x: (h % 10_000) / 10_000,
      y: (h2 % 10_000) / 10_000,
      o: 0.15 + ((h >>> 4) % 50) / 100,
      r: 0.6 + ((h >>> 12) % 3) * 0.35,
    };
  });
}

/**
 * Star-filled night sky with one animated red thread forming the constellation.
 * Decorative: every connection is still listed as text by the page below.
 */
export function ThreadSky({ graph }: { graph: Graph }) {
  const reduced = useReducedMotionPref();
  const stars = useMemo(() => starsForGraph(graph), [graph]);
  const d = useMemo(() => threadPath(stars), [stars]);
  const dust = useMemo(() => dustField(), []);

  if (stars.length === 0) return null;

  return (
    <div className="thread-sky" data-motion={reduced ? 'reduced' : 'full'} data-thread-sky="">
      <svg
        aria-hidden="true"
        className="thread-sky__svg"
        role="presentation"
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      >
        <defs>
          <radialGradient id="thread-sky-glow" cx="50%" cy="45%" r="65%">
            <stop offset="0%" stopColor="#2a1116" />
            <stop offset="55%" stopColor="#1b0f13" />
            <stop offset="100%" stopColor="#120a0d" />
          </radialGradient>
          <filter id="thread-star-glow" x="-80%" y="-80%" width="260%" height="260%">
            <feGaussianBlur result="blur" stdDeviation="2.2" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <rect fill="url(#thread-sky-glow)" height={VIEW_H} width={VIEW_W} />

        {dust.map((spot, i) => (
          <circle
            cx={(spot.x * VIEW_W).toFixed(1)}
            cy={(spot.y * VIEW_H).toFixed(1)}
            fill="#f6f0e3"
            key={`dust-${i}`}
            opacity={spot.o * 0.55}
            r={spot.r}
          />
        ))}

        {/* The one red thread — draws itself through the stars. */}
        {d ? (
          <path
            className="thread-sky__thread"
            d={d}
            fill="none"
            pathLength={1}
            stroke="#e5187c"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2.25}
          />
        ) : null}

        {stars.map((star, i) => (
          <g
            className="thread-sky__star"
            key={star.id}
            style={{ ['--star-i' as string]: String(i) }}
          >
            <circle
              cx={star.x}
              cy={star.y}
              fill="#f0d080"
              filter="url(#thread-star-glow)"
              r={star.r + 0.8}
            />
            <circle cx={star.x} cy={star.y} fill="#fff8e8" r={star.r * 0.55} />
          </g>
        ))}
      </svg>
    </div>
  );
}
