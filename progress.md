# Progress

## Project Transformation: The Reading Salon -> BARBIE

**Status:** Stage 1 (redesign foundations) complete. Stage 2 (protected rooms, unified content model, relationship features, The Exchange) complete. Stage 3 (dressing: ambient ornament, Marginalia, Cabinet drawers, Books shelf with filters) complete. Stage 4 (WebGL page curl; sound removed) complete. Stage 5 (light editorial palette, room renames, members gate, per-piece feedback) complete. Stage 6 (build-time title index, entry scaffolder) complete. Stage 7 (finger-driven curl, book-board entrance, dark mode, public book order) complete. Stage 8 (curl entrance, one-page Collaborations, chrome/room thinning, GenealogyTree, mailto fallbacks) complete. Stage 9 (entrance star, Red Thread night sky, Genealogy hover/focus, centre-scroll fix, owner email/password + Reader/Author view) complete. Stage 9b (cover focus fix, star/sky test coverage) complete. Final audit complete (env-only API host and passphrases, navigation verified). Post-Stage-9b verification 2026-12-10: lint / 242 tests / build green. **Blocked on the author:** real content, credential values, and any production API endpoint.

---

## Completed

### 2026-11-25 — Initial read-only audit

- [x] Mapped repository structure, stack, dependencies, styling, routes, pages, components, backend, database, and integrations.
- [x] Documented salon-specific content, imagery, terminology, and functionality.
- [x] Produced reuse/redesign matrix and transformation plan.
- [x] Comprehensive audit report delivered.

### 2026-11-25 — Approved specification

- Masthead: **BARBIE**
- Description: *a personal archive of thought, writing, and creative work*
- Navigation: Home · Essays · Notes · Creative Work · Library
- About: secondary footer link
- Architecture: static V1, structured content/Markdown, no database/auth/backend
- Visual direction: dark literary library, deep burgundy/black, warm ivory, antique gold
- Opening experience: interactive antique book entrance with seal and opening animation
- Internal navigation: subtle book-page transitions
- Reading experience: immersive ivory article pages with prev/next navigation

---

## Implementation Log

### Phase 1 — Foundation and design system

- [x] Verified Node/npm/network toolchain.
- [x] Replaced design tokens, typography, and global CSS (`@theme` tokens, Playfair Display / EB Garamond / Lora, dark palette, paper/entrance/book styles, reduced-motion block).
- [x] Created content architecture (`src/content/`: `types.ts`, `site.ts`, `sections.ts`, empty `entries/*`, selectors in `index.ts`).
- [x] Added Markdown rendering support (`react-markdown` + `remark-gfm`, `editorial/Markdown.tsx`, `prose-barbie` styles).

### Phase 2 — Entrance experience

- [x] Built `EntranceGate` with sessionStorage memory (`barbie:entered`).
- [x] Built interactive book entrance: seal press, cover opening, homepage reveal (`EntranceScreen.tsx`).
- [x] Added skip/fallback entry ("Enter without animation") and reduced-motion handling.
- [x] Added animation-failure safety: content stays mounted behind an `inert`, pointer-events-none overlay; body scroll lock cleaned up on unmount.

### Phase 3 — Homepage and navigation

- [x] Built BARBIE homepage: masthead, tagline, epigraph, selected writing, recent list, four-room section index, about teaser (`HomePage.tsx`).
- [x] Rebuilt header/footer navigation: five sections in header, About + contact in footer (`SiteHeader.tsx`, `SiteFooter.tsx`).
- [x] Added page-turn transitions between routes (`RootLayout` `AnimatePresence`, reduced-motion aware).
- [x] Added responsive mobile navigation drawer with `aria-expanded` / `aria-current`.

### Phase 4 — Content sections and reading experience

- [x] Built generic section index pages with empty states (`SectionPage.tsx` + `EmptyState` / `EntryList`).
- [x] Built article reading page: ivory paper, breadcrumb, dates, computed reading time, tags, prev/next adjacency, reading progress (`ArticlePage.tsx`).
- [x] Repurposed old history structure into About page (`AboutPage.tsx`, with a reserved empty state for the biographical note — no invented biography).
- [x] Added 404 page and per-route document metadata (`NotFoundPage.tsx`, `useDocumentTitle`, `index.html` OG/description/theme-color).

### Phase 5 — Cleanup and static architecture

- [x] Removed salon pages, auth, chat, library downloads, curator pages, and API clients.
- [x] Removed backend (`backend/`), `requirements.txt`, and backend deployment/CI configuration.
- [x] Rewrote README, deployment guide, and static Render config (`README.md`, `DEPLOY.md`, `render.yaml` static site + SPA rewrite).
- [x] Updated CI to a frontend-only lint + build job (`.github/workflows/ci.yml`).
- [x] Removed unused salon assets (`hero.png`, `icons.svg`, `react.svg`, `vite.svg`, `.env.example`); favicon replaced with the archive seal.

### Phase 6 — Verification

- [x] Dependencies installed and resolvable (`npm ls --depth=0` clean).
- [x] `npm run lint` passes (Oxlint).
- [x] `npm run build` passes (tsc -b + Vite production bundle).
- [x] Route smoke test against `npm run preview`: `/`, `/essays`, `/notes`, `/creative-work`, `/library`, `/about`, `/nope` all return 200 and serve `index.html` (SPA fallback confirmed).
- [x] Final progress update (this file).

### 2026-11-26 — Browser audit (headless Chromium)

- [x] Entrance: dialog shown, scroll lock, seal press animates cover (`matrix3d`), dismissal, sessionStorage memory, skip entry, reduced-motion path — all pass.
- [x] Homepage, header nav (5 items, `aria-current`), footer About link, 404, section empty states, page-turn transition — all pass.
- [x] Content entries verified with temporary fixtures (then removed): featured card, recent list, date-descending section order, piece count, article typography, computed reading time, Markdown (h2/blockquote/list), prev/next adjacency and navigation, reading-progress only on articles, per-route document title.
- [x] Mobile (390×844): entrance, hamburger, `aria-expanded`, 5-item menu, auto-close on navigate, no horizontal overflow on 6 routes, article layout.
- [x] Zero console/page errors across all runs.
- [x] **Bug fixed (only confirmed one):** on short viewports the fixed, `overflow: hidden` entrance clipped its content — the "Enter without animation" control was unreachable (844×390: content 755px, skip at y=693). `frontend/src/styles/global.css`: entrance now flex-centers with `margin-block: auto` and scrolls if needed; decorative backdrop layers pinned to the viewport so they no longer inflate the scroll area; a `max-height: 560px` rule scales the book so it fits without scrolling (title now measured to fit the cover frame at every tested size).
- [x] Re-verified after the fix: 35/35 entrance/nav/mobile checks, 18/18 entry-rendering checks, 18/18 viewport-edge checks; `npm run lint` and `npm run build` pass.

### Stage 1 — Redesign foundations (complete, 2026-11-27 → 2026-11-29)

- [x] **Audit assumptions accepted** (`docs/AUDIT.md`): canonical legacy slugs
  kept (`/essays`, `/notes`, `/creative-work`, `/library`, `/about`) with the
  new room names as aliases (`/reading-chamber`, `/observation-room`,
  `/theatre`); reading views at `/:room/:slug`; `vitest` justified as a
  dev-only addition; self-hosted woff2 fonts.
- [x] **Room registry** — `src/content/rooms.ts`: eight rooms (Foyer, Reading
  Chamber, Observation Room, Theatre, Library, Cabinet of Curiosities,
  Unfinished Business, About) with canonical paths, aliases, section binding,
  palette accents, empty-state copy marked `TODO: author to supply`, plus the
  pure helpers the router, room index, page-turn distance and document titles
  all read from.
- [x] **Design tokens** — `src/styles/tokens.css` (palette, per-room accents,
  type stacks, easing/duration tokens, shell measure, `--reading-scale`) and
  `@theme` aliases in `global.css` so every existing utility class name still
  resolves. Shell never page-scrolls: `html, body { height: 100%; overflow: hidden }`.
- [x] **Self-hosted fonts** — 12 deduplicated variable-font faces (500 KB) in
  `public/fonts/` with `font-display: swap`; Google Fonts import removed.
- [x] **Preferences** — `src/lib/prefs.ts`: safe storage with in-memory
  fallback, sound / motion / text-size store via `useSyncExternalStore`,
  `useReducedMotionPref`, `useDocumentPrefs` (writes `html[data-motion]`,
  `html[data-hidden]`, `--reading-scale`) now mounted in `App.tsx`.
- [x] **Sound** — `src/lib/sound.ts`: Web Audio synthesised effects, default
  OFF, no `AudioContext` before a user gesture, silent no-op when unavailable.
  Credits in `docs/AUDIO_CREDITS.md`.
- [x] **Entrance** — new `EntranceCover.tsx` + `OrnateSeal.tsx`: full-viewport
  leather cover split into two hinged panels, gilt-foil `BARBIE` wordmark,
  ornate SVG wax seal that cracks into four quarters, page-block glimpse,
  skip ("Enter without animation"), Escape, focus trap, sessionStorage
  memory, reduced-motion crossfade. Verified frame-by-frame in Chromium at
  80/300/550/800/1050/1300/1480 ms plus mobile (390×844) and
  `prefers-reduced-motion: reduce`; zero console errors; shell fits the
  viewport exactly (800/800) with no page scroll.
- [x] **Stylesheets** — `shell.css` (100dvh shell, chrome, footer, aria-live,
  room frame), `entrance.css`, `pageturn.css`, `reading.css`, `rooms.css`
  (room accents, room index) all imported from `global.css`.
- [x] Superseded `EntranceScreen.tsx` moved to `frontend/legacy/` (source
  preserved; no longer part of the bundle).
