import type { ArchiveItem } from '../types';

/** Room: Collections. Type: `collection` (curated reference / curated group). */
export const collections: readonly ArchiveItem[] = [
  {
    id: 'fixture-collection-a',
    slug: 'fixture-collection-a',
    title: 'Fixture Collection',
    room: 'collections',
    type: 'collection',
    status: 'published',
    date: '2026-02-10',
    body: 'A fixture collection used only by the verification suite.',
    categories: [],
    tags: ['references'],
    related: [],
    summary: 'A fixture summary of the drawer.',
    source: 'Fixture source',
  },
];
