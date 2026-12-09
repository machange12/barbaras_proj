# Bundle report

Before/after for the per-room code split. Everything here comes from
`npm run build` in `frontend/` (Vite prints raw and gzip sizes for each chunk),
cross-checked against a headless-Chromium pass that records which files a real
session actually fetches.

Sizes are Vite's own: `kB` = 1000 bytes, gzip per file.

---

## Before — one bundle

Stage 2 shipped the whole application as a single JS chunk.

| Asset | Raw | Gzip |
| --- | ---: | ---: |
| `index-*.js` (everything) | 670.26 kB | 206.98 kB |
| `index-*.css` (everything) | 98.25 kB | 18.03 kB |
| **First paint** | **768.51 kB** | **225.01 kB** |

Every room, the reading view with its Markdown pipeline, framer-motion, the
moderation console and the relationship graph were in that one file. Nothing
else was ever fetched.

## After — per-room chunks

30 assets: 29 JS chunks + 1 CSS file.

| Asset | Raw | Gzip |
| --- | ---: | ---: |
| `index-*.js` — entry: shell, entrance, page-turn engine, registry, chrome, catalogue | 328.10 kB | 103.20 kB |
| `index-*.css` | 99.57 kB | 18.25 kB |
| **First paint** | **427.67 kB** | **121.45 kB** |
| `Reveal-*.js` — framer-motion (first room frame) | 121.22 kB | 39.32 kB |
| `ReadingView-*.js` — reading sheet + `react-markdown` + `remark-gfm` + graph data | 171.73 kB | 51.68 kB |
| `SubmissionForm-*.js`, `AdminExchangePage-*.js` — The Exchange tools | 13.33 kB | 4.57 kB |
| Remaining 25 room/screen/graph chunks | 66.30 kB | 25.40 kB |
| **Foyer fully rendered (first paint + its own chunks)** | **562.45 kB** | **166.30 kB** |

| Measure | Before | After | Change |
| --- | ---: | ---: | ---: |
| First paint (JS + CSS) | 768.51 kB / 225.01 kB gz | 427.67 kB / 121.45 kB gz | **−26.8% / −26.1%** |
| Entry JS alone | 670.26 kB / 206.98 kB gz | 328.10 kB / 103.20 kB gz | **−51.0% / −50.1%** |
| Whole site, JS only | 670.26 kB / 206.98 kB gz | 681.99 kB / 217.04 kB gz | +11.73 kB / +10.06 kB |

The site as a whole costs about 11 kB more raw and 10 kB more gzip: splitting
small modules into their own files compresses less well individually. That is
the price of never paying for a room the reader does not open.

## What moved out of the entry

| Chunk | Contents | Loaded when |
| --- | --- | --- |
| `RoomPage` | catalogue rooms (Essays, Notes, Books, Collections, Creative Writing, the three protected list rooms) | first room opened |
| `FoyerPage`, `AboutPage`, `ConceptIndexPage`, `GenealogyPage`, `RedThreadPage`, `UnfinishedArchivePage` | one chunk per room | that room is opened |
| `ExchangeRoute` + `ExchangeHome` + `CorrespondencePage` | the Collaborations frame, its single page (published work + request form), and the private letter | Collaborations is opened |
| `ReadingView` | reading sheet, Markdown pipeline, relationship data for the connections block | a piece is opened (deep link counts) |
| `Reveal` | framer-motion (since replaced — see the update below) | any room frame (all of them use it) |
| `GraphSvg` | the SVG drawing | only when a graph actually has something to draw |
| `AdminExchangePage` | moderation console | `/admin/exchange` |

The entry keeps what the shell needs at every moment: `react`, `react-dom`,
`react-router`, the room registry, the entrance, the page-turn engine, the
chrome, and the **title index** (the title/description hook resolves piece
titles synchronously, so some catalogue data has to stay — see the title-index
update below for how the bodies got out anyway).

## Preloading (why the split does not feel like waiting)

Code splitting only helps if the next page is already there. `src/app/preload.ts`
warms chunks from three places, all silent and best-effort:

1. **On arrival** — the two neighbouring rooms are fetched 300 ms after any
   room settles, so the common page turn never waits.
2. **On intent** — one capture-phase `pointerover` / `focusin` listener in the
   shell warms whatever room a hovered or focused link points at.
3. **On commitment** — a page turn (peel, keyboard, drag) warms its target
   before navigating.

If a chunk still has not arrived, the under-layer shows a blank "Setting the
page…" sheet and the turn continues over it. If a chunk fails outright, a
`ChunkBoundary` reports *"This page did not load."* with a reload — React caches
failed chunks and will not retry them, and the shell around the failure stays
up instead of the page going blank.

## Update — framer-motion removed (2026-12-02)

