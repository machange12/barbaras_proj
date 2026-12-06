import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { allArchiveConcepts, allArchiveItems } from '../src/content/allEntries.ts';

/**
 * Scaffold a draft entry in the right catalogue file.
 *
 *   npm run new-entry -- <room-id> <title> [options]
 *   npm run new-entry -- --concept <name> [options]
 *
 * Options
 *   --slug <slug>        URL segment (default: slugified title)
 *   --id <id>            stable id (default: slug; ids are archive-wide)
 *   --type <type>        content type (default: the first the room allows)
 *   --date <YYYY-MM-DD>  written date (default: today)
 *   --status draft|published   (default: draft)
 *   --dry-run            print the block, change nothing
 *
 * What it does not do: invent words. The stub it writes is an empty draft
 * carrying a `TODO: author to supply` marker, and nothing is published until
 * `status` says so. Room and content-type rules are read out of
 * `src/content/rooms.ts` at run time, so this file never drifts from the
 * registry; the room → file mapping is the one editorial choice it keeps.
 */

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', 'src');
const entriesDir = join(root, 'content', 'entries');
const roomsPath = join(root, 'content', 'rooms.ts');
const titlesPath = join(root, 'content', 'titles.ts');

/** Which file a room's pieces live in. The registry decides what a room
 *  accepts; this only says where the words go. */
const ROOM_FILE: Record<string, string> = {
  essays: 'essays.ts',
  notes: 'notes.ts',
  books: 'library.ts',
  collections: 'collections.ts',
  'creative-writing': 'creativeWork.ts',
  'study-of-self': 'studyOfSelf.ts',
  'discipline-of-the-body': 'disciplineOfBody.ts',
  'private-study': 'privateStudy.ts',
  unfinished: 'unfinished.ts',
  exchange: 'questions.ts',
};

const ITEM_EXPORT: Record<string, string> = Object.fromEntries(
  Object.keys(ROOM_FILE).map((room) => [
    room,
    room === 'books'
      ? 'library'
      : room === 'creative-writing'
        ? 'creativeWork'
        : room === 'study-of-self'
          ? 'studyOfSelf'
          : room === 'discipline-of-the-body'
            ? 'disciplineOfBody'
            : room === 'private-study'
              ? 'privateStudy'
              : room,
  ]),
);

type Args = {
  room?: string;
  title?: string;
  slug?: string;
  id?: string;
  type?: string;
  date?: string;
  status?: string;
  concept?: boolean;
  dryRun?: boolean;
  help?: boolean;
};

const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function fail(message: string): never {
  console.error(`\n  ${message}\n`);
  process.exit(1);
}

function usage(): string {
  return `
  Scaffold a draft entry (no words are invented for you).

    npm run new-entry -- <room-id> "<title>" [options]
    npm run new-entry -- --concept "<name>" [options]

  Rooms: ${Object.keys(ROOM_FILE).join(', ')}
  Options: --slug <slug>  --id <id>  --type <type>  --date <YYYY-MM-DD>
           --status draft|published  --dry-run  --help
`;
}

