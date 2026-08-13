# API Reference

Base URL (Node API): `http://localhost:5000/api`
Base URL (Analytics service): `http://localhost:6000`

All Node endpoints except `GET /jobs`, `GET /jobs/:id`, and `/auth/*` require
`Authorization: Bearer <token>`. Role restrictions are noted per route.

## Auth (Module 1)
Access tokens are short-lived (15m) and returned in the JSON body — keep
them in memory, not localStorage. The refresh token is set automatically
as an `httpOnly` cookie; the browser handles it, you never read/write it
from JS. All requests must be made with `credentials: include` (axios:
`withCredentials: true`) for the cookie to flow.

**Every login is two steps**, not just the first registration: password
(or, for candidates, just email) gets you a short-lived `tempToken`, not a
session — you then submit that plus an emailed one-time code to actually
get an access token and refresh cookie. This applies to every role,
including seeded/demo accounts (`isVerified: true` only means the account
itself is active — it doesn't skip the login OTP step).

| Method | Path | Role | Description |
|---|---|---|---|
| POST | `/auth/register` | any | Create an inert candidate account + email a 6-digit OTP (public registration always creates a `candidate` account — HR/interviewer accounts are provisioned via admin invite, see Module 12 below) |
| POST | `/auth/verify-otp` | any | `{ email, code }` → activates the account (does not log in) |
| POST | `/auth/resend-otp` | any | `{ email, purpose: "registration"|"password_reset" }`, cooldown-limited |
| POST | `/auth/login` | any | `{ email, password }` (candidates: `password` is ignored — email OTP is their sole factor) → `{ requiresOtp: true, tempToken }` |
| POST | `/auth/verify-login-otp` | any | `{ tempToken, code }` → access token + sets refresh cookie |
| POST | `/auth/refresh` | any (cookie) | Reads the refresh cookie → new access token + rotated cookie |
| POST | `/auth/logout` | authenticated | Clears the refresh cookie for this device only |
| POST | `/auth/logout-all` | authenticated | Bumps `tokenVersion` — invalidates every device's refresh token |
| GET | `/auth/me` | authenticated | Current user |
| POST | `/auth/forgot-password` | any | `{ email }` → emails a password-reset OTP (never reveals if the email exists) |
| POST | `/auth/reset-password` | any | `{ email, code, newPassword }` |

If SMTP isn't configured, OTP codes are printed to the backend's console/logs
instead of emailed — handy for local dev, see the "Running it locally" section
in the README.

All of the above except `/refresh`, `/logout`, and `/me` are rate-limited
(`AUTH_RATE_LIMIT_MAX` per `AUTH_RATE_LIMIT_WINDOW_MINUTES`, keyed by email).

## Candidates (Module 2)
| Method | Path | Role | Description |
|---|---|---|---|
| GET | `/candidates/me` | candidate | My profile |
| PUT | `/candidates/me` | candidate | Create/update profile |
| POST | `/candidates/me/resume` | candidate | Attach resume URL (JSON — for dev without Cloudinary configured) |
| POST | `/candidates/me/documents` | candidate | Add a document by URL (JSON) |
| POST | `/candidates/me/resume/upload` | candidate | multipart/form-data, field `resume` (PDF, ≤5MB) → uploads to Cloudinary |
| POST | `/candidates/me/documents/upload` | candidate | multipart/form-data, field `document` (PDF/PNG/JPG, ≤5MB) → Cloudinary |
| GET | `/candidates?skill=&location=&page=&limit=` | hr | Paginated candidate search |

## Jobs (Module 3)
| Method | Path | Role | Description |
|---|---|---|---|
| GET | `/jobs?status=open\|closed\|all&q=&department=&page=&limit=` | public | Paginated job list |
| GET | `/jobs/:id` | public | Job details |
| POST | `/jobs` | hr | Create job (validated) |
| PUT | `/jobs/:id` | hr | Edit job (validated) |
| PATCH | `/jobs/:id/close` | hr | Close job |

## Applications (Module 4, 8)
| Method | Path | Role | Description |
|---|---|---|---|
| POST | `/applications` | candidate | Apply to a job — emails an application-received confirmation |
| GET | `/applications/mine` | candidate | My applications |
| GET | `/applications?jobId=&status=&page=&limit=` | hr | Paginated list/filter |
| GET | `/applications/:id` | authenticated | Full detail + status history |
| PATCH | `/applications/:id/status` | hr | Shortlist / reject / move stage — emails the candidate on every change |

## Interviews (Module 5)
| Method | Path | Role | Description |
|---|---|---|---|
| POST | `/interviews` | hr | Schedule interview — emails the candidate (and in-app notifies interviewers) |
| GET | `/interviews` | authenticated | List (scoped to candidate/interviewer) |
| PATCH | `/interviews/:id/reschedule` | hr | Reschedule — emails the candidate |
| PATCH | `/interviews/:id/cancel` | hr | Cancel |
| PATCH | `/interviews/:id/complete` | hr, interviewer | Mark completed |

## Interviewers (Module 6)
| Method | Path | Role | Description |
|---|---|---|---|
| GET | `/interviewers` | hr | List interviewer accounts |
| PATCH | `/interviewers/assign/:interviewId` | hr | Assign to an interview |
| GET | `/interviewers/:id/assignments` | authenticated | Track an interviewer's load |

## Feedback (Module 7)
| Method | Path | Role | Description |
|---|---|---|---|
| POST | `/feedback` | interviewer | Submit evaluation |
| GET | `/feedback/interview/:interviewId` | authenticated | Feedback for one interview |
| GET | `/feedback/application/:applicationId` | hr | All feedback across rounds |

## Notifications (Module 9)
| Method | Path | Role | Description |
|---|---|---|---|
| GET | `/notifications` | authenticated | My notifications |
| PATCH | `/notifications/:id/read` | authenticated | Mark one read |
| PATCH | `/notifications/read-all` | authenticated | Mark all read |
| POST | `/notifications/broadcast` | hr | System alert to multiple users |

## Offers & Onboarding (Module 11)
| Method | Path | Role | Description |
|---|---|---|---|
| POST | `/offers` | hr | Release offer letter — emails the candidate |
| GET | `/offers` | hr | List/filter offers |
| PATCH | `/offers/:id/respond` | candidate | Accept / reject |
| PATCH | `/offers/:id/onboard` | hr | Initiate onboarding |

## Analytics (Module 10)
| Method | Path | Role | Description |
|---|---|---|---|
| GET | `/analytics/funnel` | hr | Fast funnel counts (direct MongoDB aggregation) |
| GET | `/analytics/time-to-hire` | hr | Proxies to analytics service → SQL |
| GET | `/analytics/interviewer-performance` | hr | Proxies to analytics service → SQL |
| GET | `/analytics/offer-acceptance` | hr | Proxies to analytics service → SQL |

## Audit log
| Method | Path | Role | Description |
|---|---|---|---|
| GET | `/audit?page=&limit=&action=&userId=` | hr | Paginated, filterable trail of sensitive actions (logins, status changes, job/offer events) |

### Analytics service (direct, optional)
| Method | Path | Description |
|---|---|---|
| POST | `/events` | Ingest a lifecycle event (called internally by the Node backend) |
| GET | `/reports/funnel` | Funnel by status, from the SQL event log |
| GET | `/reports/time-to-hire` | Avg. days from application to offer, per job |
| GET | `/reports/interviewer-performance` | Avg. rating & recommendation mix per interviewer |
| GET | `/reports/offer-acceptance` | Offer outcomes, including backup-candidate offers |

## Admin — user management (Module 12)
Not covered by the original 11-module spec, but necessary in practice:
public registration only ever creates candidate accounts (by design — see
the Auth section), so HR/interviewer/admin accounts need an explicit
provisioning path. Has a dedicated UI at `/hr/admin/users` (admin-only).

| Method | Path | Role | Description |
|---|---|---|---|
| POST | `/admin/invite-hr` | admin | `{ name, email, phone? }` → creates an HR account with a temp password, emails it (also returned in the response as a fallback if email isn't configured) |
| POST | `/admin/invite-interviewer` | admin | Same, for an interviewer account |
| GET | `/admin/users?role=&page=&limit=` | admin | Paginated user list |
| PATCH | `/admin/users/:id/deactivate` | admin | Deactivates an account (blocked from logging in); can't deactivate yourself |
| PATCH | `/admin/users/:id/activate` | admin | Re-activates a deactivated account |
| DELETE | `/admin/users/:id` | admin | Permanently deletes a user; can't delete yourself |

## Structured Scorecards
A richer, multi-interviewer alternative to the Module 7 `Feedback` above —
built against `InterviewTemplate` competencies, with HR's view blind until
every assigned interviewer has submitted (prevents anchoring bias). Backend
is complete and tested; **no dedicated frontend screen exists for this yet**
in the Vite app (the API works — try it directly, or via the AI Agent).

| Method | Path | Role | Description |
|---|---|---|---|
| POST | `/scorecards` | interviewer, admin | Submit a scorecard for an interview |
| GET | `/scorecards/interview/:interviewId` | hr, admin, interviewer | Blind for HR until all submitted; interviewers see only their own before then |
| GET | `/scorecards/application/:applicationId` | hr, admin | All scorecards across every interview round for one application |

## Interview Templates ("kits")
Reusable interview structures (competencies, question banks) that
Scorecards reference. Backend-complete; **no frontend management screen
yet** — templates currently need to be created directly via the API.

| Method | Path | Role | Description |
|---|---|---|---|
| GET | `/templates` | hr, admin, interviewer | List templates |
| POST | `/templates` | hr, admin | Create a template |
| GET | `/templates/:id` | hr, admin, interviewer | Get one |
| PUT | `/templates/:id` | hr, admin | Update |
| DELETE | `/templates/:id` | hr, admin | Delete |

## Availability & self-scheduling
A Calendly-style flow: interviewers publish open slots, anyone booking
(candidate, HR, etc.) claims one directly. This is the more complete of two
self-scheduling mechanisms in the codebase — `POST /interviews/invite`
(Module 5) sends a magic-link email but has no page to land on yet, so
prefer this one. Backend-complete; **no frontend screen yet**.

| Method | Path | Role | Description |
|---|---|---|---|
| POST | `/availability` | interviewer, admin | Publish an open slot |
| GET | `/availability/me` | interviewer, admin | My published slots |
| GET | `/availability?interviewerId=` | authenticated | Open slots for a given interviewer |
| PATCH | `/availability/:slotId/book` | authenticated | Book a slot into an interview |
| DELETE | `/availability/:slotId` | interviewer, admin | Remove an unbooked slot |

## Structured Dashboard analytics
Deterministic (non-AI) KPI/pipeline/workload endpoints — a faster, cheaper
alternative to the AI Analytics chat below for exact numbers. Backend-complete;
the current `/hr/analytics` screen uses the AI Analytics endpoints instead,
so **these aren't called by any page yet**, though they work standalone.

| Method | Path | Role | Description |
|---|---|---|---|
| GET | `/dashboard/kpi` | hr, admin | Headline counts: open jobs, active applications, interviews this week, offers pending |
| GET | `/dashboard/pipeline` | hr, admin | Applications per pipeline stage |
| GET | `/dashboard/time-to-hire` | hr, admin | Avg. days per job (Mongo-native, independent of the analytics service) |
| GET | `/dashboard/funnel` | hr, admin | Conversion funnel by stage |
| GET | `/dashboard/interviewer-workload` | hr, admin | Interviews assigned per interviewer |
| GET | `/dashboard/offer-stats` | hr, admin | Offer status breakdown |
| GET | `/dashboard/jobs-overview` | hr, admin | Applications & fill status per open job |

## AI Analytics (natural-language)
Powers `/hr/analytics`. Mounted at `/api/ai/analytics` (not a top-level
`/api/ai-analytics` — nested under `/ai/`, alongside Copilot below). The
main endpoint translates a free-text question into a MongoDB aggregation
pipeline via an LLM; the queryable collections are allow-listed
server-side (`applications`, `interviews`, `jobs`, `users`,
`candidateprofiles`, `offers`) and results are scrubbed of sensitive fields
regardless of what the generated pipeline projects.

| Method | Path | Role | Description |
|---|---|---|---|
| POST | `/ai/analytics` | hr, admin | `{ question }` → `{ answer, chartData, chartType, pipeline }` |
| POST | `/ai/analytics/skill-match` | hr, admin | `{ jobId, candidateId }` → match score |
| GET | `/ai/analytics/funnel` | hr, admin | Deterministic funnel (status → count) |
| GET | `/ai/analytics/time-to-hire` | hr, admin | Deterministic avg. days-to-offer per month |
| GET | `/ai/analytics/department-summary` | hr, admin | Deterministic per-department application/selection/rejection counts |

## AI Agent (HITL — human-in-the-loop)
Powers `/hr/agent`. HR types a natural-language instruction, the agent
proposes a structured action, HR approves, then it executes. 16 action
types spanning jobs, applications, interviews, and offers — see the
comment block at the top of `backend/src/controllers/agentController.js`
for the full list.

| Method | Path | Role | Description |
|---|---|---|---|
| POST | `/agent/propose` | hr, admin | `{ instruction }` → a proposed action + params, not yet executed |
| POST | `/agent/execute` | hr, admin | `{ action, params }` → executes it (after HR approval in the UI) |
| POST | `/agent/chat` | hr, admin | Open-ended chat, no action execution |

## Copilot
A separate, simpler always-available chat widget (`FloatingCopilot`, bottom
corner of the app) — read-only Q&A, no action execution. Available to any
authenticated role, not just HR. Mounted at `/api/ai/copilot`.

| Method | Path | Role | Description |
|---|---|---|---|
| POST | `/ai/copilot` | authenticated | `{ userMessage, currentRoute, conversationHistory? }` → `{ reply }` |

## AI Services (misc.)
Smaller one-off AI helpers used inline in various pages (resume-vs-JD match
scoring, job description generation, etc.) — see
`backend/src/controllers/aiServicesController.js` for the full set.
All degrade to a clearly-labeled fallback if no `GROQ_API_KEY` /
`GEMINI_API_KEY` is configured, rather than failing the request.
