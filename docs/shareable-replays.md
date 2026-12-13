# Shareable replays

Pause on a playable table or finish the game, then choose **Practice / Share replay**. The
editor opens with approximately the last eight seconds from the current recording
segment. Trim it to 1–12 seconds. Scrub to a frame with a live ball and set the
retry start, then create and copy the link. Pauses, ball resets, and new games
define recording boundaries. The editor can use the segment immediately before
a pause, including the state before a partial plunger pull gets canceled.

Recipients can watch or scrub the exact recorded inputs. **Try this shot**
restores the selected live-ball state and enables normal keyboard and touch
controls. **Retry again** restores the same state and **Watch replay** returns to
the original clip. Practice ends when the last live ball drains and does not
record high scores or ordinary game analytics. The gallery's Switchyard shot is
bundled with the app and works without an API.

## Link storage and compatibility

Player links are anonymous and unlisted. Anyone with the link can watch or retry
for seven days. The Worker stores the minimum playback payload in D1 and deletes
expired rows daily. The payload includes the table ID, initial physics and rules
state, frame timings, input transitions, retry frame, and final state hash. It
contains no custom board data or executable code.

Update the simulation compatibility version in `src/replay/clip.ts` when a physics,
rules, state, or table change affects reproduction. Review the Switchyard demo
whenever the compatibility version changes. The viewer checks the final state
hash with rounded physics values for cross-browser playback and offers a link to the normal table if verification fails.

Use `make preview-cloudflare` to try the share API against local D1. The Vite dev
server can open the bundled demo. `make deploy` applies the D1 migration before
publishing the Worker. After rollout, open the demo and publish and retry a newly
created clip on the deployed origin.

Aggregate publish, open, and retry counts are stored in `replay_counts` by UTC
day. They contain no replay IDs, player identifiers, or recorded inputs. Query
`SELECT day, event, total FROM replay_counts ORDER BY day DESC, event` in D1 to
review usage.

## Local practice and optional goals

Pause after a shot on any table, move Preview to a live frame and choose
**Set retry start to preview**. Choose a goal or free practice and press
**Practice shot**. **Restart shot** clones the same ball motion, flippers,
devices and rule progress each time. Closing returns to the paused game.
Practice runs locally without uploading, changing scores or saving progress.

**Create link** includes the selected goal with the seven-day clip. The
viewer shows it before retry. A device goal requires a matching event during
the attempt. Survival requires ten seconds of live play without a turn-ending
drain. The attempt stops and reports success or a miss. Goals are limited to
supported devices on the recorded table and survival. They do not affect
playback or replay verification.

The underlying game stays suspended while the editor is open, including
after game over. Plunging in practice cannot start a new scored game.
Closing the editor restores the prior pause or game-over controls.
