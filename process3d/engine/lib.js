// process3d engine library: math, procedural textures, the backyard set, props, particles, camera rig.
// Everything is a pure function of time t (seconds) so any frame renders identically on any worker.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { A, pbr, model } from './assets.js';
export { THREE, A, pbr, model };
// box with softly rounded edges: real objects never have razor corners, and the rim catches the light
export const rbox = (w, h, d, r = null) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r ?? Math.min(w, h, d) * 0.22, Math.min(w, h, d) * 0.45, 0.02));

// ---------------------------------------------------------------- math
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const smooth = x => (x = clamp(x), x * x * (3 - 2 * x));
export const smoother = x => (x = clamp(x), x * x * x * (x * (x * 6 - 15) + 10));
export const outCubic = x => 1 - Math.pow(1 - clamp(x), 3);
export const inCubic = x => Math.pow(clamp(x), 3);
export const outBack = (x, s = 1.9) => { x = clamp(x); const c = s + 1; return 1 + c * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2); };
export const lerp = (a, b, k) => a + (b - a) * k;
export const lerp3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
// 0 -> 1 -> 0 pulse inside [a, b] with soft edges of length e
export const pulse = (t, a, b, e = 0.15) => Math.min(smooth(seg(t, a, a + e)), 1 - smooth(seg(t, b - e, b)));

// ---------------------------------------------------------------- textures
export function canvasTex(w, h, draw, { repeat = [1, 1], srgb = true, aniso = 4 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = aniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function speckle(g, w, h, n, cols, r0, r1, seed = 1) {
  const R = rng(seed);
  for (let i = 0; i < n; i++) {
    g.fillStyle = cols[Math.floor(R() * cols.length)];
    g.globalAlpha = 0.25 + R() * 0.5;
    g.beginPath(); g.arc(R() * w, R() * h, r0 + R() * (r1 - r0), 0, 7); g.fill();
  }
  g.globalAlpha = 1;
}
export const TEX = {
  grass: (rep) => canvasTex(512, 512, (g, w, h) => {
    // two wide mowing stripes per tile, like a freshly cut lawn
    g.fillStyle = '#5f9e35'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#4f8a2b'; g.fillRect(0, 0, w, h / 2);
    speckle(g, w, h, 9000, ['#6fb043', '#3f7522', '#80bf52', '#558f2f'], 0.6, 1.6, 3);
  }, { repeat: rep }),
  wood: (rep = [1, 1], base = '#a8764a') => canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const R = rng(7);
    for (let i = 0; i < 70; i++) {
      g.strokeStyle = R() < 0.5 ? 'rgba(80,45,20,0.35)' : 'rgba(210,160,110,0.25)';
      g.lineWidth = 1 + R() * 3; g.beginPath();
      const y = R() * h; g.moveTo(0, y);
      for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.02 + i) * 4);
      g.stroke();
    }
    g.fillStyle = 'rgba(60,30,10,0.5)';
    for (let i = 1; i < 4; i++) g.fillRect(0, i * h / 4, w, 3);   // plank seams
  }, { repeat: rep }),
  sand: (rep = [1, 1]) => canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#d9bd85'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 5000, ['#c9a86a', '#efd8a8', '#b89358', '#fff1d0', '#8a6d44'], 0.5, 1.3, 11);
  }, { repeat: rep }),
  concrete: (rep = [1, 1]) => canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#b9b6ae'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 4000, ['#a6a39b', '#cfccc4', '#97948d'], 0.5, 1.5, 5);
  }, { repeat: rep }),
  refractory: (rep = [1, 1]) => canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#8d8a86'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 3000, ['#77736e', '#a19d97', '#6b6762'], 0.6, 2, 9);
  }, { repeat: rep }),
  terracotta: () => canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#b45a32'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 2500, ['#9c4a27', '#c9714a', '#8a3f20'], 0.5, 1.5, 13);
  }),
  glow: () => canvasTex(128, 128, (g, w, h) => {
    const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,0.55)');
    r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h);
  }),
  star: () => canvasTex(128, 128, (g, w, h) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 22);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff';
    for (const [sx, sy] of [[60, 3], [3, 60]]) {
      g.beginPath(); g.ellipse(64, 64, sx, sy, 0, 0, 7); g.fill();
    }
  }),
  puff: (seed = 1) => canvasTex(128, 128, (g, w, h) => {
    const R = rng(seed);
    for (let i = 0; i < 9; i++) {
      const x = 34 + R() * 60, y = 40 + R() * 48, rr = 16 + R() * 22;
      const r = g.createRadialGradient(x, y, 0, x, y, rr);
      r.addColorStop(0, 'rgba(255,255,255,0.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r; g.fillRect(0, 0, w, h);
    }
  }),
  cloud: (seed = 1) => canvasTex(256, 128, (g, w, h) => {
    const R = rng(seed);
    for (let i = 0; i < 26; i++) {
      const x = 40 + R() * 176, y = 50 + R() * 40 - Math.abs(x - 128) * 0.12, rr = 18 + R() * 30;
      const r = g.createRadialGradient(x, y, 0, x, y, rr);
      r.addColorStop(0, 'rgba(255,255,255,0.9)'); r.addColorStop(0.6, 'rgba(250,252,255,0.6)'); r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r; g.fillRect(0, 0, w, h);
    }
  }),
  molten: () => canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#ff7a12'; g.fillRect(0, 0, w, h);
    const R = rng(21);
    for (let i = 0; i < 90; i++) {
      const x = R() * w, y = R() * h, rr = 10 + R() * 40;
      const r = g.createRadialGradient(x, y, 0, x, y, rr);
      const hot = R() < 0.5;
      r.addColorStop(0, hot ? 'rgba(255,235,140,0.7)' : 'rgba(200,50,0,0.45)'); r.addColorStop(1, 'rgba(255,120,0,0)');
      g.fillStyle = r; g.fillRect(0, 0, w, h);
    }
  }),
};

