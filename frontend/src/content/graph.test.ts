import { describe, expect, it } from 'vitest';
import { buildGraph, conceptGroups, edgesFor, knownIds, linkedItems, neighbors } from './graph';
import { anchorForConcept, pathForNode } from './links';
import type { ArchiveItem, Concept } from './types';

function item(overrides: Partial<ArchiveItem> = {}): ArchiveItem {
  return {
    id: 'essay-one',
    type: 'essay',
    title: 'Essay One',
    slug: 'essay-one',
    status: 'published',
    room: 'essays',
    categories: [],
    tags: [],
    date: '2026-01-01',
    body: 'Body.',
    related: [],
    ...overrides,
  };
}

function concept(overrides: Partial<Concept> = {}): Concept {
  return {
    id: 'concept-one',
    name: 'Concept One',
    slug: 'concept-one',
    description: 'The first concept.',
    connections: [],
    ...overrides,
  };
}

const essay = item();
const note = item({
  id: 'note-one',
  type: 'note',
  title: 'Note One',
  slug: 'note-one',
  room: 'notes',
  date: '2026-02-01',
  related: [{ kind: 'item', id: 'essay-one' }, { kind: 'concept', id: 'concept-one' }],
});
const idea = concept({
  connections: [{ kind: 'item', id: 'essay-one' }],
});

describe('buildGraph', () => {
  const graph = buildGraph([essay, note], [idea]);

  it('indexes every item and concept', () => {
    expect(graph.byId.has('essay-one')).toBe(true);
    expect(graph.byId.has('note-one')).toBe(true);
    expect(graph.byId.has('concept-one')).toBe(true);
    expect(graph.nodes).toHaveLength(3);
  });

  it('creates one undirected edge per relationship, without duplicates', () => {
    /* note→essay appears once, concept→essay once, note→concept once */
    expect(graph.edges).toHaveLength(3);
    expect(new Set(graph.edges.map((edge) => edge.id)).size).toBe(3);
    expect(graph.edges.map((edge) => edge.id).sort()).toEqual([
      'concept-one|essay-one',
      'concept-one|note-one',
      'essay-one|note-one',
    ]);
  });

  it('never draws a self-loop', () => {
    const selfReferential = item({ related: [{ kind: 'item', id: 'essay-one' }] });
    const looped = buildGraph([selfReferential], []);
    expect(looped.edges).toEqual([]);
  });

  it('skips a ref that does not resolve rather than throwing', () => {
    const dangling = item({ related: [{ kind: 'item', id: 'ghost' }] });
    const built = buildGraph([dangling], []);
    expect(built.edges).toEqual([]);
    expect(built.byId.has('ghost')).toBe(false);
  });
});

describe('neighbors / edgesFor', () => {
  const graph = buildGraph([essay, note], [idea]);

  it('finds the other end of every edge touching a node', () => {
    expect(neighbors(graph, 'essay-one').map((node) => node.id).sort()).toEqual([
      'concept-one',
      'note-one',
    ]);
    expect(edgesFor(graph, 'note-one')).toHaveLength(2);
  });

  it('returns nothing for an isolated node', () => {
    const lone = item({ id: 'lone', slug: 'lone' });
    const isolated = buildGraph([lone], []);
    expect(neighbors(isolated, 'lone')).toEqual([]);
    expect(edgesFor(isolated, 'lone')).toEqual([]);
  });
});

describe('conceptGroups', () => {
  it('groups each concept with what it reaches, sorted by name', () => {
    const other = concept({ id: 'concept-two', name: 'Another Idea', slug: 'another-idea' });
    const graph = buildGraph([essay, note], [idea, other]);
    const groups = conceptGroups(graph);
    expect(groups.map((group) => group.concept.label)).toEqual([
      'Another Idea',
      'Concept One',
    ]);
    expect(groups[1].links.map((node) => node.id).sort()).toEqual([
      'essay-one',
      'note-one',
    ]);
  });
});

describe('linkedItems', () => {
  it('keeps only the item end of a concept’s connections', () => {
    const graph = buildGraph([essay, note], [idea]);
    expect(linkedItems(graph, 'concept-one').map((node) => node.id).sort()).toEqual([
      'essay-one',
      'note-one',
    ]);
  });
});

describe('knownIds', () => {
  it('lists every id in the archive', () => {
    const known = knownIds([essay], [idea]);
    expect([...known].sort()).toEqual(['concept-one', 'essay-one']);
  });
});

describe('pathForNode', () => {
  const graph = buildGraph([essay, note], [idea]);

  it('sends an item to its reading view', () => {
    const node = graph.byId.get('note-one');
    expect(pathForNode(node!)).toBe('/notes/note-one');
  });

  it('sends a concept to its anchor in the Index', () => {
    const node = graph.byId.get('concept-one');
    expect(pathForNode(node!)).toBe('/index#concept-concept-one');
    expect(anchorForConcept('concept-one')).toBe('#concept-concept-one');
  });

  it('returns null when a node has nowhere to go', () => {
    expect(pathForNode({ id: 'x', kind: 'item', label: 'X' })).toBeNull();
    expect(pathForNode({ id: 'x', kind: 'concept', label: 'X' })).toBeNull();
  });
});
