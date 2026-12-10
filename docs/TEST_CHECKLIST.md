# Test Checklist

Two layers keep the archive honest: an automated Vitest suite for pure logic,
and a short manual pass for everything that needs a real browser. Stage 1's
headless-Chromium audits (recorded in `progress.md`) are the third layer —
they are run on demand when entrance, page-curl or reading behaviour changes.

---

## 1. Automated suite (`npm test`)

Dev-only dependencies: `vitest` + `jsdom`. Config: `frontend/vitest.config.ts`
(separate from `vite.config.ts`, so the production build never loads the
runner). CI runs `npm test` between lint and build.

**242 tests across 14 files.**

### `src/content/validate.test.ts` — content model validation

- [x] Well-formed item / concept → zero issues
- [x] Shipped archive → zero errors
- [x] Missing id / duplicate id → error
- [x] Missing slug / malformed slug (`Not-Kebab`, `double--hyphen`, `under_score`,
  `trailing-`) → error
- [x] Missing title → error
- [x] Unknown room / unknown type / bad status → error
- [x] Type that does not belong in the room → error
- [x] Every reserved Exchange sub-path rejected as a question slug
- [x] Unparseable `date` and `updated` → error
- [x] Duplicate slug **within one room** → error, ref `room/slug`
- [x] Same slug reused across rooms → warning
- [x] Non-array `categories` / `tags` → error
- [x] **Dangling `related` ref → error**; unknown ref kind → error
- [x] Self-referencing ref → warning; repeated ref → warning
- [x] More than one `featured` → warning on `archive`
- [x] Empty body / empty concept description → warning
- [x] Several issues collected for one item, all sharing the ref
- [x] `buildKnownIds` includes items and concepts
- [x] `formatIssues` line format; empty input → `''`
- [x] `reportContentIssues` warns on console when dirty, silent when clean
- [x] Marginalia: non-array → error; note missing `anchor` / `note` → error;
  anchor absent from `body` → error; anchor in several blocks → warning;
  same anchor twice in one item → warning

### `src/content/index.test.ts` — selectors

- [x] `getItemsByRoom` sorts date-descending, never mutates the source, returns
  a fresh array each call
- [x] Drafts excluded from ordinary rooms; shown in the Unfinished Archive from
  any room
- [x] `isPublished` / `isUnfinished` (draft, or filed in `unfinished`)
- [x] `getUnfinishedItems` = drafts + pinned work, newest first
- [x] `getRecentEntries` honours the limit, published only; empty → `[]`
- [x] `getFeaturedEntry` prefers the flag, never flags a draft, falls back to
  most recent, empty → `undefined`
- [x] `getAdjacentEntries`: previous = older, next = newer; boundaries leave one
  side `undefined`; unknown slug → `{}`
- [x] `getQuestions` keeps published questions only, newest first

### `src/content/rooms.test.ts` — room registry, router and history logic

- [x] Fifteen rooms, unique ids, contiguous indexes 0–14; Foyer at 0, Books at
  6, Collections at 7, Unfinished Archive at 14
- [x] The seven protected room names appear exactly
- [x] **Public book order** (`publicRooms()`): the twelve rooms in the brief's
  order; Collections is `navHidden` and the Books room is titled
  "Book Collections"
- [x] Every room has a canonical path, a description and slash-prefixed aliases
- [x] Every room has a known `ornament`; the motifs are spread across the book
  (not one default); Books renders `shelf`, Collections renders `cabinet`
- [x] Every alias resolves to its room (incl. `/book-collections`); **no alias
  collides with a canonical path**
- [x] `normalizePath`: aliases → canonical, trailing slashes, root, unknown
  paths untouched
- [x] `isRoomPath`: room level vs reading view (structural; unknown rooms are
  rejected by `roomKeyForPath`)
- [x] `roomKeyForPath`: root → foyer, room paths (incl. via alias), reading
  views inside content rooms, Exchange screens; `null` for unknown paths and
  reading views outside content rooms