- [x] **Room router** — `app/AppRouter.tsx` builds its route table from the
  registry: `/:room` for all eight rooms, `/:room/:slug` reading views inside
  the four content rooms, `<Navigate>` aliases (`/reading-chamber`,
  `/observation-room`, `/theatre`), and `*` → 404. `content/rooms.ts` grew the
  pure helpers everything else reads: `normalizePath`, `parseReadingPath`,
  `roomKeyForPath`, `adjacentRoomPath`, `roomDistance`, `flipsFor`,
  `readHistoryIndex` / `directionFor` (history-derived turn direction) and
  `documentTitleFor`.
- [x] **Page-turn engine** — `pageturn/PageTurnStage.tsx` (459 lines): an
  under-layer carrying the live room plus a hinged leaf that carries the room
  being left; engine-written hinge angle, projected width and per-slice
  shading so light tracks the angle frame by frame; navigation turns,
  pointer drag with commit/cancel thresholds, Arrow/PageUp/PageDown keys,
  corner-peel controls, multi-leaf jumps for long room distances, history
  direction, and reduced-motion / no-3D fallbacks. `lib/easing.ts` holds the
  shared curve + clamp.
- [x] **Reading view overlay** — `reading/ReadingView.tsx`: full-screen ivory
  sheet portalled to `document.body` at its own URL, opens from the chosen
  piece (`--reading-origin`), `role="dialog"` + `aria-modal`, focus moved in
  and trapped, focus restored to the piece on close, Escape and history-aware
  close, prev/next adjacency, gilt progress bar with percent readout, and
  A−/A+ text sizing bound to the shared `--reading-scale`.
- [x] **Shell chrome** — `RootLayout` rewritten as the room shell
  (`shell.css`): skip link, `RoomChrome` (brand, current room, index/sound/
  motion controls), page-turn host, `ShellFooter` colophon, polite
  `aria-live` region announcing each arrival. Superseded `SiteHeader` /
  `SiteFooter` moved to `frontend/legacy/`.
- [x] **Room index overlay** — `layout/RoomIndexOverlay.tsx`: `aria-modal`
  table of contents over all eight rooms with `aria-current` on the active
  room, Escape to close, closes on navigation.
- [x] **Room components** — `pages/foyer/FoyerPage.tsx` (masthead, selected
  writing, recent, the eight-room index, about teaser) and
  `pages/room/RoomPage.tsx` (breadcrumb, kicker, title, lede, entry list or
  labelled empty state, previous/next room turns, reading-view `Outlet`).
- [x] **Per-route titles** — `app/useRouteDocumentTitle.ts` derives title,
  meta description and the live-region announcement from the canonical path,
  so the title stays correct while a reading sheet and its room are both
  mounted.
- [x] **Entrance replay + focus handoff** — footer "Enter again" clears
  `barbie:entered` and reloads in place; entering now moves focus to the
  page-turn region instead of leaving it on `<body>`.
- [x] **44 px targets** — footer room links and the replay control raised to
  `var(--tap)`.
- [x] `npm run lint` and `npm run build` pass; bundle 629.35 kB / 195.90 kB
  gzip JS and 75.69 kB / 14.91 kB gzip CSS (Stage 1 started at 620.14 /
  193.26 kB; CSS grew from 39.36 kB when the stylesheet was split).


### 2026-11-29 — Stage 1 verification (headless Chromium)

- [x] **Entry-rendering suite: 109/109 pass, zero console/page errors**, run
  against a production build with two temporary essay fixtures in place.
  Covers: entrance (dialog, seal press sequence, shell mounted inert behind
  the cover, sessionStorage memory, skip path at 1280×800 and 390×844,
  `prefers-reduced-motion` crossfade); shell chrome, footer, live region,
  page-turn host; all eight rooms (chrome label, `document.title`, arrival
  announcement, no horizontal overflow); the three aliases redirecting to
  their canonical slugs; 404 chrome and title; room index (open,
  `aria-modal`, `aria-current`, eight links, Escape); page-turn (peel click,
  ArrowRight/ArrowLeft, pointer drag lift + commit, browser back, leaf
  cleanup, reduced-motion turn); reading view (own URL, dialog semantics,
  focus into and around the sheet, markdown h2/blockquote, computed reading
  time, percent readout, A+ text scale, focus trap, prev/next adjacency,
  Escape close with focus restored to the piece, closing after a step lands
  in the room, deep link, unknown slug); preferences (sound default OFF then
  ON and persisted, motion toggle writing `html[data-motion]`); mobile pass
  over all eight rooms plus index navigation.
- [x] **Empty-content suite: 39/39 pass, zero console/page errors**, run
  after removing the fixtures. Confirms every room still shows its labelled
  empty state, no piece count is printed with no entries, no entry links
  exist anywhere, every `/:room/:slug` path renders the reserved not-found
  sheet, the About biography placeholder is still reserved and un-invented,
  a fresh session still greets a deep link, the footer "Enter again" replay
  returns the cover in place and re-sets the session memory, focus is handed
  to `#main-content` on entering, and every footer control meets 44 px.
- [x] Temporary fixtures removed (`content/entries/essays.ts` restored to an
  empty array); `npm run lint` and `npm run build` pass on the final tree.

### Tests — vitest unit suite (2026-12-01)

- [x] **Runner** — `vitest` + `jsdom` added as devDependencies only (audit Q4);
  `vitest.config.ts` kept separate from `vite.config.ts` so the production
  build never loads the runner; `npm test` / `npm run test:watch` scripts;
  `tsconfig.node.json` includes the config.
- [x] **Content validation** — `src/content/validate.test.ts` (19 assertions
  across 12 cases): every structural invariant (slug shape/uniqueness, title,
  known section, parseable date, featured/empty-body warnings), issue
  formatting, and the dev-time console report (warns when dirty, silent when
  clean). `validate.ts` itself was already wired: dev-only
  `reportContentIssues(allEntries)` at load from `content/index.ts`, stripped
  from the production bundle.
- [x] **Selectors** — `src/content/index.test.ts`: date-descending order
  without mutating the source, recent limit, featured flag beating recency
  with most-recent fallback, prev/next adjacency semantics and boundaries.
  Selectors gained an optional `source` parameter so tests run them against
  fixtures; app call sites unchanged.
- [x] **Router/history logic** — `src/content/rooms.test.ts` (24 cases):
  registry invariants (8 rooms, unique ids, contiguous indexes), canonical
  legacy slugs + aliases, `normalizePath`, `isRoomPath`, `roomKeyForPath`,
  `parseReadingPath`, `adjacentRoomPath`, `roomDistance`/`flipsFor`,
  `readHistoryIndex`/`directionFor`, `documentTitleFor`.
- [x] **Preference persistence** — `src/lib/prefs.test.ts`: safe-storage
  resolution (works / blocked / missing `localStorage` with in-memory shim
  round-trip), sound preference default-off + both states persisted under
  `barbie:sound` + surviving a module reload, text-size clamping to [0.8, 2].
- [x] **Sound** — `src/lib/sound.test.ts`: `SoundManager` honours the stored
  preference, `setEnabled`/`persistSoundPreference` as the write path, **no
  `AudioContext` constructed while disabled**, exactly one construction on the
  first gesture then reuse, all six effects play without throwing, silent
  no-op without Web Audio, constructor-throw degrades gracefully.
- [x] **Checklist** — `docs/TEST_CHECKLIST.md`: automated coverage map, the
  manual browser pass (entrance, shell, reading view, preferences, content),
  and what is deliberately left to the headless-Chromium audits.
- [x] **CI** — workflow now runs `npm test` between lint and build; README
  documents `npm test`.
- [x] `npm test` **70/70 pass**, `npm run lint` and `npm run build` green on
  the final tree (bundle 629.37 kB / 195.92 kB gzip JS, 75.69 kB / 14.91 kB
  gzip CSS — test-only dependencies do not ship).

### Stage 2 — Protected rooms, content model, relationships, The Exchange (2026-12-01)

- [x] **Room registry rewritten to fifteen rooms** (`src/content/rooms.ts`):
  the seven protected names are exact (The Foyer, The Study of Self, The
  Discipline of the Body, The Private Study, Intellectual Genealogy, The Red
  Thread, Unfinished Archive) plus Essays, Notes, Books, Collections, Creative
  Writing, Index, The Exchange and About. Every superseded path is an alias
  with a redirect, including its reading views (`aliasRoutePairs`). Helpers
  gained `pathForSlug`, `pathForRoom`, `roomHoldsEntries`, `isExchangeScreenPath`
  and `RESERVED_EXCHANGE_SLUGS`.
- [x] **One content model** (`src/content/types.ts`): `ArchiveItem` covers
  essays, notes, books, collections, creative work, drafts, questions and
  reader responses; `Concept` is the relationship join point; `RelatedRef`
  points at either. Catalogue files under `content/entries/` all export
  `readonly ArchiveItem[]`; `content/index.ts` aggregates them and exposes
  `getItemsByRoom`, `getUnfinishedItems`, `getItem`, `getItemById`,
  `getQuestions`, `getConcepts`, `isPublished`, `isUnfinished`.
- [x] **Visibility rule**: ordinary rooms show published work only; the
  Unfinished Archive shows drafts and anything filed in `unfinished`, and a
  draft is only reachable at `/unfinished/<slug>`.
- [x] **Validation** (`content/validate.ts`) now checks ids, slugs (per room),
  titles, rooms, types, statuses, dates, arrays, reserved Exchange sub-paths,
  featured counts, and — the important one — that **every `related[]` and
  `connections` ref resolves to something that exists**. Dangling links are
  errors because four surfaces render from the same data.
- [x] **Relationship graph** (`content/graph.ts`, `content/links.ts`): one
  undirected graph built only from `item.related[]` and `concept.connections`;
  shared by Intellectual Genealogy, The Red Thread, the Index, Collections and
  the reading view's connections block. `components/features/GraphSvg.tsx`
  draws it with a deterministic two-column layout and a `genealogy` / `thread`
  variant; every connection is also listed as real text.
