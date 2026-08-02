/**
 * Thomas dual-axis checklist (Top-10 #6)
 * Standards ∥ Spec — scored form, not free text only.
 */

export type AxisKey =
  | "standards_tests"
  | "standards_types"
  | "standards_security"
  | "standards_a11y"
  | "spec_goal"
  | "spec_acceptance"
  | "spec_scope"
  | "spec_non_goals";

export interface ChecklistItem {
  key: AxisKey;
  axis: "standards" | "spec";
  label: string;
  detail: string;
}

export const THOMAS_ITEMS: ChecklistItem[] = [
  {
    key: "standards_tests",
    axis: "standards",
    label: "Tests green",
    detail: "Unit/smoke pass; no skip/force-green",
  },
  {
    key: "standards_types",
    axis: "standards",
    label: "Typecheck clean",
    detail: "tsc --noEmit / equivalent",
  },
  {
    key: "standards_security",
    axis: "standards",
    label: "No secrets / OWASP",
    detail: "No keys, injection, XSS vectors",
  },
  {
    key: "standards_a11y",
    axis: "standards",
    label: "A11y basics",
    detail: "Labels, focus, contrast on new UI",
  },
  {
    key: "spec_goal",
    axis: "spec",
    label: "Goal met",
    detail: "Ships the stated intent",
  },
  {
    key: "spec_acceptance",
    axis: "spec",
    label: "Acceptance criteria",
    detail: "Done-when checks true",
  },
  {
    key: "spec_scope",
    axis: "spec",
    label: "In scope only",
    detail: "No drive-by refactors",
  },
  {
    key: "spec_non_goals",
    axis: "spec",
    label: "Non-goals respected",
    detail: "Did not expand scope",
  },
];

export type CheckState = Record<AxisKey, boolean | null>;

export function emptyChecks(): CheckState {
  return {
    standards_tests: null,
    standards_types: null,
    standards_security: null,
    standards_a11y: null,
    spec_goal: null,
    spec_acceptance: null,
    spec_scope: null,
    spec_non_goals: null,
  };
}

export interface DualAxisScore {
  standards: number;
  spec: number;
  overall: number;
  readyToSeal: boolean;
  missing: AxisKey[];
}

export function scoreDualAxis(state: CheckState): DualAxisScore {
  const standardsKeys = THOMAS_ITEMS.filter((i) => i.axis === "standards").map(
    (i) => i.key,
  );
  const specKeys = THOMAS_ITEMS.filter((i) => i.axis === "spec").map(
    (i) => i.key,
  );

  const avg = (keys: AxisKey[]) => {
    const vals = keys.map((k) => state[k]);
    if (vals.some((v) => v === null)) return -1;
    return Math.round(
      (vals.filter((v) => v === true).length / keys.length) * 100,
    );
  };

  const standards = avg(standardsKeys);
  const spec = avg(specKeys);
  const missing = THOMAS_ITEMS.filter((i) => state[i.key] === null).map(
    (i) => i.key,
  );
  const overall =
    standards < 0 || spec < 0
      ? -1
      : Math.round((standards + spec) / 2);
  const readyToSeal =
    standards === 100 && spec === 100 && missing.length === 0;

  return { standards, spec, overall, readyToSeal, missing };
}

export const THOMAS_PRINCIPLE =
  "Standards ∥ Spec. Both axes green. Thomas never self-grades. Human seals.";
