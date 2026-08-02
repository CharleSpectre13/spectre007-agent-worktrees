/**
 * Spectre GraphRAG vector store — production schema + PGlite/Neon path
 *
 * Schema: id · kind · text · vector(64) · JSONB meta · HNSW cosine
 * Browser pilot still emits SQL; server uses getSql() + real pgvector.
 */

import {
  type VectorBackend,
  type VectorHit,
  type VectorRecord,
  MemoryVectorBackend,
  embedText,
} from "./vector-store";
import type { GraphIndex } from "./types";
import { pseudoNeuralEmbed } from "./neural-embed";

export const EMBED_DIM = 64;

export type EmbeddingKind =
  | "textunit"
  | "entity"
  | "report"
  | "community"
  | "document"
  | "memory";

export interface EmbeddingMeta {
  documentId?: string;
  title?: string;
  type?: string;
  rank?: number;
  agentId?: string;
  wave?: number;
  tags?: string[];
  source?: string;
  [key: string]: string | number | string[] | undefined;
}

/** Production DDL (mirrors migrations/0002_spectre_embeddings.sql) */
export const PGVECTOR_SCHEMA = `
-- Spectre007 GraphRAG embeddings — production schema
-- JSONB meta · kind filters · HNSW cosine index
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS spectre_embeddings (
  id          TEXT PRIMARY KEY,
  kind        TEXT NOT NULL CHECK (kind IN (
                'textunit',
                'entity',
                'report',
                'community',
                'document',
                'memory'
              )),
  text        TEXT NOT NULL,
  embedding   vector(${EMBED_DIM}) NOT NULL,
  meta        JSONB NOT NULL DEFAULT '{}'::jsonb,
  source_hash TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS spectre_embeddings_kind_idx
  ON spectre_embeddings (kind);

CREATE INDEX IF NOT EXISTS spectre_embeddings_meta_gin
  ON spectre_embeddings USING gin (meta);

CREATE INDEX IF NOT EXISTS spectre_embeddings_hnsw
  ON spectre_embeddings
  USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);
`.trim();

export const PGVECTOR_UPSERT_SQL = `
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

export const PGVECTOR_SEARCH_SQL = `
SELECT id, kind, text, meta,
       1 - (embedding <=> $1::vector) AS score
FROM spectre_embeddings
WHERE ($2::text[] IS NULL OR kind = ANY($2::text[]))
ORDER BY embedding <=> $1::vector
LIMIT $3;
`.trim();

export function toSqlVector(values: number[] | Float32Array): string {
  const parts: string[] = [];
  for (let i = 0; i < values.length; i++) {
    parts.push(Number(values[i]).toFixed(6));
  }
  return `[${parts.join(",")}]`;
}

export function hashSource(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

export function embedDense(text: string): Float32Array {
  return pseudoNeuralEmbed(text, EMBED_DIM);
}

/**
 * In-browser pilot backend — sparse TF for live results + SQL log for ops.
 * Real search runs via server (PGlite/Neon) through spectre-vector server fns.
 */
export class PgVectorPilotBackend implements VectorBackend {
  name = "pgvector-pilot-memory";
  private inner = new MemoryVectorBackend();
  sqlLog: string[] = [];

  upsert(records: VectorRecord[]): void {
    this.inner.upsert(records);
    for (const r of records) {
      const emb = Array.from(embedDense(r.text));
      const meta = JSON.stringify(r.meta ?? {});
      this.sqlLog.push(
        [
          `-- upsert ${r.id}`,
          `INSERT INTO spectre_embeddings (id, kind, text, embedding, meta, source_hash, updated_at)`,
          `VALUES ('${r.id.replace(/'/g, "")}', '${r.kind}', $text$, '${toSqlVector(emb)}'::vector, '${meta.replace(/'/g, "''")}'::jsonb, '${hashSource(r.text)}', now())`,
          `ON CONFLICT (id) DO UPDATE SET embedding = EXCLUDED.embedding, meta = EXCLUDED.meta, updated_at = now();`,
        ].join("\n"),
      );
    }
  }

  search(query: string, topK = 8): VectorHit[] {
    const emb = Array.from(embedDense(query));
    this.sqlLog.push(
      [
        `-- search top ${topK} (HNSW cosine + optional kind filter)`,
        `SELECT id, kind, text, meta, 1 - (embedding <=> '${toSqlVector(emb)}'::vector) AS score`,
        `FROM spectre_embeddings`,
        `ORDER BY embedding <=> '${toSqlVector(emb)}'::vector`,
        `LIMIT ${topK};`,
      ].join("\n"),
    );
    return this.inner.search(query, topK).map((h) => ({
      ...h,
      meta: { ...h.meta, pilot: "pgvector", index: "hnsw", dim: EMBED_DIM },
    }));
  }

  size() {
    return this.inner.size();
  }

  clear() {
    this.inner.clear();
    this.sqlLog = [];
  }
}

export function graphIndexToRecords(index: GraphIndex): VectorRecord[] {
  return [
    ...index.entities.map((e) => ({
      id: e.id,
      kind: "entity" as const,
      text: `${e.title} ${e.description}`,
      vector: embedText(`${e.title} ${e.description}`),
      meta: {
        title: e.title,
        type: e.type,
        rank: e.rank,
        source: "graphrag",
      },
    })),
    ...index.textUnits.map((u) => ({
      id: u.id,
      kind: "textunit" as const,
      text: u.text,
      vector: embedText(u.text),
      meta: {
        documentId: u.documentId,
        source: "graphrag",
      },
    })),
    ...index.reports.map((r) => ({
      id: r.communityId,
      kind: "report" as const,
      text: `${r.title} ${r.summary}`,
      vector: embedText(`${r.title} ${r.summary}`),
      meta: {
        title: r.title,
        rank: r.rank,
        source: "graphrag",
      },
    })),
  ];
}

export function pilotIndexGraph(index: GraphIndex): {
  backend: PgVectorPilotBackend;
  count: number;
  schema: string;
} {
  const backend = new PgVectorPilotBackend();
  const records = graphIndexToRecords(index);
  backend.upsert(records);
  return { backend, count: backend.size(), schema: PGVECTOR_SCHEMA };
}