- [x] **Feature rooms**: `pages/genealogy/GenealogyPage.tsx`,
  `pages/redthread/RedThreadPage.tsx`, `pages/index/ConceptIndexPage.tsx`
  (search + scope chips + theme counts), `pages/unfinished/UnfinishedArchivePage.tsx`.
  Shared frame `pages/room/RoomScaffold.tsx` (`RoomScaffold` + `FeatureRoom`).
- [x] **The Exchange** — reader submissions with real storage:
  - `src/lib/exchangeRules.ts` — one module used on both sides of the wire:
    kinds, statuses, moderation actions, limits, `sanitise`, honeypot,
    minimum-time, rate limit, `validateSubmissionInput`, `isPubliclyVisible`,
    `toPublicSubmission`, `allowedActions`, `applyModeration`.
  - `src/lib/exchangeApi.ts` + `exchangeStatus.ts` — browser client and an
    availability probe; a missing endpoint throws `ExchangeUnavailableError`
    instead of reporting success.
  - `frontend/scripts/exchange-server.ts` + `exchange-store.ts` — zero-dependency
    `node:http` server on port 8787, atomic JSON storage in
    `frontend/.exchange/` (gitignored), CORS, per-IP rate limits, honeypot,
    scrypt + HMAC bearer tokens, moderation routes. `npm run exchange`.
  - Screens: `ExchangeHome`, `QuestionRoomPage`, `CounterargumentArchivePage`,
    `CorrespondencePage`, `RespondPage`, `AdminExchangePage` (`/admin/exchange`,
    outside the book), one shared `SubmissionForm`.
  - **Honesty rules**: with no API the forms render disabled with an explicit
    "not connected" notice; the Counterargument Archive and the moderation
    console say "not connected" rather than showing an empty list.
  - **Privacy rules**: nothing is public until approved *and* published (two
    steps); publication requires explicit consent; correspondence is never
    published (server refuses); the public projection strips identity unless
    `nameConsent` was given and never includes an email.
- [x] **Reading view** gained a "Connected to this piece" block and a
  "Responses" block (published responses + a link to the response form).
- [x] **Titles/announcements fixed** for Exchange sub-screens and reading
  views; `RootLayout` now resolves the room with `roomKeyForPath`, so the
  chrome keeps its accent one level below the room.
- [x] **Styles**: `styles/features.css` (graph, concepts, thread, index,
  unfinished, chips) and `styles/exchange.css` (nav, forms, notices,
  responses, question cards, moderation console); `reading.css` gained the
  reading-view sections; `rooms.css` paper tints re-keyed to the new room ids.
- [x] **Router** (`app/AppRouter.tsx`) builds every route from the registry,
  including the Exchange's nested screens and `/admin/exchange` outside the
  page-turn shell.
- [x] **Tests rewritten for the new model** and extended: `validate.test.ts`,
  `index.test.ts`, `rooms.test.ts`, plus new `content/graph.test.ts` and
  `lib/exchangeRules.test.ts`.
- [x] **Verification**: `npx tsc -b`, `npm run lint`, `npm test` **143/143**,
  `npm run build` all green; every route (canonical + alias + feature +
  Exchange screens + `/admin/exchange`) returns 200 through `vite preview`;
  the Exchange flow exercised end-to-end through the preview proxy —
  submit → 422 without consent / on honeypot → 201 pending → login → approve →
  publish → visible in `GET /published` → unpublish → hidden; publish of
  correspondence refused with 400; rate limit 429 on the sixth submission;
  API stopped → proxy answers 502 → client reports "not connected".
- [x] **Docs**: `docs/CONTENT_MODEL.md` written; `docs/TEST_CHECKLIST.md`
  rewritten for the new suite plus an Exchange end-to-end section; this file
  and its NEEDS MY INPUT list updated.

### Stage 2 follow-up — Performance: per-room code splitting (2026-12-02)

- [x] **Route-level code split** — every route component in `app/AppRouter.tsx`
  is now a `React.lazy` module (foyer, list rooms, feature rooms, Exchange
  screens, reading view, moderation console), so the entry chunk keeps only
  what the shell needs at every moment: react, react-router, the registry, the
  entrance, the page-turn engine, the chrome and the catalogue (titles must
  resolve synchronously for `document.title`).
- [x] **Preloading** — `app/preload.ts` registers the same loaders once and
  warms chunks from three places, all silent and best-effort: neighbouring
  rooms 300 ms after any arrival, hovered/focused links (one capture-phase
  listener in `RootLayout`), and the target of a committed page turn
  (`PageTurnStage`).
- [x] **Failure handling** — `components/ui/ChunkBoundary.tsx` reports "This
  page did not load." with a reload around a failed chunk (React caches
  failures and will not retry); the under-layer shows a blank "Setting the
  page…" sheet while a chunk is still in flight.
- [x] **Bug found and fixed during verification:** the idle warm-up only
  matched single-segment paths, so it never ran on the Foyer (`/`) or from a
  reading-view deep link (`/essays/some-slug`). `preloadAdjacentPaths` now
  resolves the room with `roomKeyForPath`, and `src/app/preload.test.ts`
  covers the room, Foyer, deep-link, alias, unknown-path, screen/pattern and
  retry-after-failure cases.
- [x] **Bundle report** — `docs/BUNDLE_REPORT.md`: first paint 768.51 kB /
  225.01 kB gz → **427.67 kB / 121.45 kB gz (−26.8% / −26.1%)**; entry JS
  670.26 kB / 206.98 kB gz → **328.10 kB / 103.20 kB gz (−51.0% / −50.1%)**;
  whole site +11.73 kB raw (splitting costs a little, never opening a room
  costs a lot). Open item recorded there: framer-motion is now the largest
  single thing in the first room (121.22 kB / 39.32 kB gz) — **since closed**,
  see the Stage 3 follow-up log below.
- [x] Verified in headless Chromium against `vite preview`: entrance → enter →
  foyer, idle warm fetches the neighbouring room chunks, hover on `/about`
  fetches `AboutPage`, deep link fetches `ReadingView` and its dependencies,
  all routes + 404 + the reserved reading sheet render, **zero
  console/page errors**. `npx tsc -b`, `npm run lint`, `npm test`
  **156/156**, `npm run build` green (entry 328.05 kB / 103.19 kB gz).

---

### Stage 3 — Dressing: ambient ornament, Marginalia, Cabinet, Books shelf (2026-12-02)

- [x] **Registry** — `rooms.ts` gained `RoomOrnament`
  (`lamplight|window|curtain|shelf|glass|paper|thread|ledger`) and an
  `ornament` on all fifteen rooms; `RoomRender` gained `'shelf'` and
  `'cabinet'` — Books now renders `shelf`, Collections renders `cabinet`
  (both keep `<Outlet/>` so a piece still opens as the reserved sheet).
- [x] **Ambient layer** — one `<div class="room__ambient" data-ornament
  aria-hidden>` as the first child of every `.room` (RoomScaffold, FoyerPage,
  AboutPage; the About page needed its own), `z-index: 0`,
  `pointer-events: none`. New `styles/ambient.css` draws the eight motifs
  (drifting motes, window bloom, curtain sway, shelf dust, glass caustics,
  paper fibres, thread pulse, ledger rules) and kills every animation under
  `prefers-reduced-motion` and `html[data-motion='reduced']`.
- [x] **Marginalia** — `MarginalNote {anchor, note}` + `ArchiveItem.marginalia`.
  `Markdown.tsx` appends a superscript mark (button, `aria-expanded` /
  `aria-controls`) to each block containing an anchor and the note itself:
  margin column on wide viewports, inline gloss below 1100 px. Components are
  memoised on the notes so ReadingView's scroll re-renders never remount them
  and close open notes. `validate.ts` `checkMarginalia`: missing array /
  anchor / note text and anchors absent from the body are errors;
  multi-occurrence and duplicate anchors are warnings.
- [x] **Cabinet** (`CabinetPage` + `styles/catalogue.css`) — single-open
  accordion (`aria-expanded` / `aria-controls`, hidden panel), summary, tags
  and **Open the full record** link, `drawer-open` animation, honest empty
  state, `<Outlet/>`.
- [x] **Books shelf** (`BooksShelfPage` + `content/catalogue.ts`) — search
  (title/author/year/tags/summary/body), sort (recency/title/year/author),
  author chips with `aria-pressed`, `aria-live` count, spine heights hashed
  from the slug, no-match + **Clear the filters**, honest empty state,
  `<Outlet/>`.
- [x] **Tests** — `npm test` **176/176**: new `catalogue.test.ts`, six
  marginalia validation cases, ornament/render registry invariants, plus the
  earlier `preload.test.ts`. `npx tsc -b`, `npm run lint`, `npm run build`
  green (entry 328.96 kB / 103.40 kB gz).
- [x] **Verified in headless Chromium** with temporary fixtures (removed
  again afterwards): 15/15 rooms render the right ornament with no overflow;
  motes animate with motion on and stop under `prefers-reduced-motion`
  (`data-motion="reduced"`, `animation-name: none`); shelf search/chips/sort/
  clear/spine→reading all behave; cabinet opens one drawer at a time and
  links to the record; marginalia marks open the note **in the margin**
  (x=840 vs paragraph right=816) on desktop and **inline** at 390 px —
  **41/41**, zero console/page errors (the Exchange API was running so the
  Responses probe answered honestly instead of 502). Re-checked on the clean
  tree: empty shelf/cabinet/essays states, no overflow, zero errors.

---

### Stage 3 follow-up — framer-motion removed from the first room (2026-12-02)

- [x] **`Reveal` is CSS + one IntersectionObserver**
  (`components/ui/Reveal.tsx`): same behaviour as the old framer-motion
  `whileInView` — opacity 0 → 1 and 18px → 0 over 0.6 s ease-out, once, with
  an optional delay. Reduced motion (OS setting *or* the in-app toggle) renders
  the children in a plain wrapper with no `.reveal` class. Styles in
  `rooms.css`: `.reveal`, `[data-shown='true']`, plus
  `prefers-reduced-motion` and `html[data-motion='reduced']` overrides.
