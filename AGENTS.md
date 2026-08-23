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

## Agent Skills (FlowChartCharter + GraphRAG set)

Skills live under `.grok/skills/<name>/SKILL.md` and are available to Cursor / Grok agents in this worktree:

| Skill | Role |
|-------|------|
| `flowchartcharter-engineering` | Primary orchestration: execution-and-quality-first multi-agent state-charts (Charter owns the journey; GraphRAG is a sub-flow tool only) |
| `executive-comms-protocol` | Strict JSON performance vectors for CEO / CFO / Board / GM (no free-form NL among executives) |
| `rhythm-marker-validator` | Self-auditing ST-04 gate validators before Blackboard commit |
| `loop-engineer` | Full loop-engineering taxonomy (Contract, Verifiers, Isolation, Budget, Memory, Ops) for autonomous verified cycles |
| `graph-engineering` | Knowledge + task graph paradigm for multi-hop / global sensemaking / agent memory |
| `graphrag-pipeline` | Production Microsoft-style GraphRAG indexing + Local / Global / DRIFT query pipeline |

These skills are sourced from the FlowChartCharter agent set and the Spectre GraphRAG stack so this worktree can run both Charter-first orchestration and GraphRAG sub-flows against the provisioned pgvector cluster.