Audit Q6/R4 said to keep framer-motion until there were numbers, then decide.
`Reveal` was the last thing using it, so it is now a plain `<div>` with a CSS
transition (`opacity` / `translateY`, 0.6 s ease-out) toggled by one
IntersectionObserver; `framer-motion` is gone from `package.json` and the lock
file. The only remaining imports live in `frontend/legacy/`, which is outside
`tsconfig`'s `include` and never bundled.

| Measure | Before | After | Change |
| --- | ---: | ---: | ---: |
| `Reveal-*.js` chunk | 121.22 kB / 39.32 kB gz | **0.67 kB / 0.42 kB gz** | **−99.4% / −98.9%** |
| First-room JS (entry + Reveal) | 450.18 kB / 142.72 kB gz | **332.93 kB / 104.67 kB gz** | **−26.0% / −26.7%** |
| Whole site, JS only | 681.99 kB / 217.04 kB gz | **572.35 kB / 184.10 kB gz** | −109.64 kB / −32.94 kB gz |
| First paint (entry JS + CSS) | 427.67 kB / 121.45 kB gz | 445.58 kB / 124.89 kB gz | +17.91 kB / +3.44 kB gz |

Notes on that table:

- The before column for the split-time rows is the Stage 2 follow-up build; the
  first-room JS before/after compares the Stage 3 log's entry (328.96 kB /
  103.40 kB gz) plus the framer-motion chunk against today's build.
- First paint *grew* because Stage 3 added `ambient.css` and `catalogue.css`
  (+13.75 kB raw CSS) — unrelated to this change. Entry JS is 332.26 kB /
  104.25 kB gz today; its sourcemap was audited and holds 59 expected modules
  (react, react-router, chrome, entrance, page-turn, catalogue) with no
  animation library, markdown or Exchange code.
- The current build has 31 JS chunks totalling 572.35 kB / 184.10 kB gz plus
  one 113.32 kB / 20.64 kB gz stylesheet.

Verified in headless Chromium against `vite preview` (17/17, zero console or
page errors): in-view reveals fade in, below-fold reveals wait for scroll,
OS-level reduced motion renders no `.reveal` wrappers at all, the in-app
`html[data-motion='reduced']` CSS rule forces a hidden reveal visible then
restores it, `RoomScaffold` rooms reveal their content, the entrance and its
skip path are unaffected, the `Reveal` chunk is 0.68 kB, and no framer-motion
asset is ever requested.

## Update — WebGL page curl (2026-12-03)

The CSS 3D page-turn engine was replaced by a full-screen WebGL curl. The
sheet geometry and lighting live in a lazy `curl-*.js` chunk (html-to-image +
GLSL); sound was removed entirely (`sound.ts` and its tests are gone).

| Measure | Before | After | Change |
| --- | ---: | ---: | ---: |
| Entry JS | 324.47 kB / 101.97 kB gz | 324.47 kB / 101.98 kB gz | ~0 (engine left the entry) |
| `curl-*.js` (first turn only) | — | **22.68 kB / 8.69 kB gz** | new lazy chunk |
| Whole site, JS only | 572.35 kB / 184.10 kB gz | **587.37 kB / 189.06 kB gz** | +15.02 / +4.96 kB |
| First paint (entry JS + CSS) | 445.58 kB / 124.89 kB gz | 435.43 kB / 122.00 kB gz | −10.15 / −2.89 kB |
| Stylesheet | 113.32 kB / 20.64 kB gz | 110.95 kB / 20.02 kB gz | −2.37 kB (peel CSS gone) |

Notes:

- First paint *shrank*: the peel/slice/cast CSS was deleted and the old
  page-turn module left the entry; the curl module only loads on the first
  room-to-room turn (`import('./curl')` in `PageTurnStage`).
- Whole-site JS grew by ~15 kB raw for `html-to-image` + the renderer — paid
  only if the reader actually turns a page.
- 32 JS chunks + 1 CSS file in the current build.

Verified in headless Chromium against `vite preview`: **24/24 curl audit
checks pass, zero console/page errors** — canvas mounts with
`body[data-turning=1]`, title/chrome follow the stage, canvas unmounts and
the flag clears, ArrowRight and browser-back turn, reduced motion takes the
crossfade with no canvas, mobile has no overflow, and the sound control is
gone. A production capture of `.shell` through the app's own `prepareCurl`
rasterises fully styled (the detached-clone / `getComputedStyle` pitfall is
fixed by mounting the clone off-screen for the capture).

## Update — build-time title index (2026-12-06)

The catalogue no longer rides in the entry. `content/allEntries.ts` gathers
the files under `content/entries/`, and `npm run titles`
(`scripts/generate-titles.ts`, also run at the start of `npm run build` and by
a Vite plugin on every dev-server start and catalogue edit) writes
`content/titles.ts` — id, room, slug, title, status, date, standfirst, nothing
else. The shell's title/announcement hook reads that file; every body is
imported only by the lazy rooms, so the catalogue becomes a shared async
chunk (`content-*.js`) the moment a piece exists.