// ---------------------------------------------------------------- materials
export const std = (color, rough = 0.8, metal = 0, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
export const M = {
  white: () => std('#f4f4f0', 0.7),
  steel: () => std('#c9ccd0', 0.32, 0.85),
  darkSteel: () => std('#5d6168', 0.45, 0.7),
  rubber: () => std('#26282b', 0.9),
};

export function shade(obj, cast = true, recv = true) {
  obj.traverse(o => { if (o.isMesh) { o.castShadow = cast; o.receiveShadow = recv; } });
  return obj;
}
export function mesh(geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], parent) {
  const m = new THREE.Mesh(geo, mat); m.position.set(...pos); m.rotation.set(...rot);
  m.castShadow = m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
}
export const group = (parent, pos = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(...pos); if (parent) parent.add(g); return g; };

// ---------------------------------------------------------------- the backyard set
// The recurring location of the format: striped lawn, white picket fence, neighbours' houses with
// blue shutters, round trees, soft sky. x right, z toward the default camera, y up, metres.
export function backyard(scene, { seed = 1, fenceZ = -8, half = 11 } = {}) {
  const R = rng(seed);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color('#5d9be0') }, mid: { value: new THREE.Color('#a9cdf0') }, bot: { value: new THREE.Color('#e9f1f6') }, dim: { value: 1 } },
    vertexShader: 'varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top,mid,bot; uniform float dim; varying vec3 vp; void main(){ float y=vp.y; vec3 c = y<0.12 ? mix(bot,mid,smoothstep(0.,0.12,y)) : mix(mid,top,smoothstep(0.12,0.6,y)); gl_FragColor=vec4(c*dim,1.); }',
  }));
  sky.renderOrder = -1; scene.add(sky);
  scene.fog = new THREE.Fog('#dce8f1', 45, 190);

  const clouds = [];
  for (let i = 0; i < 9; i++) {   // clouds on a far ring
    const a = -Math.PI / 2 + (i - 4) * 0.32 + R() * 0.15, d = 150 + R() * 40;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.cloud(i + 3), transparent: true, depthWrite: false, fog: false, opacity: 0.95 }));
    s.position.set(Math.cos(a) * d, 22 + R() * 30, Math.sin(a) * d); s.scale.set(70 + R() * 40, 30 + R() * 14, 1);
    scene.add(s); clouds.push(s);
  }

  const lawn = pbr('leafy_grass', { repeat: [200, 200], color: '#b8d98a', normal: 0.6, fallback: std('#ffffff', 0.95, 0, { map: TEX.grass([133, 133]) }) });
  if (A.tex.leafy_grass) stripes(lawn);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), lawn);
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  // picket fence: instanced pointed pickets + two rails
  const shape = new THREE.Shape(); shape.moveTo(-0.045, 0); shape.lineTo(0.045, 0); shape.lineTo(0.045, 0.9); shape.lineTo(0, 0.98); shape.lineTo(-0.045, 0.9);
  const pg = new THREE.ExtrudeGeometry(shape, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 });
  const fenceMat = std('#f7f7f2', 0.6);
  const runs = [[-half - 6, fenceZ, half + 6, fenceZ], [-half, fenceZ, -half, 10], [half, fenceZ, half, 10]];
  const count = runs.reduce((n, [x0, z0, x1, z1]) => n + Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.16), 0);
  const pick = new THREE.InstancedMesh(pg, fenceMat, count); pick.castShadow = pick.receiveShadow = true;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(); let k = 0;
  for (const [x0, z0, x1, z1] of runs) {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(L / 0.16), ang = Math.atan2(z1 - z0, x1 - x0);
    q.setFromAxisAngle(V(0, 1, 0), -ang);
    for (let i = 0; i < n; i++) { const f = i / n; m4.compose(V(lerp(x0, x1, f), 0, lerp(z0, z1, f)), q, V(1, 1, 1)); pick.setMatrixAt(k++, m4); }
    for (const y of [0.25, 0.7]) {
      const rail = mesh(rbox(L, 0.07, 0.03), fenceMat, [(x0 + x1) / 2, y, (z0 + z1) / 2 - 0.03], [0, -ang, 0], scene);
      rail.receiveShadow = true;
    }
  }
  scene.add(pick);

  // neighbours' houses behind the fence and a far row
  house(scene, [-5, 0, fenceZ - 9], 11, 6.2, 7, '#e8e6df', '#5a6170', R);
  house(scene, [9, 0, fenceZ - 11], 9, 5.6, 7, '#ece3d1', '#6d5d52', R);
  house(scene, [-17, 0, fenceZ - 7], 8, 5.4, 7, '#dcdde0', '#4f5662', R);
  for (let i = 0; i < 8; i++) house(scene, [-42 + i * 12 + R() * 3, 0, fenceZ - 34 - R() * 6], 8, 5, 6,
    ['#e5e2d8', '#d9d4c7', '#c9cfd6', '#b9785a'][i % 4], ['#5a6170', '#6a5547', '#4b4f57'][i % 3], R, false);

  // trees and hedges
  const tree = (x, z, s) => {
    const g = group(scene, [x, 0, z]);
    mesh(new THREE.CylinderGeometry(0.16 * s, 0.22 * s, 2.4 * s, 8), std('#6b4a2f', 0.9), [0, 1.2 * s, 0], [0, 0, 0], g);
    const leaf = std(['#3f7a2a', '#4a8a30', '#3a6e27'][Math.floor(R() * 3)], 0.85);
    for (let i = 0; i < 6; i++) {
      const b = mesh(new THREE.IcosahedronGeometry((0.9 + R() * 0.6) * s, 1), leaf,
        [(R() - 0.5) * 1.6 * s, (2.6 + R() * 1.4) * s, (R() - 0.5) * 1.6 * s], [R(), R(), R()], g);
      b.scale.y = 0.85;
    }
    return g;
  };
  tree(-9, fenceZ - 2.5, 1.25); tree(7.5, fenceZ - 3, 1.1); tree(-14, fenceZ - 14, 1.4); tree(15, fenceZ - 6, 1.3);
  tree(2, fenceZ - 20, 1.5); tree(-26, fenceZ - 22, 1.6); tree(24, fenceZ - 24, 1.5);
  if (A.models.shrub_02) {   // real hedges along the fence
    for (let x = -half + 2.6; x < half; x += 5.2) model('shrub_02', scene, { pos: [x, 0, fenceZ + 0.7], width: 5.4, rotY: R() * 0.2 });
  }
  const hedge = std('#3e7428', 0.9);
  if (!A.models.shrub_02)
  for (let i = 0; i < 18; i++) mesh(new THREE.IcosahedronGeometry(0.45 + R() * 0.25, 1), hedge, [-half + 1 + i * 1.25 + R() * 0.4, 0.3, fenceZ + 0.45], [R(), R(), R()], scene);

  // light: sky dome fill + low sun with soft shadows
  const hemi = new THREE.HemisphereLight('#d6e9ff', '#5d7d3f', 0.55); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff2df', 2.7);
  sun.position.set(7, 13, 8); sun.target.position.set(0, 0, -1);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 50 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);
  sun.userData.dir = sun.position.clone().sub(sun.target.position).normalize();
  if (A.tex.leafy_grass) grassTufts(scene, { x0: -6, x1: 7, z0: -5, z1: 3.8, n: 42000, seed });
  scene.userData.yard = { sky, clouds, hemi, sun };
  return { sky, ground, hemi, sun, tree, clouds };
}

