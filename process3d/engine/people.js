// People: a Mixamo-rigged character that walks a timed path (deterministic: the pose is a pure function of t),
// and first-person gloved hands that grip rods, rims and handles.
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { A } from './assets.js';
import { clamp, lerp, smooth, rbox, V } from './lib.js';

const onlyRotations = clip => new THREE.AnimationClip(clip.name, clip.duration, clip.tracks.filter(t => t.name.endsWith('.quaternion') && !/Hips/.test(t.name)));

// path: [{t, x, z}] keyframes (walks in a straight line between keys, idles while a key holds).
// carry: an Object3D kept upright under the right hand.
export function walker(scene, { who = 'Michelle', animsFrom = 'Soldier', height = 1.66, path, carry = null, stride = 1.25, visible = [0, 1e9] }) {
  const src = A.people[who], an = A.people[animsFrom];
  if (!src || !an) return null;
  const body = SkeletonUtils.clone(src.scene), root = new THREE.Group(); root.add(body); scene.add(root);
  body.traverse(o => {
    if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
    // MakeHuman exports every material as alpha-blended: make skin and cloth solid, cut hair and lashes out with alpha-test
    for (const m of [].concat(o.material)) {
      const cut = /hair|brow|lash|ponytail|bob|braid|short0/i.test(m.name);
      m.transparent = false; m.depthWrite = true; m.alphaTest = cut ? 0.5 : 0; if (!cut) m.opacity = 1;
      m.side = cut ? THREE.DoubleSide : THREE.FrontSide; m.needsUpdate = true;
    }
  });
  body.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(body, true); body.scale.multiplyScalar(height / (box.max.y - box.min.y));
  const mixer = new THREE.AnimationMixer(body);
  const clip = n => onlyRotations(an.animations.find(a => a.name.toLowerCase() === n));
  const walk = mixer.clipAction(clip('walk')), idle = mixer.clipAction(clip('idle'));
  walk.play(); idle.play();
  const hand = body.getObjectByName('mixamorigRightHand') || body.getObjectByName('mixamorig:RightHand');
  if (carry) scene.add(carry);
  // distance walked by time t (for the step phase), position and heading
  const at = t => {
    let i = 0; while (i + 1 < path.length && path[i + 1].t <= t) i++;
    const a = path[i], b = path[i + 1];
    let dist = 0; for (let k = 0; k < i; k++) dist += Math.hypot(path[k + 1].x - path[k].x, path[k + 1].z - path[k].z);
    if (!b) return { x: a.x, z: a.z, dist, speed: 0, head: a.head ?? 0 };
    const L = Math.hypot(b.x - a.x, b.z - a.z), f = clamp((t - a.t) / (b.t - a.t));
    return { x: lerp(a.x, b.x, f), z: lerp(a.z, b.z, f), dist: dist + L * f, speed: L / (b.t - a.t), head: Math.atan2(b.x - a.x, b.z - a.z) };
  };
  const wp = new THREE.Vector3();
  return {
    root, update(t) {
      const on = t >= visible[0] && t < visible[1]; root.visible = on; if (carry) carry.visible = on; if (!on) return;
      const p = at(t), p2 = at(t - 0.25), moving = smooth(clamp(p.speed / 0.6)) * (p2.speed > 0 || p.speed > 0 ? 1 : 0);
      root.position.set(p.x, 0, p.z); root.rotation.y = p.head;
      walk.time = (p.dist / stride) % 1 * walk.getClip().duration; idle.time = t % idle.getClip().duration;
      walk.setEffectiveWeight(moving); idle.setEffectiveWeight(1 - moving); mixer.update(0);
      root.updateMatrixWorld(true);
      if (carry && hand) { hand.getWorldPosition(wp); carry.position.set(wp.x, wp.y - carry.userData.hang, wp.z); carry.rotation.set(0, p.head, 0); }
    },
  };
}

// one heat-proof leather glove + sleeve. Local frame: the gripped rod runs along x through the origin,
// the forearm leaves along +z (toward the person), +y is the back of the hand.
export function glove(scene, opts = {}) {
  const real = realHand(scene, opts); if (real) return real;
  const { leather = '#e0b23a', sleeve = '#2f4a6e', left = false } = opts;
  const g = new THREE.Group(), lm = new THREE.MeshStandardMaterial({ color: leather, roughness: 0.75 }), sm = new THREE.MeshStandardMaterial({ color: sleeve, roughness: 0.9 });
  const add = (geo, m, p, r = [0, 0, 0]) => { const x = new THREE.Mesh(geo, m); x.position.set(...p); x.rotation.set(...r); x.castShadow = x.receiveShadow = true; g.add(x); return x; };
  add(rbox(0.085, 0.035, 0.095, 0.015), lm, [0, 0.025, 0.045], [-0.5, 0, 0]);                // palm / back of hand
  for (let i = 0; i < 4; i++) add(new THREE.TorusGeometry(0.03, 0.0105, 8, 16, Math.PI * 1.35), lm, [-0.032 + i * 0.021, 0, 0], [0, Math.PI / 2, 0.55]); // fingers around the rod
  add(new THREE.CapsuleGeometry(0.012, 0.04, 4, 8), lm, [left ? 0.05 : -0.05, -0.015, 0.03], [0.9, 0, left ? -0.5 : 0.5]);  // thumb
  add(new THREE.CylinderGeometry(0.05, 0.045, 0.09, 16), lm, [0, 0.03, 0.12], [Math.PI / 2 - 0.5, 0, 0]);                  // gauntlet cuff
  add(new THREE.CylinderGeometry(0.045, 0.05, 0.2, 16), sm, [0, 0.09, 0.21], [Math.PI / 2 - 0.5, 0, 0]);                 // sleeve
  g.visible = false; scene.add(g); return g;
}

