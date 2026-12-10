# BARBIE — Frontend

Vite + React 19 + React Router 7 + Tailwind 4, with react-markdown for article
bodies and a WebGL page curl between rooms. Static: no API layer for the site
itself; one optional zero-dependency Node process serves reader submissions.

## Prereqs

- Node.js 20+ (22.18+ for `npm run exchange`)

## Setup

```sh
npm install
cp .env.example .env   # optional — API base + gate passphrases; never commit .env
```

Build-time variables (see `.env.example`): `VITE_EXCHANGE_API_BASE` (default
`/api/exchange`), `VITE_OWNER_EMAIL` + `VITE_OWNER_PASSWORD` (preferred owner
login), `VITE_OWNER_PASSPHRASE` (fallback gate phrase), `VITE_MEMBER_PASSPHRASE`.
Unset credentials keep the gates locked (fail closed). `EXCHANGE_ADMIN_PASSWORD`
is for `npm run exchange` only and never enters the bundle.

## Scripts

```sh
npm run dev        # Vite dev server on http://127.0.0.1:5173
npm run build      # generate titles + tsc -b + production bundle → dist/
npm run lint       # Oxlint
npm test           # Vitest unit suite
npm run preview    # Preview the production bundle
npm run titles     # Regenerate src/content/titles.ts from the catalogue
npm run new-entry  # Scaffold a draft stub (npm run new-entry -- --help)
npm run exchange   # Optional: reader-submission API on :8787
```

## Architecture

| Path | Purpose |
| --- | --- |
| `src/App.tsx` | Wraps the router in `EntranceGate` |
| `src/components/entrance/` | `EntranceGate` (session memory, inert shell) + `EntranceCover` (ivory cover peeled away by the page curl) |
| `src/components/gate/` | `PassphraseGate` for Members' Library and the Unfinished Archive |
| `src/components/layout/RootLayout.tsx` | Shell: skip link, chrome, page-turn host, footer, live region |
| `src/components/layout/RoomChrome.tsx` | Brand + subtitle, room index, motion and theme controls (page titles live in the page) |
| `src/components/pageturn/` | `PageTurnStage`, `gesture` (finger-driven turn maths), `curl/` (WebGL page curl, lazy chunk) |
| `src/components/editorial/` | `EntryList`, `FeaturedEntry`, `Markdown`, `EmptyState` |
| `src/components/reading/` | `ReadingView` overlay + `ResponseComposer` |
| `src/components/ui/` | `Reveal` (scroll reveal), `ChunkBoundary` (failed-chunk reload) |
| `src/content/rooms.ts` | THE config: fifteen rooms, routes, aliases, ornaments |
| `src/content/entries/*` | Catalogue arrays (empty by default — nothing is invented) |
| `src/content/allEntries.ts` | Raw arrays in one order for selectors + the title generator |
| `src/content/titles.ts` | **Generated** title index; the shell never imports bodies |
| `src/content/index.ts` | Aggregation + selectors (order, featured, adjacency) |
| `src/content/graph.ts` | Relationship graph shared by every feature room |
| `src/content/validate.ts` | Structural + relationship validation (dev report + tests) |
| `src/lib/` | `prefs`, `owner` / `members` latches, `exchangeRules` / `exchangeApi`, `format` |
| `src/pages/` | One folder per room + `NotFoundPage` |
| `src/styles/` | `tokens` + twelve sheets imported from `global.css` |

## Content

Entries live in `src/content/entries/*.ts`, typed as `ArchiveItem`. Arrays start
empty — empty states are rendered until real work is added. Scaffold with
`npm run new-entry` (writes a `TODO: author to supply` stub, never invents
words), then fill it in and run `npm test`.

After any catalogue edit run `npm run titles` (or `npm run build`, which runs it
first). `src/content/titles.test.ts` fails if the generated file has drifted.

## Routes

Routes are generated from `src/content/rooms.ts`:

```
/                     The Foyer
/:room                One of the fifteen rooms
/:room/:slug          Reading view (ivory sheet)
/admin/exchange       Moderation console (outside the page-turn shell)
*                     404
```

Legacy paths (`/essays`, `/private-study`, `/exchange`, …) redirect to their
canonical rooms. See the root README for the full table.
