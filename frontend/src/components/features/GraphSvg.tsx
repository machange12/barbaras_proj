import type { Graph } from '../../content/graph';

/**
 * The shared relationship drawing. Intellectual Genealogy and The Red Thread
 * both render from the same `Graph` — same nodes, same edges — and differ
 * only in stroke treatment. Layout is deterministic (two columns, no force
 * simulation), so the picture never jitters between renders.
 *
 * The SVG is decorative: every connection is also listed as real text by the
 * pages that use it, which is what a screen reader and a text browser get.
 */
export function GraphSvg({
  graph,
  variant = 'genealogy',
  highlightId,
}: {
  graph: Graph;
  variant?: 'genealogy' | 'thread';
  /** node whose connections are emphasised */
  highlightId?: string;
}) {
  const concepts = graph.nodes.filter((node) => node.kind === 'concept');
  const items = graph.nodes.filter((node) => node.kind === 'item');

  if (graph.nodes.length === 0) return null;

  const ROW = 54;
  const TOP = 34;
  const LEFT_X = 40;
  const LEFT_W = 260;
  const RIGHT_X = 700;
  const RIGHT_W = 260;
  const height = Math.max(concepts.length, items.length, 1) * ROW + TOP * 2;

  const conceptY = new Map<string, number>();
  concepts.forEach((node, index) => conceptY.set(node.id, TOP + index * ROW));
  const itemY = new Map<string, number>();
  items.forEach((node, index) => itemY.set(node.id, TOP + index * ROW));

  const linked = new Set<string>();
  if (highlightId) {
    linked.add(highlightId);
    for (const edge of graph.edges) {
      if (edge.source === highlightId) linked.add(edge.target);
      if (edge.target === highlightId) linked.add(edge.source);
    }
  }

  const clip = (label: string, max = 34): string =>
    label.length > max ? `${label.slice(0, max - 1)}…` : label;

  return (
    <svg
      aria-hidden="true"
      className={`graph graph--${variant}`}
      data-testid="relationship-graph"
      role="presentation"
      viewBox={`0 0 1000 ${height}`}
    >
      <g className="graph__edges">
        {graph.edges.map((edge) => {
          const from = conceptY.get(edge.source) ?? itemY.get(edge.source);
          const to = conceptY.get(edge.target) ?? itemY.get(edge.target);
          const fromIsConcept = conceptY.has(edge.source);
          const y1 = from ?? 0;
          const y2 = to ?? 0;
          const x1 = fromIsConcept ? LEFT_X + LEFT_W : RIGHT_X;
          const x2 = fromIsConcept ? RIGHT_X : LEFT_X + LEFT_W;
          const active =
            !highlightId || edge.source === highlightId || edge.target === highlightId;

          return (
            <path
              className={active ? 'is-active' : undefined}
              d={`M ${x1} ${y1} C ${x1 + 140} ${y1} ${x2 - 140} ${y2} ${x2} ${y2}`}
              key={edge.id}
            />
          );
        })}
      </g>

      {concepts.map((node) => (
        <g
          className={`graph__node graph__node--concept${
            linked.has(node.id) ? ' is-linked' : ''
          }`}
          data-node-id={node.id}
          key={node.id}
          transform={`translate(${LEFT_X} ${(conceptY.get(node.id) ?? 0) - 16})`}
        >
          <rect height="32" rx="16" width={LEFT_W} />
          <text dominantBaseline="middle" x="16" y="16">
            {clip(node.label)}
          </text>
        </g>
      ))}

      {items.map((node) => (
        <g
          className={`graph__node graph__node--item${
            linked.has(node.id) ? ' is-linked' : ''
          }`}
          data-node-id={node.id}
          key={node.id}
          transform={`translate(${RIGHT_X} ${(itemY.get(node.id) ?? 0) - 16})`}
        >
          <rect height="32" rx="4" width={RIGHT_W} />
          <text dominantBaseline="middle" x="14" y="16">
            {clip(node.label)}
          </text>
        </g>
      ))}
    </svg>
  );
}
