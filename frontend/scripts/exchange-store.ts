import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { randomBytes } from 'node:crypto';
import type { SubmissionInput, SubmissionRecord, SubmissionStatus } from '../src/lib/exchangeRules.ts';

/**
 * File-backed storage for The Exchange.
 *
 * One JSON file, written atomically (temp file + rename) so a crash mid-write
 * cannot lose the archive. No database, no service, no account — the whole
 * store is a folder you can read, back up and delete.
 *
 * Location: `$EXCHANGE_DATA_DIR` (default `frontend/.exchange`).
 *
 * ## Schema and migrations
 *
 * The file is a versioned envelope:
 *
 * ```json
 * { "version": 1, "submissions": [ /* SubmissionRecord *\/ ] }
 * ```
 *
 * - **Reading** accepts every format up to `STORE_SCHEMA_VERSION`. The
 *   pre-versioning format (a bare array of records) still loads and is
 *   upgraded the next time anything is written — that is the only migration
 *   that has existed so far, and it runs automatically.
 * - **Writing** always writes the current version.
 * - A file from a *newer* version than this code knows about is refused with
 *   an explicit error rather than being rewritten and silently losing fields.
 *
 * To add version 2 later: bump `STORE_SCHEMA_VERSION`, add a
 * `migrate_1_to_2()` that transforms the records, call it from `read()` when
 * `version < STORE_SCHEMA_VERSION`, and cover it with a test.
 */

export const STORE_SCHEMA_VERSION = 1;

type StoreFile = { version: number; submissions: SubmissionRecord[] };

export type StoreOptions = { dir?: string; now?: () => number };

export class ExchangeStore {
  readonly file: string;
  private readonly now: () => number;
  private cache: SubmissionRecord[] | null = null;

  constructor(options: StoreOptions = {}) {
    const dir = options.dir ?? process.env.EXCHANGE_DATA_DIR ?? join(process.cwd(), '.exchange');
    this.file = join(dir, 'submissions.json');
    this.now = options.now ?? Date.now;
  }

  private parse(raw: string): SubmissionRecord[] {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw) as unknown;
    } catch {
      /* a corrupt file must never be mistaken for an empty one on write */
      throw new Error(`exchange store at ${this.file} is not valid JSON`);
    }

    /* current (and any future known) envelope */
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const file = parsed as Partial<StoreFile>;
      if (typeof file.version === 'number' && file.version > STORE_SCHEMA_VERSION) {
        throw new Error(
          `exchange store schema v${file.version} is newer than this server supports (v${STORE_SCHEMA_VERSION})`,
        );
      }
      if (Array.isArray(file.submissions)) return file.submissions as SubmissionRecord[];
      return [];
    }

    /* pre-versioning: a bare array — migrated on the next write */
    if (Array.isArray(parsed)) return parsed as SubmissionRecord[];

    return [];
  }

  private read(): SubmissionRecord[] {
    if (this.cache) return this.cache;
    let raw: string;
    try {
      raw = readFileSync(this.file, 'utf8');
    } catch {
      this.cache = []; /* no file yet */
      return this.cache;
    }
    this.cache = this.parse(raw);
    return this.cache;
  }

  private write(items: SubmissionRecord[]): void {
    mkdirSync(dirname(this.file), { recursive: true });
    const payload: StoreFile = { version: STORE_SCHEMA_VERSION, submissions: items };
    const temp = `${this.file}.${randomBytes(6).toString('hex')}.tmp`;
    writeFileSync(temp, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
    renameSync(temp, this.file);
    this.cache = items;
  }

  all(): SubmissionRecord[] {
    return [...this.read()];
  }

  byStatus(status: SubmissionStatus): SubmissionRecord[] {
    return this.all().filter((item) => item.status === status);
  }

  get(id: string): SubmissionRecord | undefined {
    return this.read().find((item) => item.id === id);
  }

  /** Public projection: published, consented, never correspondence. */
  published(targetId?: string): SubmissionRecord[] {
    return this.all().filter(
      (item) =>
        item.status === 'published' &&
        item.kind !== 'correspondence' &&
        item.consent === true &&
        (!targetId || item.targetId === targetId),
    );
  }

  add(input: SubmissionInput): SubmissionRecord {
    const stamp = new Date(this.now()).toISOString();
    const record: SubmissionRecord = {
      ...input,
      id: `sub_${randomBytes(8).toString('hex')}`,
      status: 'pending',
      createdAt: stamp,
      updatedAt: stamp,
    };
    this.write([...this.read(), record]);
    return record;
  }

  replace(record: SubmissionRecord): SubmissionRecord {
    const items = this.read();
    const index = items.findIndex((item) => item.id === record.id);
    if (index === -1) throw new Error(`no such submission: ${record.id}`);
    const next = [...items];
    next[index] = record;
    this.write(next);
    return record;
  }

  counts(): Record<SubmissionStatus, number> {
    const base: Record<SubmissionStatus, number> = {
      pending: 0,
      approved: 0,
      rejected: 0,
      published: 0,
    };
    for (const item of this.read()) {
      if (base[item.status] !== undefined) base[item.status] += 1;
    }
    return base;
  }
}
