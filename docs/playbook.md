# Video Style Analysis and Production Playbook

Analysis of the 5 uploaded videos and a method for making this kind of short on any topic, done better.

---

## 1. What each video is

| # | File | What it is | Length / format | Cuts |
|---|------|------------|-----------------|------|
| V1 | `copy_FB50…mov` | **Your current attempt.** "Three Animals That Never Forgot the Human Who Saved Them", "Made by Claude", recorded off the screen of the preview player | 38 s, **854×392 landscape screen recording** (the actual video area is only ~210×370 px) | **0 hard cuts** (all slow pans and fades) |
| V2 | `…dca55…mp4` | Reference A, hosted skit: "Buying Pineapples Now Vs. Then…" (1760s London) | 71 s, 9:16 | 27 (one every ~2.6 s) |
| V3 | `…dc85o…mp4` | Reference A, hosted explainer: the zombie-snail parasite (Leucochloridium) | 74 s, 9:16 | **63 (one every ~1.2 s)** |
| V4 | `…dbsa1…mp4` | Reference A, hosted skit: "'Cleaning' Clothes in Ancient Rome…" (urine laundry) | 72 s, 9:16 | 26 (one every ~2.7 s) |
| V5 | `…Golden-goal-rule…mp4` | Reference B, faceless AI explainer: "Why FIFA removed the Golden Goal rule" | 28 s, 1080×1920 at 60 fps | 15 (one every ~1.9 s) |

V2–V4 come from one creator's format (a real host in a grey hoodie). V5 is a different, fully AI-generated format. V1 is what you have now.

---

## 2. Breakdown of Reference A (the hoodie host: V2, V3, V4)

