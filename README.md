# Interview Management System (IMS)

A full-stack recruitment platform covering job posting, applications, interview
scheduling, feedback, offers, and reporting — built from the project's original
spec across three roles (Candidate, HR/Admin, Interviewer) and 11 modules,
plus several enterprise extensions (AI Agent, AI Analytics, Copilot, Scorecards,
Interview Kits, self-scheduling) added in later development passes.

## Architecture

```
┌──────────────┐      REST       ┌──────────────────┐
│   React +    │ ───────────────▶│   Node/Express    │──┐
│   Tailwind   │◀─────────────── │   + MongoDB        │  │ recruitment
│  (frontend)  │                 │   (core API)       │  │ lifecycle events
└──────────────┘                 └──────────────────┘  │
        │  GET /api/analytics/*           │            ▼
        └────────────────────────────────▶│  ┌──────────────────────┐
                                           └─▶│  Python (Flask) +    │
                                              │  PostgreSQL (SQL)    │
                                              │  Reports & Analytics │
                                              └──────────────────────┘
```

**Why this split:**
- **React** — all three role-based dashboards (Candidate / HR / Interviewer), plus admin.
- **Node + MongoDB** — the transactional core: auth, candidates, jobs,
  applications, interviews, interviewer panels, feedback, notifications,
  offers/onboarding (Modules 1–9, 11). Document storage suits these —
  profiles, applications, and interviews are naturally nested objects.
- **Python + PostgreSQL (SQL)** — Reports & Analytics (Module 10). The Node
  backend pushes lifecycle events (`application_created`, `offer_released`,
  `feedback_submitted`, etc.) to this service, which runs relational SQL
  aggregations — funnel counts, average time-to-offer, interviewer
  performance — the kind of joins/group-by reporting MongoDB documents
  aren't a natural fit for.

## Design system

The product's real subject is a hiring **pipeline** — five sequential stages
(Applied → Shortlisted → Interview Scheduled → Selected → Offer Released)
plus a Rejected branch, taken directly from the spec's flowchart. That
vocabulary is the visual backbone:

- **`PipelineBar`** — HR's dashboard signature: a single horizontal bar where
  segment widths are proportional to how many candidates sit in each stage.
- **`JourneyStepper`** — the candidate's mirror of the same bar: a vertical
  stepper showing where *their* one application sits, in the same colors.

Palette: cool paper canvas (`#F5F6F8`) with ink text (`#1C2433`), signal blue
for "in motion" (`#3454D1`), amber for "awaiting decision" (`#F2A93B`), moss
green for "moving forward" (`#2E8B57`), clay for "closed out" (`#C1502E`).
Type: Fraunces (display headings) + Inter (UI/body) + IBM Plex Mono (counts,
IDs, timestamps — anything data-like).

## Module map

| # | Module | Where it lives |
|---|---|---|
| 1 | User Authentication | `backend/src/routes/authRoutes.js` — register → email OTP → verify; **every login** (not just the first one) is a second OTP step too. RBAC via `middleware/roleCheck.js`. |
| 2 | Candidate Management | `backend/src/routes/candidateRoutes.js` — profile, plus Cloudinary-backed resume/document upload |
| 3 | Job Management | `backend/src/routes/jobRoutes.js` |
| 4 | Application Management | `backend/src/routes/applicationRoutes.js` |
| 5 | Interview Scheduling | `backend/src/routes/interviewRoutes.js` |
| 6 | Interviewer Management | `backend/src/routes/interviewerRoutes.js` |
| 7 | Interview Feedback Management | `backend/src/routes/feedbackRoutes.js` |
| 8 | Candidate Status Tracking | `Application.status` + `PipelineBar` / `JourneyStepper` |
| 9 | Notification Management | `backend/src/routes/notificationRoutes.js` (in-app) + `backend/src/services/emailService.js` (email) |
| 10 | Reports & Analytics | `analytics-service/` (Python + PostgreSQL) |
| 11 | Offer & Onboarding Management | `backend/src/routes/offerRoutes.js` |
| 12 | Admin — user management | `backend/src/routes/adminRoutes.js` + `/hr/admin/users` — invite HR/interviewer accounts, activate/deactivate/delete users |
| — | Audit Logging | `backend/src/routes/auditRoutes.js` — HR/Admin, paginated |
| — | AI Agent, AI Analytics, Copilot, Scorecards, Interview Kits, Availability | Backend-complete extensions beyond the original spec — see [`docs/API_REFERENCE.md`](docs/API_REFERENCE.md) and "Known gaps" below for which ones have a frontend screen yet |

