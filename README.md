# BARBIE

**A personal archive of thought, writing, and creative work.**

BARBIE is a static literary archive: a React + Vite single-page app with structured,
Markdown-backed content and no database, authentication, or paid services. One
optional, zero-dependency Node process serves reader submissions.

---

## What It Is

An interactive antique-book entrance opens into a dark, library-toned archive of
fifteen rooms. The seven protected names — The Foyer, The Study of Self, The
Discipline of the Body, The Private Study, Intellectual Genealogy, The Red Thread,
Unfinished Archive — sit alongside plain editorial rooms.

| Route | Room |
| --- | --- |
| `/` | The Foyer — the way in |
| `/essays` | Essays (alias `/reading-chamber`) |
| `/notes` | Notes (alias `/observation-room`) |
| `/books` | Books (alias `/library`) |
| `/collections` | Collections (alias `/cabinet`) |
| `/creative-writing` | Creative Writing (aliases `/creative-work`, `/theatre`) |
| `/study-of-self` | The Study of Self |
| `/discipline-of-the-body` | The Discipline of the Body |
| `/private-study` | The Private Study |
| `/genealogy` | Intellectual Genealogy (alias `/intellectual-genealogy`) |
| `/red-thread` | The Red Thread (alias `/the-red-thread`) |
| `/unfinished` | Unfinished Archive |
| `/index` | Index |
| `/exchange` | The Exchange (+ `questions`, `counterarguments`, `correspondence`, `respond/…`) |
| `/about` | About |
| `/:room/:slug` | Reading view (ivory sheet, prev/next) |
| `/admin/exchange` | Exchange moderation console (outside the book) |
| `*` | 404 |

Superseded Stage 1 paths redirect to their canonical rooms, including their
reading views.

---

## Stack

- **React 19** + **TypeScript** + **Vite 8**
- **React Router 7** (client-side routing, SPA rewrite on deploy)
- **Tailwind CSS 4** via `@tailwindcss/vite`, with a design-token `@theme` block
- **No animation library** — the book entrance, page-turn engine and scroll
  reveals are hand-rolled CSS / WAAPI + one IntersectionObserver, all
  reduced-motion aware
- **react-markdown** + **remark-gfm** for article bodies
- **Oxlint** for linting, **Vitest** + **jsdom** for the unit suite

No database, no auth, no paid services, no environment variables for the site
itself. The optional Exchange API needs one: `EXCHANGE_ADMIN_PASSWORD`.

---

## Repository Layout

```
frontend/
  index.html               Document metadata, favicon, noscript fallback
  public/favicon.svg       Archive seal mark
  scripts/
    exchange-server.ts     Zero-dependency node:http API (npm run exchange)
    exchange-store.ts      Atomic JSON file storage
  src/
    App.tsx                Entrance gate wraps the router
    app/AppRouter.tsx      Route table, generated from the room registry
    components/
      entrance/            EntranceGate + EntranceCover + OrnateSeal
      layout/              RootLayout, RoomChrome, RoomIndexOverlay, ShellFooter
      editorial/           EntryList, FeaturedEntry, Markdown, EmptyState
      features/            GraphSvg (Genealogy / Red Thread drawing)
      pageturn/            PageTurnStage
      reading/             ReadingView overlay
      ui/                  Reveal
    content/
      rooms.ts             THE config: rooms, routes, aliases, catalogue bindings
      types.ts             ArchiveItem / Concept / RelatedRef
      entries/*.ts         Catalogue arrays (currently empty — see below)
      index.ts             Aggregation + selectors
      graph.ts, links.ts   Relationship graph shared by every feature
      validate.ts          Structural + relationship validation
    lib/
      exchangeRules.ts     Submission rules, shared by browser and server
      exchangeApi.ts       Browser API client
      exchangeStatus.ts    Availability probe
      format, prefs, sound, useDocumentTitle
    pages/                 room, foyer, about, genealogy, red-thread, index,
                           unfinished, exchange, NotFoundPage
    styles/                tokens, shell, entrance, pageturn, reading, rooms,
                           features, exchange
.github/workflows/ci.yml   Lint + test + production build
render.yaml                Render static-site blueprint (SPA rewrite)
DEPLOY.md                  Deployment guide
docs/CONTENT_MODEL.md      The content schema, in full
docs/TEST_CHECKLIST.md     Automated + manual test coverage
progress.md                Log, remaining work, NEEDS MY INPUT
```

---

## Content Status

Every array in `frontend/src/content/entries/` is **intentionally empty**. No
articles, biographies, testimonials, questions, or other placeholder intellectual
content has been invented. Every empty room renders a clearly labelled empty
state; the protected rooms and About carry `[PLACEHOLDER: needs author's writing]`
markers listed in `progress.md`.

### Adding a piece

Append an object to the matching file in `src/content/entries/`:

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

Then link concepts in `content/entries/concepts.ts`. `related` and
`connections` are the only source for Intellectual Genealogy, The Red Thread,
the Index and the reading view's connections block — and a ref that points at
an id which does not exist is a **validation error**, caught at dev load and by
`npm test`.

Reading time is computed from the body (~220 wpm) unless `readingTime` is
supplied. Prev/next links follow date order within the room.

---

## The Exchange

Readers can respond to any published piece without an account. Nothing is
public until it is approved **and** published — two separate moderation steps —
and publication requires the writer's explicit consent. Private correspondence
is never published, and the public projection never includes an email address.

```sh
cd frontend
EXCHANGE_ADMIN_PASSWORD=… npm run exchange   # http://127.0.0.1:8787/api/exchange
npm run dev                                  # or npm run preview; /api is proxied
```

Storage is a JSON file at `frontend/.exchange/submissions.json` (gitignored).

**If the API is not running, the site says so.** Every submission form renders
disabled with an explicit "not connected" notice rather than pretending to
accept anything; the Counterargument Archive and the moderation console do the
same. The static deployment is honest about the missing connection.

Requires Node 22.18+ (the server is TypeScript executed directly via Node's
type stripping).

---

## Development

```sh
cd frontend
npm install
npm run dev        # http://127.0.0.1:5173
npm run lint       # Oxlint
npm test           # Vitest unit suite (content, graph, exchange rules, prefs, sound)
npm run build      # tsc -b + vite build → dist/
npm run preview    # serve the production bundle
npm run exchange   # optional: the Exchange API on :8787
```

Node.js 20+ for the site; 22.18+ for `npm run exchange`.

---

## Deployment

See [DEPLOY.md](DEPLOY.md). In short: Render static site publishing
`frontend/dist` with an SPA rewrite of `/*` → `/index.html`, or any static host
(Vercel, Netlify, GitHub Pages) with the same rewrite rule.

The Exchange API is a separate process and is not part of that static deploy —
see "The Exchange" above.

---

## Accessibility & Motion

- Skip-to-content link, `aria-current` navigation, labelled dialogs and controls.
- `prefers-reduced-motion` collapses the entrance, page turns, and reveals to short
  fades (or nothing).
- The entrance always offers **Enter without animation**, and content stays mounted
  behind an inert overlay so a failed or skipped animation can never trap the reader.
- The shell announces every arrival through a polite live region; the relationship
  drawings are `aria-hidden` and every connection is also listed as real text.
