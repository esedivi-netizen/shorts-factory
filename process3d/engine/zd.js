// Zack D-style helpers: a Mixamo FBX character (skin + rig) driven by Mixamo clips from another file,
// eye/head anchors for close-ups, a shot-list camera that follows those anchors, and phrase captions.
import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { A } from './assets.js';
import { clamp, lerp, smoother } from './lib.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const onlyRot = c => new THREE.AnimationClip(c.name, c.duration, c.tracks.filter(t => t.name.endsWith('.quaternion')));
const ROUGH = { Body: 0.55, Eyes: 0.15, Hair: 0.75, Eyelashes: 0.8, Tops: 0.9, Bottoms: 0.9, Shoes: 0.6 };

// Retarget a clip between two Mixamo skeletons whose bones have different rest frames (FBX vs glTF exports).
// Both rest poses are the Mixamo T-pose, so the per-bone frame offset is C = inv(Wsrc_rest) * Wdst_rest (world rest
// rotations), and a source local rotation q maps to inv(C_parent) * q * C.
function retarget(clip, srcRoot, dstRoot) {
  srcRoot.updateMatrixWorld(true); dstRoot.updateMatrixWorld(true);
  const wq = o => o.getWorldQuaternion(new THREE.Quaternion());
  const C = (n, parent) => {
    const a = srcRoot.getObjectByName(n), b = dstRoot.getObjectByName(n); if (!a || !b) return null;
    const A_ = parent ? a.parent : a, B_ = parent ? b.parent : b;
    return wq(A_).invert().multiply(wq(B_));
  };
  const tracks = [];
  for (const tr of clip.tracks) {
    const n = tr.name.split('.')[0], c = C(n, false), cp = C(n, true); if (!c || !cp) continue;
    const cpi = cp.clone().invert(), v = tr.values.slice(), q = new THREE.Quaternion();
    for (let i = 0; i < v.length; i += 4) { q.fromArray(v, i); q.premultiply(cpi).multiply(c); q.toArray(v, i); }
    tracks.push(new THREE.QuaternionKeyframeTrack(tr.name, tr.times, v));
  }
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}

