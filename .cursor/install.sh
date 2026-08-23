#!/usr/bin/env bash
# Idempotent dependency + toolchain setup for the Spectre007 GraphRAG stack.
#
# Provisions:
#   - PostgreSQL 16 + pgvector (the production vector store; see
#     migrations/0002_spectre_embeddings.sql and reference/spectre-vector-db.ts)
#   - A user-owned cluster under $HOME so no runtime sudo is required
#   - The end-to-end verification harness deps under .cursor/verify
#     (pins tsx + typescript locally, so no global npm state is required)
#
# Durable, source-derived state only. Per-boot service startup lives in start.sh.
set -euo pipefail

PG_VERSION=16
PGBIN="/usr/lib/postgresql/${PG_VERSION}/bin"
PGDATA="${HOME}/.spectre/pgdata"

echo "==> Installing PostgreSQL ${PG_VERSION} + pgvector"
if [ ! -x "${PGBIN}/postgres" ] || ! dpkg -s "postgresql-${PG_VERSION}-pgvector" >/dev/null 2>&1; then
  sudo apt-get update -qq
  sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq \
    "postgresql-${PG_VERSION}" \
    "postgresql-${PG_VERSION}-pgvector" \
    "postgresql-client-${PG_VERSION}"
else
  echo "    already installed"
fi

echo "==> Initializing user-owned cluster at ${PGDATA}"
mkdir -p "${HOME}/.spectre"
if [ ! -f "${PGDATA}/PG_VERSION" ]; then
  if ! "${PGBIN}/initdb" -D "${PGDATA}" -U postgres --auth=trust --encoding=UTF8 >/tmp/spectre-initdb.log 2>&1; then
    echo "    initdb failed; last 80 lines:" >&2
    tail -n 80 /tmp/spectre-initdb.log >&2 || true
    exit 1
  fi
  echo "    cluster created"
else
  echo "    cluster already exists"
fi

echo "==> Writing cluster connection config"
cat > "${PGDATA}/postgresql.auto.conf" <<EOF
port = 5432
listen_addresses = 'localhost'
unix_socket_directories = '/tmp'
EOF

echo "==> Installing verification harness dependencies (.cursor/verify)"
# tsx + typescript are pinned here as local devDependencies (node-postgres +
# TS runner), so the harness never depends on global npm state.
if [ -f "$(dirname "$0")/verify/package.json" ]; then
  if [ -f "$(dirname "$0")/verify/package-lock.json" ]; then
    ( cd "$(dirname "$0")/verify" && npm ci --silent --no-audit --no-fund )
  else
    ( cd "$(dirname "$0")/verify" && npm install --silent --no-audit --no-fund )
  fi
fi

echo "==> install.sh complete"