export function house(scene, [x, y, z], w, h, d, wall, roof, R, detailed = true) {
  const g = group(scene, [x, y, z]);
  mesh(rbox(w, h, d, 0.05), pbr('painted_plaster_wall', { repeat: [w / 3, h / 3], color: wall, normal: 0.5, fallback: std(wall, 0.85) }), [0, h / 2, 0], [0, 0, 0], g);
  const s = new THREE.Shape(); s.moveTo(-d / 2 - 0.4, 0); s.lineTo(d / 2 + 0.4, 0); s.lineTo(0, d * 0.42); s.closePath();
  const rg = new THREE.ExtrudeGeometry(s, { depth: w + 0.6, bevelEnabled: false });
  mesh(rg, std(roof, 0.8), [-(w + 0.6) / 2, h, 0], [0, Math.PI / 2, 0], g);
  mesh(rbox(0.7, 1.6, 0.7), std('#8a7f78', 0.9), [w * 0.3, h + d * 0.32, 0], [0, 0, 0], g); // chimney
  if (!detailed) return g;
  const frame = std('#ffffff', 0.5), glass = std('#3b5a78', 0.15, 0.3), shut = std('#2f5f9e', 0.7);
  const cols = Math.max(3, Math.floor(w / 2.2));
  for (const fy of [h * 0.28, h * 0.7]) for (let i = 0; i < cols; i++) {
    const wx = -w / 2 + (i + 0.5) * w / cols;
    if (fy < h / 2 && i === Math.floor(cols / 2)) {   // front door
      mesh(rbox(1.1, 2.1, 0.08), std('#ffffff', 0.5), [wx, 1.05, d / 2 + 0.02], [0, 0, 0], g);
      mesh(rbox(0.9, 1.95, 0.08), std('#2f5f9e', 0.6), [wx, 1.0, d / 2 + 0.05], [0, 0, 0], g);
      continue;
    }
    mesh(rbox(1.05, 1.3, 0.06), frame, [wx, fy, d / 2 + 0.02], [0, 0, 0], g);
    mesh(rbox(0.85, 1.1, 0.06), glass, [wx, fy, d / 2 + 0.04], [0, 0, 0], g);
    mesh(rbox(0.06, 1.1, 0.07), frame, [wx, fy, d / 2 + 0.06], [0, 0, 0], g);
    for (const sx of [-0.72, 0.72]) mesh(rbox(0.38, 1.3, 0.05), shut, [wx + sx, fy, d / 2 + 0.03], [0, 0, 0], g);
  }
  return g;
}

