/**
 * End-to-end verification for the Spectre007 GraphRAG pgvector store.
 *
 * This is an environment smoke test, not application code. It proves the full
 * production data path works on a fresh machine:
 *
 *   Node + TypeScript (tsx)  ->  node-postgres  ->  PostgreSQL 16 + pgvector
 *
 * It applies the repo's real migration (migrations/0002_spectre_embeddings.sql)
 * and uses the exact upsert/search SQL and 64-dim embedding algorithm shipped in
 * reference/pgvector-pilot.ts and reference/neural-embed.ts. Those reference
 * modules import sibling files that are not vendored in this repo, so the pure,
 * self-contained helpers are mirrored here verbatim rather than imported.
 */

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { Client } from "pg";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, "..", "..");

const EMBED_DIM = 64;

// --- mirrored from reference/neural-embed.ts (pseudoNeuralEmbed) -------------
function tokenize(text: string): string[] {
  return text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
}

function pseudoNeuralEmbed(text: string, dim = EMBED_DIM): Float32Array {
  const v = new Float32Array(dim);
  for (const t of tokenize(text)) {
    let h = 2166136261;
    for (let i = 0; i < t.length; i++) {
      h ^= t.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const idx = (h >>> 0) % dim;
    const sign = (h & 1) === 0 ? 1 : -1;
    v[idx]! += sign * (1 + (t.length % 5) * 0.1);
  }
  let n = 0;
  for (let i = 0; i < dim; i++) n += v[i]! * v[i]!;
  n = Math.sqrt(n) || 1;
  for (let i = 0; i < dim; i++) v[i]! /= n;
  return v;
}

// --- mirrored from reference/pgvector-pilot.ts ------------------------------
function toSqlVector(values: number[] | Float32Array): string {
  const parts: string[] = [];
  for (let i = 0; i < values.length; i++) parts.push(Number(values[i]).toFixed(6));
  return `[${parts.join(",")}]`;
}

function hashSource(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

function embedDense(text: string): Float32Array {
  return pseudoNeuralEmbed(text, EMBED_DIM);
}

const PGVECTOR_UPSERT_SQL = `
INSERT INTO spectre_embeddings (id, kind, text, embedding, meta, source_hash, updated_at)
VALUES ($1, $2, $3, $4::vector, $5::jsonb, $6, now())
ON CONFLICT (id) DO UPDATE SET
  kind = EXCLUDED.kind,
  text = EXCLUDED.text,
  embedding = EXCLUDED.embedding,
  meta = EXCLUDED.meta,
  source_hash = EXCLUDED.source_hash,
  updated_at = now();
`.trim();

const PGVECTOR_SEARCH_SQL = `
SELECT id, kind, text, meta,
       1 - (embedding <=> $1::vector) AS score
FROM spectre_embeddings
WHERE ($2::text[] IS NULL OR kind = ANY($2::text[]))
ORDER BY embedding <=> $1::vector
LIMIT $3;
`.trim();

// --- GraphRAG-style corpus (entities / text units / community reports) ------
type Kind = "entity" | "textunit" | "report" | "community" | "document" | "memory";
type Meta = { [k: string]: string | number };
interface Doc {
  id: string;
  kind: Kind;
  text: string;
  meta: Meta;
}

const CORPUS: Doc[] = [
  { id: "e1", kind: "entity", text: "pgvector HNSW cosine index for fast approximate nearest neighbor search", meta: { title: "pgvector", type: "tech", rank: 9 } },
  { id: "e2", kind: "entity", text: "GraphRAG community reports summarize entity clusters for retrieval", meta: { title: "GraphRAG", type: "method", rank: 8 } },
  { id: "e3", kind: "entity", text: "Neon serverless Postgres hosts the production vector database", meta: { title: "Neon", type: "infra", rank: 6 } },
  { id: "t1", kind: "textunit", text: "The Spectre fleet runs isolated worktree lanes and seals green results to OptMem", meta: { documentId: "d1", source: "graphrag" } },
  { id: "t2", kind: "textunit", text: "Human in the loop approval gates every launch before it can post", meta: { documentId: "d1", source: "graphrag" } },
  { id: "r1", kind: "report", text: "Vector store report: HNSW cosine retrieval with JSONB metadata filters and kind partitioning", meta: { title: "Vector Store", rank: 7, source: "graphrag" } },
  { id: "r2", kind: "report", text: "Governance report: dual-axis Thomas checklist enforces standards and spec before seal", meta: { title: "Governance", rank: 5, source: "graphrag" } },
];

function pgConfig() {
  if (process.env.DATABASE_URL) return { connectionString: process.env.DATABASE_URL };
  return {
    host: process.env.PGHOST ?? "/tmp",
    port: Number(process.env.PGPORT ?? 5432),
    user: process.env.PGUSER ?? "postgres",
    database: process.env.PGDATABASE ?? "spectre",
  };
}

async function main() {
  const client = new Client(pgConfig());
  await client.connect();
  console.log("connected:", (await client.query("SELECT version()")).rows[0].version.split(",")[0]);

  const ext = await client.query(
    "SELECT extname, extversion FROM pg_extension WHERE extname='vector'",
  );
  console.log("pgvector:", ext.rows[0]?.extversion ?? "MISSING");

  // Apply the real production migration (idempotent).
  const migration = readFileSync(
    resolve(REPO_ROOT, "migrations", "0002_spectre_embeddings.sql"),
    "utf8",
  );
  await client.query(migration);
  console.log("migration applied (migrations/0002_spectre_embeddings.sql)");

  // Fresh state for a deterministic demo.
  await client.query("DELETE FROM spectre_embeddings");

  // Upsert corpus with real 64-dim embeddings using the repo's exact SQL.
  let n = 0;
  for (const r of CORPUS) {
    await client.query(PGVECTOR_UPSERT_SQL, [
      r.id,
      r.kind,
      r.text,
      toSqlVector(embedDense(r.text)),
      JSON.stringify(r.meta),
      hashSource(r.text),
    ]);
    n++;
  }
  console.log(`upserted ${n} embeddings (dim=${EMBED_DIM})`);

  const stats = await client.query<{ kind: string; n: number }>(
    "SELECT kind, count(*)::int AS n FROM spectre_embeddings GROUP BY kind ORDER BY kind",
  );
  console.log("byKind:", Object.fromEntries(stats.rows.map((s) => [s.kind, s.n])));

  // HNSW cosine search across all kinds.
  const query = "fast vector search with hnsw cosine index";
  const qvec = toSqlVector(embedDense(query));
  const all = await client.query(PGVECTOR_SEARCH_SQL, [qvec, null, 5]);
  console.log(`\nquery: "${query}"  (top 5, all kinds)`);
  for (const row of all.rows) {
    console.log(
      `  ${Number(row.score).toFixed(4)}  [${row.kind}] ${row.id}  ${row.text.slice(0, 60)}`,
    );
  }

  // Kind-filtered search (entities + reports only) — exercises the ANY($2) path.
  const filtered = await client.query(PGVECTOR_SEARCH_SQL, [
    qvec,
    ["entity", "report"],
    3,
  ]);
  console.log(`\nquery: "${query}"  (top 3, kinds=[entity,report])`);
  for (const row of filtered.rows) {
    console.log(
      `  ${Number(row.score).toFixed(4)}  [${row.kind}] ${row.id}  ${row.text.slice(0, 60)}`,
    );
  }

  // Assertions: prove the retrieval is actually meaningful, not just non-empty.
  const errors: string[] = [];
  if (ext.rows[0]?.extversion == null) errors.push("pgvector extension missing");
  if (all.rows.length !== 5) errors.push(`expected 5 results, got ${all.rows.length}`);
  if (all.rows[0]?.id !== "e1")
    errors.push(`expected top hit e1 (pgvector HNSW), got ${all.rows[0]?.id}`);
  if (!filtered.rows.every((r) => r.kind === "entity" || r.kind === "report"))
    errors.push("kind filter leaked a non entity/report row");
  if (Number(all.rows[0]?.score) <= Number(all.rows[4]?.score))
    errors.push("scores not ranked descending");

  await client.end();

  if (errors.length) {
    console.error("\nFAIL:\n - " + errors.join("\n - "));
    process.exit(1);
  }
  console.log("\nPASS: pgvector GraphRAG store end-to-end (schema + upsert + HNSW cosine + kind filter)");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
