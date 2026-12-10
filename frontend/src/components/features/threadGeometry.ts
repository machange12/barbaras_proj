import type { Graph } from '../../content/graph';

/* ---------------------------------------------------------------------------
   Pure geometry for the Red Thread night sky: where each star sits and the
   one polyline that threads them. Kept out of ThreadSky.tsx so the component
   file exports only its component (fast refresh) and so the maths can be
   tested without rendering.
   --------------------------------------------------------------------------- */

export type Star = { id: string; x: number; y: number; r: number };

export const VIEW_W = 1000;
export const VIEW_H = 420;
const PAD = 36;

/** FNV-1a — stable across runs, no RNG seed to drift. */
export function hashId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i += 1) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function starsForGraph(graph: Graph): Star[] {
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
export function threadPath(stars: Star[]): string {
  if (stars.length === 0) return '';
  const ordered = [...stars].sort((a, b) => a.id.localeCompare(b.id));
  return ordered
    .map((star, i) => `${i === 0 ? 'M' : 'L'} ${star.x.toFixed(1)} ${star.y.toFixed(1)}`)
    .join(' ');
}
