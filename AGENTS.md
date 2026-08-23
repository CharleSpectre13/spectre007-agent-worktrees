# Spectre007 Agent Worktrees

Open-source fleet worktree layout for Spectre Parallel Fleet Loop (SPFL).

## Cursor Cloud specific instructions

This Cloud Agent environment provisions a **user-owned PostgreSQL 16 + pgvector** cluster for the GraphRAG vector store (`migrations/0002_spectre_embeddings.sql` and `reference/`).

- Connection string: `postgresql://postgres@localhost:5432/spectre`
- Unix socket: host `/tmp`, port `5432`, user `postgres`
- `.cursor/install.sh` installs packages, initializes `$HOME/.spectre/pgdata`, and `npm ci`s the verify harness
- `.cursor/start.sh` starts Postgres, creates the `spectre` database, and applies the migration (idempotent)
- End-to-end check after boot: `cd .cursor/verify && npm run verify`
- `reference/*.ts` modules are snippets from a larger app and are not standalone-compilable; use the verify harness instead of importing them directly
- One lane per agent (`fleet/w{N}/lane-{agent}`); never share files across lanes mid-wave
