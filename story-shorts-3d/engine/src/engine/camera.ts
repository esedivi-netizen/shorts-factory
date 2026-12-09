// The camera director. A shot's camera is a list of keys; each key is a FRAMING (subject + shot size + angle) that is
// solved exactly into a lens position / aim / fov, so a "MCU of ken from 20 deg right, slightly high" always frames
// the same way. Between keys the camera glides with a symmetric smootherstep (the reference's measured grammar:
// 18-40 f moves, peak <= ~25 px/f at 720p); every hold creeps in (0.15-0.35 %/f, never a dead-still frame);
// punch words push harder; impacts kick (sign flips every frame, decays over 7 f); whips are fast pans with real
// motion blur. The lens never leaves the set's camera-safe box (it pulls in along its ray and widens the fov to
// keep the framing). Everything is a pure function of the frame.
import * as THREE from "three";
import type { CamKey, Film, Shot, Size } from "./film";
import { frameOf } from "./film";
import type { Actor } from "./actors";
import type { SetBuild } from "./sets";

export type Cam = { pos: THREE.Vector3; look: THREE.Vector3; fov: number; roll: number };
export type CamOut = Cam & { focus: number; dof: number; blur: [number, number] };

// vertical coverage (m) at the subject, default vertical placement of the subject point (0 = top of frame), default DOF
export const SIZES: Record<Size, { v: number; fp: number; dof: number; aim: "head" | "chest" | "mid" }> = {
  // calibrated to the cartoon proportions (head = ~27 % of the body): CU = head + collar, MCU = head + chest
  ECU: { v: 0.62, fp: 0.47, dof: 16, aim: "head" }, CU: { v: 1.05, fp: 0.46, dof: 13.5, aim: "head" },
  MCU: { v: 1.35, fp: 0.36, dof: 11.5, aim: "head" }, MS: { v: 1.9, fp: 0.31, dof: 9.5, aim: "head" },
  MLS: { v: 2.5, fp: 0.3, dof: 6.5, aim: "head" }, FS: { v: 3.1, fp: 0.42, dof: 3.5, aim: "mid" },
  WS: { v: 5.5, fp: 0.5, dof: 0, aim: "mid" }, EWS: { v: 12, fp: 0.55, dof: 0, aim: "mid" },
};
const sizeOf = (s: CamKey["size"]) => (typeof s === "number" ? { v: s, fp: 0.5, dof: s < 1 ? 13 : s < 2 ? 9 : s < 3.5 ? 4 : 0, aim: "mid" as const } : SIZES[s ?? "MS"]);

/** symmetric smootherstep (attack = release) - the reference ease */
export const glide = (u: number) => { const x = Math.max(0, Math.min(1, u)); return x * x * x * (x * (6 * x - 15) + 10); };
const easeOut = (u: number) => 1 - (1 - Math.max(0, Math.min(1, u))) ** 3;
const EASE = { glide, snap: (u: number) => easeOut(Math.min(1, u * 1.6)), linear: (u: number) => Math.max(0, Math.min(1, u)), out: easeOut };
const rad = THREE.MathUtils.degToRad;

const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);

export class ShotCamera {
  private keys: (CamKey & { f: number })[];
  private punches: number[];
  private kicks: { f: number; g: number }[];
  readonly aspect: number;
  constructor(private film: Film, private shot: Shot, private a: number, private b: number, private set: SetBuild, private actors: Map<string, Actor>, private props: THREE.Object3D[], private colliders: THREE.Box3[] = [], private ballPos?: (f: number) => THREE.Vector3) {
    this.aspect = film.width / film.height;
    const keys = shot.cam.length ? shot.cam : [{ size: "MS" as Size }];
    this.keys = keys.map((k, i) => ({ ...k, f: i === 0 ? 0 : Math.max(1, frameOf(film, k.at) - a) })).sort((x, y) => x.f - y.f);
    this.punches = (shot.punch ?? []).map((p) => frameOf(film, p) - a);
    this.kicks = (shot.kick ?? []).map((k) => ({ f: frameOf(film, k.at) - a, g: k.g ?? 1 }));
  }