- [x] `parseReadingPath` splits room/slug; `null` for wrong depth, room paths,
  non-content rooms
- [x] `pathForSlug` / `roomHoldsEntries`
- [x] `aliasRoutePairs` lists every superseded path with its destination
- [x] `adjacentRoomPath` walks the public book order (skipping the nav-hidden
  room); `null` past the ends
- [x] `roomDistance` / `flipsFor` (cap of 3 leaves; Foyer↔About = 13)
- [x] `readHistoryIndex` reads `state.idx`, `null` for missing/non-number
- [x] `directionFor`: forward/equal/null → `+1`, smaller index → `-1`
- [x] `documentTitleFor`: foyer → `BARBIE — The Mysteries of a Philosopher`,
  every other room and miss → the bare title (no `— BARBIE` suffix)

### `src/app/preload.test.ts` — neighbour chunk warming

- [x] Warms the room's neighbours from a canonical path, an alias, and the
  root (Foyer)
- [x] A reading-view deep link resolves its room and warms that room's
  neighbours (not the single-segment slug)
- [x] Exchange screens warm their screen/pattern routes
- [x] Unknown paths warm nothing; a failed prefetch is retried after a delay
  rather than every navigation

### `src/components/pageturn/gesture.test.ts` — finger-driven turn maths

- [x] `gestureSpan` scales with the viewport inside practical bounds;
  `spanForGrab` shrinks from a grab point so a sweep to the opposite edge
  finishes the turn, with a 110 px floor; edge/corner zones cap the sweep
  shorter than the centre
- [x] `grabZoneFor` labels corners/edges/centre (wider band for touch;
  band scales with viewport width on large screens);
  `slopForZone` locks sooner on edges (2 px) and corners (1 px) than centre
  (4 px)
- [x] `classifyMove`: hold inside the slop box, lock on horizontal-dominant
  travel, abandon on vertical-dominant (and on a dead-straight diagonal);
  zone slop locks a shorter nudge (edge/corner lock on the first pixel past
  the threshold)
- [x] `classifyWheel`: horizontal-dominant wheel → turn direction; vertical
  or negligible horizontal → null (ordinary scroll); dominance ratio 1.5×
- [x] `directionForDelta` (left = forward), `progressFor` (linear, clamped at
  both ends, safe on a degenerate span)
- [x] `velocityOf` / `pushSample`: windowed, sample-capped, zero with <2 samples
- [x] `shouldCommit`: progress threshold, flick shortcut, no reverse flick and
  no near-zero hold
- [x] `commitDuration` / `returnDuration` (far commit takes longer; spring-back
  scales with distance, clamped 120–300 ms; commit ≤ 520 ms)
- [x] `createTurnGate`: first release wins, release-before-wait resolves,
  buffered progress painted on attach, rollback does not chase the finger and
  stops painting

### `src/content/graph.test.ts` — relationship data

- [x] `buildGraph` indexes every item and concept
- [x] One undirected edge per relationship, no duplicates, correct edge ids
- [x] Self-referencing `related` never draws a loop
- [x] A dangling ref is skipped rather than throwing
- [x] `neighbors` / `edgesFor` find both directions; isolated node → `[]`
- [x] `conceptGroups` groups per concept, sorted by name
- [x] `linkedItems` keeps only the item end
- [x] `knownIds` lists every id
- [x] `pathForNode`: item → reading view, concept → `#concept-<slug>` anchor,
  `null` when a node has nowhere to go; `anchorForConcept`

### `src/content/catalogue.test.ts` — shelf filters

- [x] `authorsOf` lists distinct authors, de-duplicated, alphabetically
- [x] `matchesBookQuery`: case-insensitive hit on title, author, year, tags,
  summary and body; no match → false; blank query matches everything
- [x] `filterBooks` sorts by recency, title, year and author (author, then
  title); every sort leaves the source array unmutated