// Load a Mixamo "FBX with skin" character, PBR materials, scaled to `height` metres, feet at y = 0, facing +z.
export async function loadPerson(url, { height = 1.78, clipsFrom = 'Xbot', tpose = false } = {}) {
  // textures referenced with Windows paths (textures\\x.png) resolve next to the FBX
  const dir = url.slice(0, url.lastIndexOf('/') + 1), mgr = new THREE.LoadingManager();
  mgr.setURLModifier(u => /\.(png|jpe?g|tga)$/i.test(u) && !u.startsWith('blob:') && !u.includes('/textures/') ? dir + 'textures/' + decodeURIComponent(u).split(/[\\/]/).pop() : u);
  const fbx = await new FBXLoader(mgr).loadAsync(url);
  // Sketchfab-style Mixamo rigs ("rigHips_00") -> standard names ("mixamorigHips"), tracks of embedded clips too
  const ren = n => { const m = n.match(/^(?:rig|mixamorig)?([A-Z][A-Za-z0-9]*?)_\d+$/); return m ? 'mixamorig' + m[1] : n; };
  fbx.traverse(o => { if (o.isBone) o.name = ren(o.name); });
  for (const c of fbx.animations) for (const t of c.tracks) { const [n, ...r] = t.name.split('.'); t.name = [ren(n), ...r].join('.'); }
  const texs = [];
  fbx.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
    const conv = m => {
      const n = new THREE.MeshStandardMaterial({ name: m.name, map: m.map || null, normalMap: m.normalMap || null,
        roughness: ROUGH[o.name] ?? 0.7, metalness: 0, color: '#ffffff' });
      if (m.map) { m.map.colorSpace = THREE.SRGBColorSpace; m.map.anisotropy = 8; texs.push(m.map); }
      if (/hair|lash/i.test(o.name)) { n.alphaTest = 0.45; n.side = THREE.DoubleSide; n.transparent = false; }
      if (o.name === 'Body') { n.color.set('#fff2ea'); }
      return n;
    };
    o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
  });
  // embedded textures decode asynchronously: wait for them so the first frame is never black
  const t0 = performance.now();
  while (texs.some(t => !t.image || !(t.image.width > 0)) && performance.now() - t0 < 20000) await new Promise(r => setTimeout(r, 100));
  texs.forEach(t => t.needsUpdate = true);

  fbx.traverse(o => { if (o.isMesh && /lash/i.test(o.name)) o.visible = false; });   // opaque card in this export: reads as black bars
  const root = new THREE.Group(); root.add(fbx);
  fbx.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(fbx, true), s = height / (box.max.y - box.min.y);
  fbx.scale.multiplyScalar(s); fbx.position.y = -box.min.y * s;

  if (tpose) {   // A-pose bind -> T-pose, so Mixamo clips (authored on T-pose rigs) retarget correctly
    for (const [side, dx] of [['Left', 1], ['Right', -1]]) for (const [a, b] of [['Arm', 'ForeArm'], ['ForeArm', 'Hand'], ['Hand', 'HandMiddle1']]) {
      const A_ = fbx.getObjectByName('mixamorig' + side + a), B_ = fbx.getObjectByName('mixamorig' + side + b); if (!A_ || !B_) continue;
      fbx.updateMatrixWorld(true);
      const d = B_.getWorldPosition(new THREE.Vector3()).sub(A_.getWorldPosition(new THREE.Vector3())).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(d, new THREE.Vector3(dx, 0, 0));
      const pw = A_.parent.getWorldQuaternion(new THREE.Quaternion()), bw = A_.getWorldQuaternion(new THREE.Quaternion());
      A_.quaternion.copy(pw.invert().multiply(q.multiply(bw)));
    }
    fbx.updateMatrixWorld(true);
  }
  // some exports give each skinned mesh its own copy of the skeleton (same bone names): clips bind to the first copy by
  // name, so every mesh is re-bound to that one copy -- then a clip moves the whole body, not just one garment
  { const first = {}; fbx.traverse(o => { if (o.name && !(o.name in first)) first[o.name] = o; });   // same pre-order search the mixer uses to bind tracks
    fbx.traverse(o => { if (o.isSkinnedMesh) o.bind(new THREE.Skeleton(o.skeleton.bones.map(b => first[b.name] || b), o.skeleton.boneInverses), o.bindMatrix); }); }
  const mixer = new THREE.AnimationMixer(fbx), acts = {};
  for (const c of fbx.animations) if (c.duration > 1) { const a = mixer.clipAction(c); a.play(); a.setEffectiveWeight(0); acts['own:' + c.name] = a; }
  const src = A.people[clipsFrom];
  for (const c of src ? src.animations : []) { const a = mixer.clipAction(retarget(onlyRot(c), src.scene, fbx)); a.play(); a.setEffectiveWeight(0); acts[c.name] = a; }
  const skel = {}; fbx.traverse(o => { if (o.isSkinnedMesh) for (const b of o.skeleton.bones) skel[b.name] ??= b; });   // the bones the skin really uses (some rigs repeat names on helper nodes)
  const twins = {}; fbx.traverse(o => { if (o.isBone || o.name.startsWith('mixamorig')) (twins[o.name] ??= []).push(o); });
  const bone = n => { const b = skel['mixamorig' + n] || fbx.getObjectByName('mixamorig' + n); if (b) { const T = twins[b.name] || [b]; b.userData.twins = T.filter(x => { for (let a = x.parent; a; a = a.parent) if (T.includes(a)) return false; return true; }); } return b; };   // outermost copies only (nested ones inherit)
  const B = { hips: bone('Hips'), spine1: bone('Spine1'), armL: bone('LeftArm'), armR: bone('RightArm'), foreL: bone('LeftForeArm'), foreR: bone('RightForeArm'), thighL: bone('LeftUpLeg'), thighR: bone('RightUpLeg'), shinL: bone('LeftLeg'), shinR: bone('RightLeg'), footR: bone('RightFoot'), footL: bone('LeftFoot'), head: bone('Head'), top: bone('HeadTop_End'), eyeL: bone('LeftEye'), eyeR: bone('RightEye'), neck: bone('Neck'),
    handR: bone('RightHand'), handL: bone('LeftHand'), spine: bone('Spine2') };
  const animated = new Set(); for (const a of Object.values(acts)) for (const tr of a.getClip().tracks) { const o = fbx.getObjectByName(tr.name.split('.')[0]); if (o) animated.add(o); }
  const rest = Object.values(B).filter(Boolean).flatMap(b => (b.userData.twins || [b])).map(x => [x, x.quaternion.clone(), animated.has(x) && /Arm|Hand|Shoulder/.test(x.name)]);   // legs/spine: reset every copy; arms: only the unanimated ones (keeps clip arm swing)   // reset each frame: procedural rotW must not accumulate
  const hipsRestPos = (B.hips.userData.twins || [B.hips]).map(x => [x, x.position.clone()]);   // mocap moves the hips: put them back every frame
  const P = {};   // world anchors, refreshed by pose()
  root.updateMatrixWorld(true);
  const headRest = B.head.getWorldQuaternion(new THREE.Quaternion()).invert();
  const hipsO = fbx.getObjectByName('mixamorigHips'), hipsRestQ = hipsO.getWorldQuaternion(new THREE.Quaternion()), hipH = hipsO.getWorldPosition(new THREE.Vector3()).y - root.position.y;   // bind pose: head upright, facing +z
  const wp = o => o.getWorldPosition(new THREE.Vector3());
  return {
    root, fbx, mixer, acts, B, P, hipsRestQ, hipH,
    // weights(t) -> {clipName: weight}; extra(t, B) may add procedural bone rotations after the clips
    pose(t, weights, extra) {
      for (const [b, q, arm] of rest) if (!arm || this.fullReset) b.quaternion.copy(q);
      for (const [x, p] of hipsRestPos) x.position.copy(p);   // arms keep the clip swing unless a procedural arm pose needs a clean slate
      const w = weights(t); let tot = 0;
      for (const [n, a] of Object.entries(acts)) { const k = w[n] || 0; a.setEffectiveWeight(k); const d = a.getClip().duration; a.time = w._time?.[n] !== undefined ? clamp(w._time[n], 0, d - 1e-3) : d < 0.25 ? 0 : (t * (w._speed?.[n] ?? 1)) % d; tot += k; }   // single-pose clips hold their first frame
      mixer.update(0);
      if (extra) extra(t, B);
      root.updateMatrixWorld(true);
      P.eyeL = wp(B.eyeL || B.head); P.eyeR = wp(B.eyeR || B.head); P.eye = P.eyeL.clone().add(P.eyeR).multiplyScalar(0.5);
      P.head = wp(B.head); P.top = B.top ? wp(B.top) : P.head.clone().add(V3(0, 0.15, 0)); P.root = root.position.clone();
      P.headQ = B.head.getWorldQuaternion(new THREE.Quaternion()).multiply(headRest);   // rigid head rotation since the bind pose
      P.left = V3(1, 0, 0).applyQuaternion(P.headQ); P.up = V3(0, 1, 0).applyQuaternion(P.headQ); P.fwd = V3(0, 0, 1).applyQuaternion(P.headQ);
      return P;
    },
  };
}