  /** subject point + the default size info for a key at frame f */
  private subject(k: CamKey, f: number) {
    const sz = sizeOf(k.size);
    const s = k.subject;
    if (Array.isArray(s)) return { p: tmp.set(s[0], s[1], s[2]).clone(), sz, actor: null as Actor | null };
    if (typeof s === "string" && s.startsWith("mark:")) { const m = this.set.marks[s.slice(5)]; if (!m) throw new Error(`camera: unknown mark ${s}`); return { p: new THREE.Vector3(m.p[0], m.p[1] + 1.25, m.p[2]), sz, actor: null }; }
    if (s === "ball") {
      if (!this.ballPos) throw new Error("camera: subject 'ball' but the shot has no ball");
      // a camera operator follows the ball with lag: aim at a smoothed (exponentially weighted, last 20 f) position,
      // so the ball's sudden stops (net, post) never jerk the lens
      const p = new THREE.Vector3(); let wsum = 0;
      for (let k = 0; k < 20; k++) { const w = Math.exp(-k / 6); p.addScaledVector(this.ballPos(f - k), w); wsum += w; }
      return { p: p.multiplyScalar(1 / wsum), sz, actor: null };
    }
    if (typeof s === "string" && s.startsWith("prop:")) { const o = this.props[Number(s.slice(5))]; const bb = new THREE.Box3().setFromObject(o); return { p: bb.getCenter(new THREE.Vector3()), sz, actor: null }; }
    const id = typeof s === "string" ? s : this.actors.keys().next().value;
    const act = id ? this.actors.get(id) : undefined;
    if (!act) return { p: new THREE.Vector3(0, 1.2, 0), sz, actor: null };
    act.placeAt(f); // position at this frame (pure, no drawing)
    const head = act.head(new THREE.Vector3());
    const p = sz.aim === "head" ? head : sz.aim === "chest" ? act.chest(new THREE.Vector3()) : new THREE.Vector3(head.x, act.pos.y + act.height * 0.5, head.z);
    return { p, sz, actor: act };
  }

  /** solve one framing into a camera (no motion terms) */
  solve(k: CamKey, f: number): Cam {
    if (k.pos && k.look) return { pos: new THREE.Vector3(...k.pos), look: new THREE.Vector3(...k.look), fov: k.fov ?? 38, roll: k.roll ?? 0 };
    const { p, sz } = this.subject(k, f);
    const fov = k.fov ?? 38, V = sz.v, fp = k.frame ?? sz.fp;
    const holdT = Math.max(0, f - ((k as { f?: number }).f ?? 0)) / this.film.fps;
    const az = rad((k.az ?? 0) + (k.orbit ?? 0) * holdT), el = rad(Math.max(-60, Math.min(88, k.el ?? 4)));
    let d = V / (2 * Math.tan(rad(fov) / 2));
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    // aim: move the look point so the subject sits at `fp` from the top and `shift` from the centre
    const right = new THREE.Vector3().crossVectors(up, dir).normalize(); // camera's screen-right is -right for a camera looking along -dir
    const camUp = new THREE.Vector3().crossVectors(dir, right).normalize();
    const look = p.clone().addScaledVector(camUp, (fp - 0.5) * V * (Math.abs(k.el ?? 4) > 70 ? 0 : 1));
    look.addScaledVector(right, (k.shift ?? 0) * V * this.aspect);
    look.y += (k.rise ?? 0) * holdT;
    let pos = look.clone().addScaledVector(dir, d);
    // keep the lens inside the set's camera-safe box: pull in along the ray, widen the fov to keep the coverage
    const [lo, hi] = this.set.bounds;
    const inside = (q: THREE.Vector3) => q.x >= lo[0] && q.x <= hi[0] && q.y >= lo[1] && q.y <= hi[1] && q.z >= lo[2] && q.z <= hi[2];
    let fovOut = fov;
    if (!inside(pos)) {
      let t0 = 0, t1 = d;
      for (let i = 0; i < 24; i++) { const m = (t0 + t1) / 2; if (inside(tmp2.copy(look).addScaledVector(dir, m))) t0 = m; else t1 = m; }
      const d2 = Math.max(0.35, t0);
      fovOut = Math.min(82, (2 * Math.atan(V / (2 * d2)) * 180) / Math.PI);
      pos = look.clone().addScaledVector(dir, d2); d = d2;
    }
    return { pos, look, fov: fovOut, roll: k.roll ?? 0 };
  }

