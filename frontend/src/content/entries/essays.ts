import type { ArchiveItem } from '../types';

/** Room: Essays. Type: `essay`. */
export const essays: readonly ArchiveItem[] = [
  {
    id: 'fixture-essay-a',
    slug: 'fixture-essay-a',
    title: 'Fixture Essay Alpha',
    room: 'essays',
    type: 'essay',
    status: 'published',
    date: '2026-05-01',
    body:
      'A fixture paragraph about attention, kept only to exercise the relationship graph.\n\nA second paragraph returns to the idea of slowness.',
    categories: ['attention'],
    tags: ['attention', 'slowness'],
    related: [
      { kind: 'concept', id: 'fixture-concept-a' },
      { kind: 'item', id: 'fixture-note-a' },
    ],
    featured: true,
    summary: 'A standfirst used only by the verification fixtures.',
  },
  {
    id: 'fixture-essay-b',
    slug: 'fixture-essay-b',
    title: 'Fixture Essay Beta',
    room: 'essays',
    type: 'essay',
    status: 'published',
    date: '2026-04-10',
    body:
      'The first sentence speaks of attention as a scarce resource.\n\nThe second sentence returns to memory and what it keeps.',
    categories: [],
    tags: ['memory'],
    related: [{ kind: 'concept', id: 'fixture-concept-a' }],
    marginalia: [
      { anchor: 'attention', note: 'A fixture margin note used to test Marginalia.' },
      { anchor: 'memory', note: 'A second fixture note, in the second paragraph.' },
    ],
  },
];