- [x] Author chip + query combine; `isFiltered` distinguishes the default
  state from any narrowing

### `src/content/titles.test.ts` — build-time title index

- [x] `renderTitleIndex()` is byte-identical to the committed
  `content/titles.ts` (and the file carries the generated banner) — run
  `npm run titles` when it fails
- [x] One record per catalogue item, and every record resolves back to a real
  item: ids, titles, status, dates and standfirsts all match, in both
  directions
- [x] Lookup is keyed by room + slug and by id; unknown slug/id → `undefined`
- [x] Records are sorted by id so regeneration is byte-stable

### `src/lib/exchangeRules.test.ts` — The Exchange rules

- [x] Valid public response → no issues; correspondence needs no target
- [x] Unknown kind, honeypot, too-fast submit, empty body, missing consent,
  missing target, missing passage, bad email, over-long body → the right field
- [x] No `startedAt` recorded → timing check skipped
- [x] `sanitise` strips markup and control characters, normalises line endings,
  collapses blank runs, clamps, returns `''` for non-strings
- [x] Honeypot: any content triggers, whitespace does not
- [x] `rateLimitAllows` honours the ceiling and forgets stale attempts
- [x] `isPubliclyVisible` / `toPublicSubmission`: never correspondence, never
  without consent, never unpublished; identity only with `nameConsent`; email
  never in the projection
- [x] `allowedActions` / `canModerate` for all four statuses
- [x] `applyModeration` walks pending → approved → published → approved, and
  rejected → approved, without mutating its input

### `scripts/exchange-store.test.ts` — file-backed storage

- [x] Starts empty when there is no file
- [x] Writes the current schema envelope and reads it back
- [x] Migrates a pre-versioning bare-array file on the next write
- [x] Refuses a store written by a newer version
- [x] Refuses to treat a corrupt file as empty
- [x] Publishes only published, consented, non-correspondence records
- [x] `replace()` rejects unknown ids

### `src/lib/prefs.test.ts` — safe storage and preference persistence

- [x] `getStorage` resolves `localStorage`, `null` when blocked or missing
- [x] Blocked storage → in-memory shim still round-trips reads/writes
- [x] Writes still round-trip through the memory shim when storage is blocked
- [x] Text size clamped to `[0.8, 2]` on the way to storage
- [x] Theme defaults to `system`; `setThemePref` persists under `barbie:theme`
- [x] Unknown stored theme value → `system`
- [x] `effectiveTheme`: system follows the OS flag; explicit light/dark win
- [x] `toggleTheme` flips light↔dark under a stubbed `matchMedia` and stops
  following the OS

### `src/lib/gates.test.ts` — owner/member latches (env-only, fail closed)

- [x] Owner gate: unset/empty `VITE_OWNER_PASSPHRASE` → not configured,
  every guess refused, tab stays locked
- [x] Owner gate: configured phrase unlocks this tab only; wrong phrase
  refused; `lockOwner` re-locks
- [x] Owner login: unset/empty `VITE_OWNER_EMAIL` / `VITE_OWNER_PASSWORD` →
  not configured; login refused
- [x] Owner login: both email and password must match (email trimmed);
  wrong either way → false, nothing stored
- [x] Owner view: locked stays Reader even if a view is set; unlocked may
  switch Reader/Author; `lockOwner` resets to Reader; subscribers notified
  on unlock, lock, and view flips (same-view set is a no-op)
- [x] Members gate: same fail-closed and exact-match behaviour for
  `VITE_MEMBER_PASSPHRASE`
- [x] No passphrase or login literal is asserted as a production default

### `src/components/entrance/EntranceCover.test.ts` — the star cover

- [x] The star is the only control — no Enter button, no stray "Enter" text
- [x] Focus lands on the star the moment the dialog opens (Escape works
  before the first Tab; the keydown handler lives on the cover)
- [x] Escape and a tap both start the page-flip (`data-stage="opening"`)
  under reduced motion, without WebGL
