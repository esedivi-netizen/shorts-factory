// The match ball as a PURE function of the frame: rest on the spot, struck (turf flecks spray, a divot stays),
// flies on an arc with a little swerve and real spin, crosses the line, drives into the net (the net's back panel
// bulges around the contact point, then springs back) and drops to the turf inside the goal. Shot entries carry
//   "ball": { "at": [x, z], "kicks": [{ "at": <anchor>, "to": [x, y, z], "dur": 11, "arc": 0.4, "curve": 0.3, "net": true }] }
// with absolute anchors, so the same ball spec in consecutive shots gives a continuous ball across the cut.
import * as THREE from "three";
import type { Film, Anchor } from "./film";
import { frameOf } from "./film";
import { NOINK } from "./ink";

export type BallKick = { at: Anchor; to: [number, number, number]; dur?: number; arc?: number; curve?: number; net?: boolean; settle?: [number, number] };
export type BallDef = { at: [number, number]; kicks?: BallKick[]; r?: number; flecks?: boolean };

const R0 = 0.11;
export const NET_D = 1.8; // goal depth: the net's back panel stands this far behind the goal line
const rnd = (seed: number) => { let r = seed >>> 0 || 1; return () => { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; return r / 4294967296; }; };
const shadowTex = (() => { let t: THREE.Texture | null = null; return () => {
  if (t) return t;
  const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d")!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(0,0,0,0.75)"); gr.addColorStop(0.6, "rgba(0,0,0,0.35)"); gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); t = new THREE.CanvasTexture(c); return t; }; })();
const ballTex = (() => { let t: THREE.Texture | null = null; return () => {
  if (t) return t;
  // classic white ball with black pentagon patches on an equirect map
  const c = document.createElement("canvas"); c.width = 512; c.height = 256; const g = c.getContext("2d")!;
  g.fillStyle = "#f7f7f2"; g.fillRect(0, 0, 512, 256);
  const pent = (x: number, y: number, r: number) => { g.beginPath(); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 - Math.PI / 2; g.lineTo(x + Math.cos(a) * r * 1.6, y + Math.sin(a) * r); } g.closePath(); g.fill(); };
  g.fillStyle = "#16151c";
  pent(256, 12, 18); pent(256, 244, 18);
  for (let i = 0; i < 5; i++) { pent(51 + i * 102, 90, 22); pent(102 + i * 102, 170, 22); }
  pent(0, 170, 22); pent(512, 90, 22);
  g.strokeStyle = "#9a99a6"; g.lineWidth = 2;
  for (let i = 0; i < 10; i++) { g.beginPath(); g.moveTo(i * 51, 0); g.lineTo(i * 51 + 25, 256); g.stroke(); }
  t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }; })();

type Phase = { pos: THREE.Vector3; spinAxis: THREE.Vector3; spin: number; bulge: { x: number; y: number; z: number; a: number } | null; kickF: number; kickFrom: THREE.Vector3 | null };

export class Ball {
  readonly root = new THREE.Group();
  readonly mesh: THREE.Mesh;
  private shadow: THREE.Mesh;
  private flecks: THREE.InstancedMesh;
  private divot: THREE.Mesh;
  private kicks: (BallKick & { f: number })[];
  private start: THREE.Vector3;
  private fl: { v: THREE.Vector3; p: THREE.Vector3; s: number; col: THREE.Color }[] = [];
  readonly r: number;

