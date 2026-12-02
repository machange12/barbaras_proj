import { Suspense, lazy } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/editorial/EmptyState';
import { allConcepts, allItems } from '../../content';
import { buildGraph, conceptGroups, neighbors } from '../../content/graph';
import { pathForNode } from '../../content/links';
import { getRoom } from '../../content/rooms';
import { FeatureRoom } from '../room/RoomScaffold';

/* The drawing is only worth loading when there is something to draw, so it is
   its own chunk fetched the moment a graph exists. */
const GraphSvg = lazy(() =>
  import('../../components/features/GraphSvg').then((m) => ({ default: m.GraphSvg })),
);

const room = getRoom('genealogy');

/**
 * Intellectual Genealogy — relationships between ideas, thinkers, books and
 * this archive's own writing. One drawing, one list; both read the same
 * `buildGraph` output as every other relationship feature.
 */
export function GenealogyPage() {
  if (!room) return null;

  const graph = buildGraph(allItems, allConcepts);
  const groups = conceptGroups(graph);

  if (groups.length === 0) {
    return <EmptyState message={room.emptyMessage} title={room.emptyTitle} />;
  }

  const connected = graph.nodes.filter((node) => neighbors(graph, node.id).length > 0).length;

  return (
    <div className="feature">
      <p className="meta text-ivory/55">
        {groups.length} {groups.length === 1 ? 'concept' : 'concepts'} ·{' '}
        {graph.edges.length} {graph.edges.length === 1 ? 'connection' : 'connections'}
      </p>

      <div className="graph-frame">
        <Suspense fallback={<p className="meta graph-frame__pending">Drawing the connections…</p>}>
          <GraphSvg graph={graph} />
        </Suspense>
      </div>

      <ul className="concept-groups">
        {groups.map(({ concept, links }) => (
          <li className="concept-group" id={`concept-${concept.slug}`} key={concept.id}>
            <h2 className="concept-group__title">{concept.label}</h2>
            {concept.note ? <p className="concept-group__note">{concept.note}</p> : null}
            {links.length > 0 ? (
              <ul className="concept-group__links">
                {links.map((link) => {
                  const href = pathForNode(link);
                  return (
                    <li key={link.id}>
                      {href ? (
                        <Link to={href}>{link.label}</Link>
                      ) : (
                        <span className="text-ivory/70">{link.label}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="meta text-ivory/45">Nothing linked to it yet.</p>
            )}
          </li>
        ))}
      </ul>

      <p className="meta mt-10 text-ivory/45">
        {connected} of {graph.nodes.length} records are connected.
      </p>
    </div>
  );
}

/**
 * The route element the router loads on demand: the room frame around the
 * feature. Kept here so the frame and the feature share one chunk.
 */
export default function GenealogyRoute() {
  return (
    <FeatureRoom roomId="genealogy">
      <GenealogyPage />
    </FeatureRoom>
  );
}
