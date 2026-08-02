# Spectre007 Agent Worktrees

Open-source-friendly **fleet worktree layout** for Spectre Parallel Fleet Loop (SPFL).

## Layout

```text
worktrees/
  fleet/
    w{N}/
      lane-{agent}/
        MISSION.md
        patch.diff
```

## Branch naming

`fleet/w{wave}/lane-{agent}` — e.g. `fleet/w1/lane-james`

## Rules (SPFL R2 / R3)

1. One lane per agent — never share files across lanes mid-wave
2. Self-verify green (tests + typecheck + constitution hash) before human eyes
3. Dry-run merge; abort + take-done-back on conflict
4. Human seals via Thomas dual-axis + Approve → OptMem

## License

MIT — Spectre Industries / CharleSpectre
