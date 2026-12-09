// Facility-corridor test scene: a realistic-lit 3D corridor, a rigged pale creature (stand-in model, stretched
// limbs) that idles, then sprints at the lens, cinematic post (bloom, ACES, vignette, grain, chromatic aberration),
// one-word captions on the voice-over. Render: node scripts/render.mjs video --comp Corridor --out out/corridor.mp4
import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, Audio, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig, interpolate } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useFrame, useThree } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { EffectComposer, RenderPass, EffectPass, BloomEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect, NoiseEffect, ChromaticAberrationEffect, BlendFunction } from "postprocessing";

export const CORRIDOR_FRAMES = 255;
const FPS = 30;
const LEN = 44, W = 3.4, H = 3.2;
const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// ---------- world ----------
function buildCorridor(scene: THREE.Scene, flick: THREE.Object3D[]) {
  const floorM = new THREE.MeshStandardMaterial({ color: 0x2b2d31, roughness: 0.22, metalness: 0.25 });
  const wallM = new THREE.MeshStandardMaterial({ color: 0x9196a0, roughness: 0.62, metalness: 0.15 });
  const wall2M = new THREE.MeshStandardMaterial({ color: 0x7c818a, roughness: 0.7, metalness: 0.1 });
  const darkM = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.8 });
  const yellowM = new THREE.MeshStandardMaterial({ color: 0xd8a400, roughness: 0.5, emissive: 0x3a2a00 });
  const pipeM = new THREE.MeshStandardMaterial({ color: 0x4a4e55, roughness: 0.35, metalness: 0.8 });
  const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, cast = false) => {
    const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.receiveShadow = true; o.castShadow = cast; scene.add(o); return o;
  };
  const zc = -LEN / 2 + 4;
  add(new THREE.BoxGeometry(W, 0.1, LEN), floorM, 0, -0.05, zc);
  add(new THREE.BoxGeometry(W, 0.1, LEN), darkM, 0, H + 0.05, zc);
  for (const sx of [-1, 1]) {
    add(new THREE.BoxGeometry(0.1, H, LEN), wall2M, sx * (W / 2 + 0.05), H / 2, zc);
    // raised panels with seams
    for (let z = 4; z > -LEN + 4; z -= 1.25) {
      add(new THREE.BoxGeometry(0.06, H - 0.55, 1.17), wallM, sx * (W / 2 - 0.02), 0.25 + (H - 0.55) / 2, z - 0.62);
    }
    add(new THREE.BoxGeometry(0.08, 0.22, LEN), darkM, sx * (W / 2 - 0.03), 0.11, zc); // skirting
    add(new THREE.BoxGeometry(0.02, 0.005, LEN), yellowM, sx * (W / 2 - 0.25), 0.003, zc); // floor safety line
    const pipe = add(new THREE.CylinderGeometry(0.07, 0.07, LEN, 12), pipeM, sx * (W / 2 - 0.16), H - 0.25, zc);
    pipe.rotation.x = Math.PI / 2;
  }
  // ceiling light panels + their lights
  for (let i = 0, z = 1; z > -LEN + 5; z -= 4, i++) {
    const lamp = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf2f6ff, emissiveIntensity: 7 });
    add(new THREE.BoxGeometry(1.3, 0.04, 0.55), lamp, 0, H - 0.02, z);
    const l = new THREE.PointLight(0xe9efff, 6, 8, 1.8); l.position.set(0, H - 0.25, z); scene.add(l);
    l.userData = { lamp, i, base: 6 }; flick.push(l);
  }
  // far end: red warning strip + door
  add(new THREE.BoxGeometry(W, H, 0.1), wall2M, 0, H / 2, -LEN + 4);
  add(new THREE.BoxGeometry(1.5, 2.3, 0.08), darkM, 0, 1.15, -LEN + 4.06);
  const red = new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff1010, emissiveIntensity: 6 });
  add(new THREE.BoxGeometry(0.9, 0.18, 0.05), red, 0, 2.6, -LEN + 4.1);
  const rl = new THREE.PointLight(0xff2a1a, 4, 6, 1.8); rl.position.set(0, 2.4, -LEN + 4.6); scene.add(rl);
}

