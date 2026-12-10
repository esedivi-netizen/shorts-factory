// Actors: a flat character drawing (character.ts) on a camera-facing card standing in the 3D set.
// Per frame: state from the shot's acts (pose / expression / item / fx / moves), deterministic blinks, mouth flaps from
// the voice words, walk cycles with planted bob, auto 3/4 turn toward the actor's facing, lit by the scene (sun shadow
// + practical lamps), soft contact shadow, casts a real shadow, never outlined by the world ink (NOINK layer).
import * as THREE from "three";
import { drawCharacter, CharSpec, CharState, fullSpec } from "./character";
import { LFB_PRACTICAL } from "./shade";
import { NOINK } from "./ink";
import { blob } from "./paint";
import type { ActorDef, Film, Act } from "./film";
import { frameOf } from "./film";
import type { SetBuild } from "./sets";

// canvas layout: design units 900 x 1150 (x -150 .. 750, y -150 .. 1000), feet at design (300, 975)
const UW = 900, UH = 1150, OX = 150, OY = 150, PX = 1.25; // px per design unit
const smooth = (u: number) => { const x = Math.max(0, Math.min(1, u)); return x * x * (3 - 2 * x); };

export const CHAR_UNIFORMS = {
  uCharTint: { value: new THREE.Vector3(1, 1, 1) }, uCharShade: { value: 0.86 }, uCharPractical: { value: 0.35 },
};
const CARD = /* glsl */ `
vec3 outgoingLight = diffuseColor.rgb * uCharTint * mix( uCharShade, 1.0, sunVis ) + diffuseColor.rgb * practical * uCharPractical * 3.0;
`;
const cardMaterial = (map: THREE.Texture) => {
  // alphaTest 0.18 (not 0.5): thin ink limbs minified through the mipmaps drop below 0.5 coverage and would vanish
  const m = new THREE.MeshLambertMaterial({ map, alphaTest: 0.18, transparent: false, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, CHAR_UNIFORMS);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uCharTint; uniform float uCharShade; uniform float uCharPractical;")
      .replace("#include <lights_fragment_begin>", "float sunVis = 1.0;\nvec3 practical = vec3( 0.0 );\n" + LFB_PRACTICAL)
      .replace("vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;", CARD);
  };
  m.customProgramCacheKey = () => "card_ss3d_1";
  return m;
};

// one bounded LRU of finished drawings for ALL actors (each is ~1125x1438 px = 6.5 MB, so this caps RAM at ~160 MB)
const DRAWINGS = new Map<string, HTMLCanvasElement>();
const DRAWINGS_MAX = 24;
const syllables = (w: string) => Math.max(1, (w.toLowerCase().replace(/[^a-z]/g, "").match(/[aeiouy]+/g) ?? []).length);
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

type Gait = "walk" | "run" | "dribble" | "jockey";
type Seg = { f0: number; f1: number; from: [number, number]; to: [number, number]; gait: Gait; face?: number };

export class Actor {
  readonly root = new THREE.Group();
  readonly card: THREE.Mesh;
  private shadow: THREE.Mesh;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private tex: THREE.CanvasTexture;
  private lastKey = "";
  private specKey: string;
  private spec: CharSpec;
  readonly height: number;
  private acts: (Act & { f: number })[];
  private segs: Seg[] = [];
  private blinkAt: number[] = [];
  private talk: [number, number][] = [];
  pos = new THREE.Vector3();
  facing = 0; // world yaw (deg), 0 = toward +z (the set front)
  state!: CharState;
  hidden = false;
  private base!: CharState;
  private baseFacing = 0;
  private baseHidden = false;
  private basePos = new THREE.Vector3();

