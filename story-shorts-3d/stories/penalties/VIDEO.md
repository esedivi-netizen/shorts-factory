# Ronaldo vs Messi - Penalties (19.9 s)

**Brief (from the user):** a 20-second Ronaldo vs Messi video, just the two of them taking penalties, with zero visual
errors (no camera or people passing through objects), adapting every detail of the two reference videos into this skill.
**Delivered:** `ronaldo-vs-messi-1080p.mp4`, 1080x1920, 30 fps, h264/aac, -14.8 LUFS, -1.3 dBTP, 9 shots,
lint clean on all 597 frames, QA all PASS.

## Rules this video follows
- Caricatures with **generic kit colours only**: no crests, federation marks, sponsor logos or real ad brands.
  Ronaldo red/green #7, Messi sky-blue/white stripes #10, keeper yellow/black #1. All board brands are fictional
  (ORBIT AIR, SUNNY COLA, MAPLE BANK, TURBO TYRES, PIXEL PHONE, GOLDEN GRAIN).
- The reference videos supplied the *look and grammar* only: none of their script, characters, team names or brands.
- One commentator voice: Kokoro `am_michael`, speed 1.02.

## Beat sheet (word indices in build/words.json)
| # | words | shot | transition in |
|---|---|---|---|
| 1 | 0-3 "Ronaldo versus Messi. Penalties!" | two-shot at the spot, crane up to goal + keeper + crowd; title card | - |
| 2 | 4-6 "One shot each." | scoreboard 0-0, clock running | xfade 12 f |
| 3 | 7-14 "Ronaldo steps up... BANG!" | MS front -> 180° orbit behind -> follow run-up/stutter -> ball chase into top RIGHT corner; keeper dives LEFT; flecks, divot, net bulge | - |
| 4 | 15-16 "Top corner!" | Ronaldo runs at camera, celebrates (MLS, low, orbit); crowd jumps | zoom |
| 5 | t 9.6 s | scoreboard flips 1-0 | whip right |
| 6 | 17-28 "Now Messi... rolls it right." | MS front -> orbit behind -> wide as keeper dives LEFT -> slow roll into RIGHT corner | red body wipe |
| 7 | 28 +12 f | Messi celebrates toward camera | zoom |
| 8 | t 15.55 s | scoreboard flips 1-1, "One all." | whip left |
| 9 | 31-33 "Who wins this?" | face to face over the ball on the spot, slow orbit + push | xfade 10 f |

Staging: goal line z = 0, spot (0, 0, 11), camera behind the kicker looks -z so screen right = world +x.
Scoreboard/cheer timings are frames in `SET` (`scores`, `cheer`) at the top of make_film.py.

## Rebuild
`bash stories/build.sh penalties` (about 35 min at 1080p with 3 workers; set `"height": 1280` in video.json for a ~17 min draft).

## Known issues / notes
- Shot 2: the caption "One shot each." sits slightly over the scoreboard's "PENS" box (lower the board: `subject` y in shot 2).
- Frames inside whip / zoom transitions are intentionally motion-blurred.
- Changing the script: re-run with `--tts`, then re-check every anchor in make_film.py (R_KICK = 14 and M_KICK = 24 are word indices).