function parseArgs(argv: readonly string[]): Args {
  const args: Args = {};
  const positional: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const value = () => {
      const next = argv[++i];
      if (next === undefined || next.startsWith('--')) fail(`${arg} needs a value`);
      return next;
    };
    switch (arg) {
      case '--slug':
        args.slug = value();
        break;
      case '--id':
        args.id = value();
        break;
      case '--type':
        args.type = value();
        break;
      case '--date':
        args.date = value();
        break;
      case '--status':
        args.status = value();
        break;
      case '--concept':
        args.concept = true;
        break;
      case '--dry-run':
        args.dryRun = true;
        break;
      case '--help':
      case '-h':
        args.help = true;
        break;
      default:
        if (arg.startsWith('--')) fail(`unknown option ${arg}`);
        positional.push(arg);
    }
  }
  if (args.concept) {
    args.title = positional[0];
  } else {
    args.room = positional[0];
    args.title = positional[1];
  }
  return args;
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['\u2019]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

type RoomRule = { id: string; path: string; contentTypes: string[] };

/**
 * Read `id`, `path` and `contentTypes` straight out of the registry file.
 * The registry itself is not importable from plain Node (`rooms.ts` reaches
 * into the browser-only owner latch), so this reads the source instead of
 * duplicating the rules — if the shape ever changes, this fails loudly.
 */
function readRoomRules(): RoomRule[] {
  const source = readFileSync(roomsPath, 'utf8');
  const rules: RoomRule[] = [];
  const pattern = /\{\s*id:\s*'([a-z0-9-]+)',\s*path:\s*'([^']+)',[\s\S]*?contentTypes:\s*\[([^\]]*)\]/g;
  for (const match of source.matchAll(pattern)) {
    const [, id, path, rawTypes] = match;
    const contentTypes = [...rawTypes.matchAll(/'([^']+)'/g)].map((m) => m[1]);
    rules.push({ id, path, contentTypes });
  }
  if (rules.length === 0) fail('could not read the room registry out of rooms.ts');
  return rules;
}