// Image-based lighting from the same sky + lawn, so metals and glass reflect the yard instead of black.
export function makeEnv(renderer, scene, intensity = 0.85) {
  const es = new THREE.Scene();
  es.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
    vertexShader: 'varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec3 vp; void main(){ float y=vp.y; vec3 sky=mix(vec3(0.85,0.92,0.98),vec3(0.36,0.6,0.88),smoothstep(0.,0.7,y)); vec3 gr=mix(vec3(0.42,0.55,0.3),vec3(0.3,0.42,0.22),smoothstep(0.,-0.5,y)); gl_FragColor=vec4(y>0.?sky:gr,1.); }' })));
  const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(3, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.95, 0.85).multiplyScalar(12) }));
  sunDisc.position.set(7, 13, 8).normalize().multiplyScalar(40); es.add(sunDisc);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(es, 0.03).texture; scene.environmentIntensity = intensity;
  pm.dispose();
}

// mowing stripes in world space on top of the photo grass (period 3 m along z), plus slow large-scale variation
export function stripes(mat) {
  mat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.rgb *= mix(0.8, 1.07, step(0.5, fract(vWp.z / 3.0 + 0.25))) * (0.93 + 0.07 * sin(vWp.x * 0.31) * sin(vWp.z * 0.17));');
  };
}
// short lawn blades (instanced tufts) over the working area, coloured to follow the stripes
export function grassTufts(scene, { x0, x1, z0, z1, n = 40000, seed = 1, h = 0.05 }) {
  const R = rng(seed + 99), pos = [], col = [];
  for (let b = 0; b < 4; b++) {   // 4 thin blades per tuft
    const a = b / 4 * Math.PI + R() * 0.5, lean = 0.012 + R() * 0.01, hh = h * (0.7 + R() * 0.6);
    const c = Math.cos(a) * 0.004, s = Math.sin(a) * 0.004, ox = (R() - 0.5) * 0.02, oz = (R() - 0.5) * 0.02;
    pos.push(ox - c, 0, oz - s, ox + c, 0, oz + s, ox + Math.cos(a + 1.6) * lean, hh, oz + Math.sin(a + 1.6) * lean);
    col.push(0.45, 0.6, 0.45, 0.45, 0.6, 0.45, 1, 1.1, 0.9);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  const im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 }), n);
  im.receiveShadow = true; im.castShadow = false;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const x = lerp(x0, x1, R()), z = lerp(z0, z1, R());
    q.setFromAxisAngle(V(0, 1, 0), R() * 6.3); m4.compose(V(x, 0, z), q, V(1, 0.7 + R() * 0.6, 1)); im.setMatrixAt(i, m4);
    const dark = (((z / 3 + 0.25) % 1) + 1) % 1 < 0.5;
    c.setRGB(...(dark ? [0.36, 0.55, 0.2] : [0.46, 0.66, 0.26])).multiplyScalar(0.85 + R() * 0.3); im.setColorAt(i, c);
  }
  scene.add(im); return im;
}