| Measure | Catalogue in entry | Title index | Change |
| --- | ---: | ---: | ---: |
| Entry JS (empty archive) | 315.10 kB / 99.98 kB gz | **322.08 kB / 102.18 kB gz** | +6.98 kB raw |
| `react-*.js` shared chunk | 8.16 kB | — (react sits in the entry) | −8.16 kB |
| **First paint, JS** | **323.26 kB** | **322.08 kB** | **−1.18 kB, one request fewer** |
| Whole site, JS only | 570.3 kB | 570.4 kB | ~0 |
| Entry with a 1.8 kB probe body | +1.8 kB | **+0.12 kB** (the title record) | body lands in `content-*.js` |

Notes:

- The entry's sourcemap holds 44 modules; the only content modules in it are
  `rooms.ts`, `site.ts` and `titles.ts`. `content/index.ts`, `allEntries.ts`
  and every file under `entries/` are gone from it.
- React moving into the entry (it used to be its own8.16 kB chunk) is what
  makes the raw entry number look larger; first paint is smaller and has one
  fewer request, and the whole site is unchanged.
- Freshness is enforced three ways: `npm run titles`, the Vite plugin, and
  `src/content/titles.test.ts` (which fails if the committed file differs
  from what the source renders, or if any record and any catalogue item
  disagree).

## Update — finger-driven turn, board entrance, dark mode (2026-12-07)

Stage 7 keeps the curl lazy and the entry roughly flat: the warm-capture slot
(`warmSlot.ts`) is deliberately free of `html-to-image` so pointerdown can
kick a background rasterise without pulling the curl chunk into the main
bundle. The gesture maths and theme preference live in the entry (they are
needed before any turn or first paint).

| Measure | Stage 6 | Stage 7 | Change |
| --- | ---: | ---: | ---: |
| Entry JS (empty archive) | 322.08 kB / 102.18 kB gz | **328.10 kB / 104.02 kB gz** | +6.02 kB / +1.84 kB gz |
| `curl-*.js` (lazy) | 22.68 kB / 8.69 kB gz | **26.82 kB / 10.31 kB gz** | +4.14 kB / +1.62 kB gz |
| CSS | 99.97 kB / 17.66 kB gz | **100.19 kB / 17.67 kB gz** | +0.22 kB |

Notes:

- Entry growth is the gesture module, dark-mode tokens/overrides, theme pref
  and the book-board entrance markup — all first-paint or first-gesture code.
- The warm slot itself is a few hundred bytes; the expensive capture stays in
  the lazy curl chunk behind `import('./curl')`.
- Whole-site totals and the open CSS item below are unchanged in character:
  CSS remains one file (~100 kB raw / ~18 kB gz).

## Update — curl entrance, one-page Collaborations (2026-12-09)

Stage 8 reuses the lazy curl for the entrance (`CurlOptions` lets any
element be the sheet or the floor) and deletes the three extra Exchange
screens. The request form is mailto-only, so `CollaborationRequest` rides
in the `ExchangeHome` chunk rather than pulling `SubmissionForm` earlier
than a letter needs it; `SubmissionForm` itself is unchanged in size.

| Measure | Stage 7 | Stage 8 | Change |
| --- | ---: | ---: | ---: |
| Entry JS (empty archive) | 328.10 kB / 104.02 kB gz | **331.60 kB / 105.12 kB gz** | +3.50 kB / +1.10 kB gz |
| `curl-*.js` (lazy) | 26.82 kB / 10.31 kB gz | **27.13 kB / 10.46 kB gz** | +0.31 kB / +0.15 kB gz |
| CSS | 100.19 kB / 17.67 kB gz | **101.95 kB / 18.06 kB gz** | +1.76 kB / +0.39 kB gz |
| `ExchangeHome-*.js` | — | **5.11 kB / 1.86 kB gz** | single Collaborations page |

Notes:

- Entry growth is the entrance-curl wiring (prepare options, cover freeze,
  always-mounted `.gate__shell`) and the chrome subtitle — first-paint code.
- The curl chunk grows slightly for `CaptureOptions` / `CurlOptions`.
- CSS gains genealogy-tree inks, the thread ornament and chrome identity
  rules; exchange screen styles for the Question Room / rules list left with
  the deleted pages.
- Whole-site JS is slightly smaller (three screen chunks gone).

## Open items

- CSS is still one file (101.95 kB / 18.06 kB gz today; 99.57 kB at the
  split). Per-room CSS would only matter if the archive's styles keep
  growing; today the split is not worth the request.

## Reproducing

```bash
cd frontend
npm run build          # prints every chunk with raw + gzip size
npm run lint && npm test
npm run preview        # then open http://127.0.0.1:4173
```

Behavioural checks (entry payload, hover prefetch, lazy graph, pending sheet,
failed-chunk boundary, turns, aliases, 404, reading views, mobile overflow)
were run against `npm run preview` in headless Chromium: **52/52 pass, zero
console or page errors.**