  private dofOf(k: CamKey) { return this.shot.dof === undefined || this.shot.dof === "auto" ? sizeOf(k.size).dof : this.shot.dof; }

  /** camera at frame f (relative to the shot start) without kicks / blur */
  private base(f: number): Cam & { dof: number; key: number } {
    let cur: Cam | null = null, dof = 0, ki = 0;
    for (let i = 0; i < this.keys.length; i++) {
      const k = this.keys[i];
      if (i > 0 && f < k.f) break;
      ki = i;
      const target = this.solve(k, Math.max(f, k.f));
      if (!cur || k.cut || i === 0) { cur = target; dof = this.dofOf(k); continue; }
      const from = this.at0(k.f, i); // where the previous key had the camera when this move starts
      const dur = k.dur ?? this.autoDur(from, target);
      const u = (EASE[k.ease ?? "glide"])((f - k.f) / dur);
      cur = mixCam(from, target, u);
      dof = this.dofOf(this.keys[i - 1]) + (this.dofOf(k) - this.dofOf(this.keys[i - 1])) * u;
    }
    // creep (dolly toward the look point) from the end of the current key's move, + punches
    const k = this.keys[ki], start = k.f + (ki === 0 || k.cut ? 0 : k.dur ?? 24);
    const creep = this.shot.creep ?? 0.0022;
    let s = creep * Math.max(0, f - start);
    for (const p of this.punches) { const x = f - p; if (x > 0) for (let i = 0; i < Math.min(x, 35); i++) s += 0.004 * Math.max(0, Math.min(1, (i + 0.5) / 8, (35 - i - 0.5) / 8)); }
    const kf = Math.exp(-s);
    const c = cur!;
    c.pos = c.look.clone().add(c.pos.clone().sub(c.look).multiplyScalar(kf));
    this.clearLens(c, f);
    return { ...c, dof, key: ki };
  }
  /** true when a point is inside (or within 0.3 m of) a solid object or a person at frame f */
  blocked(q: THREE.Vector3, f: number) {
    for (const b of this.colliders) if (q.x > b.min.x - 0.3 && q.x < b.max.x + 0.3 && q.y > b.min.y - 0.3 && q.y < b.max.y + 0.3 && q.z > b.min.z - 0.3 && q.z < b.max.z + 0.3) return true;
    for (const act of this.actors.values()) { if (act.def.hidden) continue; act.placeAt(f); const dx = q.x - act.pos.x, dz = q.z - act.pos.z; if (dx * dx + dz * dz < 0.45 * 0.45 && q.y < act.pos.y + act.height + 0.2) return true; }
    return q.y < 0.12;
  }
  /** slide a blocked lens along its line of sight toward the subject until it is clear; widen the lens so the framing
   *  (coverage at the subject) is kept. Last resort: rise straight up. */
  private clearLens(c: Cam, f: number) {
    if (!this.blocked(c.pos, f)) return;
    const d = c.pos.distanceTo(c.look), dir = c.look.clone().sub(c.pos).normalize(), V = 2 * d * Math.tan(rad(c.fov) / 2);
    for (let t = 0.04; t < d - 0.25; t += 0.04) {
      const q = c.pos.clone().addScaledVector(dir, t);
      if (!this.blocked(q, f)) { c.pos.copy(q); c.fov = Math.min(84, (2 * Math.atan(V / (2 * (d - t))) * 180) / Math.PI); return; }
    }
    for (let h = 0.1; h < 8; h += 0.1) { const q = c.pos.clone(); q.y += h; if (!this.blocked(q, f)) { c.pos.copy(q); return; } }
  }

