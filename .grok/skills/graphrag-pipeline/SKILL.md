---
name: graphrag-pipeline
description: Production implementation of the full Microsoft GraphRAG-style indexing and query pipeline (TextUnits → Extraction → Leiden communities → bottom-up reports → hybrid embeddings → Local/Global/DRIFT search). Use for building, running, or optimizing GraphRAG systems, knowledge graph indexing, community report generation, or map-reduce global search. Always activate with graph-engineering, advanced-coding, loop-engineer, and continuous-team-audit-loop. Triggers include GraphRAG indexing, community detection Leiden, community reports, global search map-reduce, entity relationship extraction pipeline.
---

# GraphRAG Pipeline — Spectre Production Skill

## Core Mandate
Deliver a complete, verifiable, continuously audited GraphRAG indexing + query system that matches or exceeds the Microsoft GraphRAG reference architecture while adding Spectre security, SDD, and self-improvement loops.

## Canonical Stages (Locked)
1. Compose TextUnits (chunk + provenance + overlap)
2. Document Processing (link TextUnits ↔ Documents)
3. Graph Extraction (Entities + Relationships + optional Claims; aggregate + summarize descriptions)
4. Graph Augmentation (Hierarchical Leiden community detection)
5. Community Summarization (bottom-up LLM reports with executive summary, findings, ranks)
6. Hybrid Embedding (TextUnits + descriptions + reports)
7. Validation & Resolution gate

Query time:
- Local Search
- Global Search (map → score → filter → reduce)
- DRIFT / Adaptive Hybrid

## Mandatory Controls
- SDD 6-element SPEC before any pipeline code.
- Independent Verifier on extraction quality and community report fidelity.
- Maker-checker separation for LLM extraction stages.
- Budget + turn caps on all LLM calls.
- External durable store for the knowledge model.
- Continuous-team-audit-loop after every full indexing run or major paradigm change.
- Behavioral baselining of extraction accuracy and token economics.

## DRIFT Search Algorithm (Locked Reference)

**DRIFT** = Dynamic Reasoning and Inference with Flexible Traversal (Microsoft Research, Oct 2024).

| Phase | Action |
|-------|--------|
| **Primer** | HyDE-expand query → top-K community reports (vector) → initial answer + follow-up questions |
| **Follow-Up** | Each follow-up runs Local Search (entities + 1–2 hop + chunks); optional new follow-ups; depth-capped (default max_iterations=2, fanout=3) |
| **Reduce** | Ranked Q/A hierarchy → synthesize final answer |

**When to use**
- Local: pure fact / single-entity
- Global: themes / QFS / whole-corpus
- **DRIFT (default for multi-hop / root-cause / diagnostic)**

**Config defaults**: primer_top_k=5, max_iterations=2, follow_up_fanout=3, entity_top_k=5, hops=2

**Empirical**: DRIFT beat Local Search ~78% comprehensiveness / ~81% diversity on AP-news local questions (Microsoft).

## Reference Implementation

Path: `artifacts/graphrag-pipeline/`
- `spec/SPEC.md` + `SPEC_CYCLE2.md` — SDD contracts
- `src/types.py` — domain objects
- `src/textunits.py` — Stage 1 chunker
- `src/graph_store.py` — in-memory adjacency store
- `src/communities.py` — **Hierarchical Leiden** (NetworkX `leiden_communities`, multi-level parent_id)
- `src/verifier.py` — **SecondaryGoalVerifier** (blocks goal-drift mutations)
- `src/neo4j_store.py` — **Neo4jGraphStore** + `VerifiedGraphStore` wrapper
- `src/local_search.py` / `global_search.py` / `drift_search.py` / `router.py`
- `tests/test_pipeline.py` + `tests/test_cycle2.py` — offline green

### Leiden (Stage 4)
```python
from src import GraphStore, assign_communities_to_store, LeidenConfig
comms = assign_communities_to_store(store, LeidenConfig(max_levels=3, max_cluster_size=10, seed=42))
```
MECE per level; finer levels carry `parent_id`.

### Neo4j + mutation gate
```python
from src import Neo4jGraphStore, VerifiedGraphStore, MutationRejected
store = Neo4jGraphStore(uri="bolt://localhost:7687", user="neo4j", password="...")
store.connect()  # requires: pip install neo4j
store.add_entity(entity, declared_goal="index entity")  # rejects misaligned goals
# or wrap memory store:
vs = VerifiedGraphStore()
vs.add_community(c, declared_goal="leiden community")
```

LLM / Embedder / Tokenizer remain injected ports. Neo4j driver is optional at import time.

### Cycle 4 — LazyGraphRAG + LightRAG dual-level
- `src/concepts.py` — NLP concept + co-occurrence (Fast/Lazy index path)
- `src/lazy_search.py` — budgeted query-time claim extraction (`SearchMode.LAZY`)
- `src/dual_level.py` — LightRAG modes: local / global / hybrid / mix / naive
- `ReindexConfig(use_nlp_concepts=True, generate_reports=False)` → Lazy index
- Router: `router.search(q, mode=SearchMode.LAZY | MIX | HYBRID | NAIVE)`

## Integration
Activate graph-engineering as parent. Use loop-engineer for the continuous re-indexing / incremental update loop. advanced-coding for any custom Leiden or graph algorithms. graphify for inspection of intermediate graphs. SDD SPEC is mandatory before extending this pipeline. All Neo4j writes require SecondaryGoalVerifier.
