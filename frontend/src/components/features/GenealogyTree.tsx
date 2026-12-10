import { useMemo, useState } from 'react';
import type { Graph, GraphNode } from '../../content/graph';

/* ---------------------------------------------------------------------------
   Intellectual Genealogy — a branching drawing of influence and lineage.

   The same `Graph` the rest of the archive reads, laid out as a tidy forest:
   each connected piece of the graph hangs from its best-connected node, every
   generation is a column, and the connectors are single cubic curves so the
   branches read as drawn lines rather than as a diagram's elbows.

   Gold and neutral ink only — this is lineage, not the Red Thread. Layout is
   deterministic (no force simulation), so the picture never jitters between
   renders, and every connection is still listed as text beneath it.
   --------------------------------------------------------------------------- */

type TreeNode = {
  node: GraphNode;
  children: TreeNode[];
  x: number;
  y: number;
  w: number;
};

/** Vertical pitch between two sibling branches. */
const ROW = 46;
/** Horizontal pitch between two generations. */
const COL = 268;
const PAD_X = 28;
const PAD_Y = 30;
const MAX_LABEL = 30;
const MIN_W = 104;
const MAX_W = 218;
const BOX_H = 30;

function clip(label: string): string {
  return label.length > MAX_LABEL ? `${label.slice(0, MAX_LABEL - 1)}…` : label;
}

function boxWidth(label: string): number {
  const shown = clip(label);
  return Math.round(Math.min(MAX_W, Math.max(MIN_W, shown.length * 6.4 + 26)));
}

function isConcept(node: GraphNode): boolean {
  return node.kind === 'concept';
}

/** A forest of spanning trees: one root per connected piece of the graph. */
function buildForest(graph: Graph): TreeNode[] {
  const adjacency = new Map<string, string[]>();
  for (const node of graph.nodes) adjacency.set(node.id, []);
  for (const edge of graph.edges) {
    adjacency.get(edge.source)?.push(edge.target);
    adjacency.get(edge.target)?.push(edge.source);
  }

  const degree = (id: string): number => adjacency.get(id)?.length ?? 0;
  const byId = graph.byId;

  const rank = (a: GraphNode, b: GraphNode): number => {
    /* Influences first, then the better-connected, then alphabetical. */
    if (isConcept(a) !== isConcept(b)) return isConcept(a) ? -1 : 1;
    const byDegree = degree(b.id) - degree(a.id);
    if (byDegree !== 0) return byDegree;
    return a.label.localeCompare(b.label);
  };

  const seen = new Set<string>();
  const forest: TreeNode[] = [];

  const visit = (id: string): TreeNode | null => {
    if (seen.has(id)) return null;
    const node = byId.get(id);
    if (!node) return null;
    seen.add(id);

    const children = (adjacency.get(id) ?? [])
      .map((other) => byId.get(other))
      .filter((other): other is GraphNode => Boolean(other))
      .sort(rank)
      .map((other) => visit(other.id))
      .filter((child): child is TreeNode => child !== null);

    return { node, children, x: 0, y: 0, w: boxWidth(node.label) };
  };

  for (const node of [...graph.nodes].sort(rank)) {
    if (seen.has(node.id)) continue;
    const root = visit(node.id);
    if (root) forest.push(root);
  }

  return forest;
}

type Placed = { nodes: TreeNode[]; width: number; height: number };

function layout(forest: TreeNode[]): Placed {
  const nodes: TreeNode[] = [];
  let cursor = 0;
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;

  const place = (tree: TreeNode, depth: number): void => {
    tree.x = depth * COL;
    if (tree.children.length === 0) {
      tree.y = cursor * ROW;
      cursor += 1;
    } else {
      for (const child of tree.children) place(child, depth + 1);
      const first = tree.children[0];
      const last = tree.children[tree.children.length - 1];
      tree.y = (first.y + last.y) / 2;
    }
    nodes.push(tree);
    minX = Math.min(minX, tree.x - tree.w / 2);
    maxX = Math.max(maxX, tree.x + tree.w / 2);
  };

  for (const root of forest) {
    place(root, 0);
    cursor += 0.6;
  }

  const shift = PAD_X - minX;
  for (const tree of nodes) tree.x += shift;

  return {
    nodes,
    width: Math.max(Math.round(maxX - minX) + PAD_X * 2, 320),
    height: Math.max(Math.round((cursor + 0.6) * ROW) + PAD_Y * 2, 160),
  };
}

function branchPath(parent: TreeNode, child: TreeNode): string {
  const x1 = parent.x + parent.w / 2;
  const y1 = parent.y;
  const x2 = child.x - child.w / 2;
  const y2 = child.y;
  const reach = Math.max(26, (x2 - x1) * 0.45);
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + reach).toFixed(1)} ${y1.toFixed(1)}, ${(x2 - reach).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

export function GenealogyTree({ graph }: { graph: Graph }) {
  const { nodes, width, height } = useMemo(() => layout(buildForest(graph)), [graph]);
  const [activeId, setActiveId] = useState<string | null>(null);

  if (graph.nodes.length === 0) return null;

  const neighborsOf = (id: string): Set<string> => {
    const found = new Set<string>([id]);
    for (const edge of graph.edges) {
      if (edge.source === id) found.add(edge.target);
      if (edge.target === id) found.add(edge.source);
    }
    return found;
  };

  const activeSet = activeId ? neighborsOf(activeId) : null;
  const activeEdges = new Set<string>();
  if (activeId) {
    for (const edge of graph.edges) {
      if (edge.source === activeId || edge.target === activeId) {
        activeEdges.add(`${edge.source}|${edge.target}`);
        activeEdges.add(`${edge.target}|${edge.source}`);
      }
    }
  }

  const edges: { id: string; d: string }[] = [];
  for (const parent of nodes) {
    for (const child of parent.children) {
      edges.push({ id: `${parent.node.id}|${child.node.id}`, d: branchPath(parent, child) });
    }
  }

  return (
    <svg
      aria-hidden="true"
      className="graph genealogy-tree"
      role="presentation"
      style={{ minWidth: `${width}px` }}
      viewBox={`0 0 ${width} ${height}`}
    >
      <g className="graph__edges">
        {edges.map((edge) => (
          <path
            className={activeEdges.has(edge.id) ? 'is-active' : undefined}
            d={edge.d}
            key={edge.id}
          />
        ))}
      </g>

      {nodes.map((tree) => {
        const linked = activeSet?.has(tree.node.id) ?? false;
        const isActive = activeId === tree.node.id;
        return (
          <g
            className={`graph__node graph__node--${tree.node.kind}${linked ? ' is-linked' : ''}${isActive ? ' is-active' : ''}`}
            data-node-id={tree.node.id}
            key={tree.node.id}
            onBlur={() => setActiveId((current) => (current === tree.node.id ? null : current))}
            onFocus={() => setActiveId(tree.node.id)}
            onMouseEnter={() => setActiveId(tree.node.id)}
            onMouseLeave={() => setActiveId((current) => (current === tree.node.id ? null : current))}
            tabIndex={0}
            transform={`translate(${(tree.x - tree.w / 2).toFixed(1)} ${(tree.y - BOX_H / 2).toFixed(1)})`}
          >
            <rect height={BOX_H} rx={tree.node.kind === 'concept' ? BOX_H / 2 : 3} width={tree.w} />
            <text dominantBaseline="middle" x="13" y={BOX_H / 2}>
              {clip(tree.node.label)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
