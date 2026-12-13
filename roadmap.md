# Pinball roadmap

Start with repeatable gameplay checks so future changes to physics and table layouts are easier to judge. Priorities indicate suggested order. Check off an item once its outcome has been verified.

## P1 — Measure and protect gameplay quality

- [ ] **Tune difficulty using the [baselines](docs/game-baselines.md).** Review replays of unusually short games and rarely completed shots. Compare findings with human play before setting regression thresholds. Preserve each table's intended difficulty and follow the [layout review workflow](docs/conventional-layout-guidelines.md) for geometry changes.

## Ongoing engineering work

- [ ] **Verify gallery startup on a lower-end phone.** Compare first paint, memory and preview readiness on physical hardware with the [throttled Chromium measurements](docs/game-baselines.md#gallery-startup).