// place a glove on a rod: point = grip position, axis = rod direction, toward = where the person stands
const _m = new THREE.Matrix4();
export function grip(g, point, axis, toward) {
  const X = axis.clone().normalize(), Z = toward.clone().sub(X.clone().multiplyScalar(toward.dot(X))).normalize(), Y = Z.clone().cross(X);
  _m.makeBasis(X, Y, Z); g.quaternion.setFromRotationMatrix(_m); g.position.copy(point); g.visible = true;
}

// a real rigged hand (WebXR generic-hand, MIT) in a work glove, fingers curled round a rod.
// Same local frame as glove(): rod along x through the origin, forearm along +z, back of hand +y.
const FINGERS = ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];
export function realHand(scene, { leather = '#e0b23a', sleeve = '#2f4a6e', left = false, curl = 1.15 } = {}) {
  const src = A.people[left ? 'hand_left' : 'hand_right']; if (!src) return null;
  const body = SkeletonUtils.clone(src.scene); body.updateMatrixWorld(true);
  const J = n => body.getObjectByName(n);
  // the file's joints are all siblings: chain them so a curl carries the finger tip along
  for (const f of [...FINGERS, 'thumb']) {
    const names = f === 'thumb' ? ['metacarpal', 'phalanx-proximal', 'phalanx-distal', 'tip'] : ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'];
    let parent = J('wrist'); for (const k of names) { const j = J(`${f}-${k}`); parent.attach(j); parent = j; }
  }
  body.updateMatrixWorld(true);
  const P = n => J(n).getWorldPosition(new THREE.Vector3());
  const wrist = P('wrist'), knuck = P('middle-finger-phalanx-proximal'), tipC = P('middle-finger-tip');
  const lateral = P('index-finger-phalanx-proximal').sub(P('pinky-finger-phalanx-proximal')).normalize();
  const fwd0 = knuck.clone().sub(wrist).normalize(), fwd = fwd0.clone().addScaledVector(lateral, -fwd0.dot(lateral)).normalize();
  // the palm side is the side the fingertips fall toward
  let back = new THREE.Vector3().crossVectors(lateral, fwd).normalize();
  const tipSide = tipC.clone().sub(knuck).dot(back); if (tipSide > 0) back.negate();
  const mat = new THREE.MeshStandardMaterial({ color: leather, roughness: 0.82 });
  body.traverse(o => { if (o.isMesh) { o.material = mat; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
  // per-joint curl axis in each joint's own frame (the lateral axis is unchanged by curls about itself)
  const joints = [], wq = new THREE.Quaternion();
  for (const f of FINGERS) for (const [k, a] of [['phalanx-proximal', 1], ['phalanx-intermediate', 1.15], ['phalanx-distal', 0.7]]) {
    const j = J(`${f}-${k}`); j.getWorldQuaternion(wq);
    const ax = lateral.clone().applyQuaternion(wq.clone().invert());
    joints.push({ j, rest: j.quaternion.clone(), ax, a });
  }
  const sign = (() => {   // pick the curl direction that brings the middle tip toward the palm
    const test = s => { for (const o of joints) o.j.quaternion.copy(o.rest).multiply(new THREE.Quaternion().setFromAxisAngle(o.ax, s * 0.6 * o.a)); body.updateMatrixWorld(true); const d = P('middle-finger-tip').sub(knuck).dot(back); for (const o of joints) o.j.quaternion.copy(o.rest); return d; };
    return test(1) < test(-1) ? 1 : -1;
  })();
  for (const o of joints) o.j.quaternion.copy(o.rest).multiply(new THREE.Quaternion().setFromAxisAngle(o.ax, sign * curl * o.a));
  const tb = J('thumb-phalanx-proximal'); tb.rotateOnAxis(fwd.clone().applyQuaternion(tb.getWorldQuaternion(wq).invert()), (left ? -1 : 1) * 0.35);
  body.updateMatrixWorld(true);
  // frame from the curled grip itself: the rod runs through the middle finger's loop along the knuckle line,
  // the forearm leaves from the wrist, perpendicular to the rod
  const hollow = ['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].reduce((a, k) => a.add(P(`middle-finger-${k}`)), new THREE.Vector3()).multiplyScalar(0.25);
  const X = P('index-finger-phalanx-proximal').sub(P('pinky-finger-phalanx-proximal')).normalize(); if (left) X.negate();
  const toArm = P('wrist').sub(hollow); const Z = toArm.addScaledVector(X, -toArm.dot(X)).normalize();
  const Y = new THREE.Vector3().crossVectors(Z, X);
  const inv = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)).invert();
  const holder = new THREE.Group(); holder.add(body); body.quaternion.copy(inv);
  body.position.copy(hollow.clone().applyQuaternion(inv).negate());
  const g = new THREE.Group(); g.add(holder);
  // short cuff + sleeve at the wrist
  const wl = wrist.clone().applyQuaternion(inv).add(body.position);
  const sm = new THREE.MeshStandardMaterial({ color: sleeve, roughness: 0.9 });
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.044, 0.07, 18), mat); cuff.rotation.x = Math.PI / 2; cuff.position.copy(wl).add(V(0, 0, 0.02));
  const slv = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.054, 0.16, 18), sm); slv.rotation.x = Math.PI / 2; slv.position.copy(wl).add(V(0, 0, 0.13));
  for (const m of [cuff, slv]) { m.castShadow = m.receiveShadow = true; g.add(m); }
  g.visible = false; scene.add(g); return g;
}
