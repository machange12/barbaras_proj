import type { ArchiveItem } from '../types';

/**
 * The Question Room: questions the author puts to readers.
 * Published here, answered through The Exchange.
 */
export const questions: readonly ArchiveItem[] = [
  {
    id: 'fixture-question-a',
    slug: 'fixture-question-a',
    title: 'Fixture Question',
    room: 'exchange',
    type: 'question',
    status: 'published',
    date: '2026-03-01',
    body: 'A fixture question used only to exercise the Question Room.',
    categories: [],
    tags: [],
    related: [],
    summary: 'A fixture summary.',
  },
];
