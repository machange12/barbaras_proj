import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderTitleIndex } from '../src/content/titlesSource.ts';

/**
 * Write `src/content/titles.ts` from the catalogue.
 *
 *   npm run titles        # from frontend/
 *   node scripts/generate-titles.ts
 *
 * Node loads the catalogue through its built-in TypeScript stripping, which
 * is why the files it reaches (allEntries, entries/*, types) spell their
 * relative imports with a `.ts` extension. `npm run build` runs this first,
 * and `src/content/titles.test.ts` fails if the committed file has drifted.
 */

const here = dirname(fileURLToPath(import.meta.url));
const target = join(here, '..', 'src', 'content', 'titles.ts');

const next = renderTitleIndex();
const current = existsSync(target) ? readFileSync(target, 'utf8') : null;

if (current === next) {
  console.log('content/titles.ts is up to date.');
} else {
  writeFileSync(target, next);
  const lines = next.split('\n').length;
  console.log(
    current === null
      ? `content/titles.ts created (${lines} lines).`
      : `content/titles.ts regenerated (${lines} lines).`,
  );
}
