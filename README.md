# BARBIE

**A personal archive of thought, writing, and creative work.**

BARBIE is a static literary archive: a React + Vite single-page app with structured,
Markdown-backed content and no database, authentication, or paid services. One
optional, zero-dependency Node process serves reader submissions.

---

## What It Is

An ivory entrance screen — pink BARBIE, *The Mysteries of a Philosopher*, gold
ornamental borders — peels away with the archive's page curl into a light editorial
archive of fifteen rooms: antique ivory paper, burgundy and gold structure,
saturated pink for display. A chrome control flips the whole site to a deep
burgundy-black theme (persisted, `prefers-color-scheme` respected until you
choose). The seven protected names — The Foyer, The Study of Self, The
Discipline of the Body, Members' Library, Intellectual Genealogy, The Red
Thread, Unfinished Archive — sit alongside plain editorial rooms.

The public book runs in this order (twelve rooms, the Foyer behind them):
Articles · The Study of Self · The Discipline of the Body · Creative Writing ·
Notes · Book Collections · Intellectual Genealogy · The Red Thread ·
Collaborations · Members' Library · Index · About.

| Route | Room |
| --- | --- |
| `/` | The Foyer — the way in |
| `/articles` | Articles (aliases `/essays`, `/reading-chamber`) |
| `/notes` | Notes (alias `/observation-room`) |
| `/books` | Book Collections (aliases `/library`, `/book-collections`) |
| `/collections` | Collections (alias `/cabinet`; routable, but kept out of the public book) |
| `/creative-writing` | Creative Writing (aliases `/creative-work`, `/theatre`) |
| `/study-of-self` | The Study of Self |
| `/discipline-of-the-body` | The Discipline of the Body |
| `/members-library` | Members' Library (alias `/private-study`, passphrase-gated) |
| `/genealogy` | Intellectual Genealogy (alias `/intellectual-genealogy`) |
| `/red-thread` | The Red Thread (alias `/the-red-thread`) |
| `/unfinished` | Unfinished Archive (owner-gated; drafts live here) |
| `/index` | Index |
| `/collaborations` | Collaborations (alias `/exchange`; `correspondence`, with `questions`, `counterarguments`, `respond/…` redirected here) |
| `/about` | About |
| `/:room/:slug` | Reading view (ivory sheet, prev/next) |
| `/admin/exchange` | Collaborations moderation console (outside the book) |
| `*` | 404 |

Superseded Stage 1 paths redirect to their canonical rooms, including their
reading views.

---

## Stack

- **React 19** + **TypeScript** + **Vite 8**
- **React Router 7** (client-side routing, SPA rewrite on deploy)
- **Tailwind CSS 4** via `@tailwindcss/vite`, with a design-token `@theme` block
- **No animation library** — the entrance, WebGL page curl and scroll reveals are
  hand-rolled (WAAPI / WebGL / CSS + one IntersectionObserver), all
  reduced-motion aware
- **react-markdown** + **remark-gfm** for article bodies
- **Oxlint** for linting, **Vitest** + **jsdom** for the unit suite

No database, no auth, no paid services. Optional environment variables (see
`.env.example`):

| Variable | Where | Purpose |
| --- | --- | --- |
| `VITE_EXCHANGE_API_BASE` | build | Collaborations API origin/path; default `/api/exchange` |
| `VITE_OWNER_PASSPHRASE` | build | Unfinished Archive gate; unset = gate locked |
| `VITE_MEMBER_PASSPHRASE` | build | Members' Library gate; unset = gate locked |
| `EXCHANGE_ADMIN_PASSWORD` | API process only | Moderation login; never in the bundle |

---

## Repository Layout

```
frontend/
  index.html               Document metadata, favicon, theme bootstrap, noscript fallback
  public/favicon.svg       Ivory ground, gold hairline, pink letter
  scripts/
    exchange-server.ts     Zero-dependency node:http API (npm run exchange)
    exchange-store.ts      Atomic JSON file storage
    generate-titles.ts     Writes src/content/titles.ts (npm run titles)
    new-entry.ts           Scaffolds a draft stub (npm run new-entry)
  src/
    App.tsx                Entrance gate wraps the router
    app/AppRouter.tsx      Route table, generated from the room registry
    components/
      entrance/            EntranceGate (session memory) + EntranceCover
      gate/                PassphraseGate (Members' Library / Unfinished Archive)
      layout/              RootLayout, RoomChrome, RoomIndexOverlay, ShellFooter
      editorial/           EntryList, FeaturedEntry, Markdown, EmptyState
      features/            GraphSvg (Red Thread drawing), GenealogyTree (branching lineage)
      pageturn/            PageTurnStage, gesture (finger-driven turn maths), curl/ (WebGL page curl)
      reading/             ReadingView overlay + ResponseComposer
      ui/                  Reveal, ChunkBoundary
    content/
      rooms.ts             THE config: rooms, routes, aliases, ornaments
      types.ts             ArchiveItem / Concept / RelatedRef / TitleRecord
      entries/*.ts         Catalogue arrays (currently empty — see below)
      allEntries.ts        Raw arrays in one order, for selectors + generator
      titles.ts            GENERATED title index (npm run titles)
      index.ts             Aggregation + selectors
      graph.ts, links.ts   Relationship graph shared by every feature
      validate.ts          Structural + relationship validation
    lib/
      exchangeRules.ts     Submission rules, shared by browser and server
      exchangeApi.ts       Browser API client
      exchangeStatus.ts    Availability probe
      owner.ts, members.ts Tab-scoped passphrase latches
      format, prefs, capabilities, easing
    pages/                 room, foyer, about, genealogy, red-thread, index,
                           unfinished, exchange, books, cabinet, NotFoundPage
    styles/                tokens, global, shell, entrance, pageturn, reading,
                           rooms, ambient, catalogue, features, exchange, fonts
.github/workflows/ci.yml   Lint + test + production build
render.yaml                Render static-site blueprint (SPA rewrite)
DEPLOY.md                  Deployment guide
docs/CONTENT_MODEL.md      The content schema, in full
docs/TEST_CHECKLIST.md     Automated + manual test coverage
docs/BUNDLE_REPORT.md      Code-splitting before/after
progress.md                Log, remaining work, NEEDS MY INPUT
```

