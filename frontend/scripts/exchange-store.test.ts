import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ExchangeStore, STORE_SCHEMA_VERSION } from './exchange-store.ts';
import type { SubmissionInput } from '../src/lib/exchangeRules.ts';

/**
 * The store is the Exchange's whole database. These tests pin the schema
 * contract: the versioned envelope, the automatic migration of the
 * pre-versioning bare-array format, and the refusal to touch anything newer
 * or corrupt.
 */

let dir = '';

function input(overrides: Partial<SubmissionInput> = {}): SubmissionInput {
  return {
    kind: 'response',
    body: 'A considered reply.',
    consent: true,
    ...overrides,
  };
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'barbie-exchange-'));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('ExchangeStore', () => {
  it('starts empty when there is no file', () => {
    const store = new ExchangeStore({ dir });
    expect(store.all()).toEqual([]);
    expect(store.counts()).toEqual({ pending: 0, approved: 0, rejected: 0, published: 0 });
  });

  it('writes the current schema envelope and reads it back', () => {
    const store = new ExchangeStore({ dir });
    const record = store.add(input());

    const onDisk = JSON.parse(readFileSync(store.file, 'utf8')) as {
      version: number;
      submissions: unknown[];
    };
    expect(onDisk.version).toBe(STORE_SCHEMA_VERSION);
    expect(onDisk.submissions).toHaveLength(1);

    const reopened = new ExchangeStore({ dir });
    expect(reopened.get(record.id)?.body).toBe('A considered reply.');
    expect(reopened.get(record.id)?.status).toBe('pending');
  });

  it('migrates a pre-versioning bare-array file on the next write', () => {
    const legacy = [
      {
        id: 'sub_legacy',
        kind: 'response',
        body: 'From the old format.',
        consent: true,
        status: 'approved',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ];
    writeFileSync(join(dir, 'submissions.json'), JSON.stringify(legacy), 'utf8');

    const store = new ExchangeStore({ dir });
    expect(store.get('sub_legacy')?.body).toBe('From the old format.');

    store.add(input());
    const onDisk = JSON.parse(readFileSync(store.file, 'utf8')) as {
      version: number;
      submissions: { id: string }[];
    };
    expect(onDisk.version).toBe(STORE_SCHEMA_VERSION);
    expect(onDisk.submissions.map((item) => item.id)).toEqual(['sub_legacy', expect.stringContaining('sub_')]);
  });

  it('refuses a store written by a newer version', () => {
    writeFileSync(
      join(dir, 'submissions.json'),
      JSON.stringify({ version: STORE_SCHEMA_VERSION + 1, submissions: [] }),
      'utf8',
    );
    const store = new ExchangeStore({ dir });
    expect(() => store.all()).toThrow(/newer than this server/);
  });

  it('refuses to treat a corrupt file as empty', () => {
    writeFileSync(join(dir, 'submissions.json'), '{ not json', 'utf8');
    const store = new ExchangeStore({ dir });
    expect(() => store.all()).toThrow(/not valid JSON/);
    /* nothing was written over it */
    expect(readFileSync(join(dir, 'submissions.json'), 'utf8')).toBe('{ not json');
  });

  it('publishes only published, consented, non-correspondence records', () => {
    const store = new ExchangeStore({ dir });
    const published = store.add(input({ kind: 'counterargument', targetId: 'piece-1' }));
    store.add(input({ kind: 'response', consent: false }));
    store.add(input({ kind: 'correspondence' }));
    const rejected = store.add(input({ kind: 'response', targetId: 'piece-1' }));

    store.replace({ ...store.get(published.id)!, status: 'published' });
    store.replace({ ...store.get(rejected.id)!, status: 'rejected' });

    expect(store.published().map((item) => item.id)).toEqual([published.id]);
    expect(store.published('piece-1').map((item) => item.id)).toEqual([published.id]);
    expect(store.published('another-piece')).toHaveLength(0);
  });

  it('replace() rejects unknown ids', () => {
    const store = new ExchangeStore({ dir });
    expect(() =>
      store.replace({
        ...input(),
        id: 'sub_missing',
        status: 'pending',
        createdAt: '',
        updatedAt: '',
      }),
    ).toThrow(/no such submission/);
  });
});