- [x] **`framer-motion` removed** from `package.json` and the lock file. The
  only remaining imports are in `frontend/legacy/`, which is outside
  `tsconfig`'s `include` and never bundled.
- [x] **Bundle** (`docs/BUNDLE_REPORT.md`, new update section): `Reveal-*.js`
  121.22 kB / 39.32 kB gz → **0.67 kB / 0.42 kB gz**; first-room JS (entry +
  Reveal) 450.18 / 142.72 → **332.93 kB / 104.67 kB gz (−26.0% / −26.7%)**;
  whole-site JS 572.35 kB / 184.10 kB gz. Entry sourcemap audited: 59
  expected modules (react, react-router, chrome, entrance, page-turn,
  catalogue), no animation library, markdown or Exchange code.
- [x] **Verified in headless Chromium against `vite preview`: 17/17 pass, zero
  console/page errors** — in-view reveals fade in, below-fold reveals wait for
  scroll, OS reduced motion renders no `.reveal` wrappers at all, the in-app
  `html[data-motion='reduced']` CSS rule forces a hidden reveal visible then
  restores it once the 0.6 s transition ends, `RoomScaffold` rooms reveal
  their content, the entrance and its skip path are unaffected, the `Reveal`
  chunk is 0.68 kB, and no framer-motion asset is ever requested.
- [x] `npx tsc -b`, `npm run lint`, `npm test` **183/183**, `npm run build`
  green. README stack note corrected (it still claimed framer-motion drove the
  entrance and page turns), `docs/BUNDLE_REPORT.md` open item closed, and
  `docs/TEST_CHECKLIST.md` brought up to date (183 tests / 10 files, the
  missing `exchange-store` section, `preload.test.ts` header).

---

### Stage 4 — WebGL page curl, sound removed (2026-12-03)

- [x] **Sound deleted** — `src/lib/sound.ts`, `sound.test.ts`, the chrome
  control, entrance cues, `barbie:sound` pref, `hasWebAudio`, and
  `docs/AUDIO_CREDITS.md` are gone. README and the test checklist no longer
  mention them. `prefs.test.ts` keeps storage/text-size coverage (168 tests).
- [x] **WebGL page curl** — new `components/pageturn/curl/`:
  - `capture.ts` — rasterises `.shell` with `html-to-image`. The clone is
    **mounted off-screen** during capture (a detached clone has empty
    `getComputedStyle` and rasterises unstyled); scroll offsets are
    compensated on the clone; fonts are inlined once per session.
  - `gl.ts` — plain WebGL 1: incoming room as a lit floor with cast shadow,
    outgoing sheet as a 160×2 grid bent around a travelling cylinder
    (front = room pixels, back = warm paper + sheen). **`flat` is a GLSL
    reserved word** — the local must not be named `flat`. Sheet draws even
    before the incoming capture so the handoff from live DOM is seamless.
  - `index.ts` — one session per turn: `prepareCurl` → `mount` →
    `captureIncoming` → `animate` → `destroy`, with abort on navigation.
- [x] **`PageTurnStage`** rewritten around the curl session: arrows, swipe,
  Arrow/PageUp/PageDown and history direction all drive the same path;
  reduced motion / no WebGL / failed capture fall back to a 240 ms crossfade
  leaf. Chrome follows `onDisplayPath` so the room label tracks the sheet,
  not the mid-turn URL. Corner-peel controls replaced by prev/next arrows.
- [x] **Shell footer** slimmed to replay + contact + colophon (rooms live
  behind the chrome index).
- [x] **`hasWebGL()`** in `capabilities.ts` (with `loseContext` on the probe
  canvas); `html-to-image` added as the only new runtime dependency.
- [x] **Verification**: `npx tsc -b`, `npm run lint`, `npm test` **168/168**,
  `npm run build` green. Headless Chromium curl audit **24/24, zero
  console/page errors** — canvas lifecycle, keyboard/history turns,
  reduced-motion fallback, mobile overflow, sound UI gone. Production
  capture of `.shell` is fully styled. Bundle: entry 324.47 kB / 101.98 kB
  gz, lazy `curl` chunk 22.68 kB / 8.69 kB gz, CSS 110.95 kB / 20.02 kB gz
  (see `docs/BUNDLE_REPORT.md`).

---

### Stage 4 follow-up — Ebook peel rework and shading fixes (2026-12-04)

- [x] **Peel geometry reworked** in `curl/gl.ts`: the fold band now wraps
  with the plus model (`peel + R*sin(phi)`, analytic `du`/`dt` normals) so
  the front face stays camera-facing and text is no longer mirrored; a
  `BULGE = 0.14` bow lets the page centre peel ahead of head/tail edges;
  mesh raised to 180×180 (32 761 verts, Uint16-safe) for smooth
  silhouettes.
- [x] **Crease staircase fixed** — the visible stair-step at the fold was
  per-vertex shading branches (`vFlat`/`vBand`/`vBack` gates in
  `SHADE_FS`), not a depth fight (the floor draws with `DEPTH_TEST` off, so
  no z-buffer conflict; `polygonOffset` not needed). Replaced with
  continuous terms: front faces use `grounded = 1 - smoothstep(0, 0.08·uW,
  vWorld.z)` to ease cast shadow and trough AO across the flat/band seam;
  the landed half-turn fades its shadow via a `vLanded` varying instead of
  a hard branch. Per-vertex `vFlat`/`vBack`/`vBand` varyings removed.
- [x] **Shadow contact-line seam fixed** — `shadowAt`'s hard `ahead > 0`
  gate stepped brightness by 0.13 at `uEx` and drew a vertical line down
  the page; both `SHADE_FS` and `FLOOR_FS` now ease the onset with
  `smoothstep(0, 0.05·uW, ahead)`. Verified: seam delta −58 → ≤−3.
- [x] **Audit scaffolding stripped** — `__curl` window hook, `debugState`,
  `preserveDrawingBuffer: true`, `audit-tmp.mjs`/`dbg-tmp.mjs`/
  `dot-tmp.mjs`, and the `playwright` devDependency are all gone; `index.ts`
  and `package.json` are back to their pre-audit state.
- [x] **Verification**: frozen-frame visual audit at p = 0.1/0.25/0.4/
  0.55/0.7/0.85, desktop 1280×800 + mobile 390×844 — staircase, seam and
  mirroring all clear; remaining artefacts confirmed benign (centre dot and
  y≈322 rule are page content; back-face hairline is the intentional 7 %
  show-through of the hero `<hr>`). `npx tsc -b`, `npm run lint`, `npm test`
  **168/168**, `npm run build` green.

---

### Stage 5 — Editorial redesign: ivory, burgundy, gold, pink (2026-12-06)

- [x] **Palette rewritten light** — `tokens.css` now sets an antique-ivory
  ground (`--c-ivory #f6f0e3`), paper surfaces, burgundy/wine text
  (`--c-wine`, `--c-ink`), gold for rules (`--c-gold`, `--c-gold-dim`) and
  saturated pink for display (`--c-pink #e5187c`, `--c-dusty-rose` for
  small-size pink so text keeps 4.5:1). Every stylesheet that still carried
  dark literals was converted in place: `global`, `shell`, `rooms`,
  `ambient`, `entrance`, `exchange`, `catalogue`, `features`, `reading`,
  `pageturn`, plus `index.html` (`color-scheme: light`, `theme-color
  #f6f0e3`) and `public/favicon.svg` (ivory, gold hairline, pink letter).
  Accent-filled controls take ivory text; opacity-based greys were mapped to
  `text-ink/70–85` so nothing drops under contrast.
- [x] **Entrance redesigned** — `EntranceCover` is now one full-screen ivory
  cover: a gold frame hairline, two short gold rules, the pink BARBIE
  wordmark, and a single **Enter** control (Escape enters immediately; focus
  stays on the one control and is handed to `#main-content` on arrival).
  The two-panel gilt book, the wax seal and `OrnateSeal`/`Seal` are gone
  (`components/ui/Seal.tsx` and `entrance/OrnateSeal.tsx` deleted;
  `RoomChrome` brand is the wordmark alone).
- [x] **Room renames landed** — Essays → **Articles** (`/articles`, `/essays`
  and `/reading-chamber` remain aliases), The Exchange → **Collaborations**
  (`/collaborations`, `/exchange` alias), The Private Study → **Members'
  Library** (`/members-library`, `/private-study` alias). `publicRooms()`
  drives navigation, the owner-only Unfinished Archive stays out of it
  (`/archive` still redirects there), and `documentTitleFor`,
  `validate.ts`'s reserved-sub-path message and the three test files were
  updated to the new names.
- [x] **Homepage simplified** — the Foyer leads with the written work
  (selected, then recent), then the section names only: descriptions,
  the room-name meta line and the epigraph are gone from it. The foyer
  masthead carries the pink from the entrance.
- [x] **Members' Library is members-only** — `lib/members.ts` is a tab-scoped
  passphrase latch (same shape as `lib/owner.ts`), `PassphraseGate` renders
  the form, and `RoomPage` holds the room's entries and its `:slug` reading
  views behind it until the passphrase is given in that tab.
- [x] **Per-piece feedback** — `components/reading/FeedbackPanel.tsx` sits at
  the foot of every **published** piece: one line opens the shared
  `SubmissionForm` (`fixedKind="response"`, target set to the piece), with
  the archive's address as a mailto fallback; drafts show nothing. It
  replaces the old "Send a response for review" link in the reading view.
- [x] **Mystical dressing removed** — `site.epigraph` deleted (its two
  readers were the Foyer and About), "The Book of" and "Ex Libris" are gone
  with the old cover, and the About colophon now describes the light palette.
