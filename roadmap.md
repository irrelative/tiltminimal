# Pinball roadmap

Start with repeatable gameplay checks so future changes to physics and table layouts are easier to judge. Priorities indicate suggested order. Check off an item once its outcome has been verified.

## P0 — Fix known issues and reduce background work

- [ ] **Resolve four failing Shatz passes.** Run `make playtest ARGS='--suite tactics'` and inspect the diagnostic replays. The ball hits the receiving flipper before entering the opposite inlane. Check shot timing, geometry and contact physics against the [Tactics Lab contract](docs/tactics-lab-spec.md). Preserve the no-flip controls, replace the [expected failures and rebound assertion](tests/tactics-playtest.test.ts) with passing regressions, and verify all 60 cases.
- [ ] **Skip hidden debug updates.** [Play sessions](src/app/play-session.ts) format and write ball data every frame, and [the app](src/app/game-app.ts) polls debug state every 100 ms. Gate these updates on visibility while keeping scoring and controls active. Verify that opening the panel immediately shows current values.

## P1 — Measure and protect gameplay quality

- [ ] **Establish a baseline for each table.** Run `make playtest` with fixed seeds and record ball lifetime, drains within five seconds, left and right outlane drains, shot completion rates, multiball qualification where applicable, and score distributions. Save the seeds, player strategy and engine revision with each report so runs can be reproduced.
- [ ] **Tune difficulty using the baselines.** Review replays of unusually short games and rarely completed shots. Compare findings with human play before setting regression thresholds. Preserve each table's intended difficulty and follow the [layout review workflow](docs/conventional-layout-guidelines.md) for geometry changes.
- [ ] **Recover stuck balls safely.** Capture reproducible stalls and distinguish them from deliberate cradles, locks, saucer holds and balls waiting to launch. Test that recovery resumes play without awarding points, losing a ball or duplicating a multiball participant.
- [ ] **Benchmark spin and collisions.** Record rebound angles, speed and spin for repeatable rail, post and flipper contacts. Compare before and after physics changes, then run `make profile-performance` to check simulation cost.

### Continuous integration

- [ ] **Make builds reproducible.** Use `npm ci` in the [CI workflow](.github/workflows/ci.yml) and run lint, build and tests through the Makefile.
- [ ] **Catch gameplay regressions on pull requests.** Validate every built-in table and run a short seeded playtest. Schedule longer physics and gameplay runs and retain failure replays and benchmark reports.
- [ ] **Add browser coverage.** Test gallery selection, launch, flippers, pause, resume and replay retry with desktop and mobile controls. Capture deterministic screenshots at fixed game states to catch visual regressions.

## P2 — Help players understand their progress

- [ ] **Show the next objective.** Derive a short prompt from each table's current rules, such as “Hit RELEASE for multiball” on Andromeda after locking a ball. Verify that prompts update after drains and mode changes without obscuring play.
- [ ] **Add a game summary.** Show longest ball, highest-scoring shot, jackpots where applicable and the difference from the previous personal best. Capture the previous best before recording the new score.
- [ ] **Resume interrupted games.** Save a versioned local checkpoint and offer to resume paused after a reload. Test locked balls, multiball, incompatible saves and unavailable storage. Clear completed games so scores cannot be recorded twice.

## P3 — Expand practice and replay challenges

- [ ] **Practice shots on regular tables.** Extend [replay retry](docs/shareable-replays.md) and Tactics Lab with a shot picker and instant restart from a saved position. Reset ball motion, flippers and rule progress consistently on every attempt. Keep practice results separate from regular high scores.
- [ ] **Share a shot with a goal.** Build on existing seven-day replay links by attaching a success condition, such as completing an orbit. Show the goal before retry and give immediate feedback after each attempt.

## P4 — Give players reasons to return

- [ ] **Track table-specific achievements.** Start with milestones such as a first multiball or a completed target bank. Persist progress locally and verify that replay playback cannot unlock awards.
- [ ] **Offer a daily challenge.** Give players the same table, starting state, rules and attempt conditions for the day. Define how scores are compared and how engine updates affect eligibility before introducing rankings.

## Ongoing engineering work

- [ ] **Profile gallery startup on a lower-end phone.** Measure first render time, memory and downloaded JavaScript. [The gallery](src/app/table-selection.ts) draws every visible preview at board resolution. If drawing dominates, test cached thumbnails or lazy previews. If loading dominates, separate gallery metadata from on-demand table definitions.
- [ ] **Split large modules as they change.** Extract individual checks from [table analysis](src/validation/table-analysis.ts), component drawing from [board rendering](src/render/canvas-renderer-board.ts), and debug controls and replay export from [app setup](src/app/game-app.ts). Keep layout primitives, sandbox controls and audio effects independent of simulation rules. Verify each extraction against existing tests and seeded replays.
