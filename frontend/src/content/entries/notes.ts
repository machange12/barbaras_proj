import type { ArchiveItem } from '../types';

/** Room: Notes. Type: `note`. */
export const notes: readonly ArchiveItem[] = [
  {
    id: 'fixture-note-a',
    slug: 'fixture-note-a',
    title: 'Fixture Note Alpha',
    room: 'notes',
    type: 'note',
    status: 'published',
    date: '2026-04-20',
    body: 'A fixture note linked back to the fixture essay.',
    categories: [],
    tags: ['attention'],
    related: [{ kind: 'item', id: 'fixture-essay-a' }],
  },
];
