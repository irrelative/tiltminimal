# Advanced flipper skills

Every built-in table must provide the core control skills below through ordinary
flipper and nudge inputs. These are physical opportunities from suitable incoming
balls, not a command that performs a move, a guaranteed save, or an assertion that
every feed works. The same contact solver runs in Game and the Physics sandbox.

## Required skills

| Skill                                 | Player action and expected outcome                                                                                                                          | Coverage                                                                                                                |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Cradle / hold catch                   | Hold the flipper; a suitable return loses normal speed, rolls to the heel, and stays controllable.                                                          | Every flipper; all declared held feeds and release checks.                                                              |
| Controlled release shot               | Lower a cradled flipper, let the ball advance, then flip. Release timing changes the outgoing shot.                                                         | Two different shot timings on every flipper reach 220 units upfield without an active sling kick.                       |
| Dead bounce / dead flip / bounce pass | Leave the source flipper down and let its rubber rebound send the ball toward an opposite flipper.                                                          | Every flipper, two incoming speeds, no flipper or nudge input and no powered sling.                                     |
| Bump pass                             | Release a cradle and give one forward nudge as the ball rolls down the lowered flipper; hold the opposite flipper to catch the transfer. No source re-flip. | All 17 flippers across eight tables; stable receiver catch, no post/sling contact, and an unnudged control.             |
| Post pass                             | Briefly release and re-flip a cradle into the passive lower sling post, transferring to a held receiver.                                                    | At least one transfer on every table; existing multi-timing post-contact and stable-catch tests.                        |
| Live catch                            | Raise the flipper so a descending ball meets the end of the upstroke; absorb the impact and roll into a cradle.                                             | Every flipper, three incoming speeds, early/late controls, stable catch and release.                                    |
| Drop catch                            | Release a raised flipper as the descending ball arrives; the retreating surface reduces the rebound and leaves a slower ball to play.                       | Every flipper, three incoming speeds; compare with releasing too early. A drop catch is not an automatic held cradle.   |
| Slap save                             | Time a lateral nudge and flip near a lower tip to return a marginal center-drain ball upfield.                                                              | Every table: the same feed drains without input and with the selected flip alone, but is saved by the timed nudge/flip. |

The distinction between a held catch and a live catch matters. An early raised
flipper may eventually cradle a ball, but that does not establish that its
end-of-stroke timing can kill an impact. Live-catch tests require first-contact
speed below 100 units/s, followed by a stable 0.5-second cradle; early and late
controls have substantially more residual speed.

## Table coverage and geometry

| Table                | Cradles, shots, dead bounces, live and drop catches | Post-pass routes                       | Slap-save sample |
| -------------------- | --------------------------------------------------- | -------------------------------------- | ---------------- |
| Switchyard           | Both flippers                                       | Left ↔ right                           | Left lower tip   |
| Classic              | Both flippers                                       | Left ↔ right                           | Left lower tip   |
| Double Crossed       | Both flippers                                       | Left ↔ right                           | Left lower tip   |
| Starlight EM         | Both flippers                                       | Left ↔ right                           | Left lower tip   |
| Harlem Globetrotters | All three flippers                                  | Upper-left → right; right → lower-left | Lower-left tip   |
| Andromeda            | Both flippers                                       | Right → left                           | Left lower tip   |

Harlem's two left flippers share the left input. Dead bounces can reach a
different opposite-side receiver as incoming speed changes. Andromeda has no
conventional left return or adjacent lower-left sling post. Neither table gains
invented posts to make every direction identical. Every table offers the core
moves, with direction and opportunity determined by its actual geometry. See
[post passes](post-pass-spec.md) for the exact transfer timings and limitations.

## Shared live-catch contact model

The previous solver supported stationary held catches but could launch a ball
that arrived during the last part of the upstroke. Even a momentarily softened
impact could be kicked away by the remaining bat travel.

A live catch now requires all of the following:

- An engaged flipper still completing an upstroke, within 0.08 radians (4.6°)
  of its active stop; contact must also occur in that final angular region.
- Top-face contact between 15% and 85% of flipper length.
- Incoming normal speed over 200 units/s toward the bat, measured against the
  table, and total ball speed no greater than the existing 1100-unit/s limit.
  An outgoing shot or a slow cradle tap does not qualify.

