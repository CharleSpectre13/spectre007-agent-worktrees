/**
 * Seal → OptMem (Top-10 #1)
 * Every human Approve writes a durable L1 stack node into OptMem.
 */

import { loadMemory, remember, type MemoryEntry } from "./optmem";
import type { MissionCard } from "./command-center";

export interface SealStackNode {
  kind: string;
  label: string;
  detail: string;
}

export interface SealResult {
  entry: MemoryEntry;
  entries: MemoryEntry[];
}

export function sealToOptMem(input: {
  card: MissionCard;
  stack: SealStackNode[];
  mission?: string;
  agentName?: string;
}): SealResult {
  const trail = input.stack
    .slice(0, 8)
    .map((n) => `- [${n.kind}] ${n.label}: ${n.detail}`)
    .join("\n");

  const body = [
    `Sealed mission: ${input.card.title}`,
    `Agent: ${input.agentName ?? input.card.agentId}`,
    input.mission ? `Intent: ${input.mission}` : "",
    `Card id: ${input.card.id}`,
    "",
    "Graph stack trail:",
    trail || "(empty)",
    "",
    "Proof: human HITL approve · maker ≠ checker · free roam $0",
  ]
    .filter(Boolean)
    .join("\n");

  const entries = remember(loadMemory(), {
    kind: "decision",
    title: `Seal · ${input.card.title.slice(0, 60)}`,
    body,
    tags: [
      "seal",
      "l1",
      "proof",
      input.card.agentId,
      "hitl",
      "graph-stack",
    ],
  });

  return { entry: entries[0]!, entries };
}
