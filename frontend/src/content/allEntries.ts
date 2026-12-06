import { collections } from './entries/collections.ts';
import { concepts } from './entries/concepts.ts';
import { creativeWork } from './entries/creativeWork.ts';
import { disciplineOfBody } from './entries/disciplineOfBody.ts';
import { essays } from './entries/essays.ts';
import { library } from './entries/library.ts';
import { notes } from './entries/notes.ts';
import { privateStudy } from './entries/privateStudy.ts';
import { questions } from './entries/questions.ts';
import { studyOfSelf } from './entries/studyOfSelf.ts';
import { unfinished } from './entries/unfinished.ts';
import type { ArchiveItem, Concept } from './types.ts';

/**
 * The catalogue's raw arrays, in one order, for both readers of them:
 * `content/index.ts` (the selectors every room uses) and
 * `scripts/generate-titles.ts` (the title index that keeps the bodies out of
 * the entry chunk).
 *
 * Relative specifiers here carry the `.ts` extension on purpose — this module
 * and everything under `entries/` is also loaded by plain Node, where
 * extensionless imports do not resolve. Both tsconfigs allow it
 * (`allowImportingTsExtensions`).
 */
export const allArchiveItems: readonly ArchiveItem[] = [
  ...essays,
  ...notes,
  ...library,
  ...collections,
  ...creativeWork,
  ...studyOfSelf,
  ...disciplineOfBody,
  ...privateStudy,
  ...unfinished,
  ...questions,
];

export const allArchiveConcepts: readonly Concept[] = concepts;
