# Deployment Guide — BARBIE

BARBIE is a static site. There is no backend and no database: the build
produces `frontend/dist`, and that folder is the whole deployment. Optional
build-time variables (API base, gate passphrases) are listed under Option A;
the Collaborations API, when used, is a separate process with its own
environment.

---

## Option A — Render Static Site (blueprint included)

`render.yaml` at the repo root already describes the service:

| Field | Value |
| --- | --- |
| Type | Web service with `runtime: static` |
| Build command | `cd frontend && npm ci && npm run build` |
| Publish directory | `./frontend/dist` |
| SPA rewrite | `/*` → `/index.html` |

Steps:

1. Push the repository to GitHub.
2. On [Render](https://render.com), create a **Blueprint** and connect the repo.
3. Render reads `render.yaml` and creates the static site `barbie-archive`.
4. First deploy builds and publishes `frontend/dist`. Deep links such as
   `/articles` resolve through the rewrite rule.

### Environment variables (optional at build, required for real gates)

Copy `frontend/.env.example` to `frontend/.env` (gitignored) before building
if you need any of these. The site builds and runs without them; gates fail
closed and the Collaborations API stays on the default same-origin path.

| Variable | Build | If unset |
| --- | --- | --- |
| `VITE_EXCHANGE_API_BASE` | yes | API assumed at `/api/exchange` (same origin) |
| `VITE_OWNER_PASSPHRASE` | yes | `/unfinished` gate stays locked (fail closed) |
| `VITE_MEMBER_PASSPHRASE` | yes | `/members-library` gate stays locked (fail closed) |
| `EXCHANGE_ADMIN_PASSWORD` | no (API process) | Moderation login refuses; public submit still works |

Do not invent an API URL: set `VITE_EXCHANGE_API_BASE` only to an endpoint you
actually deploy. Passphrase values are baked into the JS bundle at build time
(latches, not server secrets) — set them out of band and rebuild to rotate.

---

## Option B — Vercel

```sh
cd frontend
npx vercel --prod
```

`frontend/vercel.json` already contains the required SPA rewrite:

```json
{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }
```

No environment variables are required for a same-origin static deploy. Build
time variables (API base, gate passphrases) are optional — see “Environment
variables” under Option A.

---

## Option C — Netlify / GitHub Pages / any static host

```sh
cd frontend
npm ci
npm run build
```

Publish `frontend/dist` and add a single rewrite so the client router can handle
deep links:

| Host | Rule |
| --- | --- |
| Netlify | `/*  /index.html  200` in `public/_redirects` or the dashboard |
| Vercel | see `frontend/vercel.json` |
| Render | see `render.yaml` |
| GitHub Pages | use a 404 page that serves `index.html`, or a hash router |

---

## Smoke Test

- [ ] `/` shows the ivory entrance; **Enter** (or Escape) opens the Foyer
- [ ] Revisiting in the same tab skips the entrance (session memory)
- [ ] The chrome index lists the rooms and opens/closes; the current room is marked
- [ ] `/articles`, `/notes`, `/books`, `/collections` each render their empty state
- [ ] A page turn (arrow, swipe, or prev/next) curls to the neighbouring room
- [ ] A deep link (e.g. `/articles`) returns `index.html`, not a 404
- [ ] An unknown path (e.g. `/nope`) renders the 404 page
- [ ] `/members-library` and `/unfinished` show their passphrase gates
- [ ] Browser back/forward moves between rooms without losing the entrance state
- [ ] With reduced motion enabled, the entrance and page turns become simple fades
- [ ] Forms on Collaborations say "not connected" when the API is not deployed

---

## Removing The Old Salon Deployment

The previous FastAPI backend, Render Postgres database, and Render API service are
no longer part of this project. On Render, delete any leftover `reading-salon-api`
and `reading-salon-db` services from the old Blueprint. On Vercel, remove the
`VITE_API_BASE_URL` variable — nothing reads it anymore.
