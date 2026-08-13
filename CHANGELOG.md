# Changelog — engineering pass (this session)

A follow-up audit and fix pass on top of the state described in
`docs/AUDIT_REPORT.md`. That report covered the original Jun 20 build; several
features (Admin, Scorecards, Interview Kits, Availability, Dashboard, AI
Agent, AI Analytics, Copilot) were added afterward and hadn't had the same
level of scrutiny. This pass reviewed the entire codebase (backend, frontend,
analytics-service, deployment configs) and fixed everything below. Where
possible, fixes were verified against real execution, not just read — noted
per item.

## Crashes / broken core flows

- **App-wide crash on every login.** `FloatingCopilot.jsx` called an early
  `return null` *between* React hook calls (two `useEffect`s and a
  `useCallback` came after it). Since the component mounts unconditionally
  and its first render always has `user === null` (session restore is
  async), the hook count changed the instant a user logged in, which React
  detects and throws for — and with no error boundary anywhere in the app,
  that unmounts the entire UI to a blank screen. *Verified with React's real
  test renderer: reproduced the exact crash on the original code, confirmed
  the fix survives the same transition cleanly.*
- **Interview scheduling crashed whenever interviewers were assigned** (which
  is required by the form). The calendar free/busy check called
  `getGoogleClient`/`getMsClient` on plain `{_id, email}` placeholder
  objects that can never have OAuth configured (nothing in the app sets
  `user.googleOAuth`/`user.msOAuth` yet), and the second (Microsoft) attempt
  wasn't wrapped in its own try/catch, so the failure propagated all the way
  up uncaught. Now resolves gracefully with "no known conflicts" instead of
  throwing, and fetches real `User` records instead of fake placeholders.
  *Verified: the exact function that used to throw now resolves cleanly.*
- **Two places set `application.status` to a string outside the allowed
  enum**, which fails Mongoose validation on save and crashes the request:
  the magic-link self-schedule invite (`'Interview Invited (Pending
  Candidate Selection)'`) and the scorecard-completion auto-transition
  (`'Feedback Complete'`). Both now use a valid status with the detail
  moved to the free-text `note` field (or an audit-log entry, for the
  scorecard case, since "all feedback is in" isn't itself a pipeline
  stage). *Verified against the real Application schema.*
- **`npm run seed:admin` created an admin who could never log in.** The
  script hashed the password manually with bcrypt, then `User`'s own
  `pre('save')` hook hashed it again — a hash of a hash, which never
  matches the real password on login. Now passes the plain password and
  lets the schema hash it once, like every other account-creation path
  already does. *Verified with the project's real bcryptjs: reproduced the
  lockout, confirmed the fix.*
- Removed `src/scripts/seedAdmins.js` — an orphaned duplicate with hardcoded
  weak credentials, not wired to any npm script, inconsistent with the
  env-var-driven pattern everywhere else.

## Security

- **`GET /api/offers` had no ownership scoping**: any authenticated
  candidate could list every offer in the system — other candidates'
  names, emails, salaries, designations. Fixed to scope candidates to
  offers on their own applications only; also fixed the route's role gate,
  which had actually been blocking the legitimate candidate use case
  entirely (`MyApplications.jsx` calling it to show/respond to their own
  offer).
- **Offer accept/reject had no ownership check** (IDOR) — any candidate
  could accept or reject any offer by guessing/enumerating its ID. Fixed
  with an explicit ownership check against the offer's application.
- **`GET /feedback/interview/:interviewId` had no access control at all** —
  any authenticated user, including unrelated candidates, could read raw
  interviewer feedback for any interview. Restricted to HR/Admin plus the
  interview's own assigned interviewer(s).
- **AI natural-language analytics had no collection allow-list.** The
  endpoint let an LLM-generated aggregation pipeline target *any*
  registered Mongoose model by string-transforming free-text into a model
  name, with no restriction — meaning a cleverly-phrased question (or an
  LLM hallucination) could direct it at `User` (password hashes) or `Otp`
  (code hashes) with no field redaction. Fixed with an explicit
  collection→model allow-list plus a redaction pass over every result,
  regardless of what the generated pipeline projects. This also fixed a
  separate correctness bug: the naive transform produced `"Candidateprofile"`
  for the `candidateprofiles` collection, which doesn't match the actual
  registered model name `"CandidateProfile"` — every AI analytics query
  touching candidate profiles was silently failing before this fix.
  *Verified the redaction logic and the model-name fix independently.*