- [x] **Verification**: `npx tsc -b`, `npm run lint`, `npm test` **168/168**
  (the three rename-related failures fixed), `npm run build`, then a
  headless-Chromium pass at 1440×900 and 390×844: entrance, foyer, Articles,
  a reading view with the feedback form open, Members' Library gate,
  Collaborations, the index overlay, Genealogy, Books, About, Unfinished
  Archive, 404 — no page errors.

---

### Stage 6 — Build-time title index and entry scaffolder (2026-12-06)

- [x] **Catalogue out of the entry chunk** — `content/allEntries.ts` gathers
  every file under `content/entries/` (relative imports carry `.ts` because
  plain Node loads them too); `content/titlesSource.ts` reads it and renders
  `content/titles.ts` — id, room, slug, title, status, date, standfirst, and
  nothing else. The shell's title/announcement hook
  (`useRouteDocumentTitle`) imports only the generated file, so every body
  stays in the lazy rooms. Freshness is enforced three ways: `npm run
  titles`, a Vite plugin (`buildStart` + a watcher on `content/entries/`,
  which also makes those files config dependencies so the dev server
  restarts and regenerates on edit), and `content/titles.test.ts` (fails if
  the committed file differs from what the source renders, or if any record
  and any catalogue item disagree in either direction).
- [x] **`npm run new-entry`** — `scripts/new-entry.ts` scaffolds a draft
  (or a concept) in the right catalogue file without inventing words: room
  and content-type rules are read out of `rooms.ts` at run time, ids/slugs
  are checked archive-wide, reserved Exchange sub-paths are refused, and the
  stub it writes is an empty body carrying a `TODO: author to supply`
  marker. `--dry-run` prints the block; `--status published` is available
  but defaults to `draft`.
- [x] **Bug found and fixed during verification:** `new-entry` regenerated
  the title index in-process, but Node had already cached the catalogue the
  script imported at startup, so it emitted the pre-write index and
  reported it as "up to date" — `titles.test.ts` then failed. Regeneration
  now spawns `generate-titles.ts` in a fresh process, which reads the file
  just written. (The dev-server plugin does not have this bug: editing a
  file under `content/entries/` restarts Vite, and the restarted config
  evaluates the catalogue anew.)
- [x] **Docs** — `docs/BUNDLE_REPORT.md` gained the title-index update
  (first paint 323.26 → 322.08 kB with one request fewer; a 1.8 kB probe
  body costs the entry +0.12 kB instead of +1.8 kB), `docs/CONTENT_MODEL.md`
  documents the generated file, `docs/TEST_CHECKLIST.md` covers
  `titles.test.ts`, and the root README's structure, routes and
  "Adding a piece" sections were brought in line with Stage 5/6.
- [x] **Verification**: `npm run new-entry` round-trip (stub written,
  titles regenerated in the same invocation, duplicate id and unknown room
  refused with exit 1, concept path works), probe entries removed and the
  catalogue restored to eleven empty arrays; `npm run lint`, `npm test`
  **175/175**, `npm run build` green (entry 322.08 kB / 102.18 kB gz —
  matches the report).

### Final audit — env config, gates, navigation (2026-12-06)

- [x] **Preserved** all Stage 5/6 behaviour; no features rebuilt. Foyer stays
  name-only (13 room titles, zero `.room-index__meta` nodes); section ledes
  still come from `rooms.ts` (`RoomScaffold`); catalogue arrays still empty.
- [x] **Collaborations API host** already env-driven: `VITE_EXCHANGE_API_BASE`
  (`lib/exchangeApi.ts`), default same-origin `/api/exchange` — no invented
  absolute endpoint. Dev/preview proxy keeps `EXCHANGE_PROXY_TARGET`.
  Documented in `.env.example`, root README and DEPLOY.md.
- [x] **Passphrases out of source** — `lib/owner.ts` / `lib/members.ts` read
  `VITE_OWNER_PASSPHRASE` / `VITE_MEMBER_PASSPHRASE` at build time; the old
  `reading-salon` / `members` literals are gone. Unset → fail closed, gates
  show a "not configured" notice and disable submit. `PassphraseGate` gained
  `configured` / `notConfiguredMessage`; `OwnerGate` mirrors it. New
  `src/lib/gates.test.ts` (5 cases). **No credentials invented.**
- [x] **Navigation / access / routes verified** (curl + headless Chromium
  against `vite preview`): `/members-library` + alias `/private-study` show
  the members gate; `/collaborations` + alias `/exchange` and screens
  (`questions`, `counterarguments`, `correspondence`, `respond/…`) render;
  `/unfinished` shows the owner gate; `/admin/exchange` 200; unknown slug
  shows the reserved "not in the archive" sheet; foyer links to both rooms;
  TOC lists both (TOC keeps descriptions — homepage does not). Bundle has no
  `reading-salon` literal; `/api/exchange` lives in the lazy exchange chunks.
- [x] **Verification**: `npx tsc -b`, `npm run lint`, `npm test` **180/180**,
  `npm run build` green (entry 322.18 kB / 102.20 kB gz). Route smoke: 17
  paths 200. Headless pass: 30/30 meaningful checks (2 script false negatives
  confirmed benign); only console noise is the expected 502 from the
  Collaborations probe with no API running.
- [ ] **Blocked on author**: real `VITE_*_PASSPHRASE` values, production API
  URL (if any), `EXCHANGE_ADMIN_PASSWORD` for the API host, and all content
  under `content/entries/`.

---

### Stage 7 — Finger-driven curl, book-board entrance, dark mode, public book (2026-12-07)

- [x] **Finger-driven page turn** — the WebGL curl now tracks the pointer:
  - `gesture.ts` gained `spanForGrab` (span derived from the grab point so a
    sweep to the opposite edge finishes the turn, 160 px floor), a wider
    default `gestureSpan` (0.72·viewport, 240–720), and a `TurnGate` that
    keeps the live session, paints on attach/commit, and **stops painting
    after a rollback** so settle never fights the finger.
  - `PageTurnStage` drives drag → lock → `navigate(target)` → gate attach →
    finger paints the sheet → release commits (threshold or flick) or springs
    back to `originPath` with `instantNavRef` (no re-curl). Vertical moves
    abandon; links/buttons are never captured; `data-drag` upgrades
    `touch-action` to `none` while a peel is live. Window blur / lost pointer
    capture cancel cleanly. Arrow keys, side arrows and history still run a
    short automatic turn.
  - **Warm capture** — `curl/warmSlot.ts` (chunk-free slot) + `capture.ts`
    `beginWarmCapture` / `takeWarmCapture`: rasterise the outgoing shell on
    pointerdown so the sheet appears without paying html-to-image after the
    URL has moved; token-guarded, invalidated on abandon/land. Capture pixel
    ratio capped at 1.5 for sub-frame latency.
  - `curl/index.ts` reuses the warm bitmap in `prepareCurl` and repaints at
    the finger's current progress when the floor arrives (no snap to 0).
  - `gl.ts` shading: fold-distance crease highlight, trough AO, arc sheen,
    and a matching crease shadow on the back face.
- [x] **Entrance as a book board** — `EntranceCover` stages are
  `idle → opening → done`: one `.entrance__leaf` swings from the left spine
  (`rotateY(-78deg)`, travelling shadow, 1100 ms / 520 ms fast / 280 ms
  reduced) over an already-mounted foyer — no fade-out stage. Gold double
  frame, four ornamental corners, spine strip, italic subtitle
  *The Mysteries of a Philosopher* (`site.subtitle`), heavier wordmark.
  Skip path (fast open) and Escape still work; focus hands to
  `#main-content`.
- [x] **Dark mode** — `html[data-theme='dark']` palette in `tokens.css`
  (deep burgundy-black ground, ivory ink, brighter pink, gold retained) plus
  shell/chrome/footer/entrance overrides. `prefs.ts`: `theme` pref
  (`light|dark|system`, `barbie:theme`), `useThemePref`, `effectiveTheme`,
  `toggleTheme`, `getPrefs`; `useDocumentPrefs` writes `data-theme`,
  `color-scheme` and `theme-color`. Chrome control (Moon/Sun). Inline
  bootstrap in `index.html` applies the stored/OS theme before first paint
  (`color-scheme: light dark`).
- [x] **Public book order** — `rooms.ts` re-indexed and `publicRooms()` is
  the twelve-room book: Articles · The Study of Self · The Discipline of the
  Body · Creative Writing · Notes · **Book Collections** · Intellectual
  Genealogy · The Red Thread · Collaborations · Members' Library · Index ·
  About. Foyer is excluded (you are there); Collections is `navHidden`
  (still routable at `/collections`); the Unfinished Archive joins only
  once its gate is open. `adjacentRoomPath` / page-turn distance / preload
  neighbours all walk this order (Foyer↔About = 13). Books title is
  **Book Collections** (`/book-collections` alias added).
- [x] **Chrome and copy thinned** — room chrome is brand + Index/theme/
  motion only (page titles live in the page). `RoomScaffold` no longer
  prints the room lede; TOC/404/About lists are title-only. Document titles
  stand alone (`Articles`, not `Articles — BARBIE`); foyer title is
  `BARBIE — The Mysteries of a Philosopher`. Footer and per-piece feedback
  no longer repeat the mailto (correspondence lives on About). About's `h1`
  is the subtitle. Empty-state copy dropped the long PLACEHOLDER paragraphs
  for short labelled lines (`No essays yet.` etc.).
- [x] **Tests** — new `components/pageturn/gesture.test.ts` (span, lock,
  progress, velocity, commit/flick, durations, turn gate); `rooms.test.ts`
  covers the public book order, nav-hidden Collections, new adjacency and
  titles; `preload.test.ts` neighbours follow the new order; `prefs.test.ts`
  gained theme coverage (default, unknown value → system, `effectiveTheme`,
  `toggleTheme` under a stubbed `matchMedia`) with pure `getPrefs` /
  `effectiveTheme` helpers so hooks stay out of the suite.
