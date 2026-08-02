/**
 * Weekly Cross-Reference Report (Top-10 #10)
 * One page of numbers: retrieval, Judas FPR, seal rate, route cancel rate.
 */

import { evaluateJudasCorpus } from "./judas-corpus";
import { listHitl } from "./hitl-queue";
import { listWaves } from "./worktrees";
import { loadMemory } from "./optmem";
import { scoreDualAxis, emptyChecks } from "./thomas-checklist";

export interface OpsCounters {
  routesProposed: number;
  routesConfirmed: number;
  routesCancelled: number;
  seals: number;
  retrievalRuns: number;
  retrievalTopHitAvg: number;
}

const OPS_KEY = "spectre007-ops-counters-v1";

export function loadOps(): OpsCounters {
  if (typeof window === "undefined") {
    return {
      routesProposed: 0,
      routesConfirmed: 0,
      routesCancelled: 0,
      seals: 0,
      retrievalRuns: 0,
      retrievalTopHitAvg: 0,
    };
  }
  try {
    const raw = localStorage.getItem(OPS_KEY);
    if (raw) return JSON.parse(raw) as OpsCounters;
  } catch {
    /* fallthrough */
  }
  return {
    routesProposed: 0,
    routesConfirmed: 0,
    routesCancelled: 0,
    seals: 0,
    retrievalRuns: 0,
    retrievalTopHitAvg: 0,
  };
}

export function saveOps(c: OpsCounters) {
  if (typeof window === "undefined") return;
  localStorage.setItem(OPS_KEY, JSON.stringify(c));
}

export function bumpOps(partial: Partial<OpsCounters>) {
  const c = loadOps();
  const next = { ...c, ...partial };
  // averages need special handling
  if (partial.retrievalTopHitAvg !== undefined && c.retrievalRuns > 0) {
    const n = c.retrievalRuns + (partial.retrievalRuns ? 1 : 0);
    const runs = partial.retrievalRuns
      ? c.retrievalRuns + 1
      : c.retrievalRuns;
    next.retrievalRuns = runs;
    next.retrievalTopHitAvg =
      (c.retrievalTopHitAvg * c.retrievalRuns + partial.retrievalTopHitAvg) /
      Math.max(1, runs);
  } else {
    if (partial.routesProposed)
      next.routesProposed = c.routesProposed + partial.routesProposed;
    if (partial.routesConfirmed)
      next.routesConfirmed = c.routesConfirmed + partial.routesConfirmed;
    if (partial.routesCancelled)
      next.routesCancelled = c.routesCancelled + partial.routesCancelled;
    if (partial.seals) next.seals = c.seals + partial.seals;
    if (partial.retrievalRuns)
      next.retrievalRuns = c.retrievalRuns + partial.retrievalRuns;
  }
  saveOps(next);
  return next;
}

export function recordRetrievalHit(score01: number) {
  const c = loadOps();
  const runs = c.retrievalRuns + 1;
  const avg =
    (c.retrievalTopHitAvg * c.retrievalRuns + score01 * 100) / runs;
  saveOps({
    ...c,
    retrievalRuns: runs,
    retrievalTopHitAvg: avg,
  });
}

export interface WeeklyReport {
  weekOf: string;
  judas: {
    precision: number;
    recall: number;
    f1: number;
    fpr: number;
    total: number;
  };
  routes: {
    proposed: number;
    confirmed: number;
    cancelled: number;
    confirmRate: number;
    cancelRate: number;
  };
  seals: number;
  sealRate: number;
  retrieval: { runs: number; topHitAvg: number };
  hitl: { queued: number; approved: number; rejected: number };
  worktrees: { waves: number; greenLanes: number; redLanes: number };
  optmem: number;
  thomasDemo: ReturnType<typeof scoreDualAxis>;
  excellence: string[];
  risks: string[];
  nextCycle: string[];
}