  /** the camera of keys[0 .. i-1] evaluated at frame f (start pose of key i's glide) */
  private at0(f: number, i: number): Cam {
    const saved = this.keys;
    this.keys = saved.slice(0, i);
    const c = this.base(f);
    this.keys = saved;
    return c;
  }
  private autoDur(a: Cam, b: Cam) {
    const d0 = Math.max(0.5, a.pos.distanceTo(a.look));
    const move = a.pos.distanceTo(b.pos) / d0;
    const turn = a.look.clone().sub(a.pos).normalize().angleTo(b.look.clone().sub(b.pos).normalize()) / rad(40);
    const zoom = Math.abs(Math.log(b.fov / a.fov)) * 2;
    return Math.round(Math.max(18, Math.min(40, 16 + 24 * Math.min(1, move + turn + zoom))));
  }

  /** full camera at frame f (relative): kicks, whips and the motion-blur vector included */
  at(f: number, whip?: { in?: number; out?: number; dir: number; n: number }): CamOut {
    const c = this.base(f);
    const prev = this.base(f - 0.5), next = this.base(f + 0.5);
    // impact kicks: flip sign every frame, decay over 7 f (~1.6 % of the frame)
    const dist = c.pos.distanceTo(c.look);
    const fwd = c.look.clone().sub(c.pos).normalize(), right = new THREE.Vector3().crossVectors(fwd, up).normalize(), cup = new THREE.Vector3().crossVectors(right, fwd);
    let roll = c.roll;
    for (const k of this.kicks) { const x = f - k.f; if (x >= 0 && x < 7) { const a = k.g * (x % 2 ? -1 : 1) * (1 - x / 7) * 0.016 * dist; c.pos.addScaledVector(cup, a); c.look.addScaledVector(cup, a); c.pos.addScaledVector(right, a * 0.5); roll += k.g * (x % 2 ? -1 : 1) * (1 - x / 7) * 0.8; } }
    // whip pans: incoming (first n frames, from a big yaw to 0) / outgoing (last n frames, 0 to a big yaw)
    let whipYaw = 0;
    if (whip?.in !== undefined) whipYaw = whip.dir * 38 * (1 - easeOut(whip.in / whip.n));
    if (whip?.out !== undefined) whipYaw = -whip.dir * 38 * (whip.out / whip.n) ** 2;
    if (whipYaw) { const off = c.look.clone().sub(c.pos).applyAxisAngle(up, rad(whipYaw)); c.look.copy(c.pos).add(off); }
    // motion blur vector (px at the output height): angular velocity of the view + dolly speed, half-open shutter
    const H = this.film.height, fovR = rad(c.fov);
    const d1 = prev.look.clone().sub(prev.pos).normalize(), d2 = next.look.clone().sub(next.pos).normalize();
    const yawV = Math.atan2(d2.x, d2.z) - Math.atan2(d1.x, d1.z), pitchV = Math.asin(d2.y) - Math.asin(d1.y);
    let bx = (-yawV / fovR) * H * 0.5, by = (pitchV / fovR) * H * 0.5;
    // an ORBIT keeps the subject still on screen while the background streams: a full-frame blur would smear the very
    // thing we orbit around. Damp the blur when the aim point barely moves compared with the lens, and cap it.
    const lensV = next.pos.distanceTo(prev.pos), aimV = next.look.distanceTo(prev.look);
    if (lensV > 0.02 && aimV < 0.35 * lensV) { bx *= 0.3; by *= 0.3; }
    const bl = Math.hypot(bx, by), cap = 26 * (H / 1920);
    if (bl > cap) { bx *= cap / bl; by *= cap / bl; }
    if (whip?.in !== undefined) bx += whip.dir * (38 / whip.n) * 2.4 * (1 - whip.in / whip.n) * (H / 1920) * 30;
    if (whip?.out !== undefined) bx -= whip.dir * (38 / whip.n) * 2.4 * (whip.out / whip.n) * (H / 1920) * 30;
    const blur: [number, number] = Math.hypot(bx, by) > 6 * (H / 1920) ? [bx, by] : [0, 0];
    // focus on the first framed actor's head (or the look point)
    const k = this.keys[c.key];
    const subj = this.shot.focus ?? k.subject;
    let focus = dist;
    if (typeof subj === "string" && this.actors.has(subj)) focus = Math.max(0.3, this.actors.get(subj)!.head(tmp).sub(c.pos).dot(fwd));
    else if (Array.isArray(subj)) focus = Math.max(0.3, tmp.set(subj[0], subj[1], subj[2]).sub(c.pos).dot(fwd));
    return { pos: c.pos, look: c.look, fov: c.fov, roll, dof: c.dof, focus, blur };
  }

