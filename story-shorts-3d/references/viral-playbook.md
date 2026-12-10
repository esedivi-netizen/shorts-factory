# Viral playbook: what a 12M-view / 302k-like cartoon Short does, and how to do it here

Source studied: "Why cashiers keep winning the lottery" (57.8 s, 1080x1920, 2D-cartoon characters in lit 3D sets,
the same style as this skill). Its structure is copied below as a reusable formula; never copy its story, characters,
names, sets or art. Write your own story into the slots.

## Measured numbers (copy these targets)
| What | Viral reference | Rule for us |
|---|---|---|
| Length | 57.8 s | 45-60 s. Under 60 s plays as a full Short, and the loop restarts sooner |
| Narration pace | 199 words in 57 s = **3.4 words/s** (~205 wpm) | 3.2-3.6 w/s. `qa.py` warns outside 2.9-3.9 |
| Silences | **0** pauses >= 0.25 s in 58 s | Tighten gaps to <= 0.12 s, except one deliberate beat (a pause is a tool, used once) |
| Camera | Never still: 1.7 % static frames; shots flow into each other with zoom-through / match moves, few hard cuts | `creep` on every shot, glide keys, `zoom`/`whip` transitions; no locked-off holds > 1 s |
| Captions | One word at a time, white with black stroke, centred low-middle, never blocking the face | `captions` default one-word mode |
| Ending | **Seamless loop**: the last words run into the first words, and the last shot is the opening composition | `qa.py` loop check (frame diff < 18) |

## The structure (beat sheet, with timestamps from the reference)
1. **0.0-3.5 s, the hook is a transgression, mid-action.** First word = a pronoun ("He scanned..."). No intro, no
   title, no "did you know". A character does something wrong that the viewer instantly understands (sees a
   1,000,000 win and lies). The camera pushes from a WS into an ECU of the hero prop (the ticket, the screen
   reading "WINNER $1,000,000"), so the stakes are SEEN, not just told.
2. **3.5-10 s, the victim reacts with a joke.** A one-line deadpan reply ("story of my life") makes the viewer side
   against the villain. Cut to the counter-shot (OTS from behind the victim).
3. **10-16 s, the payoff of the lie.** A gross or physical detail ("elbow deep in the trash can"), a close-up of the
   prop going into the wallet, and a **reveal line** ("It's been his all along").
4. **16-22 s, the fantasy montage**: dreamlike colour, a new set per noun (boat, mansion, friends), each on a beat;
   then puncture it with a comic undercut ("...at least in his head").
5. **22-31 s, the escalation trip**: travel shot (car on a road, "2 hours"), then a new location with an authority
   figure who is too nice ("Wow, congratulations! Just wait right here.") = the viewer smells the trap.
6. **31-43 s, the slow-burn wait**: a counter ("5 minutes... then 10"), the camera holds the same frame as people
   appear one by one behind him in the doorway (dramatic irony: the viewer sees it before he does). **The twist**:
   the earlier character returns transformed (the "customer" in a suit with a badge plus two officers).
7. **43-51 s, the real-world explainer turn**: "You see, in real life..." The tone switches from story to fact
   (stat-board graphics, top-down shots of evidence on a table, "statistically a little suspicious").
