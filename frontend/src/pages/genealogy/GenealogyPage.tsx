import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/editorial/EmptyState';
import { GenealogyTree } from '../../components/features/GenealogyTree';
import { allConcepts, allItems } from '../../content';
import { buildGraph, conceptGroups, neighbors } from '../../content/graph';
import { pathForNode } from '../../content/links';
import { getRoom } from '../../content/rooms';
import { FeatureRoom } from '../room/RoomScaffold';

const room = getRoom('genealogy');

/**
 * Intellectual Genealogy — relationships between ideas, thinkers, books and
 * this archive's own writing. One branching drawing, one list; both read the
 * same `buildGraph` output as every other relationship feature.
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
      <p className="meta text-ink/75">
        {groups.length} {groups.length === 1 ? 'concept' : 'concepts'} ·{' '}
        {graph.edges.length} {graph.edges.length === 1 ? 'connection' : 'connections'}
      </p>

      <div className="graph-frame">
        <GenealogyTree graph={graph} />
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
                        <span className="text-ink/80">{link.label}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="meta text-ink/80">Nothing linked to it yet.</p>
            )}
          </li>
        ))}
      </ul>

      <p className="meta mt-10 text-ink/80">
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