// Add a Mixamo FBX clip ("without skin" download) to a loaded person as acts[name]. Rotations retarget bone-for-bone;
// with hipY the hips height curve comes along too (scaled to this body, applied in world up), so slides and dives drop to the grass.
export async function addClip(H, url, name, { hipY = false } = {}) {
  const src = await new FBXLoader().loadAsync(url), c = src.animations[0];
  const clip = retarget(onlyRot(c), src, H.fbx);
  if (hipY) {
    const tr = c.tracks.find(t => /Hips\.position$/.test(t.name)), sh = src.getObjectByName('mixamorigHips'), dh = H.fbx.getObjectByName('mixamorigHips');
    H.fbx.updateMatrixWorld(true);
    const pq = dh.parent.getWorldQuaternion(new THREE.Quaternion()).invert(), ps = dh.parent.getWorldScale(new THREE.Vector3()).y, r0 = dh.position.clone(), v = [];
    for (let i = 0; i < tr.values.length; i += 3) { const d = new THREE.Vector3(0, (tr.values[i + 1] / sh.position.y - 1) * H.hipH, 0).applyQuaternion(pq).divideScalar(ps); v.push(...r0.clone().add(d).toArray()); }
    clip.tracks.push(new THREE.VectorKeyframeTrack(dh.name + '.position', tr.times, v));
  }
  const a = H.mixer.clipAction(clip); a.play(); a.setEffectiveWeight(0); H.acts[name] = a; return clip.duration;
}

