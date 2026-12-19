# Kitsune Umi: our fight against real recordings

Measured on 2026-12-19 from recordings of the real game. Nothing here comes from the wiki, a fan game or one of our own documents. Where one of our documents gives a reason for a difference, the difference is still listed.

## Videos

| Name here | Video | Channel | Picture | Camera | Use |
| --- | --- | --- | --- | --- | --- |
| A | [RotMG - lvl 1 Kitsune Umi gearless consumableless solo](https://www.youtube.com/watch?v=IGowzviaTUA) | Lucas Gomes | 1920×1080, 60 frames/s, 345 s | upright, turned by the player in the last phase | measured |
| B | [ROTMG - Kitsune Umi (petless)](https://www.youtube.com/watch?v=a7Zuv7T0WUM) | YellowRelic | 1920×1080, 60 frames/s, 315 s | same | measured |
| E | [Rotmg Moonlight Village Umi Solo](https://www.youtube.com/watch?v=BT6xSk9q_IY) | pierre peter | 960×720, 30 frames/s, 305 s | turned and zoomed | looked at only: same phase names and order of the last two phases |

A is one player. B has three players. Two more videos were opened and not used for numbers: `hIaK8o-5qxM` shows only the dancers, and `z1LTWlE8dRA` shows True Umi, a harder variant.

## How it was measured

- **Scale.** The floor pattern repeats every 50.00 pixels in A (± 0.02) and 60.20 pixels in B (± 0.005). One repeat is taken as one tile; the minimap agrees (the platform is 17 × 21 tiles at 7.2 pixels per tile).
- **Position.** Every second frame was matched against a clean picture of the floor. Positions are in tiles from the centre of the room, x to the right, y down. Angles are in degrees, clockwise on the screen from "right".
- **Last phase.** The players turn the camera there. Position and angle were solved together on every third frame, and the picture was turned back. The wall rows then fall on whole tiles in both videos (mean error 0.01 to 0.02 tile), which checks the method.
- **Sizes.** Our own pixel grid for each shot was fitted over real shots with size and angle free. The result is in grid cells per tile: more cells per tile means a smaller shot.
- **Draw distance, a limit on everything below.** The game draws shots only within about 8.5 to 10 tiles of the player, less than the screen shows. A shot that "ends" far from the player may only have left this area. Claims that something is absent were made only from moments when it would have been drawn.

Confidence: **two** = measured in both videos; **one** = measured in one; **seen** = visible, not measured.

## Differences, by how much a player notices

1. **The last phase has bands of wall flames that ours lacks.** Four rows along the top and four along the bottom, at 7, 8, 9 and 10 tiles from the centre, for the whole phase. They close the room to 14 tiles of height.
2. **Our shots are too big for our player.** The real player is 8 cells wide, the same as a foxfire shot. In ours a foxfire shot is 1.8 times the player's width. Foxfire, wall, small crescents and slow rain are 20 to 25% too large in tiles, and our player is about 30% too narrow.
3. **The cage has 3 rings, not 7,** and its shots are 10 to 13% slower.
4. **The fight has seven phases, not four.** Five come first, in an order that changes; then always Rage and the last phase. Spirited Away, Playful Chase, Light Show, Fireworks Display and Bright Flares do not exist in ours.
5. **The Procession is much denser.** Wall rows come every 0.61 s, not every 1 s, at 4.0 tiles/s, not 3.5. Rain starts at the same 0.61 s.
6. **The Rage boss moves twice as fast between rests,** and its rings have 15 shots where ours have 12.
7. **The last phase's fences cross at 38°, not 45°,** with 6 lanes a side, and triangles on the floor announce them.
8. **The room is smaller:** 15 × 19 tiles of floor with a 1-tile border, against 20 × 22. The fight is at its exact centre; ours is off by (−0.5, −1).
9. **Scythes spin** at about 240° per second. Ours do not.
10. **Remembrance builds up over about 11 s.** Ours starts everything together after a 3 s pause.

## Sizes

Real sizes are for the whole pixel grid of the sprite. "Ours" comes from `pixelsPerTile` in `app/src/game/data/projectile-appearances.json`, which is also the field to change.

| What | Real, cells per tile | Real, tiles | Ours, cells per tile | Ours, tiles | Ours against real | Confidence | New `pixelsPerTile` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Foxfire (`umi-foxfire`) | 10.0 (59 fits in Procession, 7 in Rage) | 0.80 | 8 | 1.00 | +25% | two | 10 |
| Wall (`umi-wall`), Procession | 10.0 (84 fits) | 0.80 | 8 | 1.00 | +25% | two | 10 |
| Small crescent (`umi-cage-small`): wave | 12.5 (121 fits) | 0.64 | 10 | 0.80 | +25% | two | 12.5 |
| Small crescent: spirals and fences | 11.5 in A, 12.5 in B (157 fits) | 0.64 to 0.70 | 10 | 0.80 | +15 to 25% | two | 12.5 |
| Slow rain (`umi-rain`) | about 10 | 0.40 to 0.43 × 0.56 to 0.63 | 8 | 0.50 × 0.75 | +20 to 25% | two | 10 |
| Marker (`umi-marker`) | about 10 | 0.37 to 0.40 wide | 8 | 0.50 wide | about +25% | two, rough | 10 |
| Four-way (`umi-fourway`) | 9.0 (18 fits) | 0.89 | 8 | 1.00 | +13% | two | 9 |
| Scythe (`umi-scythe`) | 9.0 (7 tracks) | 0.89 | 8 | 1.00 | +13% | two, few | 9 |
| Cage (`umi-cage`) | 8.5 (104 fits) | 0.94 | 8 | 1.00 | +6% | two | 8.5 |
| Star (`umi-star`), Remembrance | 8.0 (9 fits, one video) | 0.75 | 8.89 | 0.68 | −10% | one | 8 |
| Mine (`umi-mine`) | 11.5 to 12 (79 fits) | 0.68 | 11.43 | 0.70 | equal | two | none |
| Fast rain (`umi-rain-small`) | about 12 | 0.34 to 0.37 × 0.46 to 0.53 | 11.43 | 0.35 × 0.53 | equal | two | none |
| Player | 8 cells of 0.1 tile | 0.7 to 0.83 wide with weapon, 0.8 tall | – | 0.56 × 0.47 | about −30% wide | two | see below |
| Boss, front | – | 2.2 × 1.95 | 7.5 | 2.53 × 2.27 | +15% | two | about 8.6 |
| Boss, side (while walking) | – | 1.95 × 2.1 | 7.5 | 2.53 × 2.27 | +30% wide | two | needs a side sprite |
| Boss, last phase | – | 2.45 × 2.75 | 7.5 | 2.53 × 2.27 | −17% tall | two | needs its own sprite |

Notes:

- In the last phase the picture was turned back, which blurs edges and makes shots measure larger. There the wall fitted 9 cells per tile and the star 9. Those two values are less certain than the upright ones.
- `umi-foxfire` is also used by the explosions and `umi-cage` by the two outer flames of the last phase, so a change reaches them too.
- The boss size is set in `app/src/game/phaser/fx/decor/looks.ts` by `boss("kitsune-umi", 7.5)`.
- As a ratio to the player's width, a foxfire shot is 1.0 in the real game and 1.8 in ours; the cage is 1.2 and 1.8; a small crescent is 0.8 and 1.4.
- The size of our player is shared by every fight. Enlarging it is a decision for the owner, not a change to this encounter.
- **Curse shot: not settled.** It is a round head of about 0.43 tile with a trail of loose dots. Our grid did not fit it in either video (best overlap 0.56), so its trail probably differs from ours.
- **Hit areas were not measured.** No frame was found that shows how close a shot must come to hit.

## Structure of the fight

| What | Real game | Ours | Confidence | Change |
| --- | --- | --- | --- | --- |
| Phases | 7: five from a pool, then Rage, then the last | 4, fixed | two | new phases |
| Order in A | Spirited Away, Procession, Playful Chase, Remembrance, Light Show, Rage, last | Procession, Rage, Remembrance, last | one each | put Remembrance before Rage in `umi-boss.json`, `umi-controller.json`, `umi-lantern.json` |
| Order in B | Light Show, Remembrance, Fireworks Display, Procession, Playful Chase, Rage, last | same | one each | random order needs engine work |
| Length of a phase near the lantern | 41 to 46 s | 60 s without the lantern's help; not compared at equal charge | two | none yet |
| Between phases | 4 to 5 s: the boss walks to the centre and speaks, old shots fly on | 3 s pause at the start of a phase | two | a rest between phases |
| Start of a phase | shots begin with the phase bar, or just before | 3 s pause first | two | `telegraphSeconds` 3 → 0, once the rest exists |
| Floor | 15 × 19 tiles, border of 1 tile, notched corners | 20 × 22 | two | `umi-room` in `arena.json`: half width 10 → 7.5, half height 11 → 9.5 |
| Centre of the fight | room centre, ± 0.1 tile | (−0.5, −1) | two | `offsetTiles` in `encounter.json` → (0, 0), and the same shift in every `positionsTiles` |
| Lantern | a lantern, grey when off, yellow when lit | a disc | two | new sprite |

Whether a player can stand on the border tile was not seen. If it can be walked on, the half sizes are 8.5 and 10.5. Room size and centre must change together with the positions below, which are all measured from the room's centre.

## Procession of Lively Spirits

A from 57.5 s to 98 s, B from 127.5 s to 171 s.

| What | Real game | Ours | Difference | Confidence | Change in `umi-controller.json` unless named |
| --- | --- | --- | --- | --- | --- |
| Wall, time between rows of a lane | 0.613 s (0.606 to 0.620, 20 lanes, 29 to 69 shots each) | 1 s | 63% more rows | two | `wall-a`, `wall-b`: `cooldownAfterLastShotSeconds` 1 → 0.613 |
| Wall speed | 4.00 tiles/s (1,511 tracks) | 3.5 | +14% | two | `projectiles.json`, `umi-wall`: `speedTilesPerSecond` 3.5 → 4 |
| Gap between flames of a lane | 2.45 tiles | 3.5 tiles | 30% tighter | two | follows from the two above |
| Second set of lanes | 0.40 s after the first | 0.4 s | equal | two | none |
| Lanes | x = ±4.5, ±5.5, ±6.5, ±7.5, ±8.5 | the same ten from our centre, plus one more | one lane too many | two | delete `wall-b-edge` |
| Fast rain, first 7.5 s | a row every 0.614 s, alone | every 1 s, with slow rain | different opening | two | needs two attacks, or a cadence that changes |
| Slow rain, first row | about 7.5 s after the first fast row (A 64.7 s, B 135.1 s) | 0.6 s | 7 s later | two | `rain-slow`: `initialDelaySeconds` 0.6 → 7.5 |
| Both rains, afterwards | a row every 0.86 s on average, in steps of 0.8 and 1.0 s | 1 s | 16% more | two | `cooldownAfterLastShotSeconds` 1 → 0.86 |
| Rain speeds | 2.00 and 3.50 tiles/s | 2 and 3.5 | equal | two | none |
| Rain columns | x = −4 to 4, one to three per row | same | equal | two | none |
| Boss path | (0, −10), (−4, −6), (4, 2), (−4, 10), (4, 10), (−4, 2), (4, −6) | same heights, mirrored left to right, 0.5 tile to the left | goes left first | two | `umi-boss.json`, phase 1 `offsetsTiles`: change the sign of every x |
| Boss lap | 8.5 s | 8.6 s | equal | two | none |
| Bounce ring | 12 fast and 4 slow shots, the 4 at 45° | same | equal | two | none |
| Lantern path | ±7.9 tiles up and down | ±8 | equal | two | none |
| Lantern speed | 2.48 tiles/s, 6.45 s each way | 1.875 | +32% | two | `umi-lantern.json`, phase 1 `speedTilesPerSecond` 1.875 → 2.48 |

The walls start about one second before the phase bar appears. The spin of the wall flames was not measured.

## Rage Against the Dying Light

A from 243.6 s to 288.9 s, B from 218.9 s to 264.6 s.

| What | Real game | Ours | Difference | Confidence | Change |
| --- | --- | --- | --- | --- | --- |
| Cage rings | 3, starting 9, 10 and 11 tiles out | 7, out to 15.5 | 4 too many | two, see below | `umi-controller.json`: delete `cage-12-5`, `cage-13-5`, `cage-14-5`, `cage-15-5` here and in Remembrance |
| Cage shot speed | 4.0 tiles/s (3.9 to 4.1) | 4.50, 4.44, 4.40 | −9 to −11% | two | `projectiles.json`: `umi-cage-9`, `-10`, `-11` `speedTilesPerSecond` → 4 |
| Cage shot path | curves with radius 8, 9 and about 9.8 | radius 9, 10 and 11 | dives further in | two | `rangeTiles` → 12.566, 14.137, 15.708; leave `turnRateDegreesPerSecond` |
| Cage, time between shots | 0.408 s (over 40 gaps) | 0.3 s | ours 36% denser | two | `cage-9`, `-10`, `-11`: `cooldownAfterLastShotSeconds` 0.3 → 0.41 |
| Foxfire ring | 15 shots, 24° apart | 12, 30° apart | +3 shots | two | `umi-boss.json`, `opening-ring` and `periodic-ring`: `arms` 12 → 15 |
| Foxfire ring, time between rings | 2.02 s (21 rings in A, 22 in B) | 2.5 s | 24% more | two | `periodic-ring`: both 2.5 values → 2.02 |
| Foxfire ring, angle | changes from ring to ring | always the same | no safe angle to learn | two | `perBurstAdvanceDegrees`, or engine work for a random angle |
| Four-way, pair gap | 15° | 20° | −5° | two | `four-way-b`: `initialPhaseDegrees` 40 → 35 |
| Four-way, time between volleys | 0.61 s | 0.7 s | 15% more | two | both: `cooldownAfterLastShotSeconds` 0.7 → 0.61 |
| Four-way, turn per volley | −15° | −20° | −5° | two | both: `perBurstAdvanceDegrees` −20 → −15 |
| Four-way, first volley | 2.3 s after the first ring | 3 s | 0.7 s sooner | two | both: `initialDelaySeconds` 3 → 2.3 |
| Curse ring | 15 shots, 24° apart | 12 | +3 shots | two | `umi-controller.json`, `curse-rings`: `arms` 12 → 15 |
| Curse, second ring | 0.78 s later (0.63 to 0.9), turned half a gap | 0.6 s, −15° | later | two | `shotIntervalSeconds` 0.6 → 0.78; `perVolleyAdvanceDegrees` −15 → −12 |
| Curse, time between events | 3.45 s | 4 s | 16% more | two | `cooldownAfterLastShotSeconds` 3.4 → 2.67 |
| Curse, place | any angle, about 9 to 10 tiles out | 8 fixed points at 9.5 | less predictable | two | engine work: a random point on a circle |
| Boss, move between rests | about 4 tiles in 1.25 s, 3 tiles/s, any direction | 1.5 tiles/s for 3 s | twice as fast | two | `umi-boss.json`, phase 2: `driftSpeedTilesPerSecond` 1.5 → 3.2, `driftSeconds` 3 → 1.25 |
| Boss, first wait | 1.1 s | 3 s | 1.9 s sooner | two | `holdSeconds` 3 → 1.1 |
| Boss, circle | radius 5.0, 28.3°/s (27.7 to 29.0), counter-clockwise | 4.5, 27°/s | +0.5 tile | two | `orbitRadiusTiles` 4.5 → 5, `orbitDegreesPerSecond` 27 → 28.3 |
| Boss, rests | 2.15 s and 2.05 s | 2 s | small | two | `restSeconds` 2 → 2.1 |
| Nova, first | 2.4 s after the first ring | 3 s | 0.6 s sooner | two | every `mine-ring-*`: `initialDelaySeconds` 3 → 2.4 |
| Nova, time between | 6.07 s | 6 s | equal | two | none |
| Nova rings | 6, 8, 12, 16, 32, 48, with 2.0 s of warning | same | equal | two | none |
| Mine speed | 0.50 tiles/s, seen for 4.8 s or more | 0.5, 5 s | equal | two | none |
| Four-way and curse speeds | 3.50 tiles/s | 3.5 | equal | two | none |
| Foxfire speed | 2 tiles/s for 0.75 s, then up to 4 | same | equal | two | none |
| Lantern | stands at the centre | same | equal | two | none |

How sure the ring count is: the mouths of a ring at 12.5 tiles were within drawing distance in 937 sampled moments over both phases, and of one at 13.5 in 228. A shot was there in 0.2% and 0% of them, against 8 to 22% at the three real rings. Rings at 14.5 and 15.5 could not be checked, because the player was never close enough. Both lie outside the real room.

The curse shots were followed for at most 4.0 s (14 tiles). Ours fly 17.5 tiles. The draw distance could explain this, so no change is proposed.

## Festival of Remembrance

A from 150.8 s to 191 s, B from 41.3 s to 83 s.

| What | Real game | Ours | Difference | Confidence | Change |
| --- | --- | --- | --- | --- | --- |
| Start | cage at once, waves at +1.3 s, stars and scythes at +8.1 s, spirits at about +11 s | all together after 3 s | a build-up is missing | two; spirits rough | `initialDelaySeconds` of each attack: 0, 1.3, 8.1, about 11 |
| Cage | the 3 rings of Rage, 0.408 s | 7 rings, 0.4 s | 4 too many | two | as in Rage |
| Scythe spin | about 240°/s clockwise (236 to 244, 7 tracks) | none | visible at once | two, few | `projectiles.json`, `umi-scythe`: built: `spinDegreesPerSecond` 239 on the appearance (the drawing's) |
| Orange flame | a red and orange flame, opposite the lantern, 5 tiles out | not drawn | the source of the scythes cannot be seen | two | new sprite on the path |
| Green flame | a green flame circling 2 tiles out | not drawn | same | two | new sprite on the path |
| Boss | beside a cauldron with coloured fireworks | alone | decoration | two | new sprite |
| Scythe ring, time between | about 0.6 s (rings 0.60, 0.67 and 0.57 s apart) | 0.6 s | equal | one | none |
| Star spiral | 3 arms, −18° every 0.408 s, 2.70 tiles/s, 11.9 tiles | 3 arms, −18° every 0.4 s, 2.7, 12 | equal | two | none |
| Wave | 1.20 tiles/s, 28.95° per 0.408 s, ends 12.1 tiles out | 1.2, 28.6° per 0.4 s, 12 | equal | two | none |
| Spirits | in from 13.1 tiles at 1.0 tile/s, each row about −28° | same | equal | two, few rows | none |
| Lantern | radius 5.0, 20.1°/s clockwise | same | equal | two | none |
| Lantern, way out | leaves the centre in a different direction each time | always the same | small | two | engine work |

Scythes were seen flying only towards the centre after the first 0.1 s. This is the draw distance, not a half ring: the flame was always more than 8 tiles from the player, and the burst itself is a full circle. The number of scythes in a ring could not be counted, because they overlap. The waiting times of the waves were not measured, and the time offset between the three cage rings was not settled.

## Fireworks on a Starless Night

A from 293.5 s to 335 s, B from 269 s to 307 s.

| What | Real game | Ours | Difference | Confidence | Change |
| --- | --- | --- | --- | --- | --- |
| Wall flames | 8 rows at y = ±7, ±8, ±9, ±10, 3.50 tiles/s, one every 0.41 s in each row (1.44 tiles apart), all phase | none | the largest difference of the fight | two, 1,021 tracks | new attacks in `umi-controller.json`, below |
| Fence angle | 38° from the horizontal | 45° | flatter | two, 1,344 tracks | `fence-south`, `fence-north`: `arcDegrees` 90 → 104 |
| Fence lanes | 6 a side, crossing x = 0 at y = ±6.9, ±8.0, ±9.2, ±10.4, ±11.5, ±12.7 | 4 a side from ±9, 1.5 apart, plus 9 extra | closer together, nearer the centre | two | new `positionsTiles`; delete `fence-south-corners` and `fence-north-corners` |
| Fence, time between shots | 0.600 s a lane, neighbours half a period apart | 0.5 s, all together | ours 20% denser | two | `cooldownAfterLastShotSeconds` 0.5 → 0.6, split into two attacks 0.3 s apart |
| Fence, first shots | about 2 to 3 s after the bar, behind moving triangles | 0.6 s, no warning | ours gives no warning | two | `initialDelaySeconds` 0.6 → 2; the triangles need engine work |
| Fence speed | 3.99 tiles/s | 4 | equal | two | none |
| Explosions, place | 7 tiles left and right, then 7 up and down | 8 tiles | 1 tile nearer | two | every `explosion-*`: positions 8 → 7 from the centre |
| Explosions, time between | 3.6 s (A 11.9, 15.5, 19.1, 22.95, 26.25, 30.05, 33.3, 37.0 s) | 3 s | 17% fewer | two | `cooldownAfterLastShotSeconds` 3 → 3.6 |
| Explosions, warning | a triangle pointing at the centre, for 1.2 s or more | a circle, 1.5 s | different mark | two | new warning shape |
| Explosions, shots | 16: 8 slow and 8 fast in turn | same | equal | two | none |
| Coloured shots in the explosion | from the explosion at +33 s | from 30 s | equal, given the 3.6 s beat | one | `explosion-rainbow-*`: `initialDelaySeconds` 30 → 33.2 |
| Spirals | 5 arms for 12 s, then 6 arms, −33°/s and +30°/s | 5 arms for 12 s, then 6, −30°/s and +30°/s | equal | two | none |
| Spiral speeds | 1.35 and 1.55 tiles/s, turning 13°/s | 1.3 and 1.5, 13°/s | +3 to 4% | two | `umi-spiral-five` 1.3 → 1.35, `umi-spiral-six` 1.5 → 1.55 |
| Star speeds | groups near 1.65, 1.95 and 2.25 tiles/s | 1.7, 2 and 2.3 | equal | two, rough | none |
| Lantern | radius 5.0, 17.2°/s counter-clockwise, leaves after about 0.5 s | radius 4.5, 24°/s, leaves after 3 s | ours 40% faster round | two | `umi-lantern.json`, phase 4: `orbitRadiusTiles` 5, `orbitDegreesPerSecond` 17.2, `holdSeconds` 0.5 |
| Stages | four names on a second bar: Gentle, Moderate, Intense, Climax | none | no sense of progress | two | new label |
| Boss | a taller sprite with blue, purple and gold ribbons going round her | the usual sprite | less of a finale | two | new sprite |
| Camera | turned by the players | does not turn | none | two | none |

The wall rows, measured from the room's centre:

| Row | y = −10 | −9 | −8 | −7 | 7 | 8 | 9 | 10 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Moves | right | left | right | left | right | left | right | left |

They start about one second before the phase bar. Each row needs a shot at 3.5 tiles/s; `umi-wall` should go to 4 for the Procession, so this needs a second projectile with the same look.

The camera is not turned by the game. It stands still for seconds and then turns in jumps, at different moments in the two videos.

The speeds of the explosion shots were not settled (12 usable tracks). The two flames that fire the stars were not identified: they would be 10 and 12 tiles out, where little is drawn.

## What ours has and the real game does not

- Cage rings from 12.5 tiles outwards, in Rage and Remembrance (14.5 and 15.5 unchecked).
- The extra wall lane `wall-b-edge` in the Procession.
- The extra fence lanes `fence-south-corners` and `fence-north-corners`: no lane was seen beyond the sixth.
- A pause of 3 s at the start of three phases.

## Not seen or not settled

- Hit areas, for the player and for every shot.
- Whether the border tile of the room can be walked on.
- The player's speed and the reach and charging speed of the lantern.
- The true range of shots that outlive the draw distance: curse, four-way, wall and fence.
- The size of the curse shot, the number of scythes in a ring, the waits of the waves, the speeds of the explosion shots.
- The contents of the five phases that ours lacks. They are in A and B and can be measured with the same tools.
