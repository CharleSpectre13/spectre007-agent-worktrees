#!/usr/bin/env bash
# Per-boot reconciliation: start PostgreSQL, ensure the Spectre GraphRAG
# database + pgvector schema exist. Idempotent and safe to re-run.
set -euo pipefail

PG_VERSION=16
PGBIN="/usr/lib/postgresql/${PG_VERSION}/bin"
PGDATA="${HOME}/.spectre/pgdata"
PGLOG="${HOME}/.spectre/pg.log"
PGHOST="/tmp"
PGPORT=5432
DB_NAME="spectre"
REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"

if [ ! -f "${PGDATA}/PG_VERSION" ]; then
  echo "PostgreSQL data directory missing at ${PGDATA}. Run bash .cursor/install.sh first." >&2
  exit 1
fi

echo "==> Ensuring PostgreSQL is running"
if "${PGBIN}/pg_ctl" -D "${PGDATA}" status >/dev/null 2>&1; then
  echo "    already running"
else
  "${PGBIN}/pg_ctl" -D "${PGDATA}" -w -o "-p ${PGPORT}" -l "${PGLOG}" start
fi

echo "==> Waiting for readiness"
for _ in $(seq 1 30); do
  if "${PGBIN}/pg_isready" -h "${PGHOST}" -p "${PGPORT}" >/dev/null 2>&1; then
    break
  fi
  sleep 1
done
"${PGBIN}/pg_isready" -h "${PGHOST}" -p "${PGPORT}"

PSQL="${PGBIN}/psql -h ${PGHOST} -p ${PGPORT} -U postgres -v ON_ERROR_STOP=1"

echo "==> Ensuring database '${DB_NAME}' exists"
if ! ${PSQL} -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='${DB_NAME}'" | grep -q 1; then
  ${PSQL} -d postgres -c "CREATE DATABASE ${DB_NAME}"
  echo "    created"
else
  echo "    already exists"
fi

echo "==> Applying pgvector schema (migrations/0002_spectre_embeddings.sql)"
${PSQL} -d "${DB_NAME}" -qf "${REPO_ROOT}/migrations/0002_spectre_embeddings.sql" >/dev/null
echo "    schema ready"

echo "==> Spectre GraphRAG DB ready at postgresql://postgres@localhost:5432/${DB_NAME}"