- [x] Reduced motion parks the star at rest (`data-star-phase="rest"`,
  `data-motion="reduced"`)

### `src/components/features/ThreadSky.test.ts` — night-sky geometry

- [x] One star per graph node, every position inside the viewBox padding
- [x] Positions are deterministic — the same graph yields the same sky
- [x] Star ids stay attached to their stars
- [x] Empty sky → empty path; otherwise one `M`… polyline through every
  star in stable id order (a single thread, no second subpath)
- [x] Repeated calls produce byte-identical path data

---

## 2. Manual browser pass (run on `npm run preview` after visual changes)

Checked at 1280×800 and 390×844, plus `prefers-reduced-motion: reduce`.

### Entrance

- [ ] Cover appears once per session: ivory board, pink BARBIE, italic
  subtitle *The Mysteries of a Philosopher*, gold frames/corners/spine, and
  **one golden star** as the only invitation — it crosses the wordmark
  B→E, sparkles at E, travels diagonally to the bottom-right page-flip
  corner, takes one gentle jump, then rests and blinks; no Enter button
- [ ] Tapping the resting star (or **Escape**) peels the cover away with the
  WebGL page curl over the already-mounted foyer (canvas carries an
  identical picture; the live cover steps aside)
- [ ] Reduced motion / no WebGL falls back to the book board (280 ms / 520 ms
  fast open) instead of the sheet
- [ ] Focus lands on the star the moment the cover opens (so Escape works
  before the first Tab), is trapped there while open, and is handed to
  `#main-content` after
- [ ] Footer **Enter again** replays in place and re-sets `barbie:entered`
- [ ] A failed capture never traps the reader (board path runs; shell stays
  `inert` only until Enter)

### Shell and navigation

- [ ] Room chrome shows brand + italic subtitle (subtitle hidden under
  780 px); Index in the nav cluster; Motion then Dark/Light in the actions
  cluster; index overlay opens with `aria-modal`, marks
  `aria-current`, closes on Escape and on navigation, lists the twelve public
  rooms (no Foyer, no Collections)
- [ ] Footer: **Enter again**, **Write to the Author** (mailto), copyright line
- [ ] Dark mode: chrome toggle writes `html[data-theme='dark']` and
  `barbie:theme`, survives reload, `theme-color` follows; OS preference
  applies until you choose
- [ ] Page curl is finger-driven: drag locks on horizontal intent, the sheet
  tracks the pointer, release past the threshold (or a flick) commits, short
  release springs back to the origin room without a second curl; prev/next
  arrows, Arrow/PageUp/PageDown and browser back/forward still turn
  automatically; canvas mounts for the turn and is removed afterwards
- [ ] **Touch / tablet pass**: edge and corner grabs lock on the first pixel
  of horizontal travel (near-zero slop); the sheet starts peeling the moment
  it mounts — the floor capture runs in the background and never blocks
  tracking; a touch that starts on an edge/corner cannot begin a vertical
  room scroll (non-passive `touchstart` claim); **centre taps and centre
  drags keep natural vertical scrolling** (no stuck `touch-action`, no
  premature rasterise until horizontal intent locks); arrows are easy to
  hit; forward and back swipes both work; reduced motion still crossfades;
  tablets rasterise the floor at a lower pixel ratio (phones keep 1.5)
- [ ] **Desktop (mouse / trackpad) pass**: hovering a page edge shows the
  `grab` cursor and click-drag starts immediately (edge band scales with
  viewport width — easier to hit on a large laptop); the sheet tracks the
  cursor smoothly with no stutter (one paint per frame); forward and
  backward drags both work; a two-finger horizontal trackpad swipe (or
  shift+wheel) turns the page past ~96px of travel; ordinary vertical
  two-finger scrolling never turns a page; horizontal scrolling inside
  graphs and code blocks still works; a plain click without movement does
  nothing; dragging an image does not start a turn; mouse, trackpad and
  touch gestures do not interfere with each other
