import { Suspense, lazy } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/editorial/EmptyState';
import { ThreadOrnament } from '../../components/features/ThreadOrnament';
import { allConcepts, allItems } from '../../content';
import { buildGraph, edgesFor } from '../../content/graph';
import { pathForNode } from '../../content/links';
import { getRoom } from '../../content/rooms';
import { FeatureRoom } from '../room/RoomScaffold';

/* The drawing is only worth loading when there is something to draw, so it is
   its own chunk fetched the moment a thread exists. */
const GraphSvg = lazy(() =>
  import('../../components/features/GraphSvg').then((m) => ({ default: m.GraphSvg })),
);

const room = getRoom('red-thread');

/**
 * The Red Thread — the visible line between related works and concepts.
 * Same `buildGraph` data as Intellectual Genealogy, drawn as one continuous
 * set of threads rather than grouped by concept. With nothing related yet,
 * one loose strand drifts under the empty state.
 */
export function RedThreadPage() {
  if (!room) return null;

  const graph = buildGraph(allItems, allConcepts);
  const threaded = graph.nodes
    .filter((node) => node.kind === 'item')
    .map((node) => ({ node, links: edgesFor(graph, node.id).length }))
    .filter((row) => row.links > 0);

  if (graph.edges.length === 0) {
    return (
      <div className="feature">
        <EmptyState message={room.emptyMessage} title={room.emptyTitle} />
        <ThreadOrnament />
      </div>
    );
  }

  return (
    <div className="feature">
      <p className="meta text-ink/75">
        {graph.edges.length} {graph.edges.length === 1 ? 'thread' : 'threads'} drawn from{' '}
        {graph.nodes.length} records
      </p>

      <div className="graph-frame">
        <Suspense fallback={<p className="meta graph-frame__pending">Drawing the threads…</p>}>
          <GraphSvg graph={graph} variant="thread" />
        </Suspense>
      </div>

      <ul className="thread-list">
        {threaded.map(({ node, links }) => {
          const href = pathForNode(node);
          const connected = graph.edges
            .filter((edge) => edge.source === node.id || edge.target === node.id)
            .map((edge) =>
              graph.byId.get(edge.source === node.id ? edge.target : edge.source),
            )
            .filter((other): other is NonNullable<typeof other> => Boolean(other));

          return (
            <li className="thread-row" key={node.id}>
              <h2 className="thread-row__title">
                {href ? <Link to={href}>{node.label}</Link> : node.label}
              </h2>
              <p className="thread-row__note">{links} connected</p>
              <ul className="thread-row__links">
                {connected.map((other) => {
                  const otherHref = pathForNode(other);
                  return (
                    <li key={other.id}>
                      <span className="thread-row__kind">
                        {other.kind === 'concept' ? 'Concept' : 'Work'}
                      </span>
                      {otherHref ? <Link to={otherHref}>{other.label}</Link> : other.label}
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** The route element the router loads on demand: the frame around the feature. */
export default function RedThreadRoute() {
  return (
    <FeatureRoom roomId="red-thread">
      <RedThreadPage />
    </FeatureRoom>
  );
}
