# Content Model

Everything the archive can hold is described by one schema, in one place, and
checked by one validator. This document is the reference for that schema.

- Types: `frontend/src/content/types.ts`
- Rooms, routes and catalogue bindings: `frontend/src/content/rooms.ts`
- Selectors: `frontend/src/content/index.ts`
- Relationship graph: `frontend/src/content/graph.ts`, `frontend/src/content/links.ts`
- Validation: `frontend/src/content/validate.ts`

---

## 1. Rooms

A room is a named place in the book. `rooms.ts` is the single config file: the
room list, every route and alias, which content types the room holds, and which
component renders it.

```ts
type Room = {
  id: RoomId;               // stable key, used in URLs and in content records
  path: string;             // canonical path, e.g. '/essays'
  aliases: string[];        // superseded paths that redirect here
  index: number;            // position in the book (0…14)
  navLabel: string;         // short chrome label
  title: string;            // room name — exact for the seven protected rooms
  kicker: string;           // line above the title
  description: string;      // one-line description / meta description
  accent: string;           // hex accent for room chrome
  ornament: RoomOrnament;   // which ambient motif dresses the room
  render: RoomRender;       // which component draws it
  contentTypes: readonly ContentType[];  // the catalogue it binds
  emptyTitle: string;
  emptyMessage: string;
};

type RoomOrnament =
  | 'lamplight' | 'window' | 'curtain' | 'shelf'
  | 'glass' | 'paper' | 'thread' | 'ledger';
```

### The fifteen rooms, in book order

| # | id | path | render | ornament | holds |
| - | --- | --- | --- | --- | --- |
| 0 | `foyer` | `/` | foyer | lamplight | — |
| 1 | `essays` | `/articles` | list | lamplight | `essay` |
| 2 | `notes` | `/notes` | list | window | `note` |
| 3 | `books` | `/books` | shelf | shelf | `book` |
| 4 | `collections` | `/collections` | cabinet | glass | `collection` |
| 5 | `creative-writing` | `/creative-writing` | list | curtain | `creative` |
| 6 | `study-of-self` | `/study-of-self` | list | lamplight | `essay`, `note` |
| 7 | `discipline-of-the-body` | `/discipline-of-the-body` | list | window | `essay`, `note` |
| 8 | `private-study` | `/members-library` | list | lamplight | `essay`, `note`, `collection` |
| 9 | `genealogy` | `/genealogy` | genealogy | thread | — |
| 10 | `red-thread` | `/red-thread` | red-thread | thread | — |
| 11 | `unfinished` | `/unfinished` | unfinished | paper | `work-in-progress` |
| 12 | `index` | `/index` | index | ledger | — |
| 13 | `exchange` | `/collaborations` | exchange | paper | `question` |
| 14 | `about` | `/about` | about | lamplight | — |

**The protected names must not be reinterpreted:**
The Foyer · The Study of Self · The Discipline of the Body · Intellectual
Genealogy · The Red Thread · Unfinished Archive. The author's own renames sit
on top of them: Essays → **Articles**, The Exchange → **Collaborations**, The
Private Study → **Members' Library**. Everything else uses plain editorial
names.

### Ambient ornament

Each room's `ornament` selects one motif from `styles/ambient.css`, rendered as
a single `<div class="room__ambient" data-ornament="…" aria-hidden="true">`
that sits behind the content (`z-index: 0`, `pointer-events: none`). The
motifs are decorative only: they never carry information, they stop entirely
under `prefers-reduced-motion` and under the in-app motion toggle
(`html[data-motion='reduced']`), and they must never introduce horizontal
overflow.

### Aliases (old routes keep working)

| alias | canonical |
| --- | --- |
| `/reading-chamber`, `/essays` | `/articles` |
| `/observation-room` | `/notes` |
| `/library` | `/books` |
| `/cabinet` | `/collections` |
| `/creative-work`, `/theatre` | `/creative-writing` |
| `/private-study` | `/members-library` |
| `/intellectual-genealogy` | `/genealogy` |
| `/the-red-thread` | `/red-thread` |
| `/archive`, `/private-archive` | `/unfinished` |
| `/exchange` | `/collaborations` |

Each alias also redirects its reading views (`/library/a-book` → `/books/a-book`)
via `aliasRoutePairs()`.

---