- **Regex-injection / ReDoS**: several search endpoints (candidate
  skill/location search, and eight spots in the AI Agent's name/job-title
  lookups) built a `RegExp` directly from user- or LLM-supplied text with
  no escaping. Added a shared `escapeRegex` utility and applied it
  everywhere. *Verified the utility neutralizes a crafted payload while
  still matching literal text correctly.*
- **Role-gating inconsistency**: eight routes across analytics, audit,
  candidates, interviewers, jobs, notifications, and offers allowed `hr`
  but not `admin`, unlike the rest of the app (which consistently treats
  Admin as a superset of HR's access). Standardized.
- Cross-service field-name bug: the Node backend sent `{ offerId, decision }`
  for offer-response analytics events, but the Python service reads
  `payload.status` — every offer response showed up as `status: null` in
  the offer-acceptance report, indistinguishable from an unactioned offer.
  Fixed the field name. *Verified end-to-end against a real Postgres
  instance: confirmed the report correctly groups by `"accepted"` after
  the fix.*
- Zoom integration used JWT App authentication, which Zoom fully retired in
  September 2023 — it could never have worked even with valid-looking
  credentials. Replaced with Server-to-Server OAuth (Zoom's current
  supported method), which needs different credentials
  (`ZOOM_ACCOUNT_ID`/`ZOOM_CLIENT_ID`/`ZOOM_CLIENT_SECRET`, not the old
  API Key/Secret pair).
- Flask's `debug=True` was hardcoded for local (`python app.py`) runs. The
  production path (`gunicorn`) never hit this, but debug mode enables a
  browser-reachable interactive code-execution console on any unhandled
  exception — not something to leave on for anyone running the service
  directly. Now off by default, opt-in via `FLASK_DEBUG=true`.

## Robustness

- Refresh-cookie `sameSite`/`secure` config was fragile: hardcoded
  `SameSite=None` with `Secure` only true in production. Browsers reject
  `SameSite=None` cookies outright unless `Secure` is also set, in every
  environment — so in local dev (`Secure` defaulting false) the cookie
  could silently fail to persist. Now the two move together: `Lax` +
  non-secure for local same-site dev, `None` + `Secure` only when actually
  needed for a cross-site deployment (`COOKIE_CROSS_SITE`, auto-on in
  production, overridable).
- `sendMagicLinkEmail` hardcoded `http://localhost:5173` — the link would
  point at localhost regardless of environment. Now uses `CLIENT_ORIGIN`.
- Email sending didn't catch transport failures. A misconfigured or
  temporarily-down SMTP provider turned an already-successful action (the
  database write had already happened) into a scary 500 for the user,
  across every controller that sends email. Now caught and logged — the
  request succeeds regardless of whether the email actually went out.
- The "MOCK EMAIL SENT" log label was shown even when a real SMTP send was
  about to happen — relabeled to avoid the confusion.
- The AI Agent's `UPDATE_APPLICATION_STATUS` action trusted the LLM's
  `newStatus` output with no validation against the actual status enum,
  risking an opaque 500 on a slightly-off model output. Now validated with
  a clear error message before it touches the database.
- Reminder emails could be sent twice: the cron's lookahead window (±30
  min) is wider than its recommended run interval (every 30 min), so an
  interview could be caught by two consecutive runs. Added
  `remindersSent.twentyFourHour`/`.oneHour` tracking to the Interview model
  so each reminder only goes out once.

## Dependencies

- Removed `zoomus` (deprecated/moved upstream, and unused now that Zoom
  integration was rewritten to call the API directly).
- Upgraded `multer` off its known-vulnerable 1.x line to 2.x. Reviewed the
  actual usage (`memoryStorage`, `.single()`, `limits.fileSize`,
  `fileFilter`) — all stable, unchanged APIs across the major version.
  *Verified with a clean reinstall, a full backend require-check, and a
  runtime smoke test of the upload middleware.*

## Frontend UI

- Admin users saw a **completely empty sidebar** — `linksByRole` had no
  `admin` entry, and the lookup's fallback was an empty array, despite
  Admin having access to every HR page. Now aliases to HR's link set.
- The Agent Command Center and AI Analytics pages existed and were fully
  routed but had no sidebar link anywhere — undiscoverable without knowing
  the exact URL. Added.
