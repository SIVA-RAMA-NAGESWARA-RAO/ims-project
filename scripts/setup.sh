#!/usr/bin/env bash
# One-command local setup for the Interview Management System.
#
# What this does:
#   1. Generates backend/.env (and frontend/.env, analytics-service/.env) from
#      their .env.example files if they don't exist yet — with REAL random
#      secrets for JWT_SECRET / REFRESH_TOKEN_SECRET, never the placeholder
#      text from the example file (using that as-is would be insecure and,
#      for a fresh MongoDB, is the kind of thing that's easy to forget to
#      change).
#   2. Starts MongoDB, Postgres, the backend, the analytics service, and the
#      frontend together via Docker Compose.
#   3. Waits for the backend to report healthy, then seeds a working admin
#      account and demo data automatically.
#
# Requirements: Docker Desktop (or Docker Engine + Compose plugin) installed
# and running. That's it — no local Node, Python, MongoDB, or Postgres
# installation needed.
#
# Usage:
#   ./scripts/setup.sh
#
# Re-running this script is safe — it won't overwrite an existing .env, and
# the seed step is idempotent (skips accounts that already exist).

set -euo pipefail
cd "$(dirname "$0")/.."

# ── Helpers ──────────────────────────────────────────────────────────────
random_secret() {
  node -e "console.log(require('crypto').randomBytes(48).toString('hex'))" 2>/dev/null \
    || openssl rand -hex 48 2>/dev/null \
    || cat /proc/sys/kernel/random/uuid 2>/dev/null \
    || date +%s%N # last-resort fallback; still better than a shared placeholder
}

info()  { echo "→ $*"; }
ok()    { echo "✓ $*"; }
warn()  { echo "! $*"; }

# ── 0. Check Docker is available ────────────────────────────────────────
if ! command -v docker >/dev/null 2>&1; then
  echo "Docker isn't installed or isn't on your PATH."
  echo "Install Docker Desktop (https://www.docker.com/products/docker-desktop/) and re-run this script,"
  echo "or see the 'Running without Docker' section in README.md for an alternative."
  exit 1
fi
if ! docker info >/dev/null 2>&1; then
  echo "Docker is installed but doesn't seem to be running. Start Docker Desktop and re-run this script."
  exit 1
fi
ok "Docker is available"

# ── 1. backend/.env ──────────────────────────────────────────────────────
FRESH_SETUP=false
if [ ! -f backend/.env ]; then
  FRESH_SETUP=true
  info "Creating backend/.env with freshly generated secrets…"
  cp backend/.env.example backend/.env
  JWT_SECRET_VALUE="$(random_secret)"
  REFRESH_SECRET_VALUE="$(random_secret)"
  # Portable in-place edit (works the same on macOS/BSD sed and GNU sed).
  sed -i.bak "s#^JWT_SECRET=.*#JWT_SECRET=${JWT_SECRET_VALUE}#" backend/.env
  sed -i.bak "s#^REFRESH_TOKEN_SECRET=.*#REFRESH_TOKEN_SECRET=${REFRESH_SECRET_VALUE}#" backend/.env
  rm -f backend/.env.bak
  ok "backend/.env created with random JWT secrets"
  warn "AI features, email, file uploads, and Zoom links stay gracefully disabled until you add their"
  warn "API keys to backend/.env — the app works fully without them, just without those extras."
else
  ok "backend/.env already exists — leaving it as-is"
fi

# ── 2. frontend/.env ─────────────────────────────────────────────────────
if [ ! -f frontend/.env ]; then
  info "Creating frontend/.env…"
  echo "VITE_API_URL=http://localhost:5000/api" > frontend/.env
  ok "frontend/.env created"
else
  ok "frontend/.env already exists — leaving it as-is"
fi

# ── 3. analytics-service/.env ────────────────────────────────────────────
if [ ! -f analytics-service/.env ]; then
  info "Creating analytics-service/.env…"
  cp analytics-service/.env.example analytics-service/.env
  ok "analytics-service/.env created"
else
  ok "analytics-service/.env already exists — leaving it as-is"
fi

# ── 4. Bring the stack up ────────────────────────────────────────────────
info "Building and starting all services (this can take a few minutes the first time)…"
docker compose up -d --build

# ── 5. Wait for the backend to be healthy ────────────────────────────────
info "Waiting for the backend to come online…"
BACKEND_READY=false
for i in $(seq 1 60); do
  if curl -sf http://localhost:5000/health >/dev/null 2>&1 || curl -sf http://localhost:5000/api/health >/dev/null 2>&1; then
    BACKEND_READY=true
    break
  fi
  sleep 2
done

if [ "$BACKEND_READY" = false ]; then
  warn "The backend didn't come up within 2 minutes. Check its logs with: docker compose logs backend"
  exit 1
fi
ok "Backend is up"

# ── 6. Seed admin account (idempotent, always safe) + demo data (destructive — first run only) ──
info "Seeding an admin account…"
docker compose exec -T backend npm run seed:admin || warn "Admin seed skipped or failed — check: docker compose exec backend npm run seed:admin"

if [ "$FRESH_SETUP" = true ]; then
  info "First-time setup detected — seeding demo accounts and sample data too…"
  docker compose exec -T backend npm run seed || warn "Demo data seed skipped or failed — you can re-run it with: docker compose exec backend npm run seed"
else
  info "Existing backend/.env found — skipping demo-data seed so any real data you have isn't wiped."
  info "(Run 'docker compose exec backend npm run seed' yourself if you do want to reset to fresh demo data.)"
fi

# ── 7. Done ───────────────────────────────────────────────────────────────
ADMIN_EMAIL_VALUE="$(grep '^ADMIN_EMAIL=' backend/.env | cut -d= -f2-)"
ADMIN_PASSWORD_VALUE="$(grep '^ADMIN_PASSWORD=' backend/.env | cut -d= -f2-)"

cat <<EOF

════════════════════════════════════════════════════════════════════════
 All set! The app is running:

   Frontend           http://localhost:5173
   Backend API        http://localhost:5000/api
   Analytics service  http://localhost:6000

 Log in as admin:
   Email:    ${ADMIN_EMAIL_VALUE}
   Password: ${ADMIN_PASSWORD_VALUE}

 Demo accounts (password123 for all, created by the first-run seed):
   hr@ims.test            (HR)
   interviewer@ims.test   (Interviewer)
   candidate@ims.test     (Candidate)

 Every login is protected by a one-time code. If you haven't set SMTP
 credentials in backend/.env, the code is printed to the backend's logs
 instead of emailed — watch for it with:
   docker compose logs -f backend

 To stop everything:   docker compose down
 To stop and wipe data: docker compose down -v
════════════════════════════════════════════════════════════════════════
EOF