See [`docs/AUDIT_REPORT.md`](docs/AUDIT_REPORT.md) for the original engineering
audit and [`CHANGELOG.md`](CHANGELOG.md) for a detailed list of bugs found and
fixed in the most recent pass over this codebase.

## ⚠️ Before you do anything else: rotate three exposed credentials

The uploaded project had real-looking credentials sitting in places they
shouldn't be. Treat all three as compromised and rotate them before using
this project for anything real:

- **MongoDB Atlas password** — found hardcoded directly in a test script
  (now fixed to read from `.env` instead; see `test-mongo.js`). This is the
  most important one to rotate: whoever's database this is, if that
  connection string ever left your machine, someone could read, write, or
  delete everything in it. In Atlas: Database Access → edit the user → set
  a new password.
- **Gmail app password** — found in `backend/.env` (not `.env.example` —
  the real one, which isn't included in this package; see below). Revoke it
  at [Google Account → Security → App passwords](https://myaccount.google.com/apppasswords)
  and generate a new one.
- **Groq API key** — also in that same `backend/.env`. Revoke and regenerate
  at [console.groq.com](https://console.groq.com) → API Keys.

None of these three are included in this package — `backend/.env` itself
was left out (only `.env.example`, with placeholders, is included), since
shipping working secrets back to you in a "here's your fixed project"
handoff doesn't help and only extends how long they stay live. Put your
*new*, rotated values in your own `backend/.env` (gitignored, never commit
it). Everything below assumes you've done this.

## Security & session model

- **OTP-gated registration, and OTP-gated login**: accounts are created inert
  (`isVerified: false`); a 6-digit code is emailed via Nodemailer to activate.
  Separately, **every login** — including already-verified and seeded/demo
  accounts — is a two-step exchange: `POST /auth/login` returns a short-lived
  `tempToken`, not a session; `POST /auth/verify-login-otp` with that token
  plus an emailed code completes it. Codes expire in 5 minutes, resends are
  cooldown-limited, wrong attempts are capped, and only a SHA-256 hash of the
  code is ever stored (TTL-indexed for auto-cleanup) — never the raw code.
- **Refresh-token sessions**: a short-lived (15m) JWT access token is kept in
  memory on the client only (never localStorage); a 30-day refresh token
  lives in an `httpOnly` cookie. Its `SameSite`/`Secure` attributes adapt to
  how you've deployed it: `Lax` (no HTTPS required) for local dev where
  frontend and backend share the same site, or `None; Secure` for a genuinely
  cross-site deployment (e.g. frontend and backend as two separate Vercel
  projects) — see `COOKIE_CROSS_SITE` in `.env.example`. "Logout from all
  devices" bumps a `tokenVersion` on the user, invalidating every outstanding
  refresh token without a server-side blacklist.
- **CSRF**: not handled via a separate token — the API is bearer-token
  authenticated (no ambient cookie auth for state-changing routes), so a
  third-party site can't get an authenticated request through by riding the
  refresh cookie alone. See `docs/AUDIT_REPORT.md` for the full reasoning.
- **Hardening**: `helmet`, `express-rate-limit` (tighter on auth routes),
  `express-mongo-sanitize` (NoSQL injection), a custom script/handler-stripping
  sanitizer (XSS), regex-metacharacter escaping on every free-text search
  field (ReDoS/regex-injection), `express-validator` on every mutating route,
  bcrypt password hashing, CORS locked to `CLIENT_ORIGIN` with credentials.
- **AI endpoints are allow-listed, not trust-the-model**: the natural-language
  analytics endpoint can only query an explicit, server-side list of
  collections (never arbitrary ones an LLM might be steered toward), and every
  result is scrubbed of sensitive fields (`password`, `tokenVersion`, etc.)
  before it leaves the server, regardless of what the generated query asked for.
- **Audit trail**: every login, status change, job lifecycle event, and offer
  decision is written to the `AuditLog` collection, viewable at `/hr/audit`.

## File storage

Resumes and documents upload straight to Cloudinary as in-memory buffers (no local disk writes — required for serverless hosts like Vercel). Configure `CLOUDINARY_*` env vars; without them, uploads return a clear 503 rather than failing silently.

Similarly, AI features (Groq/Gemini), email (SMTP), and Zoom meeting-link
generation all degrade gracefully when unconfigured — the app is fully usable
without any of them, just without those specific extras.

## Running it locally

### Option A — one command (Docker, recommended)
```bash
./scripts/setup.sh
```
This generates `.env` files with real random secrets (never leaves the
placeholder JWT secret from `.env.example` in place), starts MongoDB,
PostgreSQL, the Node API, the Python analytics service, and the React app via
Docker Compose, waits for the backend to be healthy, and seeds a working
admin account plus demo data. Needs Docker Desktop (or Docker Engine +
Compose) installed and running — nothing else.

Re-running it is safe: it won't overwrite an existing `.env`, and it only
seeds fresh demo data on the very first run (so it never wipes real data
you've since created).

### Option B — Docker Compose directly, without the script
```bash
docker compose up --build
```
Same services as above, but you're responsible for creating `backend/.env`,
`frontend/.env`, and `analytics-service/.env` yourself first (copy from each
`.env.example`) and running the seed commands manually — see Option C's
per-service steps below for exactly what to copy/run, then substitute
`docker compose exec backend npm run seed` etc. instead of running Node/Python
directly.

### Option C — no Docker, run each service manually

This path needs your own MongoDB (local install or a free
[MongoDB Atlas](https://www.mongodb.com/cloud/atlas/register) cluster) and,
if you want the analytics service, your own PostgreSQL.

**1. Backend (Node)**
```bash
cd backend
cp .env.example .env   # then edit MONGO_URI, and generate real JWT_SECRET /
                        # REFRESH_TOKEN_SECRET values — see the tip below
npm install
npm run seed            # optional: demo HR / interviewer / candidate accounts
npm run seed:admin      # creates the admin account from ADMIN_EMAIL/ADMIN_PASSWORD
npm run dev
```
Tip for generating real secrets instead of the placeholder text:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

**2. Analytics service (Python)**
```bash
cd analytics-service
cp .env.example .env    # point DATABASE_URL at your own Postgres
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
psql "$DATABASE_URL" -f schema.sql   # or let app.py create the table on first run
python app.py
```

**3. Frontend (React)**
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Visit `http://localhost:5173`.

### Option D — from the repo root, backend + frontend together (no Docker)
If you already have `backend/.env` and `frontend/.env` set up (Option C,
minus actually starting anything), you can run both at once:
```bash
npm run install:all
npm run dev
```

### Demo accounts (after `npm run seed`)
Seeded accounts are created pre-verified (`isVerified: true`), which means
the account itself is active — but **every login still requires the OTP
step** described above, demo accounts included. If you haven't configured
SMTP, watch the backend's console/logs after submitting the login form: the
code is printed there instead of emailed.

| Role | Email | Password |
|---|---|---|
| HR | hr@ims.test | password123 |
| Interviewer | interviewer@ims.test | password123 |
| Candidate | candidate@ims.test | password123 |

The admin account comes from `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `backend/.env`
(via `npm run seed:admin`), not from the demo seed above.

## Deploying to Vercel

MongoDB Atlas (or another cloud-reachable MongoDB) is a hard requirement no
matter which option below you pick — Vercel's serverless functions can't
reach a database running only on your laptop or in a local Docker container.
A free [Atlas cluster](https://www.mongodb.com/cloud/atlas/register) takes a
few minutes to set up; grab its connection string before you start.

### Option A — one project, one domain (recommended)
The root-level `vercel.json` builds the frontend as a static site and the
backend as a serverless function, served from the same domain — no CORS, no
cross-site cookie configuration, no second URL to wire up afterward.

1. Push this repository to GitHub (or GitLab/Bitbucket).
2. On [vercel.com/new](https://vercel.com/new), import the repo. Vercel will
   detect the root `vercel.json` and configure both builds automatically —
   you don't need to set a Root Directory.
3. Add environment variables (Project Settings → Environment Variables):
   - `MONGO_URI` — your Atlas connection string
   - `JWT_SECRET`, `REFRESH_TOKEN_SECRET` — long random strings (see the
     `node -e "..."` one-liner above)
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` — your first admin login
   - `CLIENT_ORIGIN` — your Vercel URL once you know it (e.g.
     `https://your-app.vercel.app`) — only used for the magic-link email
     feature; CORS itself isn't a concern in this single-domain setup
   - `VITE_API_URL` — set to `/api` (a relative path — see
     `frontend/.env.example`)
   - Optional: `GROQ_API_KEY` or `GEMINI_API_KEY` (AI features), `SMTP_*`
     (email), `CLOUDINARY_*` (uploads), `ZOOM_ACCOUNT_ID`/`ZOOM_CLIENT_ID`/
     `ZOOM_CLIENT_SECRET` (auto meeting links)
4. Deploy. Once it's live, run the seed commands against your Atlas database
   from your own machine (point `MONGO_URI` in a local `backend/.env` at the
   same Atlas cluster, then `npm run seed:admin` from `backend/`) — Vercel
   doesn't give you a shell into the deployed function to run them there.

**A note on confidence:** I put this configuration together by cross-referencing
Vercel's current documentation and several independently-verified real-world
examples of this exact frontend+backend monorepo pattern, but I have no way to
run an actual live deployment from where I do my work — so treat your first
deploy as a verification step. If anything about the build doesn't come up
cleanly, Option B below is the simpler, more conventional fallback.

### Option B — two separate projects
More manual steps, but simpler to reason about if Option A's monorepo build
hits any snag: `backend/vercel.json` and `frontend/vercel.json` already
configure each half independently.

1. Import the repo as a Vercel project with **Root Directory: `backend`**.
   Set the same backend env vars as above (skip `VITE_API_URL`). Deploy, note
   its URL.
2. Import the repo *again* as a second Vercel project with **Root Directory:
   `frontend`**. Set `VITE_API_URL` to the backend project's URL + `/api`
   (e.g. `https://your-backend.vercel.app/api`). Deploy.
3. Go back to the backend project's env vars and set `CLIENT_ORIGIN` to the
   frontend project's URL, then redeploy the backend. This setup is
   genuinely cross-site (two different domains), so the refresh cookie
   automatically switches to `SameSite=None; Secure` in production — no
   extra config needed for that part.

The Python analytics service isn't part of either Vercel config above — it's
optional (Reports & Analytics degrades gracefully if `ANALYTICS_SERVICE_URL`
is unset) and better suited to a host that runs long-lived Python processes
naturally, like Render (`render.yaml` is included) or Railway.

## API reference

See [`docs/API_REFERENCE.md`](docs/API_REFERENCE.md) for every endpoint
across the Node API and the Python analytics service, including the newer
modules (Admin, Scorecards, Interview Kits, Availability, AI Agent, AI
Analytics, Copilot) that came after the original spec.

## Known gaps

Being direct about what's *not* done, rather than papering over it:

- **`frontend_next/`** is a partial, in-progress Next.js rewrite (started
  separately from the Vite `frontend/` this README describes) covering maybe
  a third of the pages. It's not wired into anything here and wasn't touched
  in the most recent pass — treat it as a future option, not a working
  alternative today.
- **Scorecards, Interview Kits (Templates), Availability self-scheduling, and
  the structured Dashboard analytics** all have complete, tested backend
  APIs (see `docs/API_REFERENCE.md`) but no dedicated frontend screens yet in
  the Vite app. HR's current feedback/analytics experience uses the simpler
  legacy `Feedback` model and the AI Analytics chat instead.
- The Module 5 magic-link self-scheduling invite (`POST /interviews/invite`)
  emails a link to a page that doesn't exist yet. The `Availability` module
  above is the more complete self-scheduling mechanism — prefer that one.

## Repository layout

```
ims-project/
├── backend/             Node + Express + MongoDB (Mongoose)
├── analytics-service/   Python + Flask + SQLAlchemy + PostgreSQL
├── frontend/            React + Vite + Tailwind
├── frontend_next/       Partial Next.js rewrite — not wired in, see "Known gaps"
├── docs/                Architecture & API reference
├── scripts/setup.sh     One-command local setup (Option A above)
├── vercel.json          Unified single-project Vercel config (Option A above)
├── docker-compose.yml
├── render.yaml           Render.com config (backend + cron only)
└── package.json          Root convenience scripts for the no-Docker path
```