export function buildWeeklyReport(): WeeklyReport {
  const ops = loadOps();
  const judas = evaluateJudasCorpus();
  const hitlQ = listHitl("queued").length;
  const hitlA = listHitl("approved").length;
  const hitlR = listHitl("rejected").length;
  const waves = listWaves();
  let green = 0;
  let red = 0;
  for (const w of waves) {
    for (const l of w.lanes) {
      if (l.status === "green" || l.status === "merged") green++;
      if (l.status === "red" || l.status === "aborted") red++;
    }
  }
  const proposed = ops.routesProposed;
  const confirmed = ops.routesConfirmed;
  const cancelled = ops.routesCancelled;
  const denom = Math.max(1, proposed);
  const sealRate = confirmed === 0 ? 0 : ops.seals / confirmed;

  const excellence: string[] = [];
  const risks: string[] = [];
  const nextCycle: string[] = [];

  if (judas.f1 >= 0.85) excellence.push("Judas F1 ≥ 0.85 on corpus");
  else risks.push(`Judas F1 ${(judas.f1 * 100).toFixed(0)}% — retrain patterns`);

  if (judas.falsePositiveRate > 0.15)
    risks.push(`Judas FPR ${(judas.falsePositiveRate * 100).toFixed(0)}% high`);
  else excellence.push("Judas FPR within band");

  if (cancelled / denom > 0.4)
    risks.push("High route cancel rate — SPGM matching may be noisy");
  else excellence.push("Route cancel rate acceptable");

  if (ops.seals > 0) excellence.push(`${ops.seals} seals → OptMem`);
  else nextCycle.push("Drive at least 5 seals this week");

  nextCycle.push("Wire neural embed to real model if paraphrase fails");
  nextCycle.push("Push green worktree lanes to GitHub PR template");
  nextCycle.push("Expand Judas corpus with stream-specific betrayal phrases");

  return {
    weekOf: new Date().toISOString().slice(0, 10),
    judas: {
      precision: judas.precision,
      recall: judas.recall,
      f1: judas.f1,
      fpr: judas.falsePositiveRate,
      total: judas.total,
    },
    routes: {
      proposed,
      confirmed,
      cancelled,
      confirmRate: confirmed / denom,
      cancelRate: cancelled / denom,
    },
    seals: ops.seals,
    sealRate,
    retrieval: {
      runs: ops.retrievalRuns,
      topHitAvg: ops.retrievalTopHitAvg,
    },
    hitl: { queued: hitlQ, approved: hitlA, rejected: hitlR },
    worktrees: {
      waves: waves.length,
      greenLanes: green,
      redLanes: red,
    },
    optmem: loadMemory().length,
    thomasDemo: scoreDualAxis({
      ...emptyChecks(),
      standards_tests: true,
      standards_types: true,
      standards_security: true,
      standards_a11y: true,
      spec_goal: true,
      spec_acceptance: true,
      spec_scope: true,
      spec_non_goals: true,
    }),
    excellence,
    risks,
    nextCycle,
  };
}

export function formatWeeklyMarkdown(r: WeeklyReport): string {
  return [
    `# Cross-Reference Report · week of ${r.weekOf}`,
    "",
    "## Metrics",
    `| Metric | Value |`,
    `| --- | --- |`,
    `| Judas precision | ${(r.judas.precision * 100).toFixed(1)}% |`,
    `| Judas recall | ${(r.judas.recall * 100).toFixed(1)}% |`,
    `| Judas F1 | ${(r.judas.f1 * 100).toFixed(1)}% |`,
    `| Judas FPR | ${(r.judas.fpr * 100).toFixed(1)}% |`,
    `| Route confirm rate | ${(r.routes.confirmRate * 100).toFixed(1)}% |`,
    `| Route cancel rate | ${(r.routes.cancelRate * 100).toFixed(1)}% |`,
    `| Seals | ${r.seals} (rate ${(r.sealRate * 100).toFixed(1)}%) |`,
    `| Retrieval runs | ${r.retrieval.runs} · avg top ${(r.retrieval.topHitAvg).toFixed(1)} |`,
    `| HITL Q/A/R | ${r.hitl.queued}/${r.hitl.approved}/${r.hitl.rejected} |`,
    `| Worktree waves | ${r.worktrees.waves} · green ${r.worktrees.greenLanes} · red ${r.worktrees.redLanes} |`,
    `| OptMem entries | ${r.optmem} |`,
    "",
    "## Excellent",
    ...r.excellence.map((e) => `- ${e}`),
    "",
    "## Risks",
    ...(r.risks.length ? r.risks.map((e) => `- ${e}`) : ["- None flagged"]),
    "",
    "## Next cycle",
    ...r.nextCycle.map((e) => `- ${e}`),
  ].join("\n");
}
