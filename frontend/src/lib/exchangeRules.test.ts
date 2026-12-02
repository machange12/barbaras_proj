import { describe, expect, it } from 'vitest';
import {
  LIMITS,
  allowedActions,
  applyModeration,
  canModerate,
  honeypotTriggered,
  isPubliclyVisible,
  rateLimitAllows,
  sanitise,
  toPublicSubmission,
  tooFast,
  validateSubmissionInput,
  type SubmissionInput,
  type SubmissionRecord,
} from './exchangeRules';

const NOW = 1_700_000_000_000;

function input(overrides: Partial<SubmissionInput> = {}): SubmissionInput {
  return {
    kind: 'response',
    body: 'A considered reply.',
    consent: true,
    targetId: 'essay-one',
    targetRoom: 'essays',
    targetSlug: 'essay-one',
    startedAt: NOW - 10_000,
    ...overrides,
  };
}

function record(overrides: Partial<SubmissionRecord> = {}): SubmissionRecord {
  return {
    id: 'sub-1',
    kind: 'response',
    body: 'A considered reply.',
    consent: true,
    name: 'Reader',
    nameConsent: false,
    status: 'pending',
    createdAt: '2026-06-01T10:00:00.000Z',
    updatedAt: '2026-06-01T10:00:00.000Z',
    ...overrides,
  };
}

function fields(issues: { field: string }[]): string[] {
  return issues.map((issue) => issue.field);
}

describe('validateSubmissionInput', () => {
  it('accepts a well-formed public response', () => {
    expect(validateSubmissionInput(input(), NOW)).toEqual([]);
  });

  it('accepts correspondence without a target', () => {
    const correspondence = input({
      kind: 'correspondence',
      targetId: undefined,
      targetRoom: undefined,
      targetSlug: undefined,
    });
    expect(validateSubmissionInput(correspondence, NOW)).toEqual([]);
  });

  it('requires an unknown kind to be chosen', () => {
    const issues = validateSubmissionInput(input({ kind: 'shout' as never }), NOW);
    expect(fields(issues)).toContain('kind');
  });

  it('rejects a honeypot that a bot filled in', () => {
    const issues = validateSubmissionInput(input({ website: 'http://spam' }), NOW);
    expect(fields(issues)).toContain('website');
  });

  it('rejects a form submitted faster than a person could', () => {
    const issues = validateSubmissionInput(input({ startedAt: NOW - 500 }), NOW);
    expect(fields(issues)).toContain('startedAt');
    expect(issues.find((issue) => issue.field === 'startedAt')?.message).toContain(
      String(LIMITS.minSeconds),
    );
  });

  it('does not police timing when no start time was recorded', () => {
    expect(tooFast({ startedAt: undefined }, NOW)).toBe(false);
    expect(
      fields(validateSubmissionInput(input({ startedAt: undefined }), NOW)),
    ).not.toContain('startedAt');
  });

  it('requires something to say', () => {
    expect(fields(validateSubmissionInput(input({ body: '   ' }), NOW))).toContain('body');
  });

  it('requires consent, always', () => {
    const issues = validateSubmissionInput(input({ consent: false }), NOW);
    expect(fields(issues)).toContain('consent');
    expect(issues.find((issue) => issue.field === 'consent')?.message).toContain(
      'Nothing is published',
    );
  });

  it('requires a target for everything but correspondence', () => {
    const issues = validateSubmissionInput(
      input({ targetId: undefined, targetRoom: undefined, targetSlug: undefined }),
      NOW,
    );
    expect(fields(issues)).toEqual(
      expect.arrayContaining(['targetId', 'targetRoom', 'targetSlug']),
    );
  });

  it('requires a quoted passage for a passage response', () => {
    const issues = validateSubmissionInput(input({ kind: 'passage', passage: '  ' }), NOW);
    expect(fields(issues)).toContain('passage');
  });

  it('flags a malformed email', () => {
    expect(fields(validateSubmissionInput(input({ email: 'not-an-address' }), NOW))).toContain(
      'email',
    );
    expect(validateSubmissionInput(input({ email: 'a@b.co' }), NOW)).toEqual([]);
  });

  it('rejects an over-long body', () => {
    const issues = validateSubmissionInput(
      input({ body: 'x'.repeat(LIMITS.body + 1) }),
      NOW,
    );
    expect(fields(issues)).toContain('body');
  });
});

