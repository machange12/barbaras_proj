import type { ArchiveItem } from '../types';

/** Room: Books. Type: `book` (reading record). File name kept from Stage 1. */
export const library: readonly ArchiveItem[] = [
  {
    id: 'fixture-book-a',
    slug: 'fixture-book-a',
    title: 'Fixture Book',
    room: 'books',
    type: 'book',
    status: 'published',
    date: '2026-02-01',
    body: 'A fixture reading record used only by the verification suite.',
    categories: [],
    tags: ['philosophy'],
    related: [],
    author: 'Fixture Author',
    year: '1999',
  },
];