- [x] **Docs** — README (public book order, Book Collections, dark mode,
  entrance board), `docs/TEST_CHECKLIST.md` (213 tests, gesture + theme
  sections, manual pass for the board/chrome), `docs/BUNDLE_REPORT.md`
  Stage 7 update, frontend README structure notes.
- [x] **Verification**: `npx tsc -b`, `npm run lint`, `npm test` **213/213**,
  `npm run build` green (entry 328.10 kB / 104.02 kB gz, CSS 100.19 kB /
  17.67 kB gz, lazy `curl` 26.82 kB / 10.31 kB gz). Route smoke through
  `vite preview`: 20 paths (canonical + aliases + 404 + `/admin/exchange`)
  all 200.

---

### Stage 7b — Touch/tablet page-turn responsiveness (2026-12-07)

- [x] **Grab zones** — `grabZoneFor` / `slopForZone` in `gesture.ts`: edge and
  corner landings lock at 4px / 3px (centre 6px) with a shorter sweep cap
  (360 / 280 px) so a small flick completes. Touch pointers get a wider zone
  band. `spanForGrab` floor 160 → 110; default sweep 0.72·vw (240–720) →
  0.62·vw (200–640).
- [x] **Immediate contact** — pointerdown sets inline `touch-action: none` on
  the stage before the browser can claim a scroll (the `[data-drag]` attribute
  alone waits a React render). Restored on release.
- [x] **No wait for the curl** — the sheet paints from the outgoing bitmap as
  soon as the session mounts; the incoming floor rasterise no longer gates
  `render()`. Pre-floor peel clears to page ivory instead of black.
- [x] **Smooth tracking** — `getCoalescedEvents` feeds every intermediate
  sample into the gate and velocity window (120 Hz tablet digits).
- [x] **Faster everywhere** — auto-turn 780 → 480 ms, commit settle ≤ 520 ms,
  spring-back ≤ 300 ms, leaf fade 240 → 180 ms, canvas fade 200 → 120 ms,
  room-ready timeout 2500 → 1200 ms, swap frames 2 → 1. Arrows: expanded
  `::before` hit area (+28px, +36px coarse) and larger glyph on coarse
  pointers.
- [x] **Scroll isolation** — vertical-dominant moves still abandon; lock
  ratio unchanged so a room scroll is never a page turn.
- [x] **Verification**: `npm run lint`, `npm test` **219/219** (gesture suite
  34), `npm run build` green. Physical tablet pass still on the author
  (see `docs/TEST_CHECKLIST.md`).

### Stage 7c — Touch latency: lock, claim, track (2026-12-07)

- [x] **Near-zero slop** — centre 6 → 4 px, edge 4 → 2 px, corner 3 → 1 px.
  An edge/corner drag locks on the first pixel past the threshold; the centre
  still needs a small horizontal intent so a room scroll is never a turn.
- [x] **Gate attaches at mount** — `pending.gate.attach(session)` runs right
  after `session.mount()`, before the room swap and before the floor
  rasterise. Buffered progress paints immediately; later moves render through
  `sessionRef`. The floor capture races the finger in the background
  (`floorReady`); failure springs back, and a commit without a floor fades
  the sheet off the already-swapped room instead of settling a blank peel.
- [x] **Edge contacts claim the gesture** — a non-passive `touchstart`
  listener calls `preventDefault()` only for edge/corner zones and only when
  the target is not interactive (`a, button, input…`, so arrow clicks still
  work). Centre taps are untouched, so vertical room scrolling keeps working.
  This binds before the browser can start a pan; `touch-action` set on
  `pointerdown` is one frame late for the contact already under way.
- [x] **Tablet capture trim** — coarse pointer + short edge ≥ 600 px
  rasterises the floor at pixel ratio ≤ 1.25 (was 1.5). Phones (small) and
  desktop keep the normal cap, so phone performance is unchanged.
- [x] **Verification**: `npm run lint`, `npm test` **219/219**, `npx tsc -b`,
  `npm run build` green. Physical tablet pass still on the author.

### Stage 7d — Desktop: mouse + trackpad page-turn (2026-12-07)

- [x] **Viewport-scaled grab zones** — `grabZoneFor` multiplies the edge and
  corner bands by `clamp(vw/1200, 1, 1.6)`, so a 1920px laptop gets a ~90px
  mouse edge (was a fixed 56px) without changing phone/tablet behaviour at
  typical widths. Slop constants (centre 4 / edge 2 / corner 1) unchanged.
- [x] **One paint per frame** — locked drags call `schedulePaint` (rAF-
  coalesced) instead of `session.render` on every `pointermove`; release
  flushes synchronously so settle still starts under the cursor. High-Hz
  mice no longer stack GL draws within a frame.
- [x] **Trackpad / mouse wheel swipe** — non-passive `wheel` listener
  accumulates horizontal `deltaX` (deltaMode-normalised; shift+wheel maps to
  horizontal) and fires `turnTo` past 96px when `classifyWheel` says the
  motion is horizontal-dominant (1.5× vertical). Vertical scroll, pinch
  zoom, interactive targets, active drags/turns, and horizontal scrollers
  (`.graph-frame`, `pre`) are exempt — default scrolling is never
  preventDefault'd. A swipe lock holds until the stage is idle so one
  gesture cannot double-fire.
- [x] **Native image drag cannot steal a mouse gesture** — `onDragStart`
  is prevented on the stage.
- [x] **Edge hover affordance** — mouse pointermove over an edge/corner sets
  `data-zone`; CSS shows `grab` (and `grabbing` while dragging). Cleared on
  pointer leave and drag end. No layout or visual redesign.
- [x] **Large-screen capture trim** — fine-pointer viewports with a short
  edge ≥ 900px rasterise the floor at pixel ratio ≤ 1.25 (same cap as
  tablets). Small windows and phones keep 1.5.
- [x] **Touch preserved** — touchstart edge claim, `touch-action: pan-y`,
  zone widening for touch, and near-zero edge/corner slop are untouched.
- [x] **Verification**: `npm run lint`, `npm test` **224/224**, `npx tsc -b`,
  `npm run build` green. Physical laptop pass still on the author
  (see `docs/TEST_CHECKLIST.md`).

---

### Stage 8 — Curl entrance, one-page Collaborations, chrome thinning (2026-12-09)

- [x] **Entrance peels with the page curl** — `EntranceCover` now stages
  `idle → opening | curling → done`. Enter rasterises the cover as the
  leaving sheet and the already-mounted `.shell` as the arriving floor
  (`prepareCurl(1, { outgoing, incoming })`), hides the live cover under the
  canvas, animates, then hands off. Reduced motion, a missing WebGL context
  or a failed capture fall back to the Stage 7 book board. The curl module
  and font embed are warmed while the reader looks at the cover; the cover
  clone is frozen as `data-motion="reduced"` so entrance CSS never blanks
  the sheet mid-rasterise. `EntranceGate` always mounts the shell behind an
  `inert` `.gate__shell` (no reveal stage), so the floor is real on frame
  one. Escape still enters immediately; focus hands to `#main-content`.
- [x] **Collaborations is one page** — Question Room, Counterargument
  Archive, `ExchangeNav` and the per-question respond form are deleted.
  `ExchangeHome` shows published responses grouped by target piece, a
  **Request a collaboration** mailto form (`CollaborationRequest`), and a
  link to the private letter. Old sub-paths (`questions`,
  `counterarguments`, `respond/*`) `<Navigate replace>` to the room root.
  Room copy and empty state updated ("Nothing published together yet.").
- [x] **Forms never dead-end** — with no API, `SubmissionForm` keeps its
  fields enabled, says so in one line with the archive address, and
  **Open a letter** hands the composed note to the reader's mail app.
  `CollaborationRequest` is mailto-only (no storage). Correspondence still
  offers both the API path and a mailto fallback.
- [x] **ResponseComposer** replaces `FeedbackPanel`: one line at the foot of
  the Responses block on published pieces expands the shared form; drafts
  show nothing.
- [x] **Chrome and rooms thinned** — `RoomChrome` is brand + subtitle
  (hidden under 780 px) · Index · Motion · Dark/Light, with a rule before
  the preference cluster. `RoomScaffold` drops breadcrumbs; a kicker that
  only restates the title is not printed. Numeric room kickers removed from
  the registry. `RoomScaffold`'s `nav` prop and `FeatureRoom`'s `nav` are
  gone with the exchange strip. Shell footer regains **Write to the
  Author** beside Enter again; colophon is the copyright line only.
- [x] **About rewritten** — no invented biography (the reserved placeholder
  section is removed entirely), h1 is "About the archive", rooms list kept,
  correspondence section with **Write to the Author** mailto. About
  description no longer promises a biographical note.
- [x] **GenealogyTree** — new branching forest drawing
  (`components/features/GenealogyTree.tsx`) for Intellectual Genealogy:
  deterministic layout, cubic branch curves, gold/neutral ink only. Red
  Thread still uses `GraphSvg` (`variant="thread"`). Empty genealogy keeps
  its labelled empty state (no tree with nothing to draw).
- [x] **ThreadOrnament** — empty Red Thread shows one drifting strand (SVG
  `animate` between two cubic arrangements; still under reduced motion).
- [x] **Registry copy** — `TO_SUPPLY` removed: The Study of Self and The
  Discipline of the Body now carry short one-line descriptions; About's
  empty state is "About the archive." Foyer tagline restyled
  (`.foyer__tagline`). Contact address in `site.ts` is
  `barbie12xo@gmail.com`.
- [x] **Curl engine** — `prepareCurl` accepts `CurlOptions` (`outgoing` /
  `incoming` / `incomingPromise`) so any element can be the sheet or the
  floor; `captureShell` takes `CaptureOptions` (`root`, `prepareClone`).
  Page-turn and reading-view Escape checks now ask whether `.entrance`
  exists (focus may sit on `body` after a click on the cover).
