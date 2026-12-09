// Building blocks for sets and props: two-tone painted materials, glowing materials, boxes / cylinders / planes with
// shadows on, and a per-frame tick registry for animated props (clock hands, blinking lights, doors).
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { twoTone } from "./shade";
import { plaster } from "./paint";

export type V3 = [number, number, number];
const mats = new Map<string, THREE.Material>();

/** painted two-tone material: a colour (gets a subtle painted texture) or a texture (+ optional tint) */
export const M = (c: string | THREE.Texture, o: { tint?: string; side?: THREE.Side; key?: string; flat?: boolean; alphaTest?: number } = {}) => {
  const key = typeof c === "string" ? `c${c}${o.side ?? 0}${o.flat ? "f" : ""}` : o.key ? `t${o.key}${o.tint ?? ""}${o.side ?? 0}` : "";
  if (key && mats.has(key)) return mats.get(key)!;
  const m = typeof c === "string"
    ? new THREE.MeshLambertMaterial({ color: "#ffffff", map: o.flat ? null : plaster(c), side: o.side ?? THREE.FrontSide })
    : new THREE.MeshLambertMaterial({ color: o.tint ?? "#ffffff", map: c, side: o.side ?? THREE.FrontSide, alphaTest: o.alphaTest ?? 0, transparent: false });
  if (typeof c === "string" && o.flat) m.color.set(c);
  twoTone(m);
  if (key) mats.set(key, m);
  return m;
};

/** self-lit material that blooms: colour x intensity (> 1 = HDR glow) */
export const glow = (c: string, intensity = 1.6, map?: THREE.Texture) => {
  const key = `g${c}${intensity}${map?.uuid ?? ""}`;
  if (mats.has(key)) return mats.get(key)!;
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(intensity), map: map ?? null });
  mats.set(key, m);
  return m;
};

/** unlit printed material (signs, screens seen head-on): never goes grey under a side light */
export const printed = (map: THREE.Texture, k = 1.0) => {
  const key = `p${map.uuid}${k}`;
  if (mats.has(key)) return mats.get(key)!;
  const m = new THREE.MeshBasicMaterial({ map, color: new THREE.Color(k, k, k) });
  mats.set(key, m);
  return m;
};

const shadowy = <T extends THREE.Object3D>(o: T, cast = true, receive = true) => { o.castShadow = cast; o.receiveShadow = receive; return o; };

/** box, origin at its centre; `r` > 0 rounds the edges (m) */
export const B = (w: number, h: number, d: number, m: THREE.Material, p: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], r = 0) => {
  const g = r > 0 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2)) : new THREE.BoxGeometry(w, h, d);
  const mesh = shadowy(new THREE.Mesh(g, m));
  mesh.position.set(...p); mesh.rotation.set(...rot);
  return mesh;
};
/** box standing on y = p[1] (bottom at p[1]) */
export const Bf = (w: number, h: number, d: number, m: THREE.Material, p: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], r = 0) => B(w, h, d, m, [p[0], p[1] + h / 2, p[2]], rot, r);
export const C = (rt: number, rb: number, h: number, m: THREE.Material, p: V3 = [0, 0, 0], seg = 24, rot: V3 = [0, 0, 0]) => {
  const mesh = shadowy(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m));
  mesh.position.set(...p); mesh.rotation.set(...rot);
  return mesh;
};
export const S = (r: number, m: THREE.Material, p: V3 = [0, 0, 0], scale: V3 = [1, 1, 1]) => {
  const mesh = shadowy(new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), m));
  mesh.position.set(...p); mesh.scale.set(...scale);
  return mesh;
};
/** plane facing +z (rotate for floors / walls) */
export const P = (w: number, h: number, m: THREE.Material, p: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], cast = false) => {
  const mesh = shadowy(new THREE.Mesh(new THREE.PlaneGeometry(w, h), m), cast, true);
  mesh.position.set(...p); mesh.rotation.set(...rot);
  return mesh;
};
export const T = (R: number, r: number, m: THREE.Material, p: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], arc = Math.PI * 2) => {
  const mesh = shadowy(new THREE.Mesh(new THREE.TorusGeometry(R, r, 10, 32, arc), m));
  mesh.position.set(...p); mesh.rotation.set(...rot);
  return mesh;
};

export const group = (...kids: THREE.Object3D[]) => { const g = new THREE.Group(); for (const k of kids) g.add(k); return g; };
export const at = <O extends THREE.Object3D>(o: O, p: V3, rotY = 0, s = 1) => { o.position.set(...p); o.rotation.y = (rotY * Math.PI) / 180; o.scale.setScalar(s); return o; };

/** per-frame animation hook: world.ts calls every visible object's tick(t seconds, frame) */
export type Tick = (t: number, f: number) => void;
export const onTick = (o: THREE.Object3D, fn: Tick) => { (o.userData.ticks ??= []).push(fn); return o; };
export const runTicks = (root: THREE.Object3D, t: number, f: number) => root.traverse((o) => { const ts = o.userData.ticks as Tick[] | undefined; if (ts) for (const fn of ts) fn(t, f); });

/** a point light that only lights the world locally (lamp pools); intensity in "practical" units */
export const lampLight = (col: string, intensity: number, dist: number, p: V3) => {
  const l = new THREE.PointLight(col, intensity, dist, 1.6);
  l.position.set(...p); l.castShadow = false;
  return l;
};
