import type { ArchiveItem } from '../types';

/** Room: Unfinished Archive — drafts, fragments, works in progress. */
export const unfinished: readonly ArchiveItem[] = [
  {
    id: 'fixture-draft-a',
    slug: 'fixture-draft-a',
    title: 'Fixture Draft',
    room: 'unfinished',
    type: 'work-in-progress',
    status: 'draft',
    date: '2026-02-15',
    body: 'A fixture draft, readable only in the Unfinished Archive.',
    categories: [],
    tags: [],
    related: [],
  },
];