// ---------------------------------------------------------------- props
export function lathe(profile, segs = 40) { return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segs); }

export function roundTable(parent, pos, r = 0.6, h = 0.75) {
  const g = group(parent, pos), wood = pbr('fine_grained_wood', { repeat: [1.2, 1.2], color: '#fff4e6', fallback: std('#ffffff', 0.7, 0, { map: TEX.wood([1, 1], '#b07a4c') }) });
  mesh(new THREE.CylinderGeometry(r, r * 0.98, 0.05, 64), wood, [0, h - 0.025, 0], [0, 0, 0], g);
  mesh(new THREE.CylinderGeometry(0.05, 0.06, h - 0.05, 12), M.darkSteel(), [0, (h - 0.05) / 2, 0], [0, 0, 0], g);
  for (let i = 0; i < 4; i++) mesh(rbox(0.6, 0.04, 0.06), M.darkSteel(), [0, 0.02, 0], [0, i * Math.PI / 4 * 2 + 0.4, 0], g);
  g.userData.top = h; return g;
}
export function bench(parent, pos, w = 1.2, d = 0.6, h = 0.72, color = '#b07a4c') {
  const g = group(parent, pos), wood = pbr('brown_planks_05', { repeat: [w / 1.2, d / 1.2], color: '#e8d2b8', fallback: std('#ffffff', 0.75, 0, { map: TEX.wood([2, 1], color) }) });
  mesh(rbox(w, 0.06, d), wood, [0, h - 0.03, 0], [0, 0, 0], g);
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    mesh(rbox(0.06, h - 0.06, 0.06), M.darkSteel(), [sx * (w / 2 - 0.06), (h - 0.06) / 2, sz * (d / 2 - 0.06)], [0, 0, 0], g);
  g.userData.top = h; return g;
}
export function bucket(parent, pos, r = 0.17, h = 0.3, color = '#2f78c4') {
  const g = group(parent, pos), m = std(color, 0.45, 0, { side: THREE.DoubleSide });
  mesh(lathe([[0, 0], [r * 0.82, 0], [r, h], [r * 1.04, h]]), m, [0, 0, 0], [0, 0, 0], g);
  const handle = mesh(new THREE.TorusGeometry(r * 1.02, 0.006, 6, 32, Math.PI), M.darkSteel(), [0, h, 0], [0, 0, 0], g);
  handle.rotation.y = Math.PI / 2; handle.rotation.z = -0.5;
  g.userData = { r, h }; return g;
}
export function tub(parent, pos, r = 0.55, h = 0.55) {   // wooden wash tub with metal hoops
  const g = group(parent, pos);
  const staves = std('#ffffff', 0.8, 0, { map: canvasTex(512, 128, (c, w, hh) => {
    c.fillStyle = '#9a6a3f'; c.fillRect(0, 0, w, hh);
    for (let i = 0; i < 24; i++) { c.fillStyle = i % 2 ? '#8a5c34' : '#a3744a'; c.fillRect(i * w / 24, 0, w / 24 - 2, hh); }
  }), side: THREE.DoubleSide });
  mesh(lathe([[0, 0.02], [r * 0.9, 0.02], [r * 0.9, 0], [r, h], [r * 0.95, h]], 48), staves, [0, 0, 0], [0, 0, 0], g);
  for (const y of [0.12, h - 0.08]) mesh(new THREE.TorusGeometry(lerp(r * 0.9, r, y / h) + 0.01, 0.012, 6, 48), M.darkSteel(), [0, y, 0], [Math.PI / 2, 0, 0], g);
  g.userData = { r, h }; return g;
}
// a disc that fills a round container (sand, water, molten glass); set .fill(0..1)
export function fillDisc(container, mat, r0, r1, y0, y1) {
  const d = mesh(new THREE.CircleGeometry(1, 48), mat, [0, y0, 0], [-Math.PI / 2, 0, 0], container);
  d.castShadow = false;
  d.userData.fill = k => { const y = lerp(y0, y1, k); d.position.y = y; const r = lerp(r0, r1, k); d.scale.set(r, r, 1); d.visible = k > 0.001; };
  d.userData.fill(0); return d;
}
export function pile(parent, pos, r, h, mat) {
  const p = mesh(new THREE.ConeGeometry(1, 1, 32, 3), mat, pos, [0, 0, 0], parent);
  const pa = p.geometry.attributes.position;      // round the tip so it reads as a soft heap
  for (let i = 0; i < pa.count; i++) { const y = pa.getY(i); if (y > 0.2) pa.setY(i, 0.2 + (y - 0.2) * 0.35); }
  p.geometry.computeVertexNormals();
  p.userData.size = k => { p.scale.set(r * k + 1e-4, h * k + 1e-4, r * k + 1e-4); p.position.y = pos[1] + h * k * 0.5; p.visible = k > 0.002; };
  return p;
}
export function alarmClock(parent, pos, s = 1) {
  const g = group(parent, pos);
  const face = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#fbfbf7'; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill();
    c.fillStyle = '#222';
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; c.fillRect(128 + Math.sin(a) * 105 - 3, 128 - Math.cos(a) * 105 - 9, 6, 18); }
  });
  mesh(new THREE.CylinderGeometry(0.11 * s, 0.11 * s, 0.06 * s, 32), std('#c8ccd2', 0.3, 0.8), [0, 0.13 * s, 0], [Math.PI / 2, 0, 0], g);
  mesh(new THREE.CircleGeometry(0.1 * s, 32), std('#ffffff', 0.6, 0, { map: face }), [0, 0.13 * s, 0.031 * s], [0, 0, 0], g);
  for (const sx of [-1, 1]) {
    mesh(new THREE.SphereGeometry(0.045 * s, 16, 8, 0, 7, 0, 1.6), std('#c8ccd2', 0.3, 0.8), [sx * 0.07 * s, 0.24 * s, 0], [0, 0, sx * -0.5], g);
    mesh(new THREE.CylinderGeometry(0.008 * s, 0.008 * s, 0.06 * s, 6), M.darkSteel(), [sx * 0.07 * s, 0.03 * s, 0], [0, 0, sx * 0.4], g);
  }
  const hand = (len, wdt) => { const p = group(g, [0, 0.13 * s, 0.035 * s]); mesh(rbox(wdt * s, len * s, 0.004 * s), std('#1d1d1d', 0.5), [0, len * s / 2, 0], [0, 0, 0], p); return p; };
  const hh = hand(0.055, 0.012), mm = hand(0.08, 0.008);
  g.userData.time = hours => { mm.rotation.z = -hours * Math.PI * 2; hh.rotation.z = -hours * Math.PI * 2 / 12; };
  return g;
}