- [x] **Docs** — README, frontend README, `docs/CONTENT_MODEL.md`,
  `docs/BUNDLE_REPORT.md` and `docs/TEST_CHECKLIST.md` brought in line with
  the one-page Collaborations and the curl entrance.
- [x] **Verification**: `npx tsc -b`, `npm run lint`, `npm test`
  **224/224**, `npm run build` green (entry 331.60 kB / 105.12 kB gz, CSS
  101.95 kB / 18.06 kB gz, lazy `curl` 27.13 kB / 10.46 kB gz). Headless
  Chromium against `vite preview` **44/44, zero console/page errors**
  (expected 502 probe noise excluded): 23-path route smoke; shell mounted
  inert behind the cover; Enter peels with a canvas; reduced-motion board
  path; Escape enters; chrome identity/nav/actions order and footer
  controls; no breadcrumbs, kicker dropped when equal to title; About has
  no invented bio; Collaborations one page + three redirects; collaboration
  validation and enabled fields; API-down form mailto fallback; empty
  genealogy state + Red Thread ornament; mobile overflow and entrance;
  reserved reading sheet; foyer tagline and 12-room index. With temporary
  fixtures (removed again): GenealogyTree 3 nodes / 2 edges, Red Thread
  draws instead of ornamenting, ResponseComposer expands the form, foyer
  and Articles list the fixtures — **8/8**, zero errors. Catalogue restored
  to eleven empty arrays; titles regenerated.

---

### 2026-12-10 — Post-Stage-8 verification (working tree clean at 3642299)

- [x] `npm run lint` clean, `npm test` **224/224** (12 files; per-file counts
  re-summed: validate 40, gesture 39, rooms 32, exchangeRules 31, index 18,
  preload 13, graph 12, catalogue 12, prefs 8, titles 7, exchange-store 7,
  gates 5), `npm run build` green — entry 331.60 kB / 105.12 kB gz, lazy
  `curl` 27.13 kB / 10.46 kB gz (matches `docs/BUNDLE_REPORT.md` Stage 8).
- [x] Route smoke through `vite preview`: **31 paths 200** (canonical rooms,
  all aliases, Exchange screens + redirects, `/admin/exchange`, reading-view
  deep links, reserved sheet, 404).
- [x] Bundle audit: zero `reading-salon` literals anywhere in `dist/`;
  `api/exchange` only in the lazy `exchangeStatus` / `AdminExchangePage`
  chunks — never the entry. `index.html` carries `theme-color #f6f0e3` and
  `color-scheme: light dark`.
- [x] `docs/TEST_CHECKLIST.md` header corrected **213 → 224** tests (stale
  since Stages 7b/7d added gesture cases); the gesture section already
  describes the 7b/7d behaviour.
- [ ] **Still blocked on author**: real content under `content/entries/`,
  `VITE_OWNER_PASSPHRASE` / `VITE_MEMBER_PASSPHRASE` (or
  `VITE_OWNER_EMAIL` / `VITE_OWNER_PASSWORD`), the Collaborations API
  host decision, and the physical touch/laptop passes in
  `docs/TEST_CHECKLIST.md` §2.

---

### Stage 9 — Entrance star, night sky, owner view, centre-scroll fix (2026-12-10)

- [x] **Entrance: one golden star** — Enter button removed. Static pink
  BARBIE (no per-letter animation), subtitle and gold frames kept, centre
  uncluttered. A single star crosses the wordmark B→E, sparkles at E,
  travels diagonally to the bottom-right page-flip corner, takes one gentle
  jump, then rests and blinks as the only invitation. Star tap (and Escape)
  still trigger the existing WebGL curl; focus stays trapped on the star;
  reduced motion jumps straight to rest. `data-star-phase` on the cover.
- [x] **Red Thread night sky** — `ThreadSky` (lazy): deterministic star
  field from each record id (FNV-1a + golden-angle nudge), decorative dust,
  **one** crimson polyline that draws itself through the constellation and
  then breathes gently. Text thread-list remains the accessible content;
  empty catalogue still uses the drifting strand ornament.
- [x] **Genealogy interactivity** — hover/focus on a node highlights it and
  its connected branches/edges (gold, not crimson); nodes are keyboard
  focusable (`tabIndex`); layout and data unchanged.
- [x] **Centre scroll fix** — `PageTurnStage` no longer sets
  `touch-action: none` / `user-select: none`, captures the pointer, or
  starts warm rasterise on every contact. Centre touch/pen leaves vertical
  scrolling natural; edge/corner (claimed at touchstart) and mouse take over
  immediately; horizontal lock upgrades capture + warm + styles. Release /
  cancel / blur restore the stage styles. Edge claim and warm-on-lock paths
  preserved.
- [x] **Owner email + password** — `VITE_OWNER_EMAIL` +
  `VITE_OWNER_PASSWORD` preferred when both set; passphrase path kept as
  fallback (`gates.test.ts` passphrase cases still green). Fail-closed
  notice lists both options. No public registration, no "Author Access"
  button, no CMS, no new rooms; security latch not rebuilt.
- [x] **Reader / Author view switch** — unlocked owner sees a chrome
  control to flip views in-site; same design either way;
  `html[data-author-view='author']` set while in Author's View; lock
  resets to Reader. `ownerSession` subscribes to `owner.ts` notifications
  so login/lock/view flips re-render chrome. Public readers never see the
  control.
- [x] **Docs** — `.env.example`, frontend README env list,
  `docs/TEST_CHECKLIST.md` (231 tests; entrance star, owner login/view,
  night sky, centre-scroll, Genealogy hover), this file.
- [x] **Verification**: `npm run lint` clean, `npx tsc -b` clean,
  `npm test` **231/231**, `npm run build` green (entry 335.97 kB /
  106.46 kB gz, CSS 105.82 kB / 18.85 kB gz, lazy `ThreadSky` 2.40 kB,
  `curl` 27.13 kB / 10.46 kB gz).

---

### Stage 9b — Directive follow-up: cover focus fix + tests for the star and sky (2026-12-10)

Re-audited the consolidated Stage 9 directive feature by feature against the
code. Everything it named was already built and pushed (`40df7ee`); this pass
fixed the one genuine gap the audit surfaced and added the missing tests for
the new changes (directive §5: test new changes only).

- [x] **Cover focus fix** — the Stage 9 star replaced the `autoFocus` Enter
  button but never took focus itself, so the dialog opened with focus on
  `<body>`: the cover's Escape handler (keyed on the cover element, not the
  document) never saw the first Escape, and the "focus trapped on the star"
  checklist line was untrue until the reader pressed Tab. The star now carries
  `autoFocus` again; Escape works from the first frame. Caught by a failing
  test before the fix.
- [x] **New tests (+11, 231 → 242)** — `EntranceCover.test.ts` (star is the
  only control; focus on open; Escape and tap start the reduced-motion
  board open; reduced motion parks at rest) and `ThreadSky.test.ts`
  (deterministic star field, viewBox bounds, ids attached, one stable
  ordered polyline, empty sky). ThreadSky's pure geometry moved to
  `threadGeometry.ts` — the lint rule (component-only exports) asked for it
  and it keeps the maths testable without rendering; component behaviour
  unchanged.
- [x] **Skipped as already complete** — entrance journey, night sky,
  Genealogy hover/focus, centre-scroll fix, owner login + view switch,
  touch/wheel gesture work (Stages 7b–7d/9), navigation, branding, gates.
- [x] **Verification**: `npm run lint` clean (zero warnings), `npx tsc -b`
  clean, `npm test` **242/242** (14 files), `npm run build` green
  (entry 335.98 kB / 106.47 kB gz).
- [ ] Still with the author: real content, credential values in `.env`,
  Exchange API host decision, physical touch/laptop pass (§2 of the
  checklist).

---

## Remaining Work

- [ ] **Publish real content.** Every array under `src/content/entries/` is
  intentionally empty (11 files); every room shows a labelled empty state.
  Add only original work — `npm run new-entry -- <room> "Title"` scaffolds a
  draft stub in the right file. `npm test` will catch a dangling `related[]`
  ref or a drifted title index.
- [ ] **Owner / member credentials.** Set `VITE_OWNER_EMAIL` +
  `VITE_OWNER_PASSWORD` (preferred owner login) and/or
  `VITE_OWNER_PASSPHRASE` / `VITE_MEMBER_PASSPHRASE` in `frontend/.env` at
  build time. Unset, the gates stay locked (fail closed). These are
  static-site latches inlined into the bundle — not server auth.
