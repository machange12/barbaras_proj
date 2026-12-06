import { allArchiveItems } from './allEntries.ts';
import type { ArchiveItem, TitleRecord } from './types.ts';

/**
 * The title index as source: read the catalogue, produce the file
 * `content/titles.ts`. The shell imports that generated file — never this one
 * — so a route's title and standfirst resolve without shipping a single
 * body (see `docs/BUNDLE_REPORT.md`).
 *
 * Run `npm run titles` after editing anything under `content/entries/`;
 * `npm run build` runs it too, and `src/content/titles.test.ts` fails if the
 * generated file has drifted.
 *
 * Imports carry the `.ts` extension because this module is also loaded by
 * plain Node from `scripts/generate-titles.ts`.
 */

/** Everything about a piece the shell is allowed to know synchronously. */
export function buildTitleIndex(): TitleRecord[] {
  return [...allArchiveItems]
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map(toRecord);
}

function toRecord(item: ArchiveItem): TitleRecord {
  const record: TitleRecord = {
    id: item.id,
    room: item.room,
    slug: item.slug,
    title: item.title,
    status: item.status,
    date: item.date,
  };
  if (item.summary) record.summary = item.summary;
  return record;
}

const quote = (value: string): string =>
  `'${value
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')}'`;

function renderRecord(record: TitleRecord): string {
  const fields = [
    `id: ${quote(record.id)}`,
    `room: ${quote(record.room)}`,
    `slug: ${quote(record.slug)}`,
    `title: ${quote(record.title)}`,
    `status: ${quote(record.status)}`,
    `date: ${quote(record.date)}`,
  ];
  if (record.summary) fields.push(`summary: ${quote(record.summary)}`);
  return `  { ${fields.join(', ')} },`;
}

/** The full text of `src/content/titles.ts`. */
export function renderTitleIndex(): string {
  const records = buildTitleIndex();
  const body = records.length
    ? `${records.map(renderRecord).join('\n')}\n`
    : '';

  return `/* GENERATED FILE — do not edit by hand.

   Source:     src/content/titlesSource.ts, reading every file under
               src/content/entries/ via src/content/allEntries.ts
   Regenerate: npm run titles   (also runs at the start of npm run build)
   Guarded by: src/content/titles.test.ts

   The shell imports this file instead of the catalogue, so a route can name
   itself — title, standfirst, live-region announcement — while the bodies
   stay in the lazy chunks that only open a piece ever loads.
*/

import type { TitleRecord } from './types';

export const titleIndex: readonly TitleRecord[] = [
${body}];

const byRoute = new Map(titleIndex.map((record) => [\`\${record.room}/\${record.slug}\`, record]));
const byId = new Map(titleIndex.map((record) => [record.id, record]));

/** The record behind a reading-view path, when the archive holds that piece. */
export function titleRecordFor(room: string, slug: string): TitleRecord | undefined {
  return byRoute.get(\`\${room}/\${slug}\`);
}

/** The record behind a stable id, when the archive holds it. */
export function titleRecordById(id: string): TitleRecord | undefined {
  return byId.get(id);
}
`;
}
