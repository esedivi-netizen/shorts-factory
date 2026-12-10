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
  body.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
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
export function glove(scene, { leather = '#e0b23a', sleeve = '#2f4a6e', left = false } = {}) {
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
