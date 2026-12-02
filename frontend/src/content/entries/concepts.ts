import type { Concept } from '../types';

/** Concepts: the ideas the archive returns to. Feeds Genealogy, Red Thread, Index. */
export const concepts: readonly Concept[] = [
  {
    id: 'fixture-concept-a',
    name: 'Fixture Concept',
    slug: 'fixture-concept',
    description: 'A fixture concept used only by the verification suite.',
    connections: [
      { kind: 'item', id: 'fixture-essay-a' },
      { kind: 'item', id: 'fixture-note-a' },
    ],
  },
  {
    id: 'fixture-concept-b',
    name: 'Second Fixture Concept',
    slug: 'second-fixture-concept',
    description: 'A second fixture concept so the Index has two entries.',
    connections: [{ kind: 'item', id: 'fixture-essay-b' }],
  },
];
