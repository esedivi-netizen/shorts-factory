# Camera grammar (measured from the reference Shorts, then pushed further)

Measured with tiled phase correlation on the three reference videos (caption band masked):
hold ≈ 10 % of frames, slow drift ≈ 25 %, clear movement ≈ 65 %. Moves are symmetric eases, never linear starts.

| element | value | in film.json |
|---|---|---|
| glide between keys | smootherstep, 18–40 f (auto from distance) | `{"at": w, ...}` key, `dur`, `ease: glide/snap/out/linear` |
| creep during holds | 0.15–0.35 %/frame toward the look point | shot `creep` (default 0.0022; 0.003–0.005 for tension; 0 for drifting wides) |
| punch-in | +0.4 %/f for 35 f, 8 f soft edges | shot `punch: [word, ...]` |
| impact kick | sign flips every frame, decays over 7 f | shot `kick: [{at, g}]` |
| dutch roll | 4–8° (menace, shock, instability) | key `roll` |
| whip | ±38° yaw + motion blur, 6 f out / 6 f in | next shot `in: {type: whip, dir}` |
| hard cut inside a shot | same set + actors, new framing | key `cut: true` |
| crane / orbit | metres/s, deg/s during the hold | key `rise`, `orbit` |
| orbit between keys | glides travel ALONG AN ARC around the aim point (yaw short way round, distance geometric) | change `az` between keys |
| follow | re-aim at a moving subject every frame | key `track: true` (subject = actor or `"ball"`) |
| foreground-body wipe | a blurred jersey-coloured body crosses the lens, the cut hides behind it | `in: {type: wipe, dir, color}` |

## Shot sizes (calibrated to the big-headed characters, vertical coverage at the subject)
ECU 0.62 m · CU 1.05 · MCU 1.35 · MS 1.9 · MLS 2.5 · FS 3.1 · WS 5.5 · EWS 12 — or a number in metres.
`frame` = where the subject point sits (0 top … 1 bottom); `shift` = lateral placement (−0.5 … 0.5).
For explicit world points use `frame` 0.45–0.5 (the default per-size value assumes an actor's head point).

## Angles
`az` = degrees around the subject: 0 = camera on +z (set front), +90 = camera on +x (screen right).
To see an actor's face, put the camera on the side they face: actor `face` f → camera `az` ≈ f ± 40.
`el` + = looking down. Low angles (−8 … −15) = power/menace; high (+15 … +30) = smallness, crowds, aftermath.
Wides: keep `el` so the lens stays below overhead dressing (bunting ≈ 5 m) or clearly above it.

## Pace & rhythm
- Cut on the word (anchors resolve 2 frames early). Average shot 1.5–3.5 s; rapid-fire lists → one shot with `cut` keys.
- Pattern: establishing wide → medium two-shot → singles (shot/reverse) → reaction → wide re-establish.
- The key moment gets: build-up creep + riser, a flash or hard cut ON the sound, then a held wide in silence.
- Explicit `pos`/`look` keys only when the solver can't reach (tight spaces, over-the-shoulder from behind a prop).

## Error-proofing (built into the engine, checked by `render.mjs lint`)
- **No chords through people**: key-to-key glides are orbital, never a straight lerp of positions.
- **Lens collisions**: every frame the lens is tested against the boxes of all set / prop meshes (+0.3 m) and every
  actor's cylinder (r 0.45 m); a blocked lens slides along its line of sight toward the subject (widening the fov to
  keep the framing) or rises. Nets, floors, lines, grass and crowd billboards are not solid (`userData.noCollide`).
- **World before camera**: props, ball and net are posed first, then the camera solves - it never aims at last frame.
- **Ball follow** aims at a 20-frame smoothed ball position (an operator's lag): stops in the net never jerk the lens.
- **Orbit blur** is damped (the subject stays sharp while the background streams) and every blur is capped.
- **Lint** (`node engine/scripts/render.mjs lint`, exit 1 on problems) walks every frame and reports: lens inside a
  solid / a person / under the floor, actors standing in solids or in each other, ball through a post, the framed
  actor's head leaving the frame, lens velocity snaps (> 0.25 m/f change in one frame), and camera keys that start
  before the previous move ends. A fast smooth move (0.6 s orbit) passes; a snap does not. Fix every line before rendering.
- Authoring rules the lint keeps catching: give each move its full duration before the next key (`dur` + anchor),
  chase a fast ball with `ease: glide` and `dur` >= 20 (an `out` ease starts at full speed = a snap), keep explicit
  world-point subjects inside the set's safe box, and size two-shots so both bodies fit the 9:16 width
  (horizontal coverage = size x 0.5625).

## The penalty grammar (from the football reference)
MS of the kicker in front (`az` 180 when he faces the goal) → orbit ~180° to behind him in ~0.6 s (`az` 0, `dur` 18-20)
→ follow the run-up (`track`, MLS) → on the strike chase the ball (`subject: "ball"`, `track`, rising `el` 12-16,
`size` 4-5 so the keeper reads) → net bulges, crowd jumps → celebration MLS low angle toward the camera → scoreboard
insert with the flip → next kicker in with a body wipe. Keeper dives use the `dive` act; the kicker uses `kick` timed
5 f before the ball's kick frame so the boot meets the ball.