function readReservedSlugs(): Set<string> {
  const source = readFileSync(roomsPath, 'utf8');
  const match = source.match(/RESERVED_EXCHANGE_SLUGS\s*=\s*\[([\s\S]*?)\]/);
  if (!match) return new Set();
  return new Set([...match[1].matchAll(/'([^']+)'/g)].map((m) => m[1]));
}

function insertBlock(
  filePath: string,
  exportName: string,
  block: readonly string[],
): string {
  const source = readFileSync(filePath, 'utf8');
  const lines = source.split('\n');
  const declIdx = lines.findIndex((line) =>
    line.startsWith(`export const ${exportName}:`),
  );
  if (declIdx < 0) fail(`could not find \`export const ${exportName}\` in ${filePath}`);

  if (/= \[\];\s*$/.test(lines[declIdx])) {
    lines[declIdx] = lines[declIdx].replace(/= \[\];\s*$/, '= [');
    lines.splice(declIdx + 1, 0, ...block, '];');
  } else {
    let closeIdx = -1;
    for (let i = lines.length - 1; i > declIdx; i--) {
      if (lines[i].trim() === '];') {
        closeIdx = i;
        break;
      }
    }
    if (closeIdx < 0) fail(`could not find the end of \`${exportName}\` in ${filePath}`);
    const previous = lines[closeIdx - 1] ?? '';
    if (previous.trim() !== '' && !previous.trimEnd().endsWith(',')) {
      lines[closeIdx - 1] = `${previous.trimEnd()},`;
    }
    lines.splice(closeIdx, 0, ...block);
  }
  return lines.join('\n');
}

function regenerateTitles(): boolean {
  /* A fresh process, not `renderTitleIndex()` from this one: the catalogue
     this script imported at startup is already in Node's module cache, so
     re-rendering here would emit the pre-write index and report it as up to
     date. generate-titles.ts reads the files we just wrote. */
  const before = existsSync(titlesPath) ? readFileSync(titlesPath, 'utf8') : null;
  const result = spawnSync(
    process.execPath,
    [join(here, 'generate-titles.ts')],
    { encoding: 'utf8' },
  );
  if (result.status !== 0) {
    fail(`could not regenerate the title index:\n${result.stderr || result.stdout}`);
  }
  const after = readFileSync(titlesPath, 'utf8');
  return after !== before;
}

function main(): void {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(usage());
    return;
  }

  const title = args.title?.trim();
  if (!title) fail('a title is required\n' + usage());

  const slug = (args.slug ?? slugify(title)) || fail('slug is empty — pass --slug');
  if (!ID_PATTERN.test(slug)) fail(`slug "${slug}" must be lowercase words joined by "-"`);
  const id = (args.id ?? slug) || fail('id is empty — pass --id');
  if (!ID_PATTERN.test(id)) fail(`id "${id}" must be lowercase words joined by "-"`);
  const status = args.status ?? 'draft';
  if (status !== 'draft' && status !== 'published') fail('--status is draft or published');
  const date = args.date ?? new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) fail('--date looks like YYYY-MM-DD');

  const existingIds = new Set([
    ...allArchiveItems.map((item) => item.id),
    ...allArchiveConcepts.map((concept) => concept.id),
  ]);
  if (existingIds.has(id)) fail(`id "${id}" is already used elsewhere in the archive`);

  if (args.concept) {
    const taken = allArchiveConcepts.some((concept) => concept.slug === slug);
    if (taken) fail(`concept slug "${slug}" already exists`);
    const block = [
      '  {',
      `    id: '${id}',`,
      `    name: '${title.replace(/'/g, "\\'")}',`,
      `    slug: '${slug}',`,
      "    // TODO: author to supply — description and connections.",
      "    description: '',",
      '    connections: [],',
      '  },',
    ];
    const target = join(entriesDir, 'concepts.ts');
    if (args.dryRun) {
      console.log(`\n  would append to src/content/entries/concepts.ts:\n\n${block.join('\n')}\n`);
      return;
    }
    writeFileSync(target, insertBlock(target, 'concepts', block));
    console.log(`\n  concept stub written to src/content/entries/concepts.ts`);
    console.log(`    id    ${id}`);
    console.log(`    name  ${title}`);
    console.log(`\n  Next: write the description and connections, then run \`npm test\`.\n`);
    return;
  }

  const roomId = args.room;
  if (!roomId) fail('a room id is required\n' + usage());
  const rule = readRoomRules().find((room) => room.id === roomId);
  if (!rule) fail(`unknown room "${roomId}"`);
  const fileName = ROOM_FILE[roomId];
  if (!fileName) fail(`room "${roomId}" takes no catalogue entries`);
  if (rule.contentTypes.length === 0) fail(`room "${roomId}" takes no catalogue entries`);

  const type = args.type ?? rule.contentTypes[0];
  if (!rule.contentTypes.includes(type)) {
    fail(`room "${roomId}" accepts ${rule.contentTypes.join(', ')} — not "${type}"`);
  }
  if (roomId === 'exchange' && readReservedSlugs().has(slug)) {
    fail(`"${slug}" is reserved for an Exchange screen`);
  }
  const inRoom = allArchiveItems.filter((item) => item.room === roomId);
  if (inRoom.some((item) => item.slug === slug)) {
    fail(`room "${roomId}" already has a piece at slug "${slug}"`);
  }

  const exportName = ITEM_EXPORT[roomId];
  const block = [
    '  {',
    `    id: '${id}',`,
    `    type: '${type}',`,
    `    title: '${title.replace(/'/g, "\\'")}',`,
    `    slug: '${slug}',`,
    `    status: '${status}',`,
    `    room: '${roomId}',`,
    '    categories: [],',
    '    tags: [],',
    `    date: '${date}',`,
    "    // TODO: author to supply — summary, body, and any related refs.",
    "    body: '',",
    '    related: [],',
    '  },',
  ];
  const target = join(entriesDir, fileName);

  if (args.dryRun) {
    console.log(`\n  would append to src/content/entries/${fileName}:\n\n${block.join('\n')}\n`);
    return;
  }

  writeFileSync(target, insertBlock(target, exportName, block));
  const titlesChanged = regenerateTitles();

  console.log(`\n  draft stub written to src/content/entries/${fileName}`);
  console.log(`    id     ${id}`);
  console.log(`    room   ${rule.path} (${roomId}), type ${type}, status ${status}`);
  console.log(`    slug   ${slug}, date ${date}`);
  console.log(`    titles ${titlesChanged ? 'regenerated' : 'already up to date'}`);
  console.log(`
  Next:
    1. write the words — the stub carries a TODO marker and an empty body
    2. set status: 'published' when it should appear in ${rule.path}
    3. npm test        (structure, relationships, title index)
    4. npm run titles  (only if you edit content again by hand)
`);
}

main();