  constructor(readonly def: BallDef, film: Film) {
    this.r = def.r ?? R0;
    this.start = new THREE.Vector3(def.at[0], this.r, def.at[1]);
    this.kicks = (def.kicks ?? []).map((k) => ({ ...k, f: frameOf(film, k.at) })).sort((a, b) => a.f - b.f);
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(this.r, 28, 18), new THREE.MeshLambertMaterial({ map: ballTex(), emissive: new THREE.Color("#8a8a8a"), emissiveMap: ballTex() }) /* stays white under a night backlight */);
    this.mesh.castShadow = true;
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false, toneMapped: false }));
    this.shadow.rotation.x = -Math.PI / 2; this.shadow.layers.set(NOINK); this.shadow.renderOrder = 2;
    // turf flecks: little clods of grass and soil kicked up by the strike
    const N = def.flecks === false ? 0 : 22, R = rnd(4242);
    this.flecks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: "#ffffff" }), Math.max(1, N));
    this.flecks.layers.set(NOINK); this.flecks.frustumCulled = false;
    for (let i = 0; i < N; i++) {
      const a = (R() - 0.5) * 1.6, up = 1.8 + R() * 2.6, sp = 1.2 + R() * 2.2;
      this.fl.push({ v: new THREE.Vector3(Math.sin(a) * sp, up, -Math.cos(a) * sp * 0.8), p: new THREE.Vector3((R() - 0.5) * 0.18, 0.02, 0.08 + R() * 0.1), s: 0.022 + R() * 0.03, col: new THREE.Color(R() < 0.55 ? (R() < 0.5 ? "#3f8a35" : "#2f6f2a") : R() < 0.5 ? "#6b4a2b" : "#7d5a36") });
      this.flecks.setColorAt(i, this.fl[i].col);
    }
    this.divot = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ color: "#4a3a24", toneMapped: false }));
    this.divot.rotation.x = -Math.PI / 2; this.divot.scale.set(0.16, 0.09, 1); this.divot.layers.set(NOINK);
    this.root.add(this.mesh, this.shadow, this.flecks, this.divot);
  }

  /** where the ball is at absolute frame F (pure); also the net bulge it causes */
  at(F: number): Phase {
    let pos = this.start.clone(), axis = new THREE.Vector3(1, 0, 0), spin = 0, bulge: Phase["bulge"] = null, kickF = -1, kickFrom: THREE.Vector3 | null = null;
    for (const k of this.kicks) {
      if (F < k.f) break;
      const p0 = pos.clone(), to = new THREE.Vector3(...k.to), dur = k.dur ?? 12, t = F - k.f;
      kickF = k.f; kickFrom = p0.clone();
      const dir = to.clone().sub(p0); const side = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
      axis = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize();
      const fly = (u: number) => { const e = 1 - Math.pow(1 - u, 1.35); const q = p0.clone().lerp(to, e); const h = 4 * e * (1 - e); q.y += (k.arc ?? 0.35) * h; q.addScaledVector(side, (k.curve ?? 0) * h); return q; };
      if (t <= dur) { pos = fly(t / dur); spin = (p0.distanceTo(pos) / this.r); continue; }
      const path = p0.distanceTo(to) / this.r;
      if (k.net) {
        // into the net: decelerate to the back panel, bulge it, then drop to the turf and settle
        const deep = new THREE.Vector3(to.x * 1.04, Math.max(this.r, to.y * 0.92), -NET_D + this.r), t2 = t - dur;
        // reach the back panel (2 f), then push it back (the bulge) while slowing
        if (t2 <= 2) { pos = to.clone().lerp(deep, t2 / 2); spin = path + to.distanceTo(pos) / this.r; continue; }
        if (t2 <= 7) { const u = 1 - Math.pow(1 - (t2 - 2) / 5, 2), a = 0.45 * u; pos = deep.clone(); pos.z -= a * 0.95; spin = path + 3; bulge = { x: deep.x, y: deep.y, z: -NET_D, a }; continue; }
        const t3 = t2 - 7, fall = Math.sqrt((2 * Math.max(0.001, deep.y - this.r)) / 9.81) * 30, u = Math.min(1, t3 / Math.max(1, fall));
        const ring = t2 - 7, a = 0.45 * Math.exp(-ring * 0.16) * Math.cos(ring * 0.45);
        pos = new THREE.Vector3(deep.x * (1 - 0.05 * u), deep.y - (deep.y - this.r) * u * u, deep.z - Math.max(0, a) * 0.95 * (1 - u) + 0.15 * u);
        if (u >= 1) { const t4 = t3 - fall; pos.y = this.r + Math.abs(Math.sin(t4 * 0.35)) * 0.12 * Math.exp(-t4 * 0.12); pos.z += Math.min(0.25, t4 * 0.01); }
        spin = path + 4;
        bulge = { x: deep.x, y: deep.y, z: -NET_D, a };
        continue;
      }
      const end = k.settle ? new THREE.Vector3(k.settle[0], this.r, k.settle[1]) : to.clone().setY(this.r);
      const u = Math.min(1, (t - dur) / 20); pos = to.clone().lerp(end, 1 - (1 - u) ** 2); spin = path + to.distanceTo(pos) / this.r;
    }
    return { pos, spinAxis: axis, spin, bulge, kickF, kickFrom };
  }
  pos(F: number) { return this.at(F).pos; }

  update(F: number) {
    const s = this.at(F);
    this.mesh.position.copy(s.pos);
    this.mesh.quaternion.setFromAxisAngle(s.spinAxis, s.spin);
    const h = s.pos.y - this.r;
    this.shadow.position.set(s.pos.x, 0.012, s.pos.z);
    const sc = this.r * 2.6 * (1 + h * 0.5); this.shadow.scale.set(sc, sc, 1);
    (this.shadow.material as THREE.MeshBasicMaterial).opacity = Math.max(0.15, 0.85 / (1 + h * 1.2));
    this.shadow.visible = s.pos.z > -0.05 || h < 0.3; // inside the goal the net's floor shadow is enough
    // flecks + divot after a strike from the turf
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const t = s.kickF >= 0 ? (F - s.kickF) / 30 : -1;
    this.divot.visible = t >= 0 && !!s.kickFrom;
    if (s.kickFrom) this.divot.position.set(s.kickFrom.x, 0.011, s.kickFrom.z + 0.14);
    for (let i = 0; i < this.fl.length; i++) {
      const fl = this.fl[i];
      if (t < 0 || t > 0.75 || !s.kickFrom) { m.makeScale(0, 0, 0); this.flecks.setMatrixAt(i, m); continue; }
      const p = fl.p.clone().addScaledVector(fl.v, t); p.y += -4.9 * t * t; p.y = Math.max(0.015, p.y);
      p.add(new THREE.Vector3(s.kickFrom.x, 0, s.kickFrom.z));
      e.set(t * 9 + i, t * 7, i); q.setFromEuler(e);
      const k = fl.s * (t > 0.55 ? Math.max(0, 1 - (t - 0.55) / 0.2) : 1);
      m.compose(p, q, new THREE.Vector3(k, k * 0.7, k)); this.flecks.setMatrixAt(i, m);
    }
    this.flecks.instanceMatrix.needsUpdate = true;
    return s;
  }

  dispose() {
    this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose();
    this.shadow.geometry.dispose(); (this.shadow.material as THREE.Material).dispose();
    this.flecks.geometry.dispose(); (this.flecks.material as THREE.Material).dispose(); this.flecks.dispose();
    this.divot.geometry.dispose(); (this.divot.material as THREE.Material).dispose();
    this.root.removeFromParent();
  }
}