- [ ] **Collaborations (The Exchange) has no host.** `render.yaml` and
  `vercel.json` deploy the site statically, so `npm run exchange` only runs
  on a machine that has it. Decide whether to host the API somewhere, or
  leave the site in its honest mailto-fallback state (forms already hand
  the note to the reader's mail app). When you have a real URL, set
  `VITE_EXCHANGE_API_BASE` at build time (see `.env.example`) — do not
  invent an endpoint.
- [x] **Performance**: done — per-room code splitting, neighbour/hover/turn
  preloading, failed-chunk boundary, `docs/BUNDLE_REPORT.md`, and both open
  items closed: `Reveal` is now CSS + IntersectionObserver and framer-motion
  is gone from the bundle (−26% first-room JS; Stage 3 follow-up), and the
  catalogue no longer rides in the entry — `content/titles.ts` is generated
  at build time by `npm run titles` (Stage 6; see the log above).
- [x] **Stage 3 dressing**: done — ambient ornament in all fifteen rooms,
  Marginalia, Cabinet drawers, Books shelf with filters (see the Stage 3 log
  above). Genealogy, Red Thread, Index, Unfinished Archive and Collections
  were already done earlier.
- [x] Optional authoring polish: featured flag, summaries, tags, and
  reading-time overrides per entry — already on `ArchiveItem` and the
  `new-entry` stub; no further code needed until content exists.
- [x] Optional: trim legacy backend entries from the root `.gitignore` —
  done (Python/venv lines removed; only `node_modules/`, `dist/`, `.env`
  remain, plus `.exchange/` in `frontend/.gitignore`).

---

## NEEDS MY INPUT

Nothing below has been invented. Every item is a labelled placeholder waiting
for the author's own words or secrets.

### Credentials & configuration (not in the repo)

- [ ] **`VITE_OWNER_EMAIL` + `VITE_OWNER_PASSWORD`** — preferred owner login
  for `/unfinished` (set both in `frontend/.env` at build time). Unset, the
  gate falls back to the passphrase, or stays locked if that is also unset.
- [ ] **`VITE_OWNER_PASSPHRASE`** — optional fallback gate phrase for
  `/unfinished` when email/password are not set.
- [ ] **`VITE_MEMBER_PASSPHRASE`** — for `/members-library`.
- [ ] **`VITE_EXCHANGE_API_BASE`** — only when the Collaborations API is
  hosted somewhere real; default is same-origin `/api/exchange`. Do not
  invent a URL.
- [ ] **`EXCHANGE_ADMIN_PASSWORD`** — for the API process only when you run
  `npm run exchange` in production. Never put it in the frontend.
- [ ] Which environment owns the moderation password (see Open decisions).

### Room descriptions (`src/content/rooms.ts`)

- [x] The Study of Self — short line in place (`Essays and notes on the study
  of the self.`); polish welcome, nothing waits on it
- [x] The Discipline of the Body — short line in place (`Essays and notes on
  the discipline of the body.`); same

(All other rooms ship their own copy. Long PLACEHOLDER empty-state
paragraphs were replaced with short labelled lines in Stage 7 —
`No essays yet.`, `No collections yet.`, etc. — so the old
`TODO: author to supply` empty-message list is closed. Stage 8 removed
`TO_SUPPLY` entirely.)

### Reserved, un-invented

- [x] About — the biographical section was removed in Stage 8 (no invented
  bio, no empty promise); correspondence remains
- [ ] The Foyer — featured selection and recent list need real entries to exist

### Open decisions

- [ ] Which rooms the author actually wants to write in. The three protected
  list rooms (`study-of-self`, `discipline-of-the-body`, `private-study` →
  Members' Library) are wired but empty.
- [x] Question Room screens are gone (Stage 8); `content/entries/questions.ts`
  stays as a catalogue only if questions are ever filed under Collaborations
- [ ] Where the Collaborations API should run in production (see Remaining Work).
  With no host, every form already falls back to a letter in the reader's mail
  app — the site is usable either way.
- [ ] Whether the moderation password will be set per environment or shared.
- [x] Owner credentials are no longer in source. Set
  `VITE_OWNER_EMAIL` + `VITE_OWNER_PASSWORD` (preferred) and/or
  `VITE_OWNER_PASSPHRASE` / `VITE_MEMBER_PASSPHRASE` in `frontend/.env`
  at build time (template: `frontend/.env.example`). Unset, the gates fail
  closed and say so. **Author must choose the real values** — none are
  invented here. On a static site the value still ships in the JS bundle
  (latch, not server security).

---

## Constraints In Effect

- Exclusively original work; no invented articles, biographies, testimonials, or placeholder intellectual content.
- Clearly identified empty states where content has not been added.
- No paid services, databases, authentication, or complex backend infrastructure.
- Preserve reusable code and assets; do not rebuild working components unnecessarily.
- Respect reduced motion and provide an animation-failure escape hatch.

---

## Decision Log

| Date | Decision | Status |
| --- | --- | --- |
| 2026-11-25 | Audit performed read-only | Done |
| 2026-11-25 | Masthead: BARBIE | Approved |
| 2026-11-25 | Static V1 with structured Markdown content | Approved |
| 2026-11-25 | Five-section navigation + About in footer | Approved |
| 2026-11-25 | Book entrance + page-turn transitions | Approved |
| 2026-11-26 | Backend, auth, and salon surfaces removed; static-only deploy | Done |
| 2026-11-26 | Render blueprint switched to static site with SPA rewrite | Done |
| 2026-11-27 | Eight-room registry; legacy slugs stay canonical with room-name aliases | Approved |
| 2026-11-29 | Five-section header navigation superseded by the room chrome + index | Superseded |
| 2026-11-29 | Stage 1 complete: room router, page-turn engine, reading overlay, shell chrome | Done |
| 2026-11-29 | Entrance replay ("Enter again") and focus handoff to the page-turn region | Done |
| 2026-12-01 | vitest + jsdom as dev-only test runner (audit Q4); CI runs `npm test` | Done |
| 2026-12-01 | Fifteen-room registry; the seven protected names exact; old routes become aliases | Approved |
| 2026-12-01 | One `ArchiveItem` schema for every catalogue; `Concept` for relationships | Approved |
| 2026-12-01 | Dangling `related[]` / `connections` refs are validation **errors** | Approved |
| 2026-12-01 | Drafts readable only at `/unfinished/<slug>` | Approved |
| 2026-12-01 | The Exchange: local file-backed API (`npm run exchange`), zero dependencies | Approved |
| 2026-12-01 | Exchange forms are disabled and say so when storage is not connected | Superseded (Stage 8: fields stay enabled and fall back to mailto) |
| 2026-12-01 | Two-step moderation (approve, then publish) with consent required to publish | Approved |
| 2026-12-01 | Correspondence is never published, by the server and by the public projection | Approved |
| 2026-12-01 | Protected-room and About copy left as labelled placeholders for the author | Approved |
| 2026-12-02 | framer-motion removed; `Reveal` is CSS + IntersectionObserver (audit Q6/R4, decided with numbers) | Done |
| 2026-12-03 | Page-turn is a full-screen WebGL curl (lazy chunk); sound removed entirely | Done |
| 2026-12-04 | Curl shading uses continuous grounded/vLanded terms; no polygonOffset (floor has no depth writes) | Done |
| 2026-12-06 | Light editorial palette: antique-ivory ground, burgundy and gold structure, saturated pink for display | Approved |
| 2026-12-06 | Entrance is one ivory screen — pink BARBIE wordmark, gold hairlines, a single Enter control | Approved |
| 2026-12-06 | Rooms renamed Articles / Collaborations / Members' Library; superseded paths stay as aliases | Approved |
| 2026-12-06 | Members' Library gated by a tab-scoped passphrase latch, as the Unfinished Archive already is | Approved |
| 2026-12-06 | Per-piece feedback is an inline response form on published pieces, with a mailto fallback | Approved |
| 2026-12-06 | Title index generated at build time (`npm run titles` + Vite plugin + drift test); catalogue bodies stay out of the entry | Done |
| 2026-12-06 | `npm run new-entry` scaffolds draft stubs with a TODO marker — never invents words | Done |
| 2026-12-06 | Gate passphrases only via `VITE_OWNER_PASSPHRASE` / `VITE_MEMBER_PASSPHRASE` at build; fail closed when unset; no defaults in source | Done |
| 2026-12-06 | Collaborations API host stays `VITE_EXCHANGE_API_BASE` (default `/api/exchange`); no invented endpoint | Approved |
| 2026-12-07 | Page turn is finger-driven: grab-point span, warm outgoing capture, gate paints/rollback rules, spring-back restores origin without a re-curl | Done |
| 2026-12-07 | Entrance opens as one book board from the left spine over the live foyer; subtitle *The Mysteries of a Philosopher* | Approved |
| 2026-12-07 | Light/dark theme via `html[data-theme]` + `barbie:theme`, OS preference until you choose, chrome toggle, pre-paint bootstrap | Approved |
| 2026-12-07 | Public book is twelve rooms in the brief's order; Books → Book Collections; Collections `navHidden`; Foyer excluded from `publicRooms()` | Approved |
| 2026-12-07 | Chrome shows brand only; room ledes and TOC meta lines removed; document titles stand alone without `— BARBIE` | Approved |
| 2026-12-07 | Stage 7c: near-zero edge/corner slop (2/1 px), gate attaches at mount with floor capture in background, non-passive touchstart claims edge contacts only, tablet capture cap 1.25 | Done |
| 2026-12-07 | Stage 7d: viewport-scaled grab bands, rAF-coalesced sheet paint, trackpad wheel swipe (96px / 1.5× dominance), grab-cursor edge hover, large-screen capture cap 1.25 | Done |
| 2026-12-09 | Entrance peels with the same WebGL page curl as room turns; book board is the reduced-motion / no-WebGL fallback | Approved |
| 2026-12-09 | Collaborations is one page (published list + mailto request + private letter); Question Room / Counterargument / respond screens redirect to the room | Approved |
| 2026-12-09 | With no API, forms stay enabled and hand the note to the reader's mail app instead of a disabled button | Approved |
| 2026-12-09 | Chrome is brand + subtitle · Index · Motion · Theme; room breadcrumbs and redundant kickers removed | Approved |
| 2026-12-09 | About has no biographical placeholder section; correspondence is the only contact block | Approved |
| 2026-12-09 | Genealogy draws a branching lineage tree; empty Red Thread carries one drifting strand ornament | Approved |
| 2026-12-10 | Entrance invitation is one golden star journey (no Enter button); star tap curls into the book | Approved |
| 2026-12-10 | Red Thread draws a star-filled night sky with one animated crimson thread; text list stays the content | Approved |
| 2026-12-10 | Owner signs in with email + password (`VITE_OWNER_EMAIL` / `VITE_OWNER_PASSWORD`); passphrase remains fallback | Approved |
| 2026-12-10 | Unlocked owner switches Reader/Author view in chrome; same design; no public registration, no CMS | Approved |
| 2026-12-10 | Centre touch no longer claims `touch-action` / rasterise until horizontal lock; edge claim preserved | Done |
