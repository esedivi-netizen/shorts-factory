// look-dev: real gloved hands gripping a pole, seen from 4 sides
import * as THREE from 'three';
import { backyard, CamRig } from '../../engine/lib.js';
import { glove, grip } from '../../engine/people.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export function build({ scene }) {
  backyard(scene);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.4, 16), new THREE.MeshStandardMaterial({ color: '#888', metalness: 0.8, roughness: 0.3 }));
  rod.rotation.z = Math.PI / 2; rod.position.set(0, 1, 0); scene.add(rod);
  const gL = glove(scene, { left: true }), gR = glove(scene);
  const ax = V(1, 0, 0), to = V(0, 0.6, 1);
  const views = [[0, 1.25, 0.75], [0.6, 1.1, -0.5], [-0.6, 0.85, 0.4], [0, 1.6, 0.05]];
  const cam = new CamRig(views.map((p, i) => ({ t: i, pos: p, look: [0, 1, 0], cut: true, creep: 0 })));
  return { duration: 4, handle: '', cam, update: t => { grip(gL, V(-0.12, 1, 0), ax, to); grip(gR, V(0.12, 1, 0), ax, to); } };
}
