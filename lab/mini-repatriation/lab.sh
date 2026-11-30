#!/usr/bin/env bash
# One-command runner for the mini-repatriation lab (Mac / Linux). Windows: lab-WINDOWS.bat
#   ./lab.sh --dry-run            whole AWS sequence against a fake local S3 (no account, no .env)
#   ./lab.sh preflight            check .env: keys, region, bucket, permissions
#   ./lab.sh                      real AWS run -> results/lab-aws.json
#   ./lab.sh --minio --cleanup    real run with MinIO in Docker as owned storage, then delete the S3 test files
#   ./lab.sh cleanup [--delete-bucket]   delete the lab's objects (and optionally the empty bucket) from S3
#   ./lab.sh local                original local demo -> results/lab-local.json
#   ./lab.sh help                 all options
# Step-by-step guide: DHARM-GUIDE.md. All the logic is in scripts/lab.mjs so it behaves the same on every OS.
# If you get "permission denied", run it as:  bash lab.sh ...
set -euo pipefail
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is not installed. Install Node.js 20 or newer (LTS) from https://nodejs.org" >&2
  echo "(Ubuntu VM: sudo snap install node --classic --channel=22), then run ./lab.sh again." >&2
  exit 1
fi
major="$(node -p 'process.versions.node.split(".")[0]')"
if [ "$major" -lt 20 ]; then
  # the AWS SDK used here (@aws-sdk/client-s3 3.11xx) requires Node.js 20+
  echo "Node.js $(node --version) is too old. Install Node.js 20 or newer (LTS) from https://nodejs.org" >&2
  echo "(Ubuntu VM: sudo snap install node --classic --channel=22), then run ./lab.sh again." >&2
  exit 1
fi
if [ ! -d node_modules/@aws-sdk/client-s3 ] && ! command -v npm >/dev/null 2>&1; then
  echo "npm is not installed (it normally comes with Node.js from nodejs.org or snap)." >&2
  exit 1
fi

exec node scripts/lab.mjs "$@"