// Shot-list camera. shots: [{t, a: anchor name, p0, p1, l = [0,0,0], fov = 35, roll = 0, ease}] in seconds.
// Offsets for 'eye*' anchors are in the head frame (x = his left, y = up, z = his facing); other anchors use world axes, so a close-up
// stays locked on the eye even when the idle animation sways the head. Every shot drifts p0 -> p1 (never static).
export function shotCam(shots, anchors, end) {
  const S = shots.slice().sort((a, b) => a.t - b.t);
  const shotPose = (i, t, P) => {   // pose of shot i at time t (its own drift progress), anchored to the character at t
    const s = S[i], t1 = S[i + 1] ? S[i + 1].t : end, k = (s.ease || smoother)(clamp((t - s.t) / Math.max(0.1, t1 - s.t)));
    const base = s.a === 'world' ? new THREE.Vector3() : P[s.a].clone();
    const fr = s.a.startsWith('eye') ? [P.left, P.up, P.fwd] : null;   // eye close-ups ride the head; head/body shots use the body (world) frame
    const off = v => fr ? fr[0].clone().multiplyScalar(v[0]).add(fr[1].clone().multiplyScalar(v[1])).add(fr[2].clone().multiplyScalar(v[2])) : new THREE.Vector3(...v);
    const p0 = s.p0, p1 = s.p1 || s.p0, l0 = s.l || [0, 0, 0], l1 = s.l1 || l0;
    const pos = base.clone().add(off([lerp(p0[0], p1[0], k), lerp(p0[1], p1[1], k), lerp(p0[2], p1[2], k)]));
    const look = base.clone().add(off([lerp(l0[0], l1[0], k), lerp(l0[1], l1[1], k), lerp(l0[2], l1[2], k)]));
    const fov = lerp(s.fov ?? 35, s.fov1 ?? s.fov ?? 35, k);
    if (s.shake) { const a = t - s.t, e = s.shake * Math.exp(-a * 1.5); pos.x += Math.sin(t * 61) * e; pos.y += Math.sin(t * 47 + 1) * e; }
    return { pos, look, fov, roll: s.roll || 0 };
  };
  // Zack D transitions (measured on the refs): hard cuts are rare (1-3 per film); the camera FLIES from one framing to
  // the next in 0.3-0.6 s with heavy motion blur (120-180 % of the frame per second), then holds with a slow push.
  // A shot with cut: true hard-cuts instead; fly sets the flight length.
  const at = t => {
    let i = 0; while (i + 1 < S.length && S[i + 1].t <= t) i++;
    const P = anchors(t), s = S[i], cur = shotPose(i, t, P), fly = i > 0 && !s.cut ? (s.fly ?? 0.45) : 0;
    if (!fly || t - s.t >= fly) return cur;
    const prev = shotPose(i - 1, t, P), x = clamp((t - s.t) / fly), e = x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    return { pos: prev.pos.lerp(cur.pos, e), look: prev.look.lerp(cur.look, e), fov: lerp(prev.fov, cur.fov, e), roll: lerp(prev.roll, cur.roll, e) };
  };
  return {
    at, cuts: S.map(s => s.t),
    apply(cam, t) {
      const p = at(t); cam.position.copy(p.pos); cam.up.set(Math.sin(p.roll * Math.PI / 180), Math.cos(p.roll * Math.PI / 180), 0);
      cam.lookAt(p.look); if (cam.fov !== p.fov) { cam.fov = p.fov; cam.updateProjectionMatrix(); }
    },
  };
}

// Phrase chunks from words.json: starts = indices of the first word of each chunk. A chunk shows until the next
// chunk starts, or 0.3 s after its last word when a pause follows.
export function chunks(words, starts) {
  const out = [];
  for (let c = 0; c < starts.length; c++) {
    const a = starts[c], b = (starts[c + 1] ?? words.length) - 1;
    const text = words.slice(a, b + 1).map(w => w.w).join(' ').replace(/[.,;:]+$/, '');
    const next = words[b + 1];
    out.push({ t0: words[a].s, t1: next ? Math.min(next.s, words[b].e + 0.3) : words[b].e + 0.3, text });
  }
  for (let c = 0; c + 1 < out.length; c++) if (out[c + 1].t0 - out[c].t1 < 0.15) out[c].t1 = out[c + 1].t0;   // no flicker gaps
  return out;
}

