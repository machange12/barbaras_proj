import type { ArchiveItem, Concept, RefKind, RelatedRef, RoomId } from './types';

/**
 * The relationship graph — ONE shared source for Intellectual Genealogy,
 * The Red Thread, the Index, Collections and the connections block in the
 * reading view.
 *
 * Edges come from two places only: `item.related[]` and `concept.connections`.
 * Both are written by hand in the catalogue; nothing is inferred, and every
 * edge is resolved against real ids by `content/validate.ts` at dev load and
 * in the test suite.
 */

export type GraphNodeKind = RefKind;

export type GraphNode = {
  id: string;
  kind: GraphNodeKind;
  label: string;
  /** URL segment (items: reading view, concepts: index anchor) */
  slug?: string;
  /** room the node lives in (items only) */
  roomId?: RoomId;
  /** content type of the node (items only) */
  type?: string;
  /** one-line text used by the list alternatives */
  note?: string;
};

export type GraphEdge = {
  /** `a|b` with the pair sorted, so the edge is unique and undirected */
  id: string;
  source: string;
  target: string;
};

export type Graph = {
  nodes: GraphNode[];
  edges: GraphEdge[];
  byId: Map<string, GraphNode>;
};

function edgeId(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

function toItemNode(item: ArchiveItem): GraphNode {
  return {
    id: item.id,
    kind: 'item',
    label: item.title,
    slug: item.slug,
    roomId: item.room,
    type: item.type,
    note: item.summary,
  };
}

function toConceptNode(concept: Concept): GraphNode {
  return {
    id: concept.id,
    kind: 'concept',
    label: concept.name,
    slug: concept.slug,
    note: concept.description,
  };
}

/** Resolve one `RelatedRef` against the id index; null when it dangles. */
function resolveRef(ref: RelatedRef, index: Map<string, GraphNode>): GraphNode | null {
  return index.get(ref.id) ?? null;
}

/**
 * Build the whole graph. Dangling refs are skipped here (the validator
 * reports them as errors) so a single broken link can never blank a page.
 */
export function buildGraph(
  items: readonly ArchiveItem[],
  concepts: readonly Concept[],
): Graph {
  const nodes: GraphNode[] = [
    ...concepts.map(toConceptNode),
    ...items.map(toItemNode),
  ];
  const byId = new Map<string, GraphNode>(nodes.map((node) => [node.id, node]));

  const edges: GraphEdge[] = [];
  const seen = new Set<string>();

  const addEdge = (a: string, b: string): void => {
    if (a === b) return;
    const id = edgeId(a, b);
    if (seen.has(id) || !byId.has(a) || !byId.has(b)) return;
    seen.add(id);
    edges.push({ id, source: a, target: b });
  };

  for (const item of items) {
    for (const ref of item.related) {
      if (resolveRef(ref, byId)) addEdge(item.id, ref.id);
    }
  }
  for (const concept of concepts) {
    for (const ref of concept.connections) {
      if (resolveRef(ref, byId)) addEdge(concept.id, ref.id);
    }
  }

  return { nodes, edges, byId };
}

/** Every id that exists in the archive — used by validation. */
export function knownIds(
  items: readonly ArchiveItem[],
  concepts: readonly Concept[],
): Set<string> {
  return new Set<string>([...items.map((item) => item.id), ...concepts.map((c) => c.id)]);
}

/** Edges touching a node, in either direction. */
export function edgesFor(graph: Graph, id: string): GraphEdge[] {
  return graph.edges.filter((edge) => edge.source === id || edge.target === id);
}

/** The other end of every edge touching a node. */
export function neighbors(graph: Graph, id: string): GraphNode[] {
  const out: GraphNode[] = [];
  for (const edge of edgesFor(graph, id)) {
    const other = edge.source === id ? edge.target : edge.source;
    const node = graph.byId.get(other);
    if (node) out.push(node);
  }
  return out;
}

/** Edges grouped by concept — the shape Genealogy and the Index render. */
export function conceptGroups(graph: Graph): { concept: GraphNode; links: GraphNode[] }[] {
  return graph.nodes
    .filter((node) => node.kind === 'concept')
    .sort((a, b) => a.label.localeCompare(b.label))
    .map((concept) => ({ concept, links: neighbors(graph, concept.id) }));
}

/** Items a collection (or any item) gathers around itself. */
export function linkedItems(graph: Graph, id: string): GraphNode[] {
  return neighbors(graph, id).filter((node) => node.kind === 'item');
}