const STRETCH: Record<string, [number, number, number]> = {
  "mixamorigLeftArm": [0.78, 1.32, 0.78], "mixamorigRightArm": [0.78, 1.32, 0.78],
  "mixamorigLeftForeArm": [0.92, 1.18, 0.92], "mixamorigRightForeArm": [0.92, 1.18, 0.92],
  "mixamorigLeftUpLeg": [0.8, 1.14, 0.8], "mixamorigRightUpLeg": [0.8, 1.14, 0.8],
  "mixamorigSpine": [0.82, 1.04, 0.86], "mixamorigSpine2": [0.9, 1.06, 0.86],
  "mixamorigNeck": [0.9, 1.15, 0.9], "mixamorigHead": [1.4, 0.84, 1.38], // head cancels the inherited spine/neck stretch
};

type Creature = { root: THREE.Group; mixer: THREE.AnimationMixer; idle: THREE.AnimationAction; run: THREE.AnimationAction };
function makeCreature(gltf: { scene: THREE.Group; animations: THREE.AnimationClip[] }): Creature {
  const root = new THREE.Group();
  const model = gltf.scene; root.add(model);
  const skin = new THREE.MeshPhysicalMaterial({ color: 0xb9aa9a, roughness: 0.62, sheen: 0.35, sheenColor: new THREE.Color(0xffd9c8), clearcoat: 0.15, clearcoatRoughness: 0.6 });
  model.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (m.isMesh) { m.material = skin; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; }
  });
  model.scale.setScalar(1.12);
  const clips = gltf.animations.map((c) => {
    const k = c.clone();
    // no scale tracks (they would undo the limb stretch); hips stay in place on x/z (we drive travel ourselves)
    k.tracks = k.tracks.filter((t) => !t.name.endsWith(".scale"));
    for (const t of k.tracks) if (t.name.startsWith("mixamorigHips.position")) {
      const v = t.values; const x0 = v[0], z0 = v[2];
      for (let i = 0; i < v.length; i += 3) { v[i] = x0; v[i + 2] = z0; }
    }
    return k;
  });
  const mixer = new THREE.AnimationMixer(model);
  const idle = mixer.clipAction(clips.find((c) => c.name === "idle")!);
  const run = mixer.clipAction(clips.find((c) => c.name === "run")!);
  idle.play(); run.play();
  const face = new THREE.Group(); face.name = "face";
  const hole = new THREE.MeshStandardMaterial({ color: 0x120607, roughness: 0.9 });
  const lip = new THREE.MeshStandardMaterial({ color: 0x6e3a36, roughness: 0.5 });
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), hole); mouth.scale.set(0.042, 0.088, 0.03); mouth.position.set(0, 0.02, 0.118); face.add(mouth);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.12, 8, 24), lip); rim.scale.set(0.044, 0.09, 0.03); rim.position.set(0, 0.02, 0.124); face.add(rim);
  for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), hole); e.scale.set(0.02, 0.013, 0.012); e.position.set(sx * 0.038, 0.115, 0.112); face.add(e); }
  model.getObjectByName("mixamorigHead")!.add(face);
  return { root, mixer, idle, run };
}
function applyStretch(root: THREE.Object3D) {
  root.traverse((o) => { const s = STRETCH[o.name]; if (s) o.scale.set(...s); });
  // the face is modelled in metres: cancel the head bone's world scale (cm rig + stretch)
  const face = root.getObjectByName("face")!; root.updateMatrixWorld(true);
  const ws = new THREE.Vector3(); face.parent!.getWorldScale(ws); face.scale.set(1 / ws.x, 1 / ws.y, 1 / ws.z);
}

// ---------- timeline ----------
// shots: [start, end) in frames
const RUN_START = 112;            // the creature breaks into a sprint on "come"
const SPEED = 6.4;                // m/s
const START_Z = -30;
const creatureZ = (f: number) => f < RUN_START ? START_Z : START_Z + SPEED * Math.pow((f - RUN_START) / FPS, 1.08);
type Cam = { pos: THREE.Vector3; look: THREE.Vector3; fov: number; roll?: number };
function shotCam(f: number): Cam {
  const z = creatureZ(f);
  const shake = (amp: number, sp = 1) => new THREE.Vector3(Math.sin(f * 1.7 * sp) * amp, Math.sin(f * 2.3 * sp + 1) * amp, 0);
  if (f < 66) { // 1: wide down the corridor, slow creep toward the figure at the far end
    const t = f / 66;
    return { pos: new THREE.Vector3(0.35, 1.25, -4 - 5 * ss(0, 1, t)), look: new THREE.Vector3(0, 1.4, START_Z), fov: 34 - 3 * t };
  }
  if (f < RUN_START) { // 2: low-angle close on its upper body, push-in
    const t = (f - 66) / (RUN_START - 66);
    return { pos: new THREE.Vector3(0.9 - 0.15 * t, 1.05, START_Z + 3.4 - 1.0 * t), look: new THREE.Vector3(0, 2.05, START_Z), fov: 40 - 6 * t, roll: -0.06 };
  }
  if (f < 182) { // 3: tracking ahead of the sprint, the creature gains on the lens
    const t = (f - RUN_START) / (182 - RUN_START);
    const gap = 6.5 - 3.8 * ss(0, 1, t);
    return { pos: new THREE.Vector3(-0.4, 0.75, z + gap).add(shake(0.025, 1.5)), look: new THREE.Vector3(0, 1.55, z), fov: 44, roll: 0.05 };
  }
  // 4: locked low wide at the near end; it charges straight down the corridor into the lens
  const t = (f - 182) / (CORRIDOR_FRAMES - 182);
  const near = ss(0.6, 1, t);
  return { pos: new THREE.Vector3(0.2, 1.1, 3.2).add(shake(0.01 + 0.06 * near, 2)), look: new THREE.Vector3(0, 1.45 + 0.2 * near, -10), fov: 46 };
}

