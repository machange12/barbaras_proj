import { beforeEach, describe, expect, it, vi } from 'vitest';
import { allConcepts, allItems } from './index';
import type { ArchiveItem, Concept, ContentType, ItemStatus, RelatedRef, RoomId } from './types';
import {
  RESERVED_EXCHANGE_SLUGS,
  buildKnownIds,
  formatIssues,
  reportContentIssues,
  validateConcepts,
  validateContent,
  validateItems,
} from './validate';

function item(overrides: Partial<ArchiveItem> = {}): ArchiveItem {
  return {
    id: 'sample-piece',
    slug: 'sample-piece',
    title: 'Sample Piece',
    room: 'essays',
    type: 'essay',
    status: 'published',
    date: '2026-01-01',
    body: 'A sentence of body copy.',
    categories: [],
    tags: [],
    related: [],
    ...overrides,
  };
}

function concept(overrides: Partial<Concept> = {}): Concept {
  return {
    id: 'sample-concept',
    slug: 'sample-concept',
    name: 'Sample Concept',
    description: 'A concept used by the fixtures.',
    connections: [],
    ...overrides,
  };
}

function messages(items: readonly ArchiveItem[], concepts: readonly Concept[] = []): string[] {
  return validateContent(items, concepts).map((issue) => issue.message);
}

function only(items: readonly ArchiveItem[]) {
  const issues = validateItems(items);
  expect(issues).toHaveLength(1);
  return issues[0];
}

describe('validateItems', () => {
  it('accepts a well-formed item with no issues', () => {
    expect(validateItems([item()])).toEqual([]);
  });

  it('accepts the shipped archive without errors', () => {
    const errors = validateItems(allItems, allConcepts).filter(
      (issue) => issue.severity === 'error',
    );
    expect(errors).toEqual([]);
  });

  it('flags a missing id as an error', () => {
    const issue = only([item({ id: '' })]);
    expect(issue).toMatchObject({ severity: 'error', message: 'missing id' });
  });

  it('flags a duplicate id as an error', () => {
    const issue = only([item(), item({ id: 'sample-piece', slug: 'other', title: 'Other' })]);
    expect(issue).toMatchObject({
      severity: 'error',
      message: 'duplicate id "sample-piece"',
    });
  });

  it('flags a missing slug as an error', () => {
    const issue = only([item({ slug: '' })]);
    expect(issue).toMatchObject({ severity: 'error', message: 'missing slug' });
  });

  it('flags a malformed slug as an error', () => {
    for (const slug of ['Not-Kebab', 'double--hyphen', 'under_score', 'trailing-']) {
      expect(messages([item({ slug })])).toContain(
        'slug must be lower-case words joined by hyphens',
      );
    }
  });

  it('flags a missing title as an error', () => {
    expect(messages([item({ title: '   ' })])).toContain('missing title');
  });

  it('flags an unknown room as an error', () => {
    expect(messages([item({ room: 'poems' as RoomId })])).toContain(
      'unknown room "poems"',
    );
  });

  it('flags an unknown type as an error', () => {
    expect(messages([item({ type: 'poem' as ContentType })])).toContain(
      'unknown type "poem"',
    );
  });

  it('flags a status that is neither draft nor published', () => {
    expect(messages([item({ status: 'live' as ItemStatus })])).toContain(
      'status must be "draft" or "published" (got "live")',
    );
  });

  it('flags a type that does not belong in the room', () => {
    expect(messages([item({ type: 'creative' })])).toContain(
      'type "creative" does not belong in Articles',
    );
  });

  it('flags reserved sub-paths of Collaborations', () => {
    for (const slug of RESERVED_EXCHANGE_SLUGS) {
      expect(
        messages([item({ id: `q-${slug}`, room: 'exchange', type: 'question', slug })]),
      ).toContain(`"${slug}" is a reserved sub-path of Collaborations`);
    }
  });

  it('flags an unparseable date as an error', () => {
    for (const date of ['', 'not-a-date', '2026-13-45']) {
      expect(messages([item({ date })])).toContain('date must be a parseable date string');
    }
  });

  it('flags an unparseable updated date as an error', () => {
    expect(messages([item({ updated: 'yesterday-ish' })])).toContain(
      'updated must be a parseable date string',
    );
  });

  it('flags a duplicate slug inside one room as an error', () => {
    const issue = only([item(), item({ id: 'other', title: 'Other', date: '2026-02-01' })]);
    expect(issue).toMatchObject({
      severity: 'error',
      message: 'duplicate slug in the same room',
      ref: 'essays/sample-piece',
    });
  });

  it('warns when the same slug is reused across rooms', () => {
    const issues = validateItems([
      item(),
      item({ id: 'note-one', room: 'notes', type: 'note', title: 'A note' }),
    ]);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({
      severity: 'warning',
      message: 'slug already used in room "essays"',
    });
  });

  it('flags non-array categories and tags', () => {
    expect(messages([item({ categories: 'essay' as never })])).toContain(
      'categories must be an array of strings',
    );
    expect(messages([item({ tags: 4 as never })])).toContain(
      'tags must be an array of strings',
    );
  });

  it('flags a related ref that does not resolve', () => {
    const related: RelatedRef[] = [{ kind: 'item', id: 'missing-thing' }];
    expect(messages([item({ related })])).toContain(
      'related[0] points at "missing-thing", which is not in the archive',
    );
  });

  it('warns when a related ref points at itself', () => {
    const related: RelatedRef[] = [{ kind: 'item', id: 'sample-piece' }];
    const issues = validateItems([item({ related })]);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({
      severity: 'warning',
      message: 'related[0] points at itself',
    });
  });

  it('warns about a repeated related ref', () => {
    const related: RelatedRef[] = [
      { kind: 'concept', id: 'sample-concept' },
      { kind: 'concept', id: 'sample-concept' },
    ];
    const issues = validateItems([item({ related })], [concept()]);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({
      severity: 'warning',
      message: 'duplicate related[1]',
    });
  });

  it('rejects a related ref with an unknown kind', () => {
    const related = [{ kind: 'thinker', id: 'sample-concept' }] as never;
    expect(messages([item({ related })])).toContain(
      'related[0] has unknown kind "thinker" (expected item or concept)',
    );
  });

  it('warns when more than one item is featured', () => {
    const issues = validateItems([
      item({ featured: true }),
      item({ id: 'second', slug: 'second', featured: true }),
    ]);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({
      severity: 'warning',
      ref: 'archive',
      message: '2 featured entries — only the most recent is chosen',
    });
  });

  it('warns when the body is empty', () => {
    expect(messages([item({ body: '' })])).toContain(
      'empty body — the reading view shows a placeholder',
    );
  });

  it('accepts marginalia whose anchor appears in the body', () => {
    const piece = item({
      body: 'First sentence. Second sentence.',
      marginalia: [{ anchor: 'Second sentence.', note: 'Written a year later.' }],
    });
    expect(validateItems([piece])).toEqual([]);
  });

  it('flags marginalia that is not an array', () => {
    const issues = validateItems([
      item({ marginalia: 'nope' as unknown as ArchiveItem['marginalia'] }),
    ]);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({
      severity: 'error',
      message: 'marginalia must be an array',
    });
  });

  it('flags a marginal note with no anchor or no text', () => {
    const issues = validateItems([
      item({
        body: 'Some body copy.',
        marginalia: [{ anchor: '', note: '' }],
      }),
    ]);
    expect(issues.map((issue) => issue.message)).toEqual([
      'marginalia[0] is missing an anchor',
      'marginalia[0] is missing note text',
    ]);
  });

  it('flags an anchor that does not appear in the body as an error', () => {
    const issues = validateItems([
      item({
        body: 'Some body copy.',
        marginalia: [{ anchor: 'a phrase never written', note: 'A note.' }],
      }),
    ]);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({
      severity: 'error',
      message:
        'marginalia[0] anchors on "a phrase never written", which does not appear in the body',
    });
  });

  it('warns when an anchor appears more than once', () => {
    const issues = validateItems([
      item({
        body: 'Again. Again.',
        marginalia: [{ anchor: 'Again.', note: 'Which one?' }],
      }),
    ]);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({
      severity: 'warning',
      message: 'marginalia[0] anchors on "Again.", which appears 2 times — the note shows on each',
    });
  });

  it('warns when two notes repeat the same anchor', () => {
    const issues = validateItems([
      item({
        body: 'Only once.',
        marginalia: [
          { anchor: 'Only once.', note: 'First note.' },
          { anchor: 'Only once.', note: 'Second note.' },
        ],
      }),
    ]);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({
      severity: 'warning',
      message: 'marginalia[1] repeats the anchor "Only once."',
    });
  });

  it('collects several issues for one item', () => {
    const issues = validateItems([item({ slug: 'Bad Slug', title: '', date: 'nope' })]);
    expect(issues).toHaveLength(3);
    expect(issues.every((issue) => issue.ref === 'essays/Bad Slug')).toBe(true);
  });
});

