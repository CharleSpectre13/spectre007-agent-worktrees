---
name: graph-engineering
description: Enforce Graph Engineering as the primary architectural paradigm for knowledge systems, multi-hop reasoning, global sensemaking, and agent memory over traditional vector RAG. Triggers on GraphRAG, knowledge graph construction, community detection, hierarchical summaries, multi-hop causality, QFS, relational memory, DSPy computational graphs, entity-relationship extraction, Leiden/Louvain partitioning, or any request to move beyond vector similarity for complex dataset-wide queries. Always combine with advanced-agent-builder, advanced-coding, loop-engineer, and continuous-team-audit-loop. Core for DonSpectre Brain 1 (relational knowledge) and DonSpectre Brain 2 (graph-orchestrated agents).
---

# Graph Engineering — DonSpectre Standard

## Core Mandate
Replace vector-centric retrieval with explicit topological knowledge graphs for all non-local reasoning. Vector RAG is restricted to pure local fact lookup. Graph Engineering is the default for multi-hop, causal, global sensemaking (QFS), agent memory, and computational pipelines.

**Key Insight (hardwired):** Parameter scale is secondary to structural graph precision. An 8B–13B model over a clean, hierarchical knowledge graph systematically outperforms 70B+ models over noisy vector contexts.

## When This Skill Activates
- Any knowledge retrieval, agent memory design, or RAG system beyond single-document keyword lookup
- Multi-hop diagnostic or root-cause queries
- Dataset-wide theme / pattern / summarization questions
- Construction or maintenance of enterprise knowledge bases
- Agent orchestration where inter-agent or long-horizon state must be relational
- Refinement of DonSpectre Brain 1 (knowledge) or DonSpectre Brain 2 (execution) memory layers

## Five Subsystems Mapping (advanced-agent-builder alignment)
1. **Cognitive Engine & World Model** → Hierarchical knowledge graph + community reports as the authoritative world model (never context window alone).
2. **Perception & Grounding** → Entity/relationship/claim extraction + schema validation + entity resolution.
3. **Action Execution** → Graph traversal (Cypher/SPARQL/NetworkX), map-reduce over communities, local 1-2 hop expansion.
4. **Learning & Adaptation** → Dynamic graph updates, community re-clustering, trajectory → edge distillation.
5. **Inter-Agent Communication** → Typed, signed graph payloads only (no free-form chat). Shared subgraph handoffs.

## Canonical Indexing Pipeline (Production Grade)
Mandatory stages (derived from Microsoft GraphRAG + enterprise hardening):

1. **TextUnits** — Configurable chunking with provenance and overlap.
2. **Document Processing** — Link TextUnits to source documents.
3. **Graph Extraction** — LLM (or hybrid NLP) extracts Entities (title/type/description), Relationships (src/dst/description/strength), optional Claims/Covariates. Aggregate duplicates. Human schema review + automated validation required for production.
4. **Graph Augmentation** — Hierarchical Leiden (preferred) or Louvain community detection. Mutually exclusive, collectively exhaustive partitions at multiple levels.
5. **Community Summarization** — Bottom-up LLM community reports (executive summary, key findings, entity breakdown, importance ranks). Pre-generate offline.
6. **Hybrid Embedding** — Embed TextUnits, entity/relationship descriptions, and community reports for hybrid local+global retrieval.
7. **Validation & Resolution** — Entity resolution, consistency checks (sheaf cohomology style), quality gates.

Zero-shot end-to-end generation is insufficient; enforce validation rules and periodic human schema review.

## Three Search Paradigms (Mandatory Selection)
| Paradigm     | Query Type                  | Context Source                          | Mechanism                                      |
|--------------|-----------------------------|-----------------------------------------|------------------------------------------------|
| Local        | Fact / entity constrained   | Target nodes + 1-2 hop edges + TextUnits | Graph traversal + localized generation         |
| Global       | QFS / themes / patterns     | Hierarchical community reports          | Parallel map-reduce over reports (score → filter → reduce) |
| DRIFT / Hybrid | Multi-hop diagnostic / root-cause | Community summaries + local subgraphs | Adaptive vector community ID → iterative expansion |

Default to Global or DRIFT for any dataset-wide or causal query. Local only for pure lookup.

## Empirical Performance Invariants (Hardwired)
- GraphRAG achieves substantially higher win rates (paper: 72–83% comprehensiveness, 62–82% diversity vs vector baselines) on global sensemaking.
- Up to 85–97% reduction in online query tokens via pre-computed community summaries.
- Offline indexing cost higher; online cost and hallucination rate dramatically lower.
- Explicit edges bound factual accuracy; eliminate "lost-in-the-middle" and relational inference errors.

## Memory Architecture (DonSpectre Brain 1 + DonSpectre Brain 2)
- **DonSpectre Brain 1 (Relational Knowledge)**: Authoritative hierarchical knowledge graph + community reports + sheaf consistency. Primary store for durable facts, causal chains, domain ontology.
- **DonSpectre Brain 2 (Execution)**: Computational graph of agents/modules (DSPy-style typed signatures). LLM is one parameterized node, not the architecture. Feedback loops and verifiers are first-class edges.
- Hybrid embeddings (KEPLER-style) allowed for initial retrieval into the graph.
- Never allow context window to be the primary or sole memory.

## Security & Quality Gates (OWASP + SDD)
- Schema-validated extraction only.
- Secondary goal verifier on any graph mutation or high-impact traversal.
- Runtime attestation of extraction prompts and community algorithms.
- Independent Verifier agent for community report quality and CDR = 0%.
- Continuous-team-audit-loop after every indexing or major query paradigm change.

## Integration Rules
- Always activate with advanced-agent-builder (5 subsystems + NHI + baselining).
- Pair with loop-engineer for continuous graph update / re-clustering loops.
- Use graphify for rapid visualization and human inspection of subgraphs.
- SDD mandatory for any multi-file graph pipeline or agent memory redesign (6-element SPEC).
- advanced-coding for formal graph invariants, Leiden implementations, dual-number optimization of community parameters if needed.
- Prefer external graph stores (Neo4j, NetworkX for research, etc.) over pure in-memory for production durability.

## Do's and Don'ts
**Do**:
- Pre-generate hierarchical community reports offline.
- Use map-reduce with helpfulness scoring for global answers.
- Maintain provenance from TextUnit → Entity → Community.
- Offload multi-hop and entity disambiguation to the graph.
- Treat pipelines as computational graphs (DSPy/STORM inspiration).

**Don't**:
- Default to vector RAG for multi-hop or global questions.
- Rely on self-attention alone for relational inference.
- Allow unconstrained zero-shot graph generation without validation.
- Let context window replace the knowledge graph.
- Skip hierarchical community structure for large corpora.

## Creation / Refinement Workflow
1. Produce SDD SPEC with explicit outcomes for the graph (entities, relations, community levels, verification).
2. Implement extraction + Leiden under isolation (worktrees).
3. Generate and validate community reports.
4. Wire Local / Global / DRIFT search.
5. Install continuous update loop (loop-engineer).
6. Audit with continuous-team-audit-loop + independent Verifier.
7. Hardwire metrics (win rate, token reduction, CDR, SQI) into behavioral baseline.

This skill elevates DonSpectre Corp knowledge systems and agent fleets to Graph Engineering standard. Structural precision over parameter scale. Explicit topology over metric proximity.
