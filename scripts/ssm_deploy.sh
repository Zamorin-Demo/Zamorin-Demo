#!/usr/bin/env bash
# ============================================================================
# Zamorin Demo — on-instance deploy step (invoked via SSM RunShellScript).
#
# Usage (on the instance):  bash scripts/ssm_deploy.sh [<git-tag>]
#   no tag  -> fast-forward the current branch (main)
#   tag     -> hard-reset the working tree to that tag (reproducible deploys)
#
# Exit code 0 only when the stack is running AND /health/ready answers 200.
# On failure it prints container status + recent backend logs and exits 1, so
# the GitHub Actions job reports the real result instead of a false green.
# ============================================================================
set -euo pipefail

REPO_DIR="${REPO_DIR:-/home/ubuntu/zamorin-demo}"
TAG="${1:-}"
HEALTH_URL="${HEALTH_URL:-http://127.0.0.1:4000/health/ready}"
WAIT_SECONDS="${WAIT_SECONDS:-180}"

log() { echo "[deploy] $*"; }
fail() {
  echo "[deploy] FAILED: $*" >&2
  echo "[deploy] --- docker compose ps ---" >&2
  docker compose ps >&2 || true
  echo "[deploy] --- backend logs (tail 80) ---" >&2
  docker compose logs --tail=80 backend >&2 || true
  exit 1
}

cd "$REPO_DIR"

if [ -n "$TAG" ]; then
  log "fetching tags and resetting to $TAG"
  git fetch --tags --force --prune origin
  git rev-parse --verify "refs/tags/$TAG" >/dev/null 2>&1 || fail "tag $TAG not found on origin"
  git reset --hard "refs/tags/$TAG"
else
  log "pulling current branch (fast-forward only)"
  git pull --ff-only
fi

log "HEAD is now $(git rev-parse --short HEAD) $(git log -1 --pretty=%s)"

# Recreate backend (rebuild) and frontend (picks up Caddyfile / static changes).
log "building and starting containers"
docker compose up -d --build backend frontend

log "waiting up to ${WAIT_SECONDS}s for $HEALTH_URL"
elapsed=0
until curl -sf "$HEALTH_URL" >/dev/null; do
  if [ "$elapsed" -ge "$WAIT_SECONDS" ]; then
    fail "health check did not pass within ${WAIT_SECONDS}s"
  fi
  sleep 5
  elapsed=$((elapsed + 5))
done

log "health OK after ~${elapsed}s"
curl -s "$HEALTH_URL" | head -c 400
echo
docker compose ps

# Keep the 20 GB disk from filling up with dangling build layers.
docker image prune -f --filter "until=168h" >/dev/null 2>&1 || true
docker builder prune -f --filter "until=168h" >/dev/null 2>&1 || true

log "HEALTH_OK"
