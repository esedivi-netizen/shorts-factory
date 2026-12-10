# Photoreal 3D "what would happen if" Shorts (Zack D. Films-style): style guide

Give Claude a topic and a length. Claude reads this file and `refs/`, gathers assets and renders a 1080x1920 Short in this
style with three.js + code only. Measured from 3 reference Shorts, every frame at 2 fps (`refs/r1|r2|r3/NNN.jpg`;
`rN_tXX.jpg` = 1 fps contact sheets with timecodes and captions).

| ref | title | length | type |
|---|---|---|---|
| r1 | Can You Outrun Night Forever? | 45.6 s | "what if" hypothetical → twist answer |
| r2 | How A Vibrating Machine Helps You Talk | 22.9 s | how-it-works, inside-the-body cutaway |
| r3 | Who Would Be Liable For The Orangutan's Throw? | 53.5 s | true-story incident → legal question → verdict |

All three: 1080x1920, 29.97 fps, 44.1 kHz audio, one calm male narrator, no music bed or a very quiet one.

**Never copy their brand.** The references stamp "ZACK D." onto planes, signs, shirts and boarding passes. We do the
same trick with **our own** channel name (`BRAND` in the episode config), never theirs. Never remove anyone's watermark.

---

## 1. Script: copy this exactly

**Shape (always):** HOOK → MECHANISM/STORY → "BUT"/TWIST → PAYOFF. 65–150 words, 2.8–3.2 words/s
(r1: 144 words / 45.6 s; r2: 66 / 22.9 s; r3: 149 / 53.5 s; word timings in `refs/words.json`). Narration starts on frame 0 with no intro, no title card and no "subscribe".

**Hook (first sentence, 0–5 s): pick one pattern:**
1. *Second-person hypothetical question:* "If you're afraid of the dark, could you hop in a plane and chase the sunset, avoiding nighttime forever?"
2. *Mid-action "it" (object revealed by the picture):* "It's pressed against your neck, vibrating the air inside."
3. *Mid-story crime/stunt, past tense, "he/she":* "He hid a kickball inside a baby carrier and snuck it into the zoo."

**Body rules:**
- Plain spoken words, grade-6 vocabulary, contractions. Sentences of 8–20 words joined by "and", "meaning", "so", "then".
- Pivot words open beats: **"Well,"** (answering the hook), **"Now,"**, **"But"**, **"Oh, and"** (a comedic add-on),
  **"You see,"** (the explanation), **"Meaning…"**, **"So even though…"**.
- Exact numbers make it concrete: "300-pound primate", "82-year-old woman", "six months", "supersonic speed".
- One mid-video question for a legal or moral topic: "Now the question is, who's legally responsible? The man… or the zoo?"
- **The ending is the payoff sentence, nothing after it.** Often it's a cheeky twist that re-frames the hook
  (r1: skip the plane, just fly to the North Pole, then the South Pole). Hard cut to black within 0.3 s of the last word.

**Template:**
```
[HOOK: hypothetical question / mid-action "it" / mid-story "he did X"]
Well, [the literal requirement], and [escalating complication], meaning [even crazier consequence].
Oh, and [funny extra detail].
But [twist/simpler route / "the question is…"]. You see, [the real-world fact with a number].
[So/Meaning] [payoff that answers the hook].
```

