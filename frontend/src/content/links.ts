import type { GraphNode } from './graph';
import { pathForRoom, pathForSlug } from './rooms';

/**
 * Where a graph node lives on the site. Items open their reading view;
 * concepts land on their anchor in the Index. Used by Genealogy, the Red
 * Thread and the Index so every link to a node behaves the same way.
 */
export function pathForNode(node: GraphNode): string | null {
  if (node.kind === 'item') {
    if (!node.roomId || !node.slug) return null;
    return pathForSlug(node.roomId, node.slug);
  }
  if (!node.slug) return null;
  return `${pathForRoom('index')}#concept-${node.slug}`;
}

export function anchorForConcept(slug: string): string {
  return `#concept-${slug}`;
}