describe('sanitise', () => {
  it('strips markup and control characters', () => {
    const bell = String.fromCharCode(7);
    const cleaned = sanitise(`<b>hello</b> ${bell} world`, 100);
    expect(cleaned).toBe('hello  world');
    expect(cleaned).not.toContain(bell);
    expect(cleaned).not.toContain('<b>');
  });

  it('normalises line endings and collapses blank runs', () => {
    expect(sanitise('a\r\nb\n\n\n\nc', 100)).toBe('a\nb\n\nc');
  });

  it('clamps to the limit', () => {
    expect(sanitise('abcdefghij', 4)).toBe('abcd');
  });

  it('returns an empty string for non-strings', () => {
    expect(sanitise(undefined, 10)).toBe('');
    expect(sanitise(42, 10)).toBe('');
  });
});

describe('honeypot / rate limit', () => {
  it('treats any honeypot content as triggered', () => {
    expect(honeypotTriggered({ website: 'x' })).toBe(true);
    expect(honeypotTriggered({ website: '   ' })).toBe(false);
    expect(honeypotTriggered({})).toBe(false);
  });

  it('allows attempts under the ceiling and blocks the rest', () => {
    const recent = [NOW - 1000, NOW - 2000, NOW - 3000];
    expect(rateLimitAllows(NOW, recent, 5, 60_000)).toBe(true);
    expect(rateLimitAllows(NOW, [...recent, NOW - 4000, NOW - 5000], 5, 60_000)).toBe(false);
  });

  it('forgets attempts outside the window', () => {
    const stale = [
      NOW - 120_000,
      NOW - 130_000,
      NOW - 140_000,
      NOW - 150_000,
      NOW - 160_000,
    ];
    expect(rateLimitAllows(NOW, stale, 5, 60_000)).toBe(true);
  });
});

describe('isPubliclyVisible / toPublicSubmission', () => {
  it('shows a published, consented, non-correspondence record', () => {
    expect(isPubliclyVisible(record({ status: 'published' }))).toBe(true);
  });

  it('never shows correspondence, whatever its status', () => {
    expect(isPubliclyVisible(record({ status: 'published', kind: 'correspondence' }))).toBe(
      false,
    );
  });

  it('never shows anything without consent', () => {
    expect(isPubliclyVisible(record({ status: 'published', consent: false }))).toBe(false);
  });

  it('never shows a record that is not published', () => {
    for (const status of ['pending', 'approved', 'rejected'] as const) {
      expect(isPubliclyVisible(record({ status }))).toBe(false);
    }
  });

  it('strips the writer identity unless they consented to be named', () => {
    const without = toPublicSubmission(record({ status: 'published' }));
    expect(without?.displayName).toBeUndefined();

    const withName = toPublicSubmission(record({ status: 'published', nameConsent: true }));
    expect(withName?.displayName).toBe('Reader');
  });

  it('never exposes an email address', () => {
    const view = toPublicSubmission(
      record({ status: 'published', email: 'reader@example.com', nameConsent: true }),
    );
    expect(JSON.stringify(view)).not.toContain('reader@example.com');
  });

  it('returns null for anything the public may not see', () => {
    expect(toPublicSubmission(record({ status: 'pending' }))).toBeNull();
    expect(
      toPublicSubmission(record({ status: 'published', kind: 'correspondence' })),
    ).toBeNull();
  });
});

describe('moderation', () => {
  it('offers only the moves legal from each status', () => {
    expect(allowedActions('pending')).toEqual(['approve', 'reject']);
    expect(allowedActions('approved')).toEqual(['reject', 'publish']);
    expect(allowedActions('published')).toEqual(['unpublish', 'reject']);
    expect(allowedActions('rejected')).toEqual(['approve']);
  });

  it('answers canModerate from the same table', () => {
    expect(canModerate('pending', 'publish')).toBe(false);
    expect(canModerate('approved', 'publish')).toBe(true);
    expect(canModerate('rejected', 'reject')).toBe(false);
  });

  it('walks pending to approved to published and back out', () => {
    const pending = record();
    const approved = applyModeration(pending, 'approve', NOW);
    expect(approved.status).toBe('approved');
    expect(approved.updatedAt).toBe(new Date(NOW).toISOString());

    const published = applyModeration(approved, 'publish', NOW);
    expect(published.status).toBe('published');

    const unpublished = applyModeration(published, 'unpublish', NOW);
    expect(unpublished.status).toBe('approved');
  });

  it('rejects and allows a rejected record back in', () => {
    const rejected = applyModeration(record(), 'reject', NOW);
    expect(rejected.status).toBe('rejected');
    expect(applyModeration(rejected, 'approve', NOW).status).toBe('approved');
  });

  it('never mutates the record it is given', () => {
    const pending = record();
    applyModeration(pending, 'approve', NOW);
    expect(pending.status).toBe('pending');
  });
});
