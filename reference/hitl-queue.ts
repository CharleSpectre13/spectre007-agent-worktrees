/**
 * Andrew HITL content queue (Top-10 #4)
 * Never auto-post. Drafts enter queue; human approve/reject trains voice lock.
 */

export type HitlStatus = "queued" | "approved" | "rejected";

export interface HitlDraft {
  id: string;
  agentId: string;
  title: string;
  body: string;
  channel: "x" | "discord" | "stream" | "other";
  status: HitlStatus;
  rejectReason?: string;
  createdAt: number;
  resolvedAt?: number;
}

const STORAGE_KEY = "spectre007-hitl-queue-v1";

function load(): HitlDraft[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as HitlDraft[]) : [];
  } catch {
    return [];
  }
}

function save(items: HitlDraft[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

export function listHitl(status?: HitlStatus): HitlDraft[] {
  const all = load();
  return status ? all.filter((d) => d.status === status) : all;
}

export function enqueueDraft(input: {
  title: string;
  body: string;
  channel?: HitlDraft["channel"];
  agentId?: string;
}): HitlDraft {
  const draft: HitlDraft = {
    id: `hitl-${Math.random().toString(36).slice(2, 9)}`,
    agentId: input.agentId ?? "andrew",
    title: input.title,
    body: input.body,
    channel: input.channel ?? "x",
    status: "queued",
    createdAt: Date.now(),
  };
  save([draft, ...load()].slice(0, 100));
  return draft;
}

export function approveDraft(id: string): HitlDraft | null {
  const all = load();
  const i = all.findIndex((d) => d.id === id);
  if (i < 0) return null;
  const d = { ...all[i]!, status: "approved" as const, resolvedAt: Date.now() };
  all[i] = d;
  save(all);
  return d;
}

export function rejectDraft(id: string, reason: string): HitlDraft | null {
  const all = load();
  const i = all.findIndex((d) => d.id === id);
  if (i < 0) return null;
  const d = {
    ...all[i]!,
    status: "rejected" as const,
    rejectReason: reason,
    resolvedAt: Date.now(),
  };
  all[i] = d;
  save(all);
  return d;
}

/** Voice-lock training signal from rejects */
export function voiceLockHints(): string[] {
  return listHitl("rejected")
    .slice(0, 10)
    .map((d) => d.rejectReason || "unspecified")
    .filter(Boolean);
}

export function draftFromMission(mission: string): HitlDraft {
  return enqueueDraft({
    title: `Draft · ${mission.slice(0, 48)}`,
    body: [
      "— voice-locked draft (HITL required) —",
      "",
      mission,
      "",
      "#D4G #SpectreIndustries",
      "",
      "(Queue only. Never auto-post.)",
    ].join("\n"),
    channel: "x",
    agentId: "andrew",
  });
}

export const HITL_PRINCIPLE =
  "Andrew drafts. Human posts. Rejects become voice-lock training. Auto-post is betrayal.";