## 2. Archive items

One type covers essays, notes, books, collections, creative work, drafts,
questions and reader responses. The difference is `type` + `room` + `status`.

```ts
type ArchiveItem = {
  id: string;            // stable, unique across the WHOLE archive
  type: ContentType;
  title: string;
  slug: string;          // URL segment, unique within its room
  status: 'draft' | 'published';
  room: RoomId;
  categories: string[];
  tags: string[];
  date: string;          // parseable date string
  updated?: string;
  summary?: string;
  featured?: boolean;
  readingTime?: string;  // override; otherwise computed
  body: string;          // Markdown
  related: RelatedRef[]; // → other items or concepts
  author?: string;       // book
  year?: string;         // book
  source?: string;       // collection
  marginalia?: MarginalNote[];  // glosses anchored on words in `body`
};

type ContentType =
  | 'essay' | 'note' | 'creative' | 'book' | 'collection'
  | 'work-in-progress' | 'question' | 'reader-response';

type RelatedRef = { kind: 'item' | 'concept'; id: string };

type MarginalNote = {
  anchor: string;  // a word/phrase that appears in `body`
  note: string;    // the gloss, shown in the margin
};
```

### Marginalia

For every rendered block (paragraph / list item) whose plain text contains an
`anchor`, `Markdown.tsx` appends a superscript mark — a button with
`aria-expanded` / `aria-controls` — and the note itself. Activating the mark
reveals the note: a margin column on wide viewports, an inline gloss below
1100 px. Anchors must appear in the body (validator error otherwise);
multi-occurrence anchors and duplicate anchors are warnings.

### Where content lives

Each room's catalogue is an array in `src/content/entries/`:

| file | room | type |
| --- | --- | --- |
| `essays.ts` | `essays` (+ study-of-self, discipline-of-the-body, private-study) | `essay` |
| `notes.ts` | `notes` (+ the three protected list rooms) | `note` |
| `library.ts` | `books` | `book` |
| `collections.ts` | `collections` (+ private-study) | `collection` |
| `creativeWork.ts` | `creative-writing` | `creative` |
| `studyOfSelf.ts`, `disciplineOfBody.ts`, `privateStudy.ts` | their rooms | as bound |
| `unfinished.ts` | `unfinished` | `work-in-progress` |
| `questions.ts` | `exchange` | `question` |
| `concepts.ts` | — (concepts, not items) | `Concept[]` |

`content/allEntries.ts` concatenates them into `allArchiveItems` /
`allArchiveConcepts`; `content/index.ts` re-exports those as `allItems` /
`allConcepts` and exposes the selectors below. Every selector takes an
optional `source` so tests can run against fixtures.

**The shell never imports that catalogue.** Route titles, meta descriptions
and the live-region announcement come from `content/titles.ts` — a generated
file holding id, room, slug, title, status, date and standfirst only. After
adding or editing anything under `content/entries/`:

```bash
npm run titles     # rewrite content/titles.ts (npm run build does it too)
npm test           # titles.test.ts fails if the file has drifted
```

The dev server treats catalogue files as config dependencies, so editing one
restarts the server and regenerates the index; the Vite plugin also watches
`content/entries/` directly. To scaffold a draft without inventing words:

```bash
npm run new-entry -- essays "Title"     # stub in the right file, TODO marker
npm run new-entry -- --concept "Name"   # concept stub
```

### Visibility

- **Ordinary rooms** list `status === 'published'` only.
- **The Unfinished Archive** lists `status === 'draft'` *or* `room === 'unfinished'`
  — including drafts filed under another room.
- **A draft is only readable at `/unfinished/<slug>`.** `getItem(roomId, slug)`
  refuses to resolve a draft at the room path it would otherwise have had.

```
getItem('essays', 'draft-slug')      → undefined
getItem('unfinished', 'draft-slug')  → the draft, wherever it is filed
```

---

## 3. Concepts

```ts
type Concept = {
  id: string;
  name: string;
  slug: string;
  description: string;
  connections: RelatedRef[];
};
```

Concepts are not rooms and not items. They are the join points that make the
relationship features work.

---

## 4. Relationship graph

`content/graph.ts` builds one undirected graph from two sources only:

- `item.related[]`
- `concept.connections`

