import { describe, expect, it } from 'vitest';
import { starsForGraph, threadPath } from './threadGeometry';
import { buildGraph } from '../../content/graph';
import type { ArchiveItem, Concept } from '../../content/types';

/* ---------------------------------------------------------------------------
   The night sky is pure geometry: star positions come only from record ids
   (so the sky never jitters), and the one thread is a single ordered
   polyline through every star.
   --------------------------------------------------------------------------- */

function item(id: string, related: ArchiveItem['related'] = []): ArchiveItem {
  return {
    id,
    type: 'essay',
    title: id,
    slug: id,
    status: 'published',
    room: 'essays',
    categories: [],
    tags: [],
    date: '2026-01-01',
    body: 'Body.',
    related,
  };
}

function concept(id: string, connections: Concept['connections'] = []): Concept {
  return {
    id,
    name: id,
    slug: id,
    description: id,
    connections,
  };
}

const essayA = item('essay-a');
const essayB = item('essay-b', [{ kind: 'item', id: 'essay-a' }]);
const idea = concept('idea-one', [{ kind: 'item', id: 'essay-a' }]);
const graph = buildGraph([essayA, essayB], [idea]);

describe('starsForGraph', () => {
  it('places one star per node, inside the viewBox padding', () => {
    const stars = starsForGraph(graph);
    expect(stars).toHaveLength(graph.nodes.length);
    for (const star of stars) {
      expect(star.x).toBeGreaterThanOrEqual(36);
      expect(star.x).toBeLessThanOrEqual(1000 - 36);
      expect(star.y).toBeGreaterThanOrEqual(36);
      expect(star.y).toBeLessThanOrEqual(420 - 36);
      expect(star.r).toBeGreaterThan(0);
    }
  });

  it('is deterministic — the same graph yields the same sky', () => {
    expect(starsForGraph(graph)).toEqual(starsForGraph(graph));
  });

  it('keeps ids attached to their stars', () => {
    const ids = starsForGraph(graph).map((star) => star.id).sort();
    expect(ids).toEqual(graph.nodes.map((node) => node.id).sort());
  });
});

describe('threadPath', () => {
  it('is empty when there are no stars', () => {
    expect(threadPath([])).toBe('');
  });

  it('draws one polyline through every star, in stable id order', () => {
    const stars = starsForGraph(graph);
    const d = threadPath(stars);
    expect(d.startsWith('M ')).toBe(true);
    expect(d.match(/M /g)).toHaveLength(1); /* one subpath — one thread */

    const ordered = [...stars].sort((a, b) => a.id.localeCompare(b.id));
    const points = d.split('L ').map((part) => part.replace(/^M /, '').trim());
    expect(points).toHaveLength(ordered.length);
    ordered.forEach((star, i) => {
      expect(points[i]).toBe(`${star.x.toFixed(1)} ${star.y.toFixed(1)}`);
    });
  });

  it('is stable across calls — the thread never re-draws differently', () => {
    const stars = starsForGraph(graph);
    expect(threadPath(stars)).toBe(threadPath(stars));
  });
});
