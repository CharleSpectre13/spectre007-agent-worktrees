/**
 * Server-side Spectre vector DB — real pgvector via PGlite (local) or Neon.
 * Uses HNSW cosine + JSONB meta + kind filters.
 */

import { getSql, dbSource } from "@/lib/db";
import type { GraphIndex } from "./types";
import {
  EMBED_DIM,
  PGVECTOR_SCHEMA,
  PGVECTOR_SEARCH_SQL,
  PGVECTOR_UPSERT_SQL,
  embedDense,
  graphIndexToRecords,
  hashSource,
  toSqlVector,
  type EmbeddingKind,
} from "./pgvector-pilot";
import type { VectorHit } from "./vector-store";

export interface UpsertEmbeddingInput {
  id: string;
  kind: EmbeddingKind;
  text: string;
  meta?: Record<string, string | number | boolean | null>;
}

export interface VectorSearchOptions {
  topK?: number;
  kinds?: EmbeddingKind[];
}

export interface VectorSearchRow {
  id: string;
  kind: string;
  text: string;
  meta: Record<string, string | number | boolean | null> | null;
  score: number;
}

export interface VectorDbStats {
  backend: "pglite" | "neon";
  count: number;
  byKind: Record<string, number>;
  dim: number;
  index: "hnsw";
  schemaReady: boolean;
}

function asMetaJson(
  meta?: Record<string, string | number | boolean | null>,
): string {
  return JSON.stringify(meta ?? {});
}

function flattenMeta(
  meta: unknown,
): Record<string, string | number | boolean | null> {
  if (!meta || typeof meta !== "object") return {};
  const out: Record<string, string | number | boolean | null> = {};
  for (const [k, v] of Object.entries(meta as Record<string, unknown>)) {
    if (
      typeof v === "string" ||
      typeof v === "number" ||
      typeof v === "boolean" ||
      v === null
    ) {
      out[k] = v;
    } else if (Array.isArray(v)) {
      out[k] = v.map(String).join(",");
    } else if (v !== undefined) {
      out[k] = String(v);
    }
  }
  return out;
}

export async function ensureVectorSchema(): Promise<void> {
  const sql = await getSql();
  try {
    await sql.query(`CREATE EXTENSION IF NOT EXISTS vector`);
  } catch {
    /* Neon may need superuser; migration usually applied */
  }
  await sql.query(`
    CREATE TABLE IF NOT EXISTS spectre_embeddings (
      id          TEXT PRIMARY KEY,
      kind        TEXT NOT NULL,
      text        TEXT NOT NULL,
      embedding   vector(${EMBED_DIM}) NOT NULL,
      meta        JSONB NOT NULL DEFAULT '{}'::jsonb,
      source_hash TEXT,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
}

export async function upsertEmbeddings(
  rows: UpsertEmbeddingInput[],
): Promise<number> {
  if (!rows.length) return 0;
  await ensureVectorSchema();
  const sql = await getSql();
  let n = 0;
  for (const row of rows) {
    const emb = toSqlVector(embedDense(row.text));
    await sql.query(PGVECTOR_UPSERT_SQL, [
      row.id,
      row.kind,
      row.text,
      emb,
      asMetaJson(row.meta),
      hashSource(row.text),
    ]);
    n += 1;
  }
  return n;
}

export async function searchEmbeddings(
  query: string,
  opts: VectorSearchOptions = {},
): Promise<VectorHit[]> {
  await ensureVectorSchema();
  const sql = await getSql();
  const topK = opts.topK ?? 8;
  const emb = toSqlVector(embedDense(query));
  const kinds = opts.kinds?.length ? opts.kinds : null;

  const rows = await sql.query<VectorSearchRow>(PGVECTOR_SEARCH_SQL, [
    emb,
    kinds,
    topK,
  ]);

  return rows.map((r) => {
    const score = Number(r.score) || 0;
    return {
      id: r.id,
      kind: r.kind as VectorHit["kind"],
      text: r.text,
      cosine: score,
      meta: {
        ...flattenMeta(r.meta),
        backend: dbSource,
        index: "hnsw",
        dim: EMBED_DIM,
        score,
      },
    };
  });
}

export async function indexGraphToVectorDb(
  index: GraphIndex,
): Promise<{ count: number; backend: string }> {
  const records = graphIndexToRecords(index);
  const n = await upsertEmbeddings(
    records.map((r) => ({
      id: r.id,
      kind: r.kind as EmbeddingKind,
      text: r.text,
      meta: flattenMeta(r.meta),
    })),
  );
  return { count: n, backend: dbSource };
}

export async function vectorDbStats(): Promise<VectorDbStats> {
  await ensureVectorSchema();
  const sql = await getSql();
  const total = await sql.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM spectre_embeddings`,
  );
  const by = await sql.query<{ kind: string; n: number }>(
    `SELECT kind, count(*)::int AS n FROM spectre_embeddings GROUP BY kind`,
  );
  const byKind: Record<string, number> = {};
  for (const row of by) byKind[row.kind] = row.n;
  return {
    backend: dbSource,
    count: total[0]?.n ?? 0,
    byKind,
    dim: EMBED_DIM,
    index: "hnsw",
    schemaReady: true,
  };
}

export async function clearEmbeddings(): Promise<void> {
  await ensureVectorSchema();
  const sql = await getSql();
  await sql.query(`DELETE FROM spectre_embeddings`);
}

export { PGVECTOR_SCHEMA, EMBED_DIM };