- The registration form let people select "HR" or "Interviewer," but the
  backend has always silently ignored that field and created a candidate
  account regardless (correct and intentional on the backend — public
  self-registration as HR/interviewer shouldn't be possible). The form now
  only offers what it actually does, with a note pointing HR/interviewer
  applicants to the real path (an admin invite).
- Interview scheduling's interviewer field is required by the backend but
  wasn't enforced client-side, silently relying on a server round-trip to
  reject an empty submission. Added the client-side check.

## New: Admin user management UI

The backend has had full user-management endpoints (invite HR/interviewer,
list/activate/deactivate/delete users) since a previous session, but no
frontend ever exposed them — meaning a real deployment had no way to
provision non-candidate accounts except direct API calls. Added
`/hr/admin/users` (admin-only): an invite form and a user table with
role/status filtering and activate/deactivate/delete actions.

## Deployment

- `docker-compose.yml`'s backend service was **missing `REFRESH_TOKEN_SECRET`
  entirely** — `jwt.sign()` throws when the secret is undefined, so every
  login attempt would have crashed under Docker Compose. Added, along with
  health checks (Mongo/Postgres) so dependent services wait for the
  database to actually be ready rather than just started, and sensible
  defaults for the rest of the env vars.
- Added `.dockerignore` to all three services. Without it, `COPY . .` would
  pull in a local `node_modules` if one exists on the host — for a native
  module like `bcrypt`, a host-built binary copied into a Linux container
  would break every password check at runtime.
- Dockerfiles now copy the lockfile and use `npm ci` for reproducible,
  faster installs.
- Added `scripts/setup.sh`: one command that generates real random secrets
  (never leaves the placeholder JWT secret in place), brings up the full
  Docker Compose stack, waits for the backend to be healthy, and seeds a
  working admin account plus demo data — safely skipping the destructive
  demo-data seed on any run after the first, so it never wipes real data.
- Added a root `package.json` (`npm run dev`) for a no-Docker local option,
  running backend and frontend together via `concurrently` — for anyone who
  already has a MongoDB connection ready and doesn't want container
  overhead. *Verified both processes launch and label output correctly.*
- Added a unified root-level `vercel.json` for a single-project Vercel
  deployment (frontend + backend on one domain, avoiding cross-origin
  complexity entirely) — see the README's "Deploying to Vercel" section
  for the honest confidence caveat on this one, since it couldn't be
  tested against a live Vercel deployment.

## Documentation

## Exposed credentials found and removed

Three real-looking credentials were sitting in the uploaded project outside
of any secrets manager: a Gmail app password and a Groq API key in the
actual `backend/.env` (not the example file), and — found later, in a
separate sweep — a MongoDB Atlas username/password hardcoded directly in
`test-mongo.js` at the repo root. All three are called out prominently in
`README.md` with rotation instructions. `test-mongo.js` was rewritten to
read `MONGO_URI` from `.env` instead of hardcoding a connection string with
credentials in it, and `backend/.env` itself (along with `frontend/.env`,
which is harmless but still a local file, not something to ship) was left
out of the final package entirely — only the `.env.example` templates are
included.

- `docs/API_REFERENCE.md`'s Auth section described the old single-step
  login; rewritten to match the actual two-step (password/email →
  `tempToken` → OTP → session) flow.
- Added full documentation for every module that existed but wasn't
  written up: Admin, Scorecards, Interview Kits, Availability, Dashboard,
  AI Analytics, AI Agent, Copilot, AI Services — including three cases
  where my first draft of this documentation had the wrong path or method
  (`/ai/analytics` vs. an assumed `/ai-analytics`, `/availability/me` vs.
  an assumed `/mine`, `PATCH .../book` vs. an assumed `POST`), caught by
  cross-checking against the actual route files before finalizing rather
  than trusting the first pass.
- `README.md` rewritten throughout: accurate login flow, all four ways to
  run it locally, both Vercel deployment paths, a credential-rotation
  notice for the live secrets found in the uploaded `.env`, and an honest
  "Known gaps" section (Scorecards/Templates/Availability/Dashboard have
  no frontend screens yet; `frontend_next/` is an untouched, partial,
  separate effort).

## Scope notes

- **`frontend_next/`** (a partial Next.js rewrite) was reviewed enough to
  confirm its state but deliberately not touched — it covers roughly a
  third of the pages the Vite `frontend/` has, and completing it is a
  substantial rewrite in its own right (the original audit report reached
  the same conclusion), not a bug fix.
- Scorecards, Interview Kits, Availability self-scheduling, and the
  structured Dashboard analytics have solid, tested backend APIs but no
  dedicated frontend screens — building those out is scoped as a clear
  next step, not attempted here, to keep this pass focused on making
  everything that *does* have a UI actually correct.
