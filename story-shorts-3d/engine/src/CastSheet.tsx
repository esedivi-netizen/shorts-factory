// Cast sheet: every character of a film (or the demo cast) in several expressions/poses. Used to approve designs.
import React, { useEffect, useRef, useState } from "react";
import { AbsoluteFill, continueRender, delayRender, staticFile, getInputProps } from "remotion";
import { drawCharacter, CharSpec, CharState } from "./engine/character";

const base: CharState = { expr: "neutral", mouth: 0, blink: 0, pose: "stand", phase: 0, look: 0, item: "none", fx: "none", fxPhase: 0.3, light: 1 };
export const DEMO_CAST: Record<string, CharSpec> = {
  boss: { outfit: "suit", color: "#1f2a44", color2: "#ffffff", tie: "#d6342c", hair: "balding", hairColor: "#9a9aa3", build: "stout" },
  ken: { outfit: "shirt", color: "#5aa0e6", color2: "#ffffff", tie: "#2b3a5a", hair: "side", lanyard: true },
  guy: { outfit: "tshirt", color: "#2fae8f", hair: "bowl", hairColor: "#6b4226", skin: "#ffe2c2" },
  player: { outfit: "jersey", color: "#2f5fd0", color2: "#f2c230", hair: "spiky", number: "4" },
  emperor: { outfit: "robe", color: "#2b2a5a", color2: "#d9453a", hat: "official", mustache: "#22202a", hair: "short" },
  kid: { outfit: "tshirt", color: "#f08a2c", hair: "ponytail", hairColor: "#5a3b2a", build: "kid", skin: "#f5c9a0" },
};
const SHOWS: Partial<CharState>[] = [
  {}, { expr: "grin", pose: "hips" }, { expr: "shocked", pose: "hands_head", fx: "sweat" }, { expr: "smile", pose: "wave", phase: 0.25, look: 0.6 },
  { expr: "angry", pose: "point", pointDir: 1, fx: "anger" }, { expr: "laugh", pose: "arms_up" }, { expr: "sad", pose: "stand", look: -0.5 }, { expr: "smug", pose: "cross" },
  { expr: "worried", pose: "think", fx: "question" }, { expr: "neutral", pose: "walk", phase: 0.25, look: 0.8 }, { expr: "proud", pose: "hold", item: "trophy" }, { expr: "neutral", pose: "phone", item: "phone", look: -0.3 },
];
export const CastSheet: React.FC = () => {
  const ref = useRef<HTMLCanvasElement>(null);
  const [h] = useState(() => delayRender("cast"));
  const cast = (getInputProps() as { cast?: Record<string, CharSpec> }).cast ?? DEMO_CAST;
  useEffect(() => {
    const f = new FontFace("Montserrat", `url(${staticFile("fonts/Montserrat-VF.ttf")})`, { weight: "100 900" });
    f.load().then((ff) => { document.fonts.add(ff); const c = ref.current!, g = c.getContext("2d")!;
      g.fillStyle = "#e9e4d8"; g.fillRect(0, 0, c.width, c.height);
      const names = Object.keys(cast), cw = 300, ch = 500;
      names.forEach((n, j) => SHOWS.forEach((s, i) => { g.save(); g.translate(i * (cw / 2) * 0 + (i % 6) * cw, (j * 2 + Math.floor(i / 6)) * ch); g.scale(cw / 600, ch / 1000); drawCharacter(g, cast[n], { ...base, ...s }); g.restore(); }));
      g.fillStyle = "#1c1a24"; g.font = "800 28px Montserrat"; names.forEach((n, j) => g.fillText(n, 8, j * 2 * ch + 34));
      continueRender(h); });
  }, [h, cast]);
  return <AbsoluteFill><canvas ref={ref} width={1800} height={6000} style={{ width: "100%", height: "100%" }} /></AbsoluteFill>;
};