The existing rolling-contact response absorbs normal speed and damps the
incoming tangential motion. A per-ball `liveCatchFlipper` contact marker lets
that ball follow the final bat motion and continue rolling toward the heel.
The marker does not steer a free ball: release, separation by more than four
units beyond contact, leaving the supported face, an underside contact, or
excessive speed clears it. It is independent for each multiball ball and is
preserved by normal state cloning. It does not lock the flipper or the ball.
Resting face/heel support uses the shared impulse/friction solver before
position integration. Only actual rubber overlap receives position correction;
the heel never pushes a ball uphill or assigns resting position/rolling spin.
See [flipper resting contacts](flipper-resting-contact-spec.md).

After lowering the support pocket, the 120 Hz cradle-release shot samples use
frames 33/35, except Andromeda's left bat (35/36) and Harlem's lower-left bat
(43/45). Bump passes use 27/29 on conventional tables, 28/30 on Alien Star and
Andromeda; Harlem uses 5/7, 22/24 and 6/9 for its three bats respectively. Each
retains the existing clean-transfer and unnudged-control requirements.

This is a bounded 2D approximation of rubber/end-stop absorption. Ordinary
shots, passive restitution, nudge strength, and table geometry are unchanged.
Drop catches use the moving-surface solver, and dead bounces use passive
flipper rubber.

## Short strokes and drop catches

Q and E (or **Short L** and **Short R** on touch) give the left and right
flippers a limited 0.5-radian stroke, about 29 degrees. A normal flipper press
takes priority and completes the full stroke. The short stroke uses the same
collision solver, so release timing, ball position, and table geometry determine
the shot.

On Alien Star, start from a settled left cradle with the right flipper down.
Release the left flipper, wait about 450 ms, and hold **Q** or **Short L** until
the ball leaves. Tests with holds from 100 ms to one second light the spinner
from the same cradle at 60 and 120 Hz without a right-flipper contact. The short
stroke also reaches the opposite inlane from documented feeds on Classic and
Double Crossed. The four standard-button Tactics Lab Shatz samples still have
their separate expected failures.

The return stroke moves at 75% of the powered angular speed. A descending ball
that meets the retreating top face has zero normal restitution for that contact.
Gentle contacts at the lower stop retain their existing dead-bounce response. Near the heel on Alien Star, adjacent release timings at 60 and 120 Hz
produce softer impacts than releasing early. A drop catch remains timing- and
position-dependent, especially farther from the heel.

## Hard dead bounces

