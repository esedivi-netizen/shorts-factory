// look-dev: the MPFB people standing and walking in the yard
import * as THREE from 'three';
import { backyard, CamRig } from '../../engine/lib.js';
import { walker } from '../../engine/people.js';
export function build({ scene }) {
  backyard(scene);
  const a = walker(scene, { who: 'Maya', animsFrom: 'Soldier', height: 1.66, path: [{ t: 0, x: -0.5, z: 0 }, { t: 2, x: -0.5, z: 0 }, { t: 4, x: -0.5, z: 2.2 }] });
  const b = walker(scene, { who: 'Leo', animsFrom: 'Soldier', height: 1.8, path: [{ t: 0, x: 0.5, z: 0 }, { t: 1e9, x: 0.5, z: 0 }] });
  const keys = [[0, [0, 1.15, 4.0], [0, 0.95, 0]], [1, [-0.15, 1.5, 1.05], [-0.5, 1.45, 0]], [2, [0.15, 1.62, 1.1], [0.5, 1.58, 0]], [3, [-2.8, 1.1, 3.0], [-0.5, 0.9, 1.6]]];
  const cam = new CamRig(keys.map(([t, pos, look]) => ({ t, pos, look, cut: true, creep: 0 })));
  return { duration: 4, handle: '', cam, update: t => { a && a.update(t); b && b.update(t); } };
}