8. **51-58 s, the loop closer**: the explanation describes the trap ("undercover agents pretending to be regular
   customers"), and the last shot walks back into the opening set and framing. The final word "customers." feeds
   straight into the first line "He scanned a customer's lottery ticket", so the second watch is a NEW video: now
   you know the customer is a cop. Rewatches feed the algorithm, and "wait, I missed that" brings comments.

## The open loops (why nobody swipes away)
Open a question, then delay the answer. The reference stacks five, each opened before the previous one closes:
| Opened at | Question in the viewer's head | Closed at |
|---|---|---|
| 0 s | Will he get away with stealing a million? | 37-43 s (the cops) |
| 10 s | What will he do with the ticket? | 16 s (pockets it), then 22 s (cashes it) |
| 28 s | Why is the lady so nice and why "wait here"? | 37 s |
| 33 s | Who comes through the door? | 38-43 s (the customer, now a cop) |
| 43 s | How did the lottery know? | 51-58 s, and the answer re-opens loop 1 (rewatch) |
Rules: never let two loops close at once; always open the next one before closing the current one; the last answer
must change the meaning of the first scene.

## Copywriting rules extracted
- Present-tense storytelling verbs ("shrugs, says, walks out"): fast, cinematic, no "was".
- Concrete numbers and props everywhere ("a million dollars", "2 hours", "5 minutes... then 10", "two officers").
- One comic undercut per section ("at least in his head", "statistically a little suspicious"). Understatement
  makes people share it.
- The reveal is told in one short sentence with a hard stop ("It's been his all along.").
- The explainer turn starts with "You see," so the switch from fiction to fact feels earned.
- No CTA spoken. The loop IS the CTA. (A comment prompt on screen is OK; a spoken "like and subscribe" kills the loop.)

## Visual grammar extracted
- **Hero-prop inserts**: an ECU of the object that carries the stakes (ticket, screen, wallet, badge), at least 3 times.
- **Same set returns**: the store opens and closes the video. The viewer recognises it, and the loop clicks.
- **Fantasy in another colour world**: the dream section goes purple or pink, moonlit, glowing. Reality is warm and lit.
- **Doorway reveals in one held composition**: characters enter in the background of a held frame (dramatic irony).
- **Top-down evidence table** for the fact section (stats, photos, labels), a change of camera axis to signal "facts".
- **Constant camera motion**: push, orbit, drift. Moves land on stressed words.
- Characters: simple round heads, huge expressive eyes, one prop or costume trait each (lure hat, name badge) so
  they read when they come back changed.

## How to apply it with this engine (checklist)
1. Write the script into the 8 beats above. Aim for 190-210 words, and make the last sentence end with a word that
   leads into the first sentence.
2. Voice: `tts.py` speed about 1.1, then tighten pauses (see `stories/anfield/tighten.py`) to 3.4 w/s and no
   dead air.
3. Shot 1 and the last shot: same set, same `subject`/`size`/`az`/`el`, so the end frame matches the start frame.
   Put no end card or title on the last 1 s (it breaks the loop); only a small comment prompt earlier if wanted.
4. Hero-prop ECUs with `size: "ECU"` on the item and a `punch` on the stake word.
5. Fantasy beat: a different set plus a colour grade; transition `zoom` in and `zoom` out.
6. Run `qa.py`: the pace, dead-air and loop checks must PASS.

## Footballer movement and SFX (from the football-cartoon references)
Use `stories/lib/football.py`: each helper returns acts, ball kicks and SFX together, so they stay in sync.
| Moment | Legs and body (engine pose or gait) | Ball | Sound |
|---|---|---|---|
| Close dribble | `gait: "dribble"`: crouched, knees always bent, short quick steps, arms out wide, 10° lean | a touch every 2 steps (about 0.45 s), 0.5 m ahead of the boot | soft `ball_kick` tap per touch, plus footsteps |
| Sprint | `gait: "run"`: big bent-elbow arm swing, high back-kick, 9° lean | knocked 2-3 m ahead | footsteps, crowd swell |
| Defending | `pose/gait: "jockey"`: wide low stance, knees bent, arms out, shuffles | n/a | none, then `impact` + `gasp` on the tackle |
| Shot / pass | `kick`: wind-up (heel back, knee bent) → snap → follow-through; planted knee bent, opposite arm up | contact on the anchor frame, the kicker 0.55 m behind and facing the target | hard `ball_kick` + `whoosh`; `net_swish` + `roar` on a goal |
| Idle | `swagger` (hands on hips, shins crossed, weight shifting) or `keepy_ups` | juggles in place | soft taps |
| Celebration | `celebrate` / `arms_up` with bob | n/a | `roar`, then a music hit |
Rules: never leave a player static for longer than 1 s (`swagger`, `keepy_ups` or creep), always face the ball or the target,
and use the over-the-shoulder camera from behind the ball carrier toward the goal.

## Brazilian stadium setting
`penalty` set opts: `fansA`/`fansB` club colours, `boards: ["AÇAÍ BOM","SAMBA TEL","CARIOCA AIR","PRAIA COLA","RIO BANCO"]`
(fictional brands), `banners: [["TORCIDA","#d0182c","#fff"],["RAÇA!","#f7d117","#169b45"],["FORÇA","#fff","#d0182c"]]`
(torcida cloth banners on the stand), palms already ring the stadium. Keep the default `stadium_night` look (`golden`
turns the turf blue). Kits: `stories/kaiser/kits.py` (`hoops`, `stripes`, `shorts`, an original `badge`, never a real crest;
`backName` prints the name on the back).

## Listening to references (`audio/listen.py`)
`python3 audio/listen.py ref.mp4 --json sfx.json` gives a timeline of sound events (527 AudioSet classes; the model
downloads itself from GitHub releases). Barcelona/NBA football-cartoon reference, measured:
- Music bed under 94 % of the video, narration on top (99 %). Never dry voice alone.
- SFX are sparse and literal: a ball bounce on every on-screen ball contact (x10 in 73 s), plus a comic squeak or honk
  ("quack") on 2 punchlines and an occasional zip or "sound effect" on a graphic.
- So: `bounce`/`ball_kick` on every touch you can see, `squeak` on a punchline (at most 2-3 per video), music
  everywhere, crowd only where the picture shows a crowd.
