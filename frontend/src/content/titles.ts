/* GENERATED FILE — do not edit by hand.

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
];

const byRoute = new Map(titleIndex.map((record) => [`${record.room}/${record.slug}`, record]));
const byId = new Map(titleIndex.map((record) => [record.id, record]));

/** The record behind a reading-view path, when the archive holds that piece. */
export function titleRecordFor(room: string, slug: string): TitleRecord | undefined {
  return byRoute.get(`${room}/${slug}`);
}

/** The record behind a stable id, when the archive holds it. */
export function titleRecordById(id: string): TitleRecord | undefined {
  return byId.get(id);
}