// ---------------------------------------------------------------- particles (pure functions of t)
// A stream of grains falling from `from` (with spread) onto a floor at y = floorY, between t0 and t1.
export function grainStream(parent, { n = 160, color = '#d9bd85', size = 0.008, from, spread = 0.05, floorY = 0, t0, t1, fall = 0.6, v0 = [0, 0, 0], seed = 1 }) {
  const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(size, 0), std(color, 0.9), n);
  im.castShadow = false; parent.add(im);
  const R = rng(seed), ph = [], jit = [];
  for (let i = 0; i < n; i++) { ph.push(R()); jit.push([(R() - 0.5) * spread * 2, (R() - 0.5) * spread * 2, R()]); }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = V(0, 0, 0), s = V(1, 1, 1), z = V(0, 0, 0);
  im.userData.update = t => {
    const on = t > t0 && t < t1 + fall;
    im.visible = on; if (!on) return;
    for (let i = 0; i < n; i++) {
      // particle i is re-born every `fall` seconds at phase ph[i]; no births after t1
      const k = Math.floor((t - t0) / fall - ph[i]), born = t0 + (k + ph[i]) * fall, tt = t - born;
      let ok = k >= 0 && born <= t1;
      p.set(from[0] + jit[i][0] + v0[0] * tt, from[1] + v0[1] * tt - 4.9 * tt * tt, from[2] + jit[i][1] + v0[2] * tt);
      if (p.y < floorY) ok = false;
      m4.compose(p, q, ok ? s : z); im.setMatrixAt(i, m4);
    }
    im.instanceMatrix.needsUpdate = true;
  };
  return im;
}
// Camera-facing sprites (sparkles, steam, smoke, glow). spec(i, t) -> {pos:[x,y,z], scale, opacity} or null
export function spriteSwarm(parent, n, tex, color, spec, { additive = false } = {}) {
  const arr = [];
  for (let i = 0; i < n; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
    parent.add(sp); arr.push(sp);
  }
  return { sprites: arr, update: t => arr.forEach((sp, i) => {
    const s = spec(i, t); sp.visible = !!s && s.opacity > 0.003;
    if (!sp.visible) return;
    sp.position.set(...s.pos); sp.scale.setScalar(s.scale); sp.material.opacity = s.opacity;
    if (s.rot !== undefined) sp.material.rotation = s.rot;
  }) };
}
export function sparkles(parent, center, radius, t0, t1, { n = 10, seed = 4, size = 0.06 } = {}) {
  const R = rng(seed), d = [];
  for (let i = 0; i < n; i++) d.push([(R() - 0.5) * 2 * radius, R() * radius * 1.6, (R() - 0.5) * 2 * radius, R() * 0.9, 0.5 + R() * 0.6]);
  return spriteSwarm(parent, n, TEX.star(), '#ffffff', (i, t) => {
    const [x, y, z, ph, per] = d[i];
    const k = ((t - t0) / per + ph) % 1, env = pulse(t, t0, t1, 0.3);
    return { pos: [center[0] + x, center[1] + y, center[2] + z], scale: size * Math.sin(k * Math.PI) * env, opacity: env, rot: k };
  }, { additive: true });
}
export function steam(parent, origin, t0, t1, { n = 14, seed = 2, rise = 0.6, size = 0.25, color = '#ffffff', spread = 0.1, life = 1.6 } = {}) {
  const R = rng(seed), d = [];
  for (let i = 0; i < n; i++) d.push([R(), (R() - 0.5) * spread, (R() - 0.5) * spread, R() * 6]);
  return spriteSwarm(parent, n, TEX.puff(seed), color, (i, t) => {
    const [ph, dx, dz, rot] = d[i];
    if (t < t0 || t > t1 + life) return null;
    const born = t0 + (Math.floor((t - t0) / life - ph) + ph) * life, age = (t - born) / life;
    if (born > t1 || age < 0 || age > 1) return null;
    return { pos: [origin[0] + dx * (1 + age * 3), origin[1] + age * rise, origin[2] + dz * (1 + age * 3)], scale: size * (0.4 + age), opacity: 0.6 * Math.sin(age * Math.PI), rot: rot + age };
  });
}
// Shards flying out from a list of points, with gravity, bouncing to rest at floorY. Reverses if rewind given.
export function shards(parent, pts, t0, { floorY = 0, color = '#bfe8e0', seed = 9, rewindAt = null, rewindDur = 0.45 } = {}) {
  const n = pts.length, R = rng(seed);
  const geo = new THREE.TetrahedronGeometry(0.016, 0);
  const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.85 }), n);
  parent.add(im);
  const vel = pts.map(p => { const v = V(p.x, 0, p.z).normalize().multiplyScalar(0.8 + R() * 1.4); v.y = 0.6 + R() * 1.5; return v; });
  const spin = pts.map(() => [R() * 9, R() * 9, R() * 9]), sc = pts.map(() => 0.5 + R());
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = V(0, 0, 0), s = V(1, 1, 1);
  im.userData.update = t => {
    let a = t - t0;
    if (rewindAt !== null && t > rewindAt) a = Math.max(0, (rewindAt - t0) * (1 - smooth((t - rewindAt) / rewindDur)));
    im.visible = a > 0 && t > t0; if (!im.visible) return;
    for (let i = 0; i < n; i++) {
      const tl = Math.min(a, 1.2);
      p.set(pts[i].x + vel[i].x * tl, Math.max(floorY, pts[i].y + vel[i].y * tl - 4.9 * tl * tl), pts[i].z + vel[i].z * tl);
      e.set(spin[i][0] * tl, spin[i][1] * tl, spin[i][2] * tl); q.setFromEuler(e); s.setScalar(sc[i]);
      m4.compose(p, q, s); im.setMatrixAt(i, m4);
    }
    im.instanceMatrix.needsUpdate = true;
  };
  return im;
}

