/**
 * Neural embed adapter stub (Top-10 #2)
 * Pluggable behind VectorBackend. Browser uses deterministic
 * pseudo-neural projection (hash → dense float32). Swap for
 * real ONNX/edge model later without changing callers.
 */

import {
  type VectorBackend,
  type VectorHit,
  type VectorRecord,
  tokenize,
  MemoryVectorBackend,
} from "./vector-store";

const DIM = 64;

/** Deterministic bag → dense projection (stand-in for neural encoder) */
export function pseudoNeuralEmbed(text: string, dim = DIM): Float32Array {
  const v = new Float32Array(dim);
  const toks = tokenize(text);
  for (const t of toks) {
    let h = 2166136261;
    for (let i = 0; i < t.length; i++) {
      h ^= t.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const idx = (h >>> 0) % dim;
    const sign = (h & 1) === 0 ? 1 : -1;
    v[idx]! += sign * (1 + (t.length % 5) * 0.1);
  }
  // L2 normalize
  let n = 0;
  for (let i = 0; i < dim; i++) n += v[i]! * v[i]!;
  n = Math.sqrt(n) || 1;
  for (let i = 0; i < dim; i++) v[i]! /= n;
  return v;
}

export function denseCosine(a: Float32Array, b: Float32Array): number {
  let d = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) d += a[i]! * b[i]!;
  return Math.max(0, Math.min(1, d));
}

export class NeuralEmbedBackend implements VectorBackend {
  name = "neural-pseudo-v1";
  private dense = new Map<string, { rec: VectorRecord; emb: Float32Array }>();

  upsert(records: VectorRecord[]): void {
    for (const r of records) {
      this.dense.set(r.id, {
        rec: r,
        emb: pseudoNeuralEmbed(r.text),
      });
    }
  }

  search(query: string, topK = 8): VectorHit[] {
    const q = pseudoNeuralEmbed(query);
    const hits: VectorHit[] = [];
    for (const { rec, emb } of this.dense.values()) {
      const cosine = denseCosine(q, emb);
      if (cosine <= 0.02) continue;
      hits.push({
        id: rec.id,
        kind: rec.kind,
        text: rec.text,
        cosine,
        meta: { ...rec.meta, backend: this.name, dim: DIM },
      });
    }
    hits.sort((a, b) => b.cosine - a.cosine);
    return hits.slice(0, topK);
  }

  size() {
    return this.dense.size;
  }

  clear() {
    this.dense.clear();
  }
}

/** Hybrid: dense neural + sparse TF fallback */
export class HybridEmbedBackend implements VectorBackend {
  name = "hybrid-neural-tf";
  private neural = new NeuralEmbedBackend();
  private sparse = new MemoryVectorBackend();

  upsert(records: VectorRecord[]): void {
    this.neural.upsert(records);
    this.sparse.upsert(records);
  }

  search(query: string, topK = 8): VectorHit[] {
    const a = this.neural.search(query, topK * 2);
    const b = this.sparse.search(query, topK * 2);
    const map = new Map<string, VectorHit>();
    for (const h of a) {
      map.set(h.id, { ...h, cosine: h.cosine * 0.65 });
    }
    for (const h of b) {
      const prev = map.get(h.id);
      if (prev) {
        map.set(h.id, {
          ...prev,
          cosine: Math.min(1, prev.cosine + h.cosine * 0.35),
        });
      } else {
        map.set(h.id, { ...h, cosine: h.cosine * 0.35 });
      }
    }
    return [...map.values()]
      .sort((x, y) => y.cosine - x.cosine)
      .slice(0, topK);
  }

  size() {
    return this.neural.size();
  }

  clear() {
    this.neural.clear();
    this.sparse.clear();
  }
}

export const NEURAL_EMBED_NOTE =
  "pseudoNeuralEmbed is a deterministic stand-in. Replace NeuralEmbedBackend.encode with ONNX/transformers.js or remote API when ready — VectorBackend contract stays identical.";