// rotate a bone by a WORLD-space rotation (axis in the character frame: x = his left, y = up, z = facing) on top of
// whatever the clips set. Call parents before children.
const _pw = new THREE.Quaternion(), _r = new THREE.Quaternion();
export function rotW(bone, axis, ang) {
  if (!bone || !ang) return;
  for (const b of bone.userData.twins || [bone]) {   // rigs with duplicated bone names: skin may hang off either copy
    b.parent.updateWorldMatrix(true, false); b.parent.getWorldQuaternion(_pw);
    _r.setFromAxisAngle(axis, ang); const bw = _pw.clone().multiply(b.quaternion); b.quaternion.copy(_pw.invert().multiply(_r.multiply(bw)));
  }
}

// soft round glow texture (additive sprites)
let _glow = null;
export function glowTex() {
  if (_glow) return _glow;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,0.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128); _glow = new THREE.CanvasTexture(c); return _glow;
}
export function glow(color, size, parent) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.setScalar(size); parent.add(s); return s;
}

// Aim a bone so its child (a joint) points at a world target, applying the same world rotation to every copy of the bone.
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _q = new THREE.Quaternion();
export function aimW(bone, child, target) {
  if (!bone || !child) return;
  bone.updateWorldMatrix(true, true);
  bone.getWorldPosition(_a); child.getWorldPosition(_b);
  const from = _b.sub(_a).normalize(), to = _c.copy(target).sub(_a).normalize();
  _q.setFromUnitVectors(from, to);
  const ax = new THREE.Vector3(_q.x, _q.y, _q.z), s = ax.length(); if (s < 1e-6) return;
  rotW(bone, ax.divideScalar(s), 2 * Math.atan2(s, _q.w));
}
// two-bone IK: upper -> mid -> end reaches target; pole = world direction the middle joint bends toward
export function ik2(upper, mid, end, target, pole) {
  if (!upper || !mid || !end) return;
  upper.updateWorldMatrix(true, true);
  const S = upper.getWorldPosition(new THREE.Vector3()), M = mid.getWorldPosition(new THREE.Vector3()), E = end.getWorldPosition(new THREE.Vector3());
  const a = S.distanceTo(M), b = M.distanceTo(E), T = target.clone(), d = Math.min(S.distanceTo(T), a + b - 1e-4);
  const dir = T.clone().sub(S).normalize(), cosA = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
  const perp = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
  const elbow = S.clone().add(dir.clone().multiplyScalar(a * cosA)).add(perp.multiplyScalar(a * Math.sqrt(1 - cosA * cosA)));
  aimW(upper, mid, elbow); aimW(mid, end, S.clone().add(dir.multiplyScalar(d)));
}