  constructor(readonly def: ActorDef, film: Film, set: SetBuild, private shotA: number, private shotB: number, readonly fps: number) {
    this.spec = film.cast[def.id] ?? {};
    this.specKey = JSON.stringify(this.spec) + (def.scale ?? 1);
    const S = fullSpec(this.spec);
    this.height = (this.spec.height ?? (S.build === "kid" ? 1.2 : S.build === "tall" ? 1.85 : 1.72)) * (def.scale ?? 1);
    // card geometry: the character's real height (design 45..975) = this.height
    const unit = this.height / 930, w = UW * unit, h = UH * unit;
    const geo = new THREE.PlaneGeometry(w, h);
    geo.translate((UW / 2 - (300 + OX)) * unit, (975 + OY) * unit - h / 2, 0);
    this.canvas = document.createElement("canvas"); this.canvas.width = Math.round(UW * PX); this.canvas.height = Math.round(UH * PX);
    this.ctx = this.canvas.getContext("2d")!;
    this.tex = new THREE.CanvasTexture(this.canvas); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    this.tex.generateMipmaps = true; this.tex.minFilter = THREE.LinearMipmapLinearFilter;
    this.card = new THREE.Mesh(geo, cardMaterial(this.tex));
    this.card.castShadow = true; this.card.receiveShadow = true;
    this.card.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: this.tex, alphaTest: 0.25 });
    this.card.layers.set(NOINK);
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blob(), depthWrite: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true, toneMapped: false, transparent: true }));
    this.shadow.rotation.x = -Math.PI / 2; this.shadow.renderOrder = 1; this.shadow.layers.set(NOINK);
    this.shadow.scale.set(this.height * 0.42, this.height * 0.2, 1);
    this.root.add(this.card, this.shadow);

    // start position / facing
    const startXZ = this.resolve(def.at, set);
    this.pos.set(startXZ[0], startXZ[2], startXZ[1]);
    this.facing = def.face ?? (typeof def.at === "string" ? set.marks[def.at]?.face ?? 0 : 0);
    const sitting = typeof def.at === "string" && set.marks[def.at]?.sit;
    this.state = { expr: def.expr ?? "neutral", mouth: 0, blink: 0, pose: def.pose ?? (sitting ? "sit" : "stand"), phase: 0, look: def.look ?? NaN, item: def.item ?? "none", itemText: def.itemText, fx: def.fx ?? "none", fxPhase: 0, light: 1, pointDir: def.pointDir };
    this.hidden = !!def.hidden;
    this.base = { ...this.state }; this.baseFacing = this.facing; this.baseHidden = this.hidden; this.basePos = this.pos.clone();
    this.acts = (def.do ?? []).map((a) => ({ ...a, f: frameOf(film, a.at) - shotA })).sort((x, y) => x.f - y.f);
    // movement segments
    let cur: [number, number] = [this.pos.x, this.pos.z];
    for (const a of this.acts) if (a.move) {
      const t = this.resolve(a.move.to, set), to: [number, number] = [t[0], t[1]];
      const dist = Math.hypot(to[0] - cur[0], to[1] - cur[1]), gait = a.move.gait ?? "walk";
      const dur = Math.round((a.move.dur ?? dist / (gait === "run" ? 3.2 : gait === "dribble" ? 2.6 : gait === "jockey" ? 1.4 : 1.25)) * fps);
      this.segs.push({ f0: a.f, f1: a.f + Math.max(6, dur), from: cur, to, gait, face: a.move.face });
      cur = to;
    }
    // blinks: every 0.5-2.3 s (reference measure), 4 frames
    let r = hash(def.id + shotA) || 1, t = 8;
    const rnd = () => { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; return r / 4294967296; };
    while (t < shotB - shotA + 60) { this.blinkAt.push(t); t += Math.round((0.5 + rnd() * 1.8) * fps); }
    for (const a of this.acts) if (a.expr) this.blinkAt.push(a.f + 1);
    // talking ranges (frames, relative to the shot)
    if (def.talk === true) this.talk = [[0, shotB - shotA]];
    else if (Array.isArray(def.talk)) this.talk = def.talk.map(([a, b]) => [frameOf(film, a) - shotA, frameOf(film, b) - shotA + 6]);
    this.words = film.words.map((w) => ({ f0: w.s * fps - shotA, f1: w.e * fps - shotA, syl: syllables(w.w) }));
  }
  private words: { f0: number; f1: number; syl: number }[] = [];

  /** a mark name, [x, z] or [x, y, z] -> [x, z, y] */
  private resolve(at: string | number[], set: SetBuild): [number, number, number] {
    if (typeof at === "string") { const m = set.marks[at]; if (!m) throw new Error(`unknown mark "${at}" (have: ${Object.keys(set.marks).join(", ")})`); return [m.p[0], m.p[2], m.p[1]]; }
    return at.length === 3 ? [at[0], at[2], at[1]] : [at[0], at[1], 0];
  }

  /** head point in world space (camera subject) */
  head(out = new THREE.Vector3()) { const sitting = this.state.pose === "sit" || this.state.pose === "sit_type"; return out.set(this.pos.x, this.pos.y + this.height * (sitting ? 0.62 : 0.82), this.pos.z); }
  chest(out = new THREE.Vector3()) { return out.set(this.pos.x, this.pos.y + this.height * 0.55, this.pos.z); }

  /** position / facing / gait at frame f along the move segments (pure) */
  private kin(f: number, facing0: number) {
    let x = this.basePos.x, z = this.basePos.z, moving = false, facing = facing0, phase = 0, gait: Gait = "walk";
    for (const sg of this.segs) {
      if (f < sg.f0) break;
      const u = (f - sg.f0) / (sg.f1 - sg.f0);
      facing = (Math.atan2(sg.to[0] - sg.from[0], sg.to[1] - sg.from[1]) * 180) / Math.PI;
      if (u >= 1) { x = sg.to[0]; z = sg.to[1]; if (sg.face !== undefined) facing = sg.face; continue; }
      // constant speed with short planted ease-in / ease-out (15 % each end)
      // (continuous position AND speed: accelerate 0-15 %, cruise, decelerate 85-100 %; e(1) = 0.85)
      const e = u < 0.15 ? (u * u) / 0.3 : u > 0.85 ? u - 0.075 - ((u - 0.85) * (u - 0.85)) / 0.3 : u - 0.075;
      const k = e / 0.85, len = Math.hypot(sg.to[0] - sg.from[0], sg.to[1] - sg.from[1]);
      x = sg.from[0] + (sg.to[0] - sg.from[0]) * k; z = sg.from[1] + (sg.to[1] - sg.from[1]) * k;
      gait = sg.gait; phase = ((len * k) / (sg.gait === "run" ? 1.6 : sg.gait === "dribble" ? 0.9 : sg.gait === "jockey" ? 0.6 : 1.1)) % 1; moving = true;
    }
    return { x, z, moving, facing, phase, gait };
  }
  /** camera helper: put the actor where it is at frame f (no drawing); returns whether it is sitting */
  placeAt(f: number) {
    let pose = this.base.pose;
    for (const a of this.acts) { if (a.f > f) break; if (a.pose) pose = a.pose; }
    const km = this.kin(f, this.baseFacing);
    this.pos.set(km.x, this.basePos.y, km.z);
    const dv = this.diveAt(f); if (dv) { this.pos.x += dv.dx; this.pos.y += dv.lift; pose = "dive"; }
    this.state = { ...this.state, pose: km.moving ? km.gait : pose };
  }
  /** keeper dive at frame f: sideways travel (world x), lift (card centre above the turf) and roll progress 0..1 */
  diveAt(f: number) {
    let a: (Act & { f: number }) | undefined;
    for (const x of this.acts) { if (x.f > f) break; if (x.dive) a = x; }
    if (!a || !a.dive) return null;
    const D = a.dive, dur = D.dur ?? 14, u = Math.max(0, Math.min(1, (f - a.f) / dur));
    const e = 1 - (1 - u) ** 2;                     // fast launch, slowing as he lands
    const roll = Math.min(1, u * 1.6);                // flat by 60 % of the flight
    const arc = (D.height ?? 0.7) * Math.sin(Math.PI * Math.min(1, u * 1.05));
    // lying flat the card would sink half its width into the ground: lift by the body half-thickness
    return { dx: D.dir * (D.dist ?? 2.2) * e, lift: arc + 0.22 * this.height * Math.sin((roll * Math.PI) / 2) * 0.55, roll, dir: D.dir, u };
  }

  /** pure function of the frame (Remotion renders frames in any order, in several tabs) */
  update(f: number, cam: THREE.Camera, sunScreenX: number) {
    const st: CharState = { ...this.base, mouth: 0, blink: 0, phase: 0, fxPhase: (f / this.fps) % 1 };
    let facing = this.baseFacing, hidden = this.baseHidden, pop = -1, kickF = -1, kickDur = 10;
    for (const a of this.acts) {
      if (a.f > f) break;
      if (a.pose) st.pose = a.pose; if (a.expr) st.expr = a.expr; if (a.item) st.item = a.item; if (a.itemText) st.itemText = a.itemText;
      if (a.fx) st.fx = a.fx; if (a.look !== undefined) st.look = a.look; if (a.pointDir !== undefined) st.pointDir = a.pointDir;
      if (a.turn !== undefined) facing = a.turn; if (a.hide) hidden = true; if (a.show) hidden = false;
      if (a.pose || a.expr || a.hop) pop = f - a.f;
      if (a.kick) { st.pose = "kick"; kickF = a.f; kickDur = a.kick.dur ?? 10; }
    }
    const km = this.kin(f, facing);
    const x = km.x, z = km.z, moving = km.moving; facing = km.facing;
    if (km.moving) { st.pose = km.gait; st.phase = km.phase; }
    this.pos.set(x, this.basePos.y, z); this.facing = facing;
    // ---- auto 3/4 turn: the actor's facing relative to the camera (unless the shot fixes `look`)
    const toCam = Math.atan2(cam.position.x - x, cam.position.z - z), fy = (facing * Math.PI) / 180;
    if (Number.isNaN(st.look)) st.look = Math.max(-1, Math.min(1, Math.sin(fy - toCam) * 1.15));
    // ---- back view: the camera is behind the actor (facing away by more than ~110 deg) -> hair, name + number, no face
    st.back = Math.cos(fy - toCam) < -0.35;
    if (st.back) st.look = -st.look;
    const dv = this.diveAt(f);
    if (dv) { st.pose = "dive"; st.back = false; st.look = 0; }
    // ---- cycles
    if (!moving && ["wave", "clap", "dance", "type", "sit_type", "arms_up", "fist"].includes(st.pose)) st.phase = ((f / this.fps) * (st.pose === "wave" ? 1.6 : st.pose === "clap" ? 2.4 : st.pose.includes("type") ? 3 : 1.2)) % 1;
    if (!moving && ["walk", "run", "dribble", "jockey", "swagger"].includes(st.pose)) st.phase = ((f / this.fps) * (st.pose === "run" ? 2.2 : st.pose === "dribble" ? 2.6 : st.pose === "jockey" ? 1.6 : st.pose === "swagger" ? 0.45 : 1.1)) % 1; // on the spot / idle life
    if (st.pose === "jump") st.phase = Math.min(1, Math.max(0, pop) / (this.fps * 0.5));
    if (st.pose === "kick") st.phase = kickF >= 0 ? Math.min(1, Math.max(0, f - kickF) / kickDur) : Math.min(1, Math.max(0, pop) / (this.fps * 0.5));
    // ---- blink (4 frames: half, shut, shut, half)
    for (const b of this.blinkAt) { const d = f - b; if (d >= 0 && d < 4) st.blink = [0.5, 1, 1, 0.5][d]; }
    // ---- mouth from the words (syllable flaps, 4 openness levels)
    if (this.talk.some(([a, b]) => f >= a && f < b)) {
      for (const w of this.words) if (f >= w.f0 && f < w.f1) { const per = (w.f1 - w.f0) / w.syl, u = ((f - w.f0) % per) / per; st.mouth = Math.round(Math.sin(u * Math.PI) * 3) / 3; break; }
    }
    st.light = sunScreenX >= 0 ? 1 : -1;
    st.look = Math.round(st.look * 8) / 8; // quantised -> cacheable drawings
    this.state = st;
    this.draw(st);
    // ---- place the card: Y-billboard toward the camera; a small squash-pop on pose / expression changes
    this.root.position.copy(this.pos);
    this.card.rotation.order = "YXZ";
    this.card.rotation.y = toCam;
    this.card.rotation.z = 0; this.card.position.set(0, 0, 0);
    this.shadow.position.set(0, 0.006, 0); this.shadow.scale.set(this.height * 0.42, this.height * 0.2, 1);
    if (dv) {
      // roll the card about the view axis so the body lies along the dive; the head leads. Screen side of the dive =
      // its world-x direction projected on the card's screen-right axis (flips correctly for reverse angles).
      const sx = dv.dir * Math.cos(toCam), side = Math.max(-1, Math.min(1, sx * 3));
      this.card.rotation.z = -side * (Math.PI / 2) * dv.roll;
      // pivot about the hips, not the feet: shift so the body centre follows the dive line
      const hip = this.height * 0.5 * Math.sin((Math.PI / 2) * dv.roll);
      this.card.position.set(-dv.dir * hip, 0, 0);
      this.root.position.y = this.basePos.y + dv.lift;
      this.shadow.position.set(0, 0.006 - dv.lift, 0);
      this.shadow.scale.set(this.height * (0.42 + 0.6 * dv.roll), this.height * 0.26, 1);
    }
    const s = pop >= 0 && pop < 5 && !dv ? 1 + 0.035 * Math.sin((pop / 5) * Math.PI) : 1;
    this.card.scale.set(1 / s, s, 1);
    this.root.visible = !hidden;
  }

  private draw(st: CharState) {
    const q = (v: number, n: number) => Math.round(v * n) / n;
    const key = `${st.expr}|${q(st.mouth, 3)}|${st.blink}|${st.pose}|${q(st.phase, 16)}|${st.look}|${st.item}|${st.itemText ?? ""}|${st.fx}|${st.fx !== "none" ? q(st.fxPhase, 12) : 0}|${st.light}|${st.pointDir ?? 1}|${st.back ? 1 : 0}`;
    if (key === this.lastKey) return;
    this.lastKey = key;
    const gk = this.specKey + "#" + key;
    let c = DRAWINGS.get(gk);
    if (c) { DRAWINGS.delete(gk); DRAWINGS.set(gk, c); }
    if (!c) {
      c = document.createElement("canvas"); c.width = this.canvas.width; c.height = this.canvas.height;
      const g = c.getContext("2d")!; g.scale(PX, PX); g.translate(OX, OY);
      drawCharacter(g, this.spec, { ...st, phase: q(st.phase, 16) });
      while (DRAWINGS.size >= DRAWINGS_MAX) { const k0 = DRAWINGS.keys().next().value as string; const old = DRAWINGS.get(k0)!; old.width = old.height = 0; DRAWINGS.delete(k0); }
      DRAWINGS.set(gk, c);
    }
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.drawImage(c, 0, 0);
    this.tex.needsUpdate = true;
  }

  dispose() {
    this.tex.dispose(); (this.card.material as THREE.Material).dispose(); this.card.geometry.dispose();
    (this.card.customDepthMaterial as THREE.Material | undefined)?.dispose(); this.shadow.geometry.dispose(); (this.shadow.material as THREE.Material).dispose();
    this.canvas.width = this.canvas.height = 0; this.root.removeFromParent();
  }
}