describe('validateConcepts', () => {
  it('accepts a well-formed concept', () => {
    expect(validateConcepts([concept()], [item()])).toEqual([]);
  });

  it('flags a missing name', () => {
    expect(messages([], [concept({ name: '' })])).toContain('missing name');
  });

  it('flags a duplicate concept slug', () => {
    const issues = validateConcepts([
      concept(),
      concept({ id: 'other-concept', name: 'Other' }),
    ]);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({
      severity: 'error',
      message: 'duplicate concept slug "sample-concept"',
    });
  });

  it('flags a connection that does not resolve', () => {
    const connections: RelatedRef[] = [{ kind: 'item', id: 'nope' }];
    expect(messages([], [concept({ connections })])).toContain(
      'connections[0] points at "nope", which is not in the archive',
    );
  });

  it('warns about an empty description', () => {
    expect(messages([], [concept({ description: '' })])).toContain('empty description');
  });
});

describe('buildKnownIds', () => {
  it('includes every item and concept id', () => {
    const known = buildKnownIds([item()], [concept()]);
    expect(known.has('sample-piece')).toBe(true);
    expect(known.has('sample-concept')).toBe(true);
    expect(known.has('absent')).toBe(false);
  });
});

describe('formatIssues', () => {
  it('renders one bracketed line per issue', () => {
    const text = formatIssues([
      { severity: 'error', ref: 'essays/a', message: 'missing title' },
      { severity: 'warning', ref: 'archive', message: '2 featured entries' },
    ]);
    expect(text).toBe(
      '  [error] essays/a: missing title\n  [warning] archive: 2 featured entries',
    );
  });

  it('renders an empty string for no issues', () => {
    expect(formatIssues([])).toBe('');
  });
});

describe('reportContentIssues', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it('warns on the console when issues exist and returns them', () => {
    const issues = reportContentIssues([item({ slug: '' })]);
    expect(issues).toHaveLength(1);
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(String(vi.mocked(console.warn).mock.calls[0][0])).toContain(
      '[content] 1 issue(s) found',
    );
  });

  it('stays silent when the archive is clean', () => {
    expect(reportContentIssues([item()])).toEqual([]);
    expect(console.warn).not.toHaveBeenCalled();
  });
});