## 2. Captions
- **Size and position:** 1–3 words at a time (the voice's phrase chunks, roughly 0.35–0.9 s each), centered, baseline at **78% of the height**
  (y ≈ 1500 of 1920), cap height ≈ 58 px (≈ 3% of the height), one line only.
- **Font:** white, heavy **rounded** sans (Nunito Black / Arial Rounded MT Bold), **lower case as spoken**
  (capitals only at the start of a sentence and on proper nouns: "If you're afraid", "to the North Pole").
- **Outline and shadow:** no box, no colour highlight. A thin dark outline of 2–3 px plus a soft drop shadow so the words read on snow and on sky.
- **Animation:** none. It just cuts to the next chunk, with no pop, bounce or karaoke colouring. See `refs/caption_fullres.png`.

## 3. Look (render target)
- **Overall feel:** high-end "game-cinematic" photoreal, like Unreal/Blender. It isn't true photo realism: characters are slightly stylised
  realistic humans (Mixamo / Character-Creator quality, believable skin with soft subsurface, slight plastic sheen).
- **Sky:** clean saturated **cyan-blue gradient** (#3fa3d6 at the top → #bfe3f3 near the horizon), almost always cloudless.
  r2 (inside the body) uses a **teal studio gradient backdrop** (#1f7f9e → #9fd3e0) with no set at all.
- **Light:** one strong warm key sun + sky fill. Soft shadows, ambient occlusion in contact areas, gentle **bloom** on
  the sun and highlights (the sun is a big blown-out star-flare disc, r1 0:32–0:45).
- **Grade:** slightly lifted shadows, high saturation on hero colours (the red ball, the orange shirt, the blue carrier)
  against neutral sets. No film grain or vignette, or only a very faint one.
- **Depth of field:** shallow DOF on close-ups (the backgrounds go to creamy blur), deep focus on wides.
  **Foreground occluders** are common: a fence, a shoulder, a rock in the near frame (r3 0:06, 0:23, 0:46).
- **Sets:** modelled, game-asset quality: zoo walkway, courtroom in pale blue, airport apron, snow fields, cockpit.
  Textures are scanned PBR (concrete, grass, bark, snow). Some crowds stand around as background extras.
- **Cutaways:** for "inside" things, cut the body or object in half (r2 throat cross-section with
  red flesh, r3 skirt cut open to show a cracking hip bone) and add **glowing overlays**: a neon green sine wave for sound,
  a yellow glow on the active body part, little blue/white particles for vibration.
- **Diagram overlays in 3D space:** big glowing arrows with letters (green "W" ← and orange "E" → in r1), a dashed day/night line
  over the globe, a speedometer dial that slides in, a "PAUSED ⏸" freeze-frame on a TV screen in the courtroom (r3).

## 4. Camera: the signature

**Measured with optical flow on every frame of r1–r3** (`refs/camera.json`):
- **Hard cuts are rare:** r1 has 3 in 45 s, r2 none, r3 1 (plus the "PAUSED" TV inserts). Most "shot changes" are **camera flights**:
  the camera travels from one framing to the next in **0.3–0.6 s** at **120–180 % of the frame per second**, with heavy motion
  blur. Examples: the camera pushes into the cockpit window to reveal the pilot (r1 0:13.5), the thrown ball is followed until it
  rushes the lens and lands in the orangutan shot (r3 0:07.9–0:09), and it dives from the globe down to the plane (r1 0:05).
- **Between flights, the hold is never still:** a slow push-in of about **+5–9 % zoom per second**, plus a 3–10 %/s drift or pan and a little
  roll (≤ 1°/s). Holds last 0.8–3 s, roughly one caption phrase.
- **Use a hard cut** only for a change of location or time (sky → cockpit, zoo → courtroom) or for a POV switch.
- **Implementation:** `engine/zd.js shotCam`. Each shot flies in from the previous one (`fly`, default 0.45 s, cubic in-out ease);
  add `cut: true` for the rare hard cuts. The renderer adds 3–5 motion-blur sub-frames automatically during a flight.
- **Never locked off.** Every shot has a constant slow move (dolly, orbit or push), 1.5–4 % of the frame per second.
- **One shot per caption chunk, roughly.** Cuts every 0.8–2.5 s (r1: about 30 shots in 45 s). Hard cuts only, no dissolves.
- **Low, close hero angles:** the camera sits at waist or chest height, 0.5–1.5 m from the character, often looking up slightly.
  Over-the-shoulder shots and "object POV" shots (the ball flies at the lens and fills the frame, r3 0:09 and 0:13).
- **Chase/follow shots:** the camera trails a moving object (plane, ball) at a matched speed with heavy **motion blur** on the
  ground (r1 0:02, 0:06; r3 0:38). Whip-pans and fast push-ins carry directional motion blur.
- **Fly-throughs:** a long smooth glide from space to the ground, across snow, up to a building (r1 0:05–0:08, 0:34–0:37).
- **Macro inserts:** extreme close-ups of hands, boarding passes, mouths, dials. Text on the prop is readable and branded.
- **Lens:** 24–35 mm equivalent for action and 50–85 mm for faces and inserts.

## 5. Animation
- Mixamo-style mocap bodies: walking, handing over, sitting, sleeping, flailing, holding the head in hands. Faces show
  simple expressions (smile, shock, pain, open mouth); blinking is optional.
- Animals and objects move with physical arcs. Throws use real ballistic paths with spin. Impacts get a
  0.1 s squash plus motion blur.
- **Comedy beats:** someone sleeps in the cockpit on "take breaks", the person shrugs or clutches their head at the verdict.

## 6. Sound
- **Voice:** calm, friendly, slightly smiling male narrator at about 175 wpm. Kokoro `am_michael` (or `am_adam`) at speed 1.1, pitch normal.
  Breaths are trimmed, with 0.15–0.3 s between sentences.
- **Bed:** a soft, low ambient bed or none at all (r2 has no music). Diegetic sound effects carry it: jet roar, wind, crowd murmur,
  ball thump, crack, gavel, whoosh on fast camera moves, buzz for vibration. Everything is synthesised (see `common/`).

## 7. Pipeline (code-only, free)
1. **Script:** write it from the template in §1 and get it to the target length at 3.0 words/s.
2. **Voice and timings:** `process3d/tools/voice.py` (Kokoro) gives `voice.wav` + `words.json`. Group the words into 1–3 word caption
   chunks at punctuation and pauses, and give each chunk one shot.
3. **Assets** (everything must be free to use):
   - **Characters and animations:** Mixamo (free with an Adobe account): FBX "with skin" for characters, "without skin" for extra
     animations. Convert to GLB. Fallbacks: MakeHuman + CMU mocap (already allowed in this environment).
   - **Props and sets:** Poly Haven (CC0 models, textures, HDRIs), Quaternius / Kenney (CC0), Sketchfab CC-BY (credit it).
   - Anything else (signs, labels, boarding passes, logos) is drawn on a canvas texture with **our** BRAND.
4. **Renderer:** three.js in headless Chromium, built on `process3d/engine` (post.js gives AO, bloom, DOF and motion blur;
   assets.js gives PBR materials and HDRI). Every frame is a pure function of t. Per shot: `{t0, t1, camFrom, camTo, look, fov, dof}`.
5. **Captions:** drawn in the overlay layer with the §2 spec.
6. **Mix:** voice + synthesised SFX cues, normalised to −14 LUFS. Mux at 30 fps.

## 8. Quality bar (the critique agent checks these on a contact sheet before delivery)
- [ ] No z-fighting (offset any coplanar decals by ≥ 2 mm or use `polygonOffset`), no flicker.
- [ ] No interpenetration: feet on the ground (use the IK or ground snap), hands touch the props they hold, nothing passes through walls or bodies.
- [ ] No T-poses, no popping between animation clips (crossfade ≥ 0.2 s), no sliding feet (match walk speed to root motion).
- [ ] Every shot moves. Cuts land on caption chunks. Nothing is static for more than 0.5 s.
- [ ] Sky colour, bloom sun, DOF and captions match the references side by side (`refs/rN/*.jpg`).
- [ ] The hook is in the first frame. The last word is the payoff, and the cut comes ≤ 0.3 s later.
- [ ] Only our BRAND appears, never theirs.

## 9. Shot list example (r3, first 15 s)
| t | caption | shot |
|---|---|---|
| 0.0 | He hid a kickball | close front of the man, hands pushing a red ball into a blue baby carrier, crowd blurred behind |
| 1.0 | inside a baby carrier | push in on the carrier, ball bulging |
| 2.5 | and snuck it | medium shot walking toward the camera, crowd behind |
| 3.0 | into the zoo | behind him at hip height, chain-link fence |
| 4.0 | (sign) | branded wooden zoo sign, slow tilt down |
| 5.0 | Then he walked up | follow from behind along the walkway |
| 6.0 | to the orangutan | ape under the tree, fence as a blurred foreground occluder |
| 7.0 | enclosure | the man smiles, low angle |
| 8.0 | to the 300-pound | the ball flies through the frame with a yellow rim glow, motion blur |
| 10.0 | primate / He grabbed | ape catches it, macro of the fist |
| 12.0 | and hurled it back | ball POV rushing at the lens |
| 14.0 | but it missed him | wide down the path: the man ducks, the woman behind |