// ---------- R3F inner ----------
const Inner: React.FC<{ gltf: { scene: THREE.Group; animations: THREE.AnimationClip[] } }> = ({ gltf }) => {
  const f = useCurrentFrame();
  const { gl, camera, size } = useThree();
  const world = useMemo(() => {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050608);
    scene.fog = new THREE.FogExp2(0x07080b, 0.06);
    const pm = new THREE.PMREMGenerator(gl);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.22;
    const flick: THREE.Object3D[] = [];
    buildCorridor(scene, flick);
    scene.add(new THREE.HemisphereLight(0xb8c4d8, 0x101014, 0.25));
    const key = new THREE.SpotLight(0xf4f6ff, 22, 14, 0.75, 0.6, 1.4);
    key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004;
    scene.add(key, key.target);
    const c = makeCreature(gltf);
    scene.add(c.root);
    return { scene, flick, key, c };
  }, [gl, gltf]);
  const post = useMemo(() => {
    gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
    gl.toneMapping = THREE.NoToneMapping;
    const comp = new EffectComposer(gl, { frameBufferType: THREE.HalfFloatType, multisampling: 4 });
    comp.addPass(new RenderPass(world.scene, camera));
    const bloom = new BloomEffect({ intensity: 1.35, luminanceThreshold: 0.9, luminanceSmoothing: 0.25, mipmapBlur: true, radius: 0.75 });
    const ca = new ChromaticAberrationEffect({ offset: new THREE.Vector2(0.0009, 0.0006), radialModulation: true, modulationOffset: 0.25 });
    comp.addPass(new EffectPass(camera, bloom, ca));
    const noise = new NoiseEffect({ blendFunction: BlendFunction.OVERLAY, premultiply: false }); noise.blendMode.opacity.value = 0.18;
    comp.addPass(new EffectPass(camera, new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }), new VignetteEffect({ offset: 0.32, darkness: 0.62 }), noise));
    return { comp, ca };
  }, [gl, camera, world]);
  useEffect(() => { const v = new THREE.Vector2(); gl.getDrawingBufferSize(v); post.comp.setSize(v.x, v.y); }, [post, size, gl]);
  useEffect(() => () => { post.comp.dispose(); gl.dispose(); gl.forceContextLoss(); }, [post, gl]);

  useFrame(() => {
    const { c, flick, key } = world;
    // creature: pose from the clips at the exact frame time, cross-fade idle -> run
    const run = ss(RUN_START - 4, RUN_START + 4, f);
    c.idle.setEffectiveWeight(1 - run); c.run.setEffectiveWeight(run);
    c.idle.time = (f / FPS) % c.idle.getClip().duration;
    c.run.time = (Math.max(0, f - RUN_START + 4) / FPS * 1.45) % c.run.getClip().duration;
    c.mixer.update(0);
    applyStretch(c.root);
    const z = creatureZ(f);
    c.root.position.set(0, 0, z);
    c.root.rotation.set(run * 0.12, 0, 0); // leans into the sprint
    key.position.set(0.3, H - 0.2, z + 1.6); key.target.position.set(0, 0.8, z);
    // flickering lamps (the ones near the creature stutter when it starts to move)
    for (const l of flick as THREE.PointLight[]) {
      const { lamp, i, base } = l.userData as { lamp: THREE.MeshStandardMaterial; i: number; base: number };
      const near = Math.abs(l.position.z - z) < 7;
      const stutter = hash(Math.floor(f / 2) * 13 + i) < (near && f > RUN_START - 20 ? 0.28 : i === 6 ? 0.12 : 0.02);
      const k = stutter ? 0.08 : 1;
      l.intensity = base * k; lamp.emissiveIntensity = 7 * k;
    }
    // camera
    const cam = camera as THREE.PerspectiveCamera;
    const s = shotCam(f);
    cam.position.copy(s.pos); cam.up.set(0, 1, 0); cam.lookAt(s.look);
    if (s.roll) cam.rotateZ(s.roll);
    cam.fov = s.fov; cam.aspect = 1080 / 1920; cam.near = 0.05; cam.far = 120; cam.updateProjectionMatrix();
    const ab = f > 182 ? 0.0009 + 0.006 * ss(215, 245, f) : 0.0009;
    post.ca.offset.set(ab, ab * 0.66);
    post.comp.render();
  }, 1);
  return null;
};

