import { useMemo } from 'react';
import type { Graph } from '../../content/graph';
import { useReducedMotionPref } from '../../lib/prefs';

/* ---------------------------------------------------------------------------
   The Red Thread as a night sky.

   One field of stars (deterministic positions from each record's id, so the
   sky never jitters between renders) and ONE crimson thread that draws itself
   through them — the constellation forming gradually. The text list beneath
   the sky remains the real content; this is the drawing above it.
   --------------------------------------------------------------------------- */

type Star = { id: string; x: number; y: number; r: number };

const VIEW_W = 1000;
const VIEW_H = 420;
const PAD = 36;

/** FNV-1a — stable across runs, no RNG seed to drift. */
function hashId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i += 1) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function starsForGraph(graph: Graph): Star[] {
  return graph.nodes.map((node, index) => {
    const h = hashId(node.id);
    const h2 = hashId(`${node.id}#y`);
    /* Scatter with a light golden-angle nudge so ids that hash close do not
       stack; still fully deterministic from the id + index. */
    const angle = ((index * 137.508) % 360) * (Math.PI / 180);
    const jitterX = Math.cos(angle) * 18;
    const jitterY = Math.sin(angle) * 14;
    const x = PAD + ((h % 10_000) / 10_000) * (VIEW_W - PAD * 2) + jitterX;
    const y = PAD + ((h2 % 10_000) / 10_000) * (VIEW_H - PAD * 2) + jitterY;
    const r = 2.2 + ((h >>> 8) % 5) * 0.55;
    return {
      id: node.id,
      x: Math.min(VIEW_W - PAD, Math.max(PAD, x)),
      y: Math.min(VIEW_H - PAD, Math.max(PAD, y)),
      r,
    };
  });
}

/** One polyline through every star, in stable id order — the single thread. */
function threadPath(stars: Star[]): string {
  if (stars.length === 0) return '';
  const ordered = [...stars].sort((a, b) => a.id.localeCompare(b.id));
  return ordered
    .map((star, i) => `${i === 0 ? 'M' : 'L'} ${star.x.toFixed(1)} ${star.y.toFixed(1)}`)
    .join(' ');
}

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