### The visual recipe
1. **A real host filmed on green screen.** The same outfit in every video (grey hoodie, beanie, black pants) works as a brand. The lav mic is visible. He is shot at several sizes (wide full body, medium, extreme close-up such as the hand-to-ear reaction, and from behind) so the editor can cut fast.
2. **Photoreal AI backgrounds** (a 1760s ballroom, a Roman laundry courtyard, a forest floor). They have shallow depth of field and natural light, so the keyed host blends in. Background extras are part of the generated image.
3. **The signature gag: crude hand-drawn cartoon heads on photoreal bodies.** MS-Paint/meme-style faces: flat beige skin, thick black outline, huge white eyes with tiny pupils, and simple mouth swaps for talking and screaming. The body is a real person in costume (wig, tunic, waistcoat). That clash between real and crude is the joke and the brand.
4. **Googly cartoon eyes on real objects and animals** (the pineapple, the snail, the parasite, the bird). They make anything a "character".
5. **Explainer cutaways** (V3): flat illustrated cross-sections (the snail's gut, the digestive gland), a microscope "magnifier" pin, and labels written in a hand-lettered font. Meanwhile the host shrinks to a small figure in the corner, so he stays present without blocking the diagram.
6. **Scale gags:** the host made tiny inside the stomach or standing next to a giant snail.
7. **Props as punchlines:** a phone "Currency Converter: 1760s British Pounds £80" (a real price converted to a shocking modern number), and a "CENSORED" bar.

### Text and captions
- **Title card** (first ~4 s): a TikTok-native white box with black text, at the top, e.g. *"Cleaning" Clothes in Ancient Rome…*. The ellipsis implies "you won't believe this".
- **Skits:** small lowercase white subtitles with a black stroke, placed in the lower third. Only the spoken line appears, never a summary.
- **Explainers:** **ONE WORD AT A TIME in caps** at the top, white with a black stroke. It forces the eye to keep reading, which helps retention.

### Story structure (works for every topic)
```
0–3 s   HOOK      Modern, relatable action ("1 pineapple please" / "I just got back, can you wash this?")
3–8 s   JUMP      Hard cut to the past with an era stamp: "1760s (London, England)"
8–40 s  CLASH     Host behaves normally; a deadpan cartoon local reacts to how absurd it is
                  → each beat reveals one real fact (pineapples were rented as decorations; urine was used as detergent)
40–60 s ESCALATE  The facts get worse ("aged urine", "stomp on it?", "LIVIAAAA")
60–70 s PAYOFF    A number or visual that lands the fact (the £80 converter), then the host's deadpan reaction
end      LOOP     The last line feeds back into the first frame (the snail video ends where it starts: "…and again")
```
The **facts are real**, so viewers learn something and share it. **The comedy is the delivery vehicle.**

### Edit rhythm
- One cut every 1.2–2.7 s, plus punch-in zooms on reactions.
- Shot/reverse-shot dialogue between the host and the cartoon local.
- Audio: the host's natural voice, the character voices (pitch-shifted or a different read), SFX on every reveal (whoosh, pop, record scratch), and quiet music. The mix sits around −22 dB average loudness, so speech stays dominant.

---

## 3. Breakdown of Reference B (V5, the faceless AI explainer)

- **100% AI-generated photoreal stills** (stadiums, players, FIFA officials), animated with image-to-video (subtle camera push and motion).
- **Historically correct overlays:** a "1994 FIFA World Cup BRA 0–0 ITA 120:00" scoreboard, a "2002 Extra Time SWE 1–1 SEN" graphic. These details make it feel credible.
- **Sight gags inside the images:** "FIFA – always watches you" printed on a jacket. "Perfect" is illustrated by a star player in a military uniform giving a thumbs up. These are the small surprises that make people rewatch.
- **Captions:** bold white, **2–3 words at a time, centred**, with the channel watermark ("GOALFUND") directly under the words, and a mascot avatar in the top-right corner. Anyone who screen-records the video takes the brand with it.
- **AI voiceover**, fast, about 28 s total. It's short, so many people watch it 2–3 times, which helps retention.
- Exported at **1080×1920 and 60 fps**, which is crisp on the platform.

---

## 4. Honest diagnosis of your current video (V1)

| Problem | Why it hurts | Fix |
|---|---|---|
| It's a **screen recording of a preview page** (blue UI, "One typed line" badge, landscape) | The platform sees 854×392 with a tiny video inside. Unwatchable on a phone | Render a real **1080×1920 MP4** file (ffmpeg / CapCut), never a screen recording |
| **0 cuts in 38 s**: only slow pans and fades | Viewers swipe away within 2 s. The references cut 15–63 times | One new shot every **1.5–2.5 s**, plus zooms and whooshes |
| **Blurry, low-res assets**; the ocean is a flat cartoon strip over a photo | Looks cheap. No depth or lighting match | Generate each scene as **one coherent image** (subject, background and lighting together) at high res |
| The humans look like generic Bitmoji avatars | No identity; nothing to recognise or remember | One **recurring signature character** (your own host or mascot) with a fixed look |
| A keyword in an orange box ("RIGHT", "BEACH") | Doesn't match either reference. Single random words carry no meaning | Either full spoken subtitles (skit) or word-by-word kinetic captions in the **upper-middle safe zone** |
| The topic is a soft listicle ("three animals…") | No conflict and no payoff number | Use **one story with a twist** or **one shocking fact with a payoff** |
| Year stamps ("YEAR 2", "2 DAYS") are good ✅ | Keep this; it's the same device as "1760s (London)" | Make them bigger and pair each with an SFX hit |
| Cartoon eyes on real animals are good ✅ | That's exactly reference A's trick | Keep it, but track the eyes to the animal's head and add blinks |

---

## 5. How to make it *better* than the references (and still your own)

> Don't copy the hoodie creator's face, outfit, name or watermark. Take the **mechanics** (real + crude-cartoon clash, time-jump skits, word-by-word explainers) and put **your own identity** on them.

1. **Your own signature host.** Either film yourself in one fixed outfit with a distinct colour (e.g. a yellow raincoat), or use a **consistent AI character** built from a reference sheet, so it looks identical in every shot.
2. **Your own cartoon language.** Pick one face style (e.g. dot eyes and a single-line mouth, or big bloodshot eyes) and use it on every local. That becomes your trademark.
3. **A payoff device in every episode**, recurring like the currency converter. Ideas: a "Then vs Now price tag", a "Death-risk meter", a "Would you survive? ✅/❌" stamp, or a "Smell-o-meter".
4. **Hook in 1 second, not 3.** Open on the most absurd frame (the guy holding a bucket of urine) with the title, *then* rewind.
5. **Source every fact** (pinned comment: "Source: Pliny, Natural History, Book 28"). Credibility brings shares and fewer "fake" comments.
6. **Higher production values than the references:** 1080×1920, 30 or 60 fps, light grain or colour grading to unify AI images, an SFX layer on every cut, and a loudness-normalised mix (−14 LUFS).
7. **Series, not one-offs:** "Buying X in [era]", "Doing chores in [era]", "Why [rule] got banned", "The creature that [horrifying fact]". Viewers follow a series.
8. **A loop ending:** the last line flows into the first frame, so the auto-replay feels seamless and boosts watch time.

---

## 6. The repeatable workflow (works for any topic)

### Step 1: Pick the topic with the formula
`[Ordinary modern action] + [specific era/place] + [one real, shocking fact] + [a visual payoff]`
- "Brushing teeth in Ancient Rome" → they used urine and mouse-brain paste
- "Getting a haircut in 1500s England" → barbers were also surgeons (the red-and-white pole)
- "Ordering coffee in 1675 London" → King Charles II tried to ban coffeehouses
- "Why the NBA banned the 'Jordan' shoes" / "Why FIFA removed the golden goal" (V5 format)
- "The fish that swaps sex when the boss dies" (V3 format)

### Step 2: Script (~150 words for 60 s, ~75 words for 30 s)
- Write it as **dialogue lines** (skit) or **short punchy sentences** (explainer).
- One fact per beat, a new visual per sentence, and the payoff saved for the last 10 s.

### Step 3: Shot list
One row per 1.5–2.5 s: `shot # | duration | framing | what's on screen | line | SFX | caption`.
A 60 s video needs **25–40 shots**.

### Step 4: Make the visuals, two production paths

**Path A: Hosted (like V2–V4), the best for identity and trust**
- Phone (4K, vertical) + a cheap green screen + a lav mic + 2 softbox lights.
- Film every line in 3 sizes (wide, medium, close-up), and the reactions separately.
- For the "locals": you in a costume (wig, sheet tunic), or AI-generated bodies.
- Backgrounds: an AI image generator (Midjourney / GPT-image / Nano Banana / Flux) with prompts like *"photorealistic 1760s Georgian ballroom, crowd of aristocrats, shallow depth of field, eye-level 35 mm, soft window light, vertical 9:16"*.
- Cartoon heads: draw 4–6 expressions once (Procreate / Photoshop / even Canva), then attach them with **motion tracking** (CapCut Pro "Tracking", After Effects tracker, DaVinci Fusion).
- Edit: CapCut Desktop (fast) or Premiere / DaVinci (control).

**Path B: Faceless (like V5), fully AI, scalable to daily uploads**
- Character reference sheet → image generator with reference images for consistency.
- Image-to-video (Kling / Veo / Seedance / Runway): 3–5 s clips with subtle motion.
- Voiceover: ElevenLabs (pick one voice and keep it forever).
- Captions: word-by-word, burned in. Then music and SFX.
- Assembly: CapCut, or automatically with ffmpeg (I can do this part for you here).

### Step 5: Edit checklist
- [ ] First frame = the most absurd image, with a title card (≤6 words + "…")
- [ ] A cut or zoom at least every 2.5 s
- [ ] An SFX on every cut or reveal
- [ ] Captions in the safe zone (not the bottom 20% or the right 15%, where the UI buttons are)
- [ ] An era stamp on every time jump
- [ ] A payoff device in the last 10 s
- [ ] A loop line at the end
- [ ] Export 1080×1920, H.264, 30/60 fps, −14 LUFS

### Step 6: Publish
Same title as the on-screen hook; 3–5 niche hashtags; the source in a pinned comment; post the same video to TikTok, Reels and Shorts; a series name in the bio.

---

## 7. What I can do for you in this session

The tools connected here (ElevenLabs voice/image/video generation, Flashloop faceless-video studio, ffmpeg) can run **Path B end to end**:
1. Generate 10 topic ideas in this format for your niche
2. Write the script and the 30-shot list
3. Generate consistent character and scene images, then animate them
4. Voiceover, word-by-word captions, SFX and music
5. Assemble a finished **1080×1920 MP4**

Those generations use your ElevenLabs/Flashloop credits, so I'd confirm the topic and run one pilot episode first.
