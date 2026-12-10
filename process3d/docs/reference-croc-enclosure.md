# Reference study: "crocodile exclusion enclosure" (@youbuiltit, 68 s)

Measured with ffprobe, OpenCV (cuts, optical flow) and librosa, plus frame sheets at 1 fps and 4 fps.

## Numbers
| | Reference | Our glass v3 |
|---|---|---|
| Resolution | 576×1024, 30 fps, about 1.3 Mbit/s | 1080×1920, 30 fps |
| Hard cuts | 13 in 64 s; shots average 5.0 s (median 4.4 s) | a camera move every 1.2–2.7 s |
| Camera motion | almost locked off: median pan 0.01–0.11 px/frame | constant glides with motion blur |
| Music | about 136 BPM, busy (4.6 onsets/s), voice on top | 100 BPM bed |
| Captions | one word, white, centre, Title Case | same |

## What makes it work
1. **The story keeps failing.** Build a pole fence, but crocs swim through. Add more poles, but they dig under the soft mud. Then the poles rot within three years. Switch to a steel mesh dome, but crocs climb it. Add an overhang. Then the dry season drops the river, so the whole fence has to move. Each "But..." restarts the hook, so there are five problem-and-fix loops in 68 s. Ours has one failure (the crack).
2. **A living threat.** A crocodile swims in, climbs the mesh, gets blocked and bursts out in a splash. Danger and stakes come for free. We have no antagonist.
3. **A locked camera that shows progress.** Most shots are a fixed high three-quarter view of the same spot, so the eye compares before and after. Poles drop in one by one, steel arcs draw themselves along an arrow, and mesh panels appear. Building things up in one frame is the satisfying part. Our camera glides almost all the time, so nothing reads as progress.
4. **The world changes over time.** The water level drops, the water clears, the mud dries and the grass changes, all in the same frame. Ours has day, night and morning only.
5. **A small, simple, high-contrast person.** The figure is low-poly, in a yellow shirt and blue shorts. They read clearly at phone size and stand in for the viewer ("you"). Realism doesn't matter here; readability does.
6. **Effects only on impacts.** White splash bursts when a pole lands, when the croc hits and when it rises out. A yellow arrow points to the one thing being named. Labels are sparse.
7. **Payoff facts saved for the end.** "300+ ATTACKS A YEAR" and "MOZAMBIQUE No.1 WILD KILLER" arrive at about 50 s, rewarding viewers who stay. Then the ending: "Congratulations, you built a crocodile-proof spot."
8. **Branding in the scene.** A signboard with their handles stands inside the set, not only as a watermark.
9. **The environment is a stage.** The river, the bank, the far savanna with acacias and the sky are low detail but well composed: three clear bands of water, mud and grass.

## How the motion is keyed (how to rebuild it)
- The camera holds still for 4–5 s per shot. The rare moves are slow push-ins or orbits (under 0.1 px/frame), never whip glides.
- Objects come in on a 0.3–0.5 s ease-out: poles fall from above and land with a splash, and arcs grow along their length.
- Each spoken noun (pole, mesh, overhang) triggers its own build beat, so beat time equals word time.
- Animals and people move at real speed, with no time-lapse on characters. The world (water, seasons) jumps between shots.

## Where we are weak, most important first
1. **No failure loop and no threat.** Glass-making has one failure and no danger. We need topics with an opponent (an animal, weather, a thief) and three to five "But..." turns.
2. **Too much camera movement.** Constant glides plus motion blur blur the thing being built. Switch to locked shots of 4–5 s that build up in place.
3. **Hook strength.** Theirs opens with the build already under way and a croc on screen. Ours opens with a finished vase on a table.
4. **People.** Ours aim for realism and land in the uncanny valley; theirs are simple and readable. A readable character (bright clothes, clean silhouette, real mocap walk) beats a semi-realistic face.
5. **Render cost.** 1080p at about 3 s per frame makes iteration slow. The reference proves 576×1024 is enough. Render drafts at 720×1280 and the final at 1080×1920.
6. **Payoff facts and the ending line.** Add stat cards late in the video and a "Congratulations, you built..." finish.
7. **Branding in the set**: a handle sign inside the scene.

## Next episode recipe
A topic with a threat, for example a croc-proof water point or a cliff path that rockfalls break. The beats:
hook (threat visible, 0–3 s) → build v1 → "But..." failure → v2 → failure → v3 → world change → final build → stat cards → "Congratulations".
Use a locked high three-quarter camera with slow pushes, pieces that drop and assemble with splash bursts, an arrow on each named part, and one simple bright character with a mocap walk.
