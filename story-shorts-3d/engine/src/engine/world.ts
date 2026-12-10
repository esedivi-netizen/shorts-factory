// The world: one three.js scene holding every shot's rig (set + extra props + actors + camera director), built
// lazily and cached. Per frame it shows the active rig, poses the actors, runs prop animations, and sets the light:
// a camera-relative sun FROZEN per shot (consistent light direction inside a shot, the best side for every shot),
// shadow frustum fitted around the shot's subject, sky dome or room background, fog = horizon colour.
import * as THREE from "three";
import type { Film, ShotSpan } from "./film";
import { buildSet, SetBuild } from "./sets";
import { buildProp } from "./props";
import { runTicks } from "./kit";
import { Actor, CHAR_UNIFORMS } from "./actors";
import { ShotCamera, CamOut, applyCam } from "./camera";
import { TONE, untone } from "./shade";
import { lookOf, Look } from "./looks";
import { NOINK } from "./ink";
import { Ball } from "./ball";

export type Rig = { set: SetBuild; extra: THREE.Group; actors: Map<string, Actor>; ball: Ball | null; colliders: THREE.Box3[]; nets: THREE.Object3D[]; cam: ShotCamera; look: Look; span: ShotSpan; sunDir: THREE.Vector3; shadowCenter: THREE.Vector3; shadowSize: number };

const SKY_VERT = /* glsl */ `varying vec3 vDir; void main() { vDir = normalize( position ); vec4 p = modelViewMatrix * vec4( position, 1.0 ); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }`;
const SKY_FRAG = /* glsl */ `
uniform vec3 c0; uniform vec3 c1; uniform vec3 c2; uniform vec3 c3; uniform vec3 c4; uniform vec4 e; uniform float e4;
varying vec3 vDir;
void main() {
  float el = degrees( asin( clamp( vDir.y, -1.0, 1.0 ) ) );
  vec3 c = c0;
  c = mix( c, c1, smoothstep( e.x, e.y, el ) );
  c = mix( c, c2, smoothstep( e.y, e.z, el ) );
  c = mix( c, c3, smoothstep( e.z, e.w, el ) );
  c = mix( c, c4, smoothstep( e.w, e4, el ) );
  gl_FragColor = vec4( c, 1.0 );
}`;

export class World {
  readonly scene = new THREE.Scene();
  private rigs = new Map<number, Rig>();
  private setCache = new Map<string, SetBuild>();
  private sun = new THREE.DirectionalLight("#ffffff", 2.5);
  private hemi = new THREE.HemisphereLight("#ffffff", "#888888", 0.6);
  private sky: THREE.Mesh;
  private skyMat: THREE.ShaderMaterial;
  private current: Rig | null = null;