---

## Content Status

Every array in `frontend/src/content/entries/` is **intentionally empty**. No
articles, biographies, testimonials, questions, or other placeholder intellectual
content has been invented. Every empty room renders a clearly labelled empty
state; the protected rooms and About carry reserved placeholders listed in
`progress.md`.

### Adding a piece

Scaffold a draft stub (no words are invented for you):

```sh
cd frontend
npm run new-entry -- essays "On Slow Reading"          # draft in essays.ts
npm run new-entry -- --concept "Slowness"              # concept stub
npm run new-entry -- books "…" --status published       # when it should show
```

Then write the words in the file it points at, link any `related` /
`connections` refs, and run `npm test`. Or append by hand:

```ts
export const essays: readonly ArchiveItem[] = [
  {
    id: 'on-slow-reading',          // unique across the whole archive
    type: 'essay',
    title: 'On Slow Reading',
    slug: 'on-slow-reading',        // unique within its room
    status: 'published',            // 'draft' → only readable in /unfinished
    room: 'essays',
    categories: ['attention'],
    tags: ['attention'],
    date: '2026-11-25',
    summary: 'Optional standfirst shown under the title.',
    featured: true,                 // optional: at most one across the archive
    body: '# Markdown body…',
    related: [{ kind: 'concept', id: 'slowness' }],   // optional
  },
];
```

After any hand edit, run `npm run titles` (or just `npm run build`, which runs
it first) so the shell's title index stays in step — `npm test` fails if it
has drifted.

Concepts live in `content/entries/concepts.ts`. `related` and `connections` are
the only source for Intellectual Genealogy, The Red Thread, the Index and the
reading view's connections block — and a ref that points at an id which does
not exist is a **validation error**, caught at dev load and by `npm test`.

Reading time is computed from the body (~220 wpm) unless `readingTime` is
supplied. Prev/next links follow date order within the room.

---

## Collaborations (reader submissions)

Readers can respond to any published piece without an account. Nothing is
public until it is approved **and** published — two separate moderation steps —
and publication requires the writer's explicit consent. Private correspondence
is never published, and the public projection never includes an email address.

```sh
cd frontend
cp .env.example .env    # then fill in real values; never commit .env
EXCHANGE_ADMIN_PASSWORD=… npm run exchange   # http://127.0.0.1:8787/api/exchange
npm run dev                                  # or npm run preview; /api is proxied
```

For a production API on another origin, set `VITE_EXCHANGE_API_BASE` when you
build (use the real endpoint you deploy — do not invent one). Storage is a
JSON file at `frontend/.exchange/submissions.json` (gitignored).

**If the API is not running, the site says so.** Submission forms keep their
fields and show one honest line pointing at the archive's address; **Open a
letter** hands the composed note to the reader's own mail app instead of
pretending to store it. The Collaborations list shows a notice rather than an
empty list that would read as "nothing here"; the moderation console refuses
to show a fake empty queue.

Requires Node 22.18+ (the server is TypeScript executed directly via Node's
type stripping).

---

## Development

```sh
cd frontend
npm install
npm run dev        # http://127.0.0.1:5173
npm run lint       # Oxlint
npm test           # Vitest unit suite (content, graph, exchange rules, prefs)
npm run build      # titles + tsc -b + vite build → dist/
npm run titles     # regenerate src/content/titles.ts by hand
npm run new-entry  # scaffold a draft stub (see "Adding a piece")
npm run preview    # serve the production bundle
npm run exchange   # optional: the Collaborations API on :8787
```

Node.js 20+ for the site; 22.18+ for `npm run exchange`.

---

## Deployment

See [DEPLOY.md](DEPLOY.md). In short: Render static site publishing
`frontend/dist` with an SPA rewrite of `/*` → `/index.html`, or any static host
(Vercel, Netlify, GitHub Pages) with the same rewrite rule.

The Collaborations API is a separate process and is not part of that static
deploy — see above.

---

## Accessibility & Motion

- Skip-to-content link, `aria-current` navigation, labelled dialogs and controls.
- `prefers-reduced-motion` (and the in-app motion toggle) collapses the entrance,
  page turns, and reveals to short fades (or nothing).
- The entrance is one ivory screen with a single **Enter** control; Escape enters
  immediately, the cover peels away with the page curl (book board under reduced
  motion or without WebGL), and content stays mounted behind an inert overlay so
  a failed or skipped animation can never trap the reader.
- Light/dark theme: a chrome control writes `html[data-theme]` and the
  `barbie:theme` preference; an inline script in `index.html` applies it before
  first paint, and `theme-color` follows. Until you choose, the OS preference
  wins.
- The shell announces every arrival through a polite live region; the relationship
  drawings are `aria-hidden` and every connection is also listed as real text.
- Two tab-scoped passphrase gates (Members' Library, Unfinished Archive).
  Passphrases come from `VITE_MEMBER_PASSPHRASE` / `VITE_OWNER_PASSPHRASE` at
  build time — never from source. Unset, both gates fail closed and say so.
  On a static site the value still ships inside the JS bundle: a latch, not
  server-side security. See `progress.md` NEEDS MY INPUT.
