# The Market (55.9 s)

**Brief (from the user):** a man slaps his girlfriend in a market; the violence is implied, never shown; the crowd
steps in; he is arrested. Voice-over from the GitHub-hosted Kokoro model.
**Delivered:** `the-market-720p.mp4`, 720x1280, 30 fps, 23 shots, QA PASS at the time of delivery.

## Rules this video follows
- Sensitive content: show the build-up and the reactions, cut away on the moment (riser -> slap SFX -> gasp -> heartbeat,
  music and ambience cut dead), never show the hit, never play it for laughs, land on consequences (arrest, "SPEAK UP.").
- Fictional people only. Voices: narrator `af_heart`, Jake `am_fenrir`, Lena `af_sky`, speed 1.1.

## Rebuild
`bash stories/build.sh market` - **this currently stops at the lint gate.** The video predates the per-frame collision
lint; run `bash stories/build.sh market --no-render` to see the list. In practice it is a handful of staging issues
(each moving person is reported once per frame):
- shots 18 and 22: `cop1` / `cop2` walk paths cross the police car / a stall - route the `move` targets around them;
- shots 14 and 21: `seller` (and `woman`, `e2`, `e6` in places) stand inside the fruit stall's box - move them ~0.3 m into the lane;
- shots 19, 21, 22: onlookers overlap each other (`woman`/`e3`, `butcher`/`e4`, `e2`/`seller`, `butcher`/`e6`) - spread them >= 0.4 m apart;
- shot 19: one camera snap around frames 1269-1271 - give the key before it its full move duration.
Fix those in make_film.py, re-run until `lint: clean`, then build. Shot numbers in lint output are 0-based.
Also note: since this video was rendered, all walks were fixed (they used to jump on their last frame) and arms are
drawn with a skin-coloured core, so a re-render will look slightly different from the delivered file.