- [ ] Reduced motion (or no WebGL): short crossfade leaf instead of the sheet
- [ ] Each arrival updates `document.title` and the polite live region —
  bare room titles (no `— BARBIE` suffix); `/collaborations/questions`,
  `/collaborations/counterarguments` and `/collaborations/respond/…` redirect
  to `/collaborations`, and a missing slug stays correct
- [ ] Rooms print one title (no breadcrumb; kicker only when it adds
  something beyond the title)
- [ ] No horizontal overflow on any of the fifteen rooms

### Reading view

- [ ] Opens at its own URL as `role="dialog"`; focus moves in and is trapped
- [ ] Escape / close restores focus to the piece; closing after prev/next lands
  in the room at the right URL
- [ ] Deep link works in a fresh session; unknown slug shows the reserved sheet
- [ ] Gilt progress bar + percent readout track scroll; A−/A+ scales `--reading-scale`
- [ ] **Connected to this piece** lists the item's neighbours, each linking to
  its reading view or Index anchor
- [ ] **Responses** block shows the "not connected" notice when the API is down
- [ ] **Respond to this piece** (published pieces only) expands the form under
  Responses; **Hide the form** collapses it; drafts carry no form

### Relationship features

- [ ] Intellectual Genealogy: drawing plus the concept list; anchors land at
  `#concept-<slug>`; every link resolves; hovering or keyboard-focusing a
  node highlights it and its connected branches (gold, not crimson)
- [ ] The Red Thread: star-filled night sky with **one** crimson thread that
  draws itself through the constellation; every connection still listed as
  real text links below; empty catalogue shows the drifting strand ornament
- [ ] Index: search filters concepts and pieces; scope chips toggle; theme
  counts; anchors land correctly
- [ ] Unfinished Archive: drafts only, each opening at `/unfinished/<slug>`
- [ ] Unfinished Archive and Members' Library show their gate until it is
  opened in the tab; deep links stay behind it, and **Close** re-locks
- [ ] Owner gate prefers **email + password** when `VITE_OWNER_EMAIL` /
  `VITE_OWNER_PASSWORD` are set (falls back to passphrase when only
  `VITE_OWNER_PASSPHRASE` is set)
- [ ] With no owner credentials in the build, the gate shows the
  "not configured" notice, disables submit, and refuses every guess
- [ ] With no `VITE_MEMBER_PASSPHRASE` in the build, Members' Library shows
  the "not configured" notice and refuses every guess
- [ ] When unlocked, chrome shows a Reader/Author view switch (not for
  public readers); Author's View sets `html[data-author-view='author']`;
  lock resets to Reader
- [ ] Members' Library shows its passphrase gate until opened
- [ ] With an empty catalogue, each feature shows its labelled empty state and
  no graph is drawn

### Dressing — ornament, shelf, cabinet, marginalia

- [ ] Every room renders exactly one `aria-hidden` `.room__ambient` with its
  registered `data-ornament`, behind the content, no horizontal overflow
- [ ] The motif is a still, low-contrast tint; the in-app motion toggle and
  OS reduced-motion change nothing about it (ornament carries no motion)
- [ ] `/books`: search, sort and author chips narrow the shelf, the live
  count agrees, no-match offers **Clear the filters**, spines open the
  reading view and close back into the room
- [ ] `/books` empty: labelled empty state, no spines
- [ ] `/collections`: drawers open one at a time (`aria-expanded`), the
  panel shows summary + **Open the full record**, closing works via keyboard
- [ ] `/collections` empty: labelled empty state, no drawers
- [ ] A piece with `marginalia`: marks are labelled buttons that expand and
  control a real note; the note sits in the margin on wide viewports and
  inline below 1100 px; reduced motion does not affect it

### The Exchange (Collaborations)

- [ ] Room is one page: **Existing collaborations** (or its notice / empty
  state), **Request a collaboration** (mailto form with validation), **Or
  write privately** → `/collaborations/correspondence`