  /** authoring check: keys that start while the previous key's move is still running (the move is cut short and the
   *  lens snaps from moving to a fresh glide) */
  overlaps() {
    const out: string[] = [];
    for (let i = 1; i < this.keys.length - 1; i++) {
      const k = this.keys[i]; if (k.cut) continue;
      const dur = k.dur ?? this.autoDur(this.at0(k.f, i), this.solve(k, k.f));
      const nx = this.keys[i + 1];
      if (nx.f < k.f + dur - 1) out.push(`camera key ${i + 1} starts ${k.f + dur - nx.f} f before key ${i}'s move ends`);
    }
    return out;
  }
  /** the key (framing) in charge at frame f, for checks */
  keyAt(f: number) { return this.keys[this.base(f).key]; }

  /** yaw of the camera at the start of the shot (the sun is camera-relative and frozen per shot) */
  startYaw() { const c = this.base(0); return Math.atan2(c.pos.x - c.look.x, c.pos.z - c.look.z); }
}

/** blend two cameras ALONG AN ARC around the (blended) look point: distance blends geometrically, yaw takes the
 *  short way round, pitch blends linearly. A straight lerp of positions would cut a chord through the subject on any
 *  orbit (the "camera passes through the actor" error). Pure pans (same position) keep the position fixed. */
export const mixCam = (a: Cam, b: Cam, k: number): Cam => {
  const look = a.look.clone().lerp(b.look, k);
  const fov = a.fov + (b.fov - a.fov) * k, roll = a.roll + (b.roll - a.roll) * k;
  const oa = a.pos.clone().sub(a.look), ob = b.pos.clone().sub(b.look), da = Math.max(1e-3, oa.length()), db = Math.max(1e-3, ob.length());
  if (a.pos.distanceTo(b.pos) < 0.05 * Math.min(da, db)) return { pos: a.pos.clone().lerp(b.pos, k), look, fov, roll };
  const ya = Math.atan2(oa.x, oa.z), yb = Math.atan2(ob.x, ob.z), pa = Math.asin(Math.max(-1, Math.min(1, oa.y / da))), pb = Math.asin(Math.max(-1, Math.min(1, ob.y / db)));
  let dy = yb - ya; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
  const y = ya + dy * k, pi = pa + (pb - pa) * k, d = da * Math.pow(db / da, k);
  return { pos: look.clone().add(new THREE.Vector3(Math.sin(y) * Math.cos(pi), Math.sin(pi), Math.cos(y) * Math.cos(pi)).multiplyScalar(d)), look, fov, roll };
};

/** apply a solved camera to a three.js camera */
export const applyCam = (cam: THREE.PerspectiveCamera, c: Cam) => {
  cam.position.copy(c.pos); cam.up.set(0, 1, 0); cam.lookAt(c.look);
  if (c.roll) cam.rotateZ(rad(c.roll));
  cam.fov = c.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
};