// ---------------------------------------------------------------- camera rig
// keys: {t, d=0.9, pos:[..], look:[..], fov=40, cut=false, creep=0.035, drift=[x,y,z] m/s, roll=0}
// Between keys the lens glides (smootherstep) from where it was; on holds it keeps creeping toward the
// subject so the picture never sits still (the references never hold a static frame).
export class CamRig {
  constructor(keys) { this.keys = keys.slice().sort((a, b) => a.t - b.t); this.shakes = []; }
  shake(t, amp = 0.02, dur = 0.35) { this.shakes.push({ t, amp, dur }); return this; }
  hold(k, dt) {   // pose of key k after dt seconds of creep
    const c = k.creep ?? 0.035, dr = k.drift ?? [0, 0, 0];
    const p = V(...k.pos), l = V(...k.look), dir = l.clone().sub(p);
    p.addScaledVector(dir, Math.min(0.5, c * dt)).add(V(...dr).multiplyScalar(dt));
    return { pos: p, look: l.add(V(...dr).multiplyScalar(dt * 0.5)), fov: k.fov ?? 40, roll: k.roll ?? 0 };
  }
  at(t) {
    const ks = this.keys; let i = 0;
    while (i + 1 < ks.length && ks[i + 1].t <= t) i++;
    const k = ks[i];
    let pose;
    if (i === 0 || k.cut || t >= k.t + (k.d ?? 0.9)) pose = this.hold(k, Math.max(0, t - (i === 0 || k.cut ? k.t : k.t + (k.d ?? 0.9))));
    else {
      const prev = this.poseAtStart(i), x = smoother((t - k.t) / (k.d ?? 0.9)), tgt = this.hold(k, 0);
      pose = { pos: prev.pos.clone().lerp(tgt.pos, x), look: prev.look.clone().lerp(tgt.look, x), fov: lerp(prev.fov, tgt.fov, x), roll: lerp(prev.roll, tgt.roll, x) };
    }
    for (const s of this.shakes) {
      const a = t - s.t; if (a < 0 || a > s.dur) continue;
      const env = (1 - a / s.dur) ** 2 * s.amp;
      pose.pos.x += Math.sin(a * 71) * env; pose.pos.y += Math.sin(a * 53 + 1) * env; pose.look.x += Math.sin(a * 67 + 2) * env * 0.5;
    }
    return pose;
  }
  poseAtStart(i) {   // where the camera was when key i started gliding
    const k = this.keys[i]; return this.at(k.t - 1e-4);
  }
  apply(cam, t) {
    const p = this.at(t);
    cam.position.copy(p.pos); cam.up.set(Math.sin(p.roll * Math.PI / 180), Math.cos(p.roll * Math.PI / 180), 0);
    cam.lookAt(p.look);
    if (cam.fov !== p.fov) { cam.fov = p.fov; cam.updateProjectionMatrix(); }
  }
}
