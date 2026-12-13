# Seeded game baselines

Run `make playtest ARGS='--suite game --games 8 --seed 1979'`. The game-only
suite saves every replay under the output's cases directory. The report includes
the source revision, strategy, individual seeds, sorted scores and per-device
shot rates (fraction of runs hitting the device at least once). Unvisited
devices have rate zero. Scores include partial games at the 60-second cutoff.
Qualification means securing a lock or starting multiball. Tables without
locks report zero. Lifetime covers playing time through a turn-ending drain,
excluding launch waits and incomplete turns. Outlane estimates use the last
pre-drain position outside the lower pivots. Individual multiball losses do
not end a turn.

## Initial eight runs per table

Revision `d4c9e32a9b00:232d69ee347f422e`. Reactive 60 Hz controller, no aiming or nudging.

| Table                | Finished | Drains | Median seconds | ≤5s | Left | Right | Qualified | Multiball | Score range  | Unhit devices |
| -------------------- | -------- | ------ | -------------- | --- | ---- | ----- | --------- | --------- | ------------ | ------------- |
| alien-star           | 2        | 11     | 13.15          | 1   | 1    | 3     | 1         | 1         | 3510–411610  | 2             |
| just-one-more        | 1        | 12     | 12.73          | 5   | 5    | 3     | 2         | 2         | 15040–40540  | 0             |
| classic-table        | 1        | 14     | 11.81          | 3   | 6    | 3     | 0         | 0         | 10590–36710  | 0             |
| andromeda            | 6        | 19     | 5.62           | 8   | 0    | 16    | 0         | 0         | 19330–112500 | 5             |
| double-crossed       | 5        | 18     | 10.88          | 2   | 3    | 6     | 1         | 1         | 23230–61880  | 0             |
| harlem-globetrotters | 7        | 23     | 8.25           | 1   | 13   | 5     | 0         | 0         | 28200–134400 | 3             |
| starlight-em         | 7        | 38     | 7.45           | 13  | 2    | 25    | 0         | 0         | 14850–63970  | 0             |
| switchyard           | 5        | 21     | 16.43          | 5   | 4    | 8     | 0         | 0         | 8850–35620   | 0             |
| tactics-lab          | 3        | 17     | 15.68          | 3   | 6    | 5     | 0         | 0         | 0–0          | 0             |

Alien Star game 7 stopped early with a stationary ball. Andromeda and Starlight
show a right-side bias worth comparing with human launch strengths. The
[prior browser review](just-one-more-switchyard-playtest.md) used synthetic
controls. These samples cannot establish human difficulty thresholds.

## Stationary ball recovery

Alien Star game 7 (seed 862099598) previously stopped at approximately
(923, 1357). Normal gameplay now tracks each live ball in simulation time.
After three seconds within a quarter radius of
its anchor at speeds below two ball radii per second, return that ball through the shooter at 1.6 times the plunger's
maximum release speed. Wait for an idle cabinet and a clear launch position.
Waiting balls, locks, saucers and held flipper contacts are exempt. Recovery
preserves identity, score, turn and devices and emits no launch or drain event.
Movement cancels the timer. Moving loops remain diagnostic findings.

The same 72 seeded games completed the rerun without confirmed stalls.
The initial recovery pass still flagged bounded movement on Andromeda games 6 and 7.

## Rebound benchmarks

Run `make profile-performance` before and after contact changes. Compare
`contacts` against the inline Vitest snapshot. Each Tactics Lab probe runs at
240 Hz until the first positive impulse and reports outgoing speed in board
units/s, direction clockwise from +x in degrees and x/y spin in radians/s.
Review changes to the contact frame or collider before updating expectations.
The separate timing measurements depend on hardware and system load.

## Continuous integration

CI uses Node 22 and `npm ci` before the Makefile checks. Every pull request
validates all tables, runs eight games per table with seed 1979 and checks
the tactic suite. Monday at 05:17 UTC also runs the contact and timing
profile and the deep preset. Download gameplay-reports within 14 days to
inspect the run summaries and replay files, including failed runs.

Install Chromium once with `npx playwright install chromium`, then run
`make browser-test`. Playwright starts Vite, exercises desktop keyboard and
mobile touch input and compares two launch screenshots across a reload.
CI retains the images in playtest-results/browser for cross-run review.
Mobile emulation does not measure performance on physical phones.

## Gallery startup

Run `make profile-gallery` after installing Playwright Chromium. The benchmark
opens five fresh contexts against a production build on localhost with 6× CPU
throttling, a 390 × 844 viewport and device scale 2. Values below are medians.

| Measurement | Full-size previews | Lazy previews |
| --- | ---: | ---: |
| First contentful paint | 60 ms | 60 ms |
| Encoded JavaScript | 39,706 B | 39,918 B |
| Estimated canvas backing bytes | 38,880,000 | 2,193,920 |
| JS heap at sample | 2,868,508 B | 3,161,236 B |

Preview canvases now allocate near the viewport at up to twice display height.
Backing bytes estimate four bytes per pixel and exclude GPU copies. The
initial allocation dropped about 94%. First paint includes text, so it cannot
establish when every preview was drawn. Heap readings varied between runs.
These results do not establish startup latency on physical phone hardware.

## Replay review

After recovery, the 72 recorded games reproduced their final state hashes.
Andromeda game 3 drained in 3.9, 2.3 and 2.4 seconds after launch. In games
4 and 5 the reactive controller never flipped during any of the six turns.
No Andromeda run hit guard drop 6 or the lock saucer. Starlight game 5 lost
four of five turns to the right, including three turns under five seconds.

Compare human plunge strengths and feeds to the flippers before adjusting
either table. Without aimed shots, a missing lock is weak evidence for
changing guard geometry. Switchyard's passive validation probes at (796, 556)
and (796, 436) still warn about stationary balls. Keep these physical warnings
visible independently of live recovery.

Switchyard's pinned feed retained 5.7 units/s of solver velocity while its
position stayed constant. The displacement test with a two-radii/s speed
filter recovers both feeds at 60 and 120 Hz. With this correction, all 72
seeded games replayed exactly and no longer produced any issue clusters.