// ---- CMU motion capture (tools/amc2json.py) applied by direction matching: every limb bone of the Mixamo rig is aimed
// along the matching mocap segment, the hips take the mocap pelvis orientation. Facing is normalised to +z.
const MC = [   // [mixamo bone, mixamo child, mocap start joint, mocap end joint]
  ['Spine', 'Spine1', 'lowerback', 'upperback'], ['Spine1', 'Spine2', 'upperback', 'thorax'], ['Spine2', 'Neck', 'thorax', 'lowerneck'],
  ['Neck', 'Head', 'lowerneck', 'upperneck'], ['Head', 'HeadTop_End', 'upperneck', 'head'],
  ['LeftArm', 'LeftForeArm', 'lclavicle', 'lhumerus'], ['LeftForeArm', 'LeftHand', 'lhumerus', 'lradius'],
  ['RightArm', 'RightForeArm', 'rclavicle', 'rhumerus'], ['RightForeArm', 'RightHand', 'rhumerus', 'rradius'],
  ['LeftUpLeg', 'LeftLeg', 'lhipjoint', 'lfemur'], ['LeftLeg', 'LeftFoot', 'lfemur', 'ltibia'], ['LeftFoot', 'LeftToeBase', 'ltibia', 'lfoot'],
  ['RightUpLeg', 'RightLeg', 'rhipjoint', 'rfemur'], ['RightLeg', 'RightFoot', 'rfemur', 'rtibia'], ['RightFoot', 'RightToeBase', 'rtibia', 'rfoot'],
];
export async function loadMocap(url) {
  const d = await (await fetch(url)).json(), F = d.frames.map(f => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, V3(...v)])));
  const basis = f => { const L = f.lhipjoint.clone().sub(f.rhipjoint).normalize(), U = f.lowerback.clone().sub(f.root).normalize();
    U.sub(L.clone().multiplyScalar(U.dot(L))).normalize(); return [L, U, L.clone().cross(U)]; };
  const [, , F0] = basis(F[0]), yaw = Math.atan2(F0.x, F0.z), q0 = new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), -yaw), o = F[0].root.clone();
  for (const f of F) for (const k in f) f[k].sub(V3(o.x, 0, o.z)).applyQuaternion(q0);
  return { F, fps: d.fps, hip: F[0].root.y, basis };
}
// pose person H (from loadPerson) with mocap frame at clip time ct; origin = world point under the hips at frame 0; w = blend 0..1
export function applyMocap(H, M, ct, origin, w = 1, inPlace = false) {
  if (w <= 0) return;
  const fi = clamp(ct * M.fps, 0, M.F.length - 1), i0 = Math.floor(fi), i1 = Math.min(i0 + 1, M.F.length - 1), a = fi - i0;
  const f = {}; for (const k in M.F[i0]) f[k] = M.F[i0][k].clone().lerp(M.F[i1][k], a);
  const bone = n => H.fbx.getObjectByName('mixamorig' + n);   // the animated (outer) copies; skin copies follow
  const hips = bone('Hips'), s = H.hipH / M.hip;
  // hips: position + orientation
  const [L, U, Fw] = M.basis(f), m = new THREE.Matrix4().makeBasis(L, U, Fw), q = new THREE.Quaternion().setFromRotationMatrix(m);
  const tq = q.multiply(H.hipsRestQ), pw = hips.parent.getWorldQuaternion(new THREE.Quaternion());
  const loc = pw.invert().multiply(tq); hips.quaternion.slerp(loc, w);
  const wp = origin.clone().add(V3(f.root.x * s, f.root.y * s, f.root.z * s));
  if (inPlace) { wp.x = origin.x; wp.z = origin.z; }   // looping cycles: the body stays over the root, the root does the travelling
  hips.parent.updateWorldMatrix(true, false); const lp = hips.parent.worldToLocal(wp.clone());
  hips.position.lerp(lp, w);
  hips.updateWorldMatrix(false, true);
  for (const [b, c, ms, me] of MC) {
    const B = bone(b), C = bone(c); if (!B || !C || !f[ms] || !f[me]) continue;
    const dir = f[me].clone().sub(f[ms]); if (dir.lengthSq() < 1e-8) continue;
    B.updateWorldMatrix(true, false);
    const p = B.getWorldPosition(V3(0, 0, 0)), len = C.getWorldPosition(V3(0, 0, 0)).distanceTo(p);
    const cur = C.getWorldPosition(V3(0, 0, 0)), tgt = p.clone().add(dir.normalize().multiplyScalar(len));
    aimW(B, C, cur.lerp(tgt, w));
  }
}

// Recolour a loaded person's textures with canvas filters, per texture-name pattern: [[/uniform/i, 'hue-rotate(160deg)'], ...]
export function refilter(H, rules) {
  const done = new Map();
  H.fbx.traverse(o => { if (!o.isMesh) return; for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
    const map = m.map; if (!map || !map.image) continue; const key = (map.name || '') + ' ' + (map.image.src || '') + ' ' + o.name + ' ' + m.name;
    const rule = rules.find(([re]) => re.test(key)); if (!rule) continue;
    if (!done.has(map)) { const img = map.image, c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.filter = rule[1]; g.drawImage(img, 0, 0);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = map.flipY; t.wrapS = map.wrapS; t.wrapT = map.wrapT; t.anisotropy = 8; done.set(map, t); }
    m.map = done.get(map); m.needsUpdate = true; } });
}