  constructor(private film: Film, private spans: ShotSpan[]) {
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.02;
    this.scene.add(this.sun, this.sun.target, this.hemi);
    this.skyMat = new THREE.ShaderMaterial({ vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() }, e4: { value: 40 } } });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), this.skyMat);
    this.sky.layers.set(NOINK); this.sky.renderOrder = -10; this.sky.frustumCulled = false;
    this.scene.add(this.sky);
    this.scene.fog = new THREE.Fog("#ffffff", 30, 300);
  }

  rig(i: number): Rig {
    const hit = this.rigs.get(i);
    if (hit) return hit;
    const span = this.spans[i], shot = span.shot;
    const key = shot.set + JSON.stringify(shot.setOpts ?? {});
    let set = this.setCache.get(key);
    if (!set) { set = buildSet(shot.set, shot.setOpts ?? {}); this.setCache.set(key, set); set.root.visible = false; this.scene.add(set.root); }
    const extra = new THREE.Group(); extra.visible = false; this.scene.add(extra);
    const props: THREE.Object3D[] = [];
    for (const pd of shot.props ?? []) { const o = buildProp(pd.prop, pd.opts ?? {}); o.position.set(...pd.at); o.rotation.y = THREE.MathUtils.degToRad(pd.rot ?? 0); if (pd.scale) o.scale.setScalar(pd.scale); extra.add(o); props.push(o); }
    const actors = new Map<string, Actor>();
    for (const ad of shot.actors ?? []) { const a = new Actor(ad, this.film, set, span.a, span.b, this.film.fps); actors.set(ad.id, a); extra.add(a.root); }
    const ball = shot.ball ? new Ball(shot.ball, this.film) : null;
    if (ball) extra.add(ball.root);
    // solid things the lens must never enter: every mesh of the set and the shot's props (floors, lines, nets, grass
    // and crowd billboards excluded)
    const colliders: THREE.Box3[] = [], nets: THREE.Object3D[] = [];
    set.root.updateMatrixWorld(true); extra.updateMatrixWorld(true);
    const collect = (root: THREE.Object3D) => root.traverse((o) => {
      if (o.userData.net) nets.push(o);
      const m = o as THREE.Mesh; if (!m.isMesh || o.userData.noCollide || m.layers.mask === 1 << NOINK) return;
      let p: THREE.Object3D | null = o; while (p) { if (p.userData.noCollide) return; p = p.parent; }
      const b = new THREE.Box3().setFromObject(m); const sz = b.getSize(new THREE.Vector3());
      if (sz.y < 0.03 || b.isEmpty()) return;
      colliders.push(b);
    });
    collect(set.root); for (const o of props) collect(o);
    const cam = new ShotCamera(this.film, shot, span.a, span.b, set, actors, props, colliders, ball ? (f: number) => ball.pos(span.a + f) : undefined);
    const look = lookOf(shot.look ?? set.look);
    // sun: camera-relative, frozen at the shot's first framing
    const yaw = cam.startYaw(), az = THREE.MathUtils.degToRad(look.az), el = THREE.MathUtils.degToRad(look.el);
    const a = yaw + Math.PI - az; // az 0 = straight ahead of the camera (backlight), 90 = from screen right
    const sunDir = new THREE.Vector3(Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el)).normalize();
    const c0 = cam.at(0);
    const shadowCenter = c0.look.clone(); shadowCenter.y = 0;
    const shadowSize = Math.max(8, Math.min(60, c0.pos.distanceTo(c0.look) * 2.2 + 6));
    const r: Rig = { set, extra, actors, ball, colliders, nets, cam, look, span, sunDir, shadowCenter, shadowSize };
    this.rigs.set(i, r);
    return r;
  }

  /** pose everything for frame f of span i; returns the camera solution */
  update(i: number, f: number, camera: THREE.PerspectiveCamera, whip?: { in?: number; out?: number; dir: number; n: number }): CamOut {
    const r = this.rig(i);
    // keep memory flat over long films: drop rigs that are more than one shot away (they rebuild deterministically)
    for (const [j, o] of this.rigs) if (Math.abs(j - i) > 1) this.drop(j, o);
    if (this.current !== r) {
      for (const o of this.rigs.values()) { o.set.root.visible = false; o.extra.visible = false; }
      r.set.root.visible = true; r.extra.visible = true; this.current = r;
      this.applyLook(r);
    }
    const rel = f - r.span.a;
    // the world moves first (props, ball, net), THEN the camera looks at it - so a camera aimed at a moving thing
    // sees it where it really is on this frame
    const ts = r.span.shot.timeScale ?? 1, t = r.span.a / this.film.fps + (rel / this.film.fps) * ts;
    runTicks(r.set.root, t, f); runTicks(r.extra, t, f);
    const bs = r.ball ? r.ball.update(f) : null;
    for (const n of r.nets) { const fn = n.userData.net.bulge as (x: number, y: number, a: number) => void; if (bs?.bulge) { const l = n.worldToLocal(new THREE.Vector3(bs.bulge.x, bs.bulge.y, bs.bulge.z)); fn(l.x, l.y, bs.bulge.a); } else fn(0, 0, 0); }
    const c = r.cam.at(rel, whip);
    applyCam(camera, c);
    // sun on screen: + = light from the right (character crescent side)
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const sx = right.dot(r.sunDir);
    for (const a of r.actors.values()) a.update(rel, camera, sx);
    this.sky.position.copy(camera.position);
    return c;
  }

  private applyLook(r: Rig) {
    const L = r.look;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uSat.value = L.sat;
    TONE.uBounce.value.set(...L.bounce); (TONE as unknown as { uPractical: { value: number } }).uPractical.value = L.practical;
    CHAR_UNIFORMS.uCharTint.value.set(...L.charTint); CHAR_UNIFORMS.uCharShade.value = L.charShade; CHAR_UNIFORMS.uCharPractical.value = 0.35 * L.practical;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    this.sun.position.copy(r.shadowCenter).addScaledVector(r.sunDir, 80);
    this.sun.target.position.copy(r.shadowCenter); this.sun.target.updateMatrixWorld();
    const s = this.sun.shadow.camera as THREE.OrthographicCamera, h = r.shadowSize / 2;
    s.left = -h; s.right = h; s.top = h; s.bottom = -h; s.near = 1; s.far = 200; s.updateProjectionMatrix();
    this.sun.shadow.radius = L.shadowSoft; this.sun.shadow.needsUpdate = true;
    this.hemi.color.set(L.hemiSky); this.hemi.groundColor.set(L.hemiGround); this.hemi.intensity = L.hemiI;
    const fog = this.scene.fog as THREE.Fog; fog.color.copy(untone(L.fog)); fog.near = L.fogNear; fog.far = L.fogFar;
    this.sky.visible = !L.interior;
    const u = this.skyMat.uniforms;
    L.sky.c.forEach((c, i) => untone(c, u[`c${i}`].value as THREE.Color));
    (u.e.value as THREE.Vector4).set(L.sky.e[0], L.sky.e[1], L.sky.e[2], L.sky.e[3]); u.e4.value = L.sky.e[4];
    this.scene.background = L.interior ? untone(L.bg) : null;
  }

  lookOf(i: number) { return this.rig(i).look; }

  /** error check for frame f of span i (call after update): lens inside a solid / a person, people standing inside
   *  solids or inside each other, the ball inside a post. Returns human-readable problems. */
  lint(i: number, f: number, camera: THREE.PerspectiveCamera): string[] {
    const r = this.rig(i), rel = f - r.span.a, out: string[] = [];
    const p = camera.position;
    for (const b of r.colliders) if (b.containsPoint(p)) { out.push(`camera inside a solid at (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})`); break; }
    if (p.y < 0.08) out.push(`camera under the floor (y ${p.y.toFixed(2)})`);
    const acts = [...r.actors.values()].filter((a) => a.root.visible);
    for (const a of acts) {
      const dx = p.x - a.pos.x, dz = p.z - a.pos.z;
      if (dx * dx + dz * dz < 0.3 * 0.3 && p.y < a.pos.y + a.height) out.push(`camera inside ${a.def.id}`);
      if (a.diveAt(rel)) continue;
      for (const b of r.colliders) {
        if (b.max.y < 0.15 || b.min.y > a.height) continue;
        const cx = Math.max(b.min.x, Math.min(a.pos.x, b.max.x)), cz = Math.max(b.min.z, Math.min(a.pos.z, b.max.z));
        if ((cx - a.pos.x) ** 2 + (cz - a.pos.z) ** 2 < 0.16 * 0.16) { out.push(`${a.def.id} stands inside a solid at (${a.pos.x.toFixed(2)}, ${a.pos.z.toFixed(2)})`); break; }
      }
    }
    for (let x = 0; x < acts.length; x++) for (let y = x + 1; y < acts.length; y++) { const A = acts[x], B = acts[y]; if (Math.hypot(A.pos.x - B.pos.x, A.pos.z - B.pos.z) < 0.4) out.push(`${A.def.id} and ${B.def.id} overlap`); }
    if (r.ball) { const bp = r.ball.mesh.position; for (const b of r.colliders) if (b.distanceToPoint(bp) < r.ball.r * 0.6 && b.max.y - b.min.y > 1) { out.push(`ball passes through a solid at (${bp.x.toFixed(2)}, ${bp.y.toFixed(2)}, ${bp.z.toFixed(2)})`); break; } }
    return out;
  }

  private drop(j: number, o: Rig) {
    o.ball?.dispose();
    for (const a of o.actors.values()) a.dispose();
    o.extra.traverse((m) => { const g = (m as THREE.Mesh).geometry; if (g) g.dispose(); });
    o.extra.removeFromParent();
    if (this.current === o) this.current = null;
    this.rigs.delete(j);
  }
  dispose() { for (const [j, o] of [...this.rigs]) this.drop(j, o); }
}