For hard impacts on a lowered flipper's top face, the solver blends from its
low-speed bat response toward a rigid mechanical stop. The blend starts at
1,000 units/s of closing speed along the contact normal and finishes at 1,200.
As the stop takes the load, the effective surface mass increases, restitution
falls toward a maximum of 0.66 before compliance, and the rolling slope assist
fades out. The existing spin and tangential friction still apply. The speed
thresholds and restitution are tuning values for this 2D model. Speed-dependent
rubber elasticity has precedent in
[Visual Pinball's flipper documentation](https://github.com/vpinball/vpinball/blob/master/docs/PhysicsPM5.txt).

Alien Star regressions cover a high heel drop and the actual saucer eject. The
high drop loses normal speed at impact. The saucer feed hits the lowered left
tip, lifts across the center, and reaches the lowered right bat with no input.
The revised Switchyard left-to-Cargo sample uses a direct shot from a nearby
cradle release. Its former timing relied on a high-speed rebound off the right
bat.

## Verified bump passes

A bump pass uses the cabinet nudge, not a small flipper-button tap. From a cradle,
hold the receiving flipper up, release the source, then briefly press **Space**
(forward nudge) as the ball rolls down it. Leave the source down. Timing depends
on the table; a late bump may miss the receiver or run into a post.

`tests/bump-passes.test.ts` starts from a physically settled cradle and uses full
board geometry at 120 Hz. It checks these release-to-nudge delays (zero-based
frames), without changing velocity, geometry, or physics parameters:

| Table                    | Verified delays            | Transfers                                                  |
| ------------------------ | -------------------------- | ---------------------------------------------------------- |
| Classic and Starlight EM | 12, 13 frames (100–108 ms) | Left ↔ right                                               |
| Double Crossed           | 12, 14 frames (100–117 ms) | Left ↔ right                                               |
| Andromeda                | 13, 14 frames (108–117 ms) | Left ↔ right                                               |
| Harlem Globetrotters     | 4, 6 frames (33–50 ms)     | Upper-left → right; right → lower-left; lower-left → right |

Each transfer must settle on the receiver for 60 consecutive frames (0.5 seconds)
within three seconds. The trajectory must avoid scoring events, posts and sling
rubber, distinguishing it from a post pass or powered sling rebound. Releasing
without the bump must fail to produce that stable catch. Double Crossed also
checks a frame-16 late bump that fails. These are verified opportunities, not
a guarantee for every incoming ball or input timing. Both Harlem left flippers
continue sharing the left input.

The existing shared physics already supports this move; this feature adds named
regression coverage and documentation, with no assistance or physics changes.
Tap/flick passes remain separate and are not verified by these nudge tests.

## Additional techniques

Tap/flick passes, ski/rollover passes, alley passes (Shatzing), loop passes,
post catches, and multiball cradle separation are useful further techniques,
but are not universal acceptance requirements in this change. Their complete
outcomes depend on lane mouths, return momentum, particular posts or orbits,
and/or multiple balls. They should receive named trajectory tests before being
advertised as supported on a particular table. A successful post pass is not
used as proof of an unrelated tap pass. Airborne moves require a vertical ball
model that this 2D game does not have; death saves and bangbacks are outside the
core control contract.

## Regression scenarios and review

`tests/flipper-skills.test.ts` exercises full built-in board geometry. Falling
feeds start 65 units above the nominated face, clear of solids, with no spin:

- Dead bounce: 40% along the resting bat, at 400 and 600 units/s.
- Live catch: 65% along the raised bat, at 575, 600, and 625 units/s. Press after
  eight 120 Hz frames, or seven on Harlem's longer stroke. Compare zero-frame
  and 13-frame presses using the same feed.
- Drop catch: 20% along the raised bat, the same three speeds, release after
  ten frames. First contact must occur while the bat is retreating or reaching
  its lower stop, within three frames; residual speed is compared with an
  early-release control. The following 0.1 seconds must include speed below
  300 units/s, rather than counting an unrelated later rebound.
- Slap save: start 20 units inward of the resting tip and 80 above it at
  600 units/s. Nudge at frame six, flip at frame 12 (10 for Harlem's lower-left).

`tests/live-catch-contact.test.ts` checks release/separation/underside/fast-ball
rejection and per-ball ownership. Existing post-pass, inlane, center-drain,
underside-collision, multiball, and scoring-route regressions remain required.
Run `make test`, `make build`, `make lint`, all-table deep validation with
`--fail-on-warnings`, and `make playtest-classic` after shared contact changes.
Browser review must replay representative incoming feeds with the actual
renderer and input transitions. Automated trajectories establish those samples,
not a universal human timing window.

## Sources

[Jack Danger's Dead Flip tutorials](https://www.deadflip.com/tutorials/) identify
and demonstrate the major control techniques. [Pinball News, Skill Shots](https://www.pinballnews.com/learn/skills/index.html)
explains bounce passes, post passes, and drop catches. [Part two](https://www.pinballnews.com/learn/skills/index2.html)
describes raising the flipper into a timed catch and momentum-dependent flipper
passes. These are technique references, not numerical calibration data for our
solver thresholds.

## Verification record

All 368 tests pass with the normal `make test` command; production build and
lint also pass. All five tables pass
layout, geometry, and deep-playability validation without errors or warnings.
Browser review replayed live catches and releases on all 13 flippers, plus
representative dead bounces and drop catches on each table, using a temporary
harness with the actual renderer, collision overlay, and normal input changes.
The harness is not included in the shipped application.

The 76-run Classic playtest has no non-finite states, bounds escapes, or
unexplained near-rest beyond 0.02 seconds. It records 15 speed-review flags;
see [the playtest report](classic-playtest.md) for the remaining tuning limits.

Switchyard uses the same connected lower assembly and is included in the shared
all-table regression suites. Its dedicated fan-shot timing samples are in
[switchyard-spec.md](switchyard-spec.md).

The [flipper profile revision](flipper-profiles-spec.md) preserves all skill
contracts while remeasuring changed input windows. Harlem lower-left controlled
shots use 26/27 frames, and its slap-save sample starts 23 units past the tip
with a frame-9 flip. No catch limits, nudge tuning or shot assistance changed.
