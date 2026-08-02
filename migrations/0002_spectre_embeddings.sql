-- Spectre007 GraphRAG embeddings — production schema
-- JSONB meta · kind filters · HNSW cosine index
-- Requires pgvector (Neon / PGlite with @electric-sql/pglite-pgvector)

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
  embedding   vector(64) NOT NULL,
  meta        JSONB NOT NULL DEFAULT '{}'::jsonb,
  source_hash TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS spectre_embeddings_kind_idx
  ON spectre_embeddings (kind);

CREATE INDEX IF NOT EXISTS spectre_embeddings_meta_gin
  ON spectre_embeddings USING gin (meta);

-- HNSW cosine (preferred over IVFFlat for recall at our scale)
CREATE INDEX IF NOT EXISTS spectre_embeddings_hnsw
  ON spectre_embeddings
  USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);
