/**
 * Session replay packs (Top-10 #8)
 * Export theater log + stack + metrics as SPGM training fixtures.
 */

import type { TheaterState } from "./agent-theater";
import { evaluateJudasCorpus } from "./judas-corpus";
import { listHitl } from "./hitl-queue";
import { listWaves } from "./worktrees";
import { loadMemory } from "./optmem";

export interface ReplayPack {
  version: 1;
  exportedAt: string;
  wave: number;
  phase: string;
  statusLine: string;
  proposal: TheaterState["proposal"];
  thoughts: TheaterState["thoughts"];
  talks: TheaterState["talks"];
  stack: TheaterState["stack"];
  board: {
    cards: TheaterState["board"]["cards"];
    log: string[];
  };
  theaterLog: string[];
  judas: ReturnType<typeof evaluateJudasCorpus>;
  hitlQueued: number;
  hitlRejected: number;
  worktreeWaves: number;
  optmemCount: number;
}

export function buildReplayPack(state: TheaterState): ReplayPack {
  const judas = evaluateJudasCorpus();
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    wave: state.wave,
    phase: state.phase,
    statusLine: state.statusLine,
    proposal: state.proposal,
    thoughts: state.thoughts,
    talks: state.talks,
    stack: state.stack,
    board: {
      cards: state.board.cards,
      log: state.board.log.slice(-40),
    },
    theaterLog: state.log.slice(-80),
    judas: {
      ...judas,
      samples: judas.samples.filter((s) => !s.ok).slice(0, 20),
    },
    hitlQueued: listHitl("queued").length,
    hitlRejected: listHitl("rejected").length,
    worktreeWaves: listWaves().length,
    optmemCount: loadMemory().length,
  };
}

export function replayPackJson(state: TheaterState): string {
  return JSON.stringify(buildReplayPack(state), null, 2);
}

export function downloadReplayPack(state: TheaterState): void {
  if (typeof window === "undefined") return;
  const blob = new Blob([replayPackJson(state)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `spectre-replay-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export const REPLAY_PRINCIPLE =
  "Every session can become a training fixture. Export thoughts, talks, stack, Judas misses.";
