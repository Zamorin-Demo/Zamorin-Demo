#!/usr/bin/env bash
# ============================================================================
# Zamorin Demo — Tag-based deploy to EC2 via SSM (run from your laptop)
# Usage: ./scripts/deploy.sh <tag>   e.g. ./scripts/deploy.sh v0.3.2-demo
#
# Sends one SSM RunShellScript that resets /home/ubuntu/zamorin-demo to the tag
# and runs scripts/ssm_deploy.sh (build + health gate). Exits non-zero when the
# remote command fails, so it is safe to chain in CI or a release checklist.
# ============================================================================
set -euo pipefail

TAG="${1:?Usage: $0 <git-tag>  (e.g. v0.3.2-demo)}"
REGION="${AWS_REGION:-ap-south-1}"
INSTANCE_ID="${EC2_INSTANCE_ID:?Set EC2_INSTANCE_ID env var}"
DEMO_URL="${DEMO_URL:-https://13-202-144-116.sslip.io}"

if [[ ! "$TAG" =~ ^v[0-9A-Za-z._-]+-demo$ ]]; then
  echo "ERROR: tag '$TAG' does not look like a v*-demo deployment tag" >&2
  exit 1
fi

if [[ -n "$(git status --porcelain --untracked-files=no)" ]]; then
  echo "WARNING: working tree has uncommitted changes; deploying the remote tag anyway." >&2
fi

echo "=== Deploying tag $TAG to $INSTANCE_ID ($REGION) ==="

REMOTE_CMD="cd /home/ubuntu/zamorin-demo \
  && git fetch --tags --force --prune origin \
  && git reset --hard refs/tags/${TAG} \
  && bash scripts/ssm_deploy.sh ${TAG}"

PARAMS_FILE="$(mktemp)"
trap 'rm -f "$PARAMS_FILE"' EXIT
jq -n --arg cmd "$REMOTE_CMD" '{commands: [$cmd]}' > "$PARAMS_FILE"

COMMAND_ID=$(aws ssm send-command \
  --instance-ids "$INSTANCE_ID" \
  --document-name "AWS-RunShellScript" \
  --comment "deploy ${TAG} (local laptop deploy)" \
  --timeout-seconds 1800 \
  --parameters "file://${PARAMS_FILE}" \
  --region "$REGION" \
  --query "Command.CommandId" --output text)

echo "--- SSM command: $COMMAND_ID ---"

STATUS=Pending
for _ in $(seq 1 120); do
  STATUS=$(aws ssm get-command-invocation --command-id "$COMMAND_ID" \
    --instance-id "$INSTANCE_ID" --region "$REGION" \
    --query "Status" --output text 2>/dev/null || echo Pending)
  case "$STATUS" in Success|Failed|Cancelled|TimedOut) break ;; esac
  sleep 10
done

echo "--- stdout ---"
aws ssm get-command-invocation --command-id "$COMMAND_ID" --instance-id "$INSTANCE_ID" \
  --region "$REGION" --query "StandardOutputContent" --output text || true
echo "--- stderr ---"
aws ssm get-command-invocation --command-id "$COMMAND_ID" --instance-id "$INSTANCE_ID" \
  --region "$REGION" --query "StandardErrorContent" --output text || true

if [ "$STATUS" != "Success" ]; then
  echo "=== Deploy FAILED (status: $STATUS) ===" >&2
  exit 1
fi

echo "=== Deploy complete: $DEMO_URL ==="
