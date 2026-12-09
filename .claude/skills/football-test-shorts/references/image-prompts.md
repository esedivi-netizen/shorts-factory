# Image prompts for a new player

Give these to the user to paste into their image generator. They need **two images per player**. Messi
and Ronaldo in `test_shorts/blocky/source/` are worked examples of what good results look like.

If the generator refuses a real name, drop the name and keep the description: hair, beard, skin tone,
kit colours and number are enough for fans to recognise the player.

## 1. Body (saved as `body.png`)
```
Full-body blocky voxel-style 3D toy figure of a footballer, caricature of [PLAYER NAME]:
[HAIR, e.g. short dark hair with faded sides], [BEARD or clean-shaven], [SKIN TONE].
Cube head, rectangular box torso, box arms and box legs like a block-building game character.
Wearing a plain [SHIRT COLOURS / PATTERN] football shirt with the number [NUMBER] on the chest,
[SHORTS COLOUR] shorts, [SOCK COLOURS] socks, black boots.
NO logos, NO club crest, NO badge, NO sponsor text, NO kit-maker marks.
Straight front view, standing upright, arms hanging slightly away from the body, feet slightly apart,
whole figure visible from head to boots, centred.
Clean 3D render, soft even studio lighting, plain pure white background, no shadow, no text.
Portrait 2:3.
```

## 2. Expression sheet (saved as `faces.jpg`)
```
Character expression sheet of the same blocky cube-head footballer caricature of [PLAYER NAME]:
three heads side by side in a row, all straight front view, same size, evenly spaced, each with the top of
the shirt below it:
1) neutral calm face, 2) shocked face with wide eyes and wide open mouth, 3) very happy face with a big
open grin.
Same hair, skin and style as the full-body figure. Plain pure white background, no text, no labels,
no logos on the shirts. Landscape 3:2.
```

## What to check before using them
- Plain white background on both. The face crops rely on it.
- Straight front view, not three-quarters.
- Faces are in the order neutral, shocked, happy.
- No logos on the body image's shirt. The faces sheet can have them, because only the faces are used from it.
- The number is readable on the body image's shirt.
