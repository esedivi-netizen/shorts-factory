# Zack D Films style study (camera + look)

Two-agent study of three Zack D Shorts (orangutan throw, vibrating machine, outrun night), Dec 2026.
Numbers are estimates read from frame contact sheets. Use them as targets for `process3d` episodes.

## Camera recipe
1. Shots last 1.2-2.0 s by default, 3.0 s at most. Fly-throughs can run 4-6 s. The average is about 1.6 s.
2. The camera always moves. A "static" shot still pushes in at 0.05-0.15 subject heights per second.
3. Field of view (vertical, 9:16): 35-45° by default, 20-28° for close-ups and macro, 60-75° for huge scale or interiors.
4. Distance from the subject: close-up 0.6-1.0 subject heights, medium 1.5-2.0, wide 3-5.
5. Camera height is eye level by default. For power shots, go 0.3 heights below the eyes and tilt up 10-15°.
6. Openers pull out from 0.5 to 1.5 heights over 2 s, with easeOutCubic.
7. Transitions: about 60% hard cuts, 30% whip-pans, 10% fly-throughs.
8. Whip-pans last 0.25 s and yaw 40-70°, with ease-in out and ease-out in. Cut at peak speed, with directional blur of 8-15% of the frame width.
9. Fly-throughs pass 2-4 m through an occluder (glass, fence, sign, net). Cut while the occluder fills the frame.
10. Follow shots keep the look target locked on the subject with about 0.15 s lag. The subject stays within ±10% of centre and fills 15-40% of the frame width.
11. Chase shots ride 1.2-2.5 subject sizes behind and slightly above, at the subject's speed, with the ground streaking past.
12. Thrown objects slow to 0.4× speed for 0.3 s as they pass the lens, with a rack focus onto them.
13. Orbits move 10-25° per second at constant speed. Roll: none on normal shots, 5-8° on dramatic close-ups, 15-20° on aerial chases.
14. Almost no camera shake: a small 0.15 s jolt on impacts only.
15. Characters are already moving when a shot starts. Follow an action beat with a 1.5-2 s extreme close-up or x-ray cutaway.

## Look
- **Characters:** semi-realistic stock humans with soft, slightly waxy skin. Broad, readable expressions. Heroes wear saturated flat colours; extras are muted and shown out of focus.
- **Lighting:** bright, high key, sun from the front-left, soft shadows, strong sky fill, almost no rim light. Bloom only on highlights.
- **Colours:** sky about #64B3D9 (flat), skin about #D9A88A, hero red #B5002C. Saturation +10%, a light vignette of about 0.15, no film grain.
- **Depth of field:** heavy on close-ups (blurred foreground and background), light on wide shots.
- **Graphics:** done in 3D, not as 2D labels:
  - yellow emissive tint (#FFD400) on the object being talked about;
  - a glowing yellow ring around hero props;
  - x-ray cutaways (translucent shell, glowing inside);
  - purple glow for "energy";
  - a "PAUSED" screen as a prop.
  - No arrows, label boxes or toon outlines.
- **Captions:** white, heavy rounded sans (Nunito Black style), 1-4 words, centred with the baseline at about 79% of the frame height, a thin black stroke plus a soft drop shadow, hard swaps.
- **Branding:** the channel's own logo lives in the world, on signs and clothes, never as a corner bug.
