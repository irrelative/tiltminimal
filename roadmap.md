# Pinball roadmap

Start with repeatable gameplay checks so future changes to physics and table layouts are easier to judge. Priorities indicate suggested order. Check off an item once its outcome has been verified.

## P1 — Measure and protect gameplay quality

- [ ] **Tune difficulty using the [baselines](docs/game-baselines.md).** Review replays of unusually short games and rarely completed shots. Compare findings with human play before setting regression thresholds. Preserve each table's intended difficulty and follow the [layout review workflow](docs/conventional-layout-guidelines.md) for geometry changes.

## Ongoing engineering work

- [ ] **Verify gallery startup on a lower-end phone.** Compare first paint, memory and preview readiness on physical hardware with the [throttled Chromium measurements](docs/game-baselines.md#gallery-startup).
- [ ] **Split large modules as they change.** Extract individual checks from [table analysis](src/validation/table-analysis.ts), component drawing from [board rendering](src/render/canvas-renderer-board.ts), and debug controls and replay export from [app setup](src/app/game-app.ts). Keep layout primitives, sandbox controls and audio effects independent of simulation rules. Verify each extraction against existing tests and seeded replays.