- [ ] Old screens redirect: `questions`, `counterarguments`, `respond/…` →
  `/collaborations` (replace, no history trap)
- [ ] **API down:** every form keeps its fields and says so in one line,
  falling back to a letter in the reader's mail app; the Collaborations list
  shows the notice, not an empty list; the moderation console refuses to show
  a fake empty queue
- [ ] **API up:** submit → `pending`; nothing appears publicly
- [ ] Consent unchecked → client-side error, no request sent
- [ ] After approve + publish, the response appears under the piece **and**
  grouped by target on Collaborations, without a name unless `nameConsent`
  was given
- [ ] Correspondence never appears in any public list
- [ ] Admin: bad password rejected, queue lists status counts, each status
  offers only its legal moves, publish is refused without consent
- [ ] Honeypot field is not reachable by keyboard and not announced

### Preferences

- [ ] Motion toggle writes `html[data-motion]`; OS reduced-motion still respected
  when the in-app setting is `system`
- [ ] Theme toggle writes `html[data-theme]` + `barbie:theme`; OS preference
  wins until an explicit choice; `theme-color` follows
- [ ] Every footer/chrome control meets 44 px (index + theme + motion; sound
  is gone)

### Content

- [ ] Each empty room shows its labelled empty state; no piece counts printed
- [ ] Empty Red Thread carries the drifting strand ornament; empty Genealogy
  shows its empty state (no tree with nothing to draw)
- [ ] With fixtures in place: featured card, recent list, date-descending order,
  computed reading time, Markdown rendering, prev/next adjacency,
  `ResponseComposer` expands under Responses, GenealogyTree draws branches
- [ ] `npm run new-entry -- <room> "Title"` writes a draft stub with a TODO
  marker, regenerates `titles.ts` in the same run, and refuses a duplicate id
  or unknown room with exit 1 (`--dry-run` changes nothing)
- [ ] `npm run lint`, `npm test`, `npm run build` all green on the final tree

---

## 3. The Exchange end-to-end (needs the API running)

Start both, then run through the flow:

```bash
cd frontend
EXCHANGE_ADMIN_PASSWORD=… npm run exchange   # terminal 1
npm run preview                              # terminal 2
```

- [ ] `GET /api/exchange/health` → `{"ok":true,…}`
- [ ] Submit without consent → `422`
- [ ] Submit with a filled honeypot → `422`
- [ ] Valid submit → `201 {"status":"pending"}`
- [ ] `GET /api/exchange/published` → `{"items":[]}` before moderation
- [ ] `POST /admin/login` with a wrong password → `401`
- [ ] Approve → `approved`; publish → `published`
- [ ] `GET /api/exchange/published?target=…` now returns it, with `displayName`
  only when `nameConsent` was true, and never an email
- [ ] Unpublish → `approved`, and it disappears from `published`
- [ ] Publish correspondence → `400 "Correspondence is never published."`
- [ ] Sixth submission inside the window → `429`
- [ ] Restart without `EXCHANGE_ADMIN_PASSWORD` → login and queue answer `503`
- [ ] Stop the API → the SPA's forms stay enabled, switch to the mailto
  "not connected" line, and **Open a letter** hands the note to the mail app

---

## 4. Not covered by automation (by design)

- Visual/animation timing (entrance frames, page-curl shading) — headless
  Chromium audits, recorded in `progress.md`.
- WebGL page-curl pixels — `page.screenshot` of a non-preserved drawing buffer
  reads black in headless Chromium; verify by lifecycle (canvas mounts, turns,
  unmounts) plus a production capture of `.shell` (must be fully styled).
- Real screen-reader announcements — spot-check with a live SR when chrome
  copy changes.
- The Exchange API server itself — exercised by the curl flow in §3 rather
  than by a test runner, because it is a zero-dependency process with no test
  harness of its own. Its *rules* are unit-tested via `exchangeRules.test.ts`.