Nothing is inferred. Edges are keyed `a|b` with the pair sorted, so an edge
exists once regardless of which side declared it, and self-loops are dropped.
Dangling refs are skipped here (the validator reports them as errors) so one
broken link can never blank a page.

| consumer | reads |
| --- | --- |
| Intellectual Genealogy | `conceptGroups(graph)` + `GraphSvg` |
| The Red Thread | `edgesFor` per item + `GraphSvg variant="thread"` |
| Index | `allConcepts` + `allItems` |
| Collections | `linkedItems(graph, id)` |
| Reading view “Connected to this piece” | `neighbors(graph, id)` |

`content/links.ts` turns a node into a URL: items → their reading view,
concepts → `#concept-<slug>` in the Index.

---

## 5. Validation

`content/validate.ts` runs at dev load (`reportContentIssues`, console only,
stripped from the production build) and in the test suite.

**Errors**

- missing / malformed / duplicate `id`
- missing / malformed `slug`
- duplicate slug **within one room**
- missing `title`
- unknown `room`, unknown `type`, unknown `status`
- `type` not in the room's `contentTypes`
- reserved Exchange sub-path used as a question slug
  (`questions`, `counterarguments`, `correspondence`, `respond`)
- unparseable `date` / `updated`
- non-array `categories` / `tags`
- `related[]` / `connections` entry that is not a well-formed `{kind,id}`
- **a ref that points at an id that does not exist** (dangling link)
- duplicate `concept` slug
- `marginalia` that is not an array, or a note missing `anchor` / `note` text
- a `marginalia` anchor that does not appear in the item's `body`

**Warnings**

- `related` / `connections` pointing at itself
- duplicate ref within one list
- same slug reused across different rooms
- more than one `featured` item
- empty `body` / empty concept `description`
- a `marginalia` anchor that occurs more than once, or twice in one item

A dangling link is an error on purpose: Genealogy, the Red Thread, the Index
and the reading view's connections block all render from the same data, so one
broken ref would show as a dead end in four places at once.

---

## 6. The Exchange (reader submissions)

Reader submissions are **not** archive content. They live in a separate,
file-backed store and follow their own rules.

- Rules shared by browser and server: `src/lib/exchangeRules.ts`
- Browser API client + availability probe: `src/lib/exchangeApi.ts`,
  `src/lib/exchangeStatus.ts`
- Server: `frontend/scripts/exchange-server.ts` + `exchange-store.ts`
  (`npm run exchange`, port 8787, storage `frontend/.exchange/submissions.json`)

### Lifecycle

```
submit → pending → approve → approved → publish → published
                       ↑                    │
                       └── unpublish ────────┘
         reject  ←  (pending | approved | published)
         approve ←  (rejected)
```

- Nothing is public until **approved and published** — two separate steps.
- **Publication requires explicit consent** (`consent: true`); the server
  refuses `publish` without it.
- **Correspondence is never published**, by the server and by the public
  projection, whatever its status.
- The public projection (`toPublicSubmission`) strips identity unless the
  writer separately consented to being named, and never includes an email.
- `allowedActions(status)` is the single source of legal moves, used by both
  the moderation console and the server.

### Endpoints

| method | path | notes |
| --- | --- | --- |
| GET | `/api/exchange/health` | reachability + counts |
| POST | `/api/exchange/submissions` | → `pending` |
| GET | `/api/exchange/published?target=<id>` | public projection only |
| POST | `/api/exchange/admin/login` | password → bearer token (12 h) |
| GET | `/api/exchange/admin/submissions?status=` | moderation queue |
| POST | `/api/exchange/admin/submissions/:id` | `approve/reject/publish/unpublish` |

Admin password comes from `EXCHANGE_ADMIN_PASSWORD`; without it the API answers
`503` and the console says so rather than showing an empty queue.

### When storage is not running

The browser probes `/api/exchange/health` once. If nothing answers, every form
stays available with an explicit notice — it never pretends to accept a
submission. Sending hands the composed note to the reader's mail app instead.
The Collaborations list shows a short notice instead of an empty list that
would read as "nothing here".

---

## 7. What is deliberately empty

No biography, publication or intellectual content has been invented. See the
**NEEDS MY INPUT** section of `progress.md` for the full list of
`[PLACEHOLDER: needs author's writing]` and `TODO: author to supply` copy.