// ---------- captions ----------
const LINES: { start: number; end: number; words: [string, number][] }[] = [
  { start: 0.0, end: 2.176, words: [["THIS", 1], ["IS", 1], ["SCP-096", 5]] },
  { start: 2.356, end: 4.66, words: [["IF", 1], ["YOU", 1], ["SEE", 1], ["ITS", 1], ["FACE", 1.6], ["IT", 1], ["WILL", 1], ["COME", 1.2], ["FOR", 1], ["YOU", 1.3]] },
  { start: 4.84, end: 7.123, words: [["AND", 1], ["NOTHING", 1.8], ["IN", 0.8], ["THIS", 1], ["FACILITY", 2.4], ["CAN", 1], ["STOP", 1.2], ["IT", 1]] },
];
const HOT = new Set(["SCP-096", "FACE", "COME", "NOTHING", "STOP"]);
const WORDS = LINES.flatMap((l) => {
  const tot = l.words.reduce((a, w) => a + w[1], 0); let t = l.start;
  return l.words.map(([w, k]) => { const d = ((l.end - l.start) * k) / tot; const o = { w, a: t, b: t + d }; t += d; return o; });
});
const Captions: React.FC = () => {
  const f = useCurrentFrame(); const t = f / FPS + 2 / FPS; // picture leads by 2 frames
  const cur = WORDS.find((w, i) => t >= w.a && (t < (WORDS[i + 1]?.a ?? w.b + 0.6)));
  if (!cur) return null;
  const age = (t - cur.a) * FPS;
  const pop = interpolate(age, [0, 3, 6], [0.72, 1.08, 1], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", top: 330 }}>
      <div style={{ fontFamily: "Montserrat", fontWeight: 900, fontSize: 84, letterSpacing: 1, color: HOT.has(cur.w) ? "#FFD60A" : "#fff", transform: `scale(${pop})`,
        WebkitTextStroke: "10px #000", paintOrder: "stroke fill", textShadow: "0 6px 18px rgba(0,0,0,0.75)" }}>{cur.w}</div>
    </AbsoluteFill>
  );
};

// ---------- composition ----------
const useAssets = () => {
  const [gltf, setG] = useState<{ scene: THREE.Group; animations: THREE.AnimationClip[] } | null>(null);
  const [h] = useState(() => delayRender("corridor assets"));
  useEffect(() => {
    const font = new FontFace("Montserrat", `url(${staticFile("fonts/Montserrat-VF.ttf")})`, { weight: "100 900" });
    Promise.all([font.load().then((ff) => document.fonts.add(ff)), new GLTFLoader().loadAsync(staticFile("corridor/Xbot.glb"))])
      .then(([, g]) => { setG(g as unknown as { scene: THREE.Group; animations: THREE.AnimationClip[] }); continueRender(h); });
  }, [h]);
  return gltf;
};
export const Corridor: React.FC = () => {
  const { width, height } = useVideoConfig();
  const f = useCurrentFrame();
  const gltf = useAssets();
  if (!gltf) return null;
  // cut flashes + final white impact
  const flash = Math.max(...[66, RUN_START, 182].map((c) => (f >= c && f < c + 3 ? 0.35 * (1 - (f - c) / 3) : 0)), f >= 247 ? 1 : 0);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <ThreeCanvas width={width} height={height} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 40, near: 0.05, far: 120 }}>
        <Inner gltf={gltf} />
      </ThreeCanvas>
      <Captions />
      <AbsoluteFill style={{ background: "#fff", opacity: flash }} />
      <Audio src={staticFile("corridor/mix.wav")} />
    </AbsoluteFill>
  );
};
