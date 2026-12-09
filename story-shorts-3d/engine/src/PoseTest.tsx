import React, { useEffect, useRef } from "react";
import { AbsoluteFill } from "remotion";
import { drawCharacter } from "./engine/character";
import type { CharSpec, CharState, Pose } from "./engine/character";
export const TEST_CAST: Record<string, CharSpec> = {
  ronaldo: { skin: "#d9a27a", hair: "side", hairColor: "#2a1d16", outfit: "jersey", color: "#c8102e", color2: "#1f7a3a", number: "7", backName: "RONALDO", build: "tall", height: 1.84, brows: true, blush: true },
  messi: { skin: "#e8b48e", hair: "fringe", hairColor: "#5a3a22", beard: "#5a3a22", outfit: "jersey", color: "#7db4e6", color2: "#ffffff", stripes: true, number: "10", backName: "MESSI", height: 1.66, brows: true, blush: true },
  keeper: { skin: "#c98f68", hair: "short", hairColor: "#1c1412", outfit: "jersey", color: "#f2c230", color2: "#1c1c1c", number: "1", backName: "KEEPER", brows: true, blush: true },
};
const SHOTS: [string, Partial<CharState>][] = [["ronaldo", {}], ["ronaldo", { back: true }], ["messi", { expr: "determined" }], ["messi", { back: true }], ["keeper", { pose: "keeper" as Pose }], ["keeper", { pose: "dive" as Pose, expr: "shocked" }], ["ronaldo", { pose: "celebrate" as Pose, expr: "laugh" }], ["messi", { pose: "kick" as Pose, phase: 0.5, expr: "determined" }]];
export const PoseTest: React.FC = () => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const g = ref.current!.getContext("2d")!; g.fillStyle = "#3e8f3a"; g.fillRect(0, 0, 2400, 560);
    SHOTS.forEach(([id, s], i) => { g.save(); g.translate(i * 300, 20); g.scale(0.52, 0.52);
      drawCharacter(g, TEST_CAST[id], { expr: "neutral", mouth: 0, blink: 0, pose: "stand", phase: 0, look: 0, item: "none", fx: "none", fxPhase: 0, light: 1, ...s } as CharState); g.restore(); }); }, []);
  return <AbsoluteFill><canvas ref={ref} width={2400} height={560} /></AbsoluteFill>;
};
