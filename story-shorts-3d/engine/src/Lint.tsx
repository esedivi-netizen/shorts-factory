// The error gate. One still of this composition walks EVERY frame of the film through the world exactly as the
// renderer would (camera solve, collisions, actors, ball) and logs each problem as a "LINT" console line:
// camera inside a solid / a person / under the floor, actors standing in props or in each other, the ball through
// a post, a subject that leaves the frame, a camera jump between consecutive frames (a pop). render.mjs lint
// collects the lines and fails when there are any.
import React, { useEffect, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, continueRender, delayRender, staticFile, getInputProps } from "remotion";
import { loadFilm } from "./Film";
import { shotSpans } from "./engine/film";
import { World } from "./engine/world";

export const Lint: React.FC = () => {
  const [h] = useState(() => delayRender("lint", { timeoutInMilliseconds: 900000 }));
  const [msg, setMsg] = useState("linting…");
  useEffect(() => {
    (async () => {
      const f = new FontFace("Montserrat", `url(${staticFile("fonts/Montserrat-VF.ttf")})`, { weight: "100 900" });
      document.fonts.add(await f.load());
      const film = await loadFilm(), spans = shotSpans(film), world = new World(film, spans);
      const cam = new THREE.PerspectiveCamera(38, film.width / film.height, 0.08, 2000);
      const seen = new Map<string, number[]>();
      let prev: THREE.Vector3 | null = null, prevV: THREE.Vector3 | null = null, prevI = -1;
      const add = (k: string, fr: number) => { const l = seen.get(k) ?? []; l.push(fr); seen.set(k, l); };
      for (const sp of spans) for (const o of world.rig(sp.i).cam.overlaps()) add(`shot ${sp.i}: ${o}`, sp.a);
      for (const sp of spans) for (let fr = sp.a; fr < sp.b; fr++) {
        const co = world.update(sp.i, fr, cam); cam.updateMatrixWorld(true);
        const tr = (getInputProps() as { trace?: [number, number] }).trace;
        if (tr && fr >= tr[0] && fr <= tr[1]) console.log(`LINT-TRACE ${fr} pos ${cam.position.toArray().map((x) => x.toFixed(2))} fov ${co.fov.toFixed(1)} blur ${co.blur.map((x) => x.toFixed(1))} dof ${co.dof.toFixed(1)} focus ${co.focus.toFixed(2)}`);
        for (const p of world.lint(sp.i, fr, cam)) add(`shot ${sp.i}: ${p}`, fr);
        // subject on screen: every actor the shot's current key frames must project inside the picture
        const rig = world.rig(sp.i);
        const vp = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
        const key = rig.cam.keyAt(fr - sp.a);
        for (const a of rig.actors.values()) {
          if (!a.root.visible || key.subject !== a.def.id) continue;
          const hd = a.head(new THREE.Vector3()).applyMatrix4(vp);
          if (hd.z < 1 && (Math.abs(hd.x) > 1.02 || hd.y > 1.02)) add(`shot ${sp.i}: subject ${a.def.id}'s head leaves the frame`, fr);
        }
        // camera pops: a sudden change of the lens velocity inside a shot (> 0.25 m/f in one frame; cut keys excepted).
        // Fast but smooth moves (a 0.6 s orbit) pass; a lens that snaps (collision slide, bad key) does not.
        const v = prev && prevI === sp.i ? cam.position.clone().sub(prev) : null;
        if (v && prevV && v.clone().sub(prevV).length() > 0.25 && !sp.shot.cam.some((k) => k.cut)) add(`shot ${sp.i}: camera snaps (velocity change ${v.clone().sub(prevV).length().toFixed(2)} m/f at ${cam.position.toArray().map((x) => x.toFixed(1)).join(",")})`, fr);
        prevV = v; prev = cam.position.clone(); prevI = sp.i;
      }
      const lines: string[] = [];
      for (const [k, frs] of seen) lines.push(`LINT ${k}  (${frs.length} f, frames ${frs[0]}-${frs[frs.length - 1]})`);
      for (const l of lines) console.log(l);
      console.log(`LINT-DONE ${lines.length} problem(s)`);
      setMsg(lines.length ? lines.join("\n") : "clean");
      world.dispose();
      continueRender(h);
    })().catch((e) => { console.log("LINT-ERROR " + (e?.stack ?? e)); setMsg(String(e)); continueRender(h); });
  }, [h]);
  return <AbsoluteFill style={{ background: "#111", color: "#eee", fontSize: 18, whiteSpace: "pre-wrap", padding: 20 }}>{msg}</AbsoluteFill>;
};
