/**
 * pgvector pilot (Top-10 #9)
 * Same VectorBackend contract. Browser runs in-memory pilot that
 * emits SQL you can run against Postgres+pgvector when ready.
 */

import {
  type VectorBackend,
  type VectorHit,
  type VectorRecord,
  MemoryVectorBackend,
  embedText,
  cosineSparse,
} from "./vector-store";
import type { GraphIndex } from "./types";
import { pseudoNeuralEmbed } from "./neural-embed";

export class PgVectorPilotBackend implements VectorBackend {
  name = "pgvector-pilot-memory";
  private inner = new MemoryVectorBackend();
  /** Captured SQL for ops export */
  sqlLog: string[] = [];

  upsert(records: VectorRecord[]): void {
    this.inner.upsert(records);
    for (const r of records) {
      const emb = Array.from(pseudoNeuralEmbed(r.text));
      this.sqlLog.push(
        `-- upsert ${r.id}\nINSERT INTO spectre_embeddings (id, kind, text, embedding)\nVALUES ('${r.id.replace(/'/g, "")}', '${r.kind}', $text$, ${sqlVector(emb)})\nON CONFLICT (id) DO UPDATE SET embedding = EXCLUDED.embedding;`,
      );
    }
  }

  search(query: string, topK = 8): VectorHit[] {
    const emb = Array.from(pseudoNeuralEmbed(query));
    this.sqlLog.push(
      `-- search top ${topK}\nSELECT id, kind, text, 1 - (embedding <=> ${sqlVector(emb)}) AS score\nFROM spectre_embeddings\nORDER BY embedding <=> ${sqlVector(emb)}\nLIMIT ${topK};`,
    );
    // Local pilot still uses sparse for actual results in browser
    return this.inner.search(query, topK).map((h) => ({
      ...h,
      meta: { ...h.meta, pilot: "pgvector", note: "local stand-in" },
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

function sqlVector(v: number[]): string {
  return `'[${v.map((x) => x.toFixed(6)).join(",")}]'::vector`;
}

export const PGVECTOR_SCHEMA = `
-- Spectre007 pgvector pilot schema
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS spectre_embeddings (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  text TEXT NOT NULL,
  embedding vector(64) NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS spectre_embeddings_ivfflat
  ON spectre_embeddings
  USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 100);
`.trim();

export function pilotIndexGraph(index: GraphIndex): {
  backend: PgVectorPilotBackend;
  count: number;
  schema: string;
} {
  const backend = new PgVectorPilotBackend();
  const records: VectorRecord[] = [
    ...index.entities.map((e) => ({
      id: e.id,
      kind: "entity" as const,
      text: `${e.title} ${e.description}`,
      vector: embedText(`${e.title} ${e.description}`),
    })),
    ...index.textUnits.map((u) => ({
      id: u.id,
      kind: "textunit" as const,
      text: u.text,
      vector: embedText(u.text),
    })),
    ...index.reports.map((r) => ({
      id: r.communityId,
      kind: "report" as const,
      text: `${r.title} ${r.summary}`,
      vector: embedText(`${r.title} ${r.summary}`),
    })),
  ];
  backend.upsert(records);
  return { backend, count: backend.size(), schema: PGVECTOR_SCHEMA };
}

// silence unused if tree-shaken
void cosineSparse;
