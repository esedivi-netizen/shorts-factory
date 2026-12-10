// "Sand -> glass vase in your backyard": an original episode in the 3D process-Short format.
// Every beat is anchored to a word index of script.txt (see words.json), so a re-voiced script re-times itself.
import {
  THREE, V, clamp, seg, smooth, smoother, outBack, outCubic, lerp, lerp3, pulse, rng,
  TEX, std, M, mesh, group, backyard, roundTable, bench, bucket, tub, fillDisc, pile, alarmClock, lathe,
  grainStream, sparkles, steam, spriteSwarm, shards, CamRig, rbox, pbr, model, A,
} from '../../engine/lib.js';
import { walker, glove, grip } from '../../engine/people.js';

// ---- the glass: polyline profiles (radius, height) resampled to N points so any two can be blended
const N = 40;
function resample(cp) {
  const L = [0]; for (let i = 1; i < cp.length; i++) L.push(L[i - 1] + Math.hypot(cp[i][0] - cp[i - 1][0], cp[i][1] - cp[i - 1][1]));
  const out = [];
  for (let k = 0; k < N; k++) {
    const d = L[L.length - 1] * k / (N - 1); let i = 1; while (i < L.length - 1 && L[i] < d) i++;
    const f = (d - L[i - 1]) / (L[i] - L[i - 1] || 1); out.push([lerp(cp[i - 1][0], cp[i][0], f), lerp(cp[i - 1][1], cp[i][1], f)]);
  }
  return out;
}
const SHAPES = [
  [[0, 0], [0.03, 0.004], [0.052, 0.03], [0.062, 0.07], [0.05, 0.11], [0.03, 0.13], [0.013, 0.14]],                  // 0 gather
  [[0, 0], [0.035, 0.004], [0.055, 0.03], [0.058, 0.07], [0.055, 0.1], [0.035, 0.125], [0.013, 0.135]],              // 1 marvered
  [[0, 0], [0.04, 0.006], [0.07, 0.04], [0.075, 0.09], [0.065, 0.13], [0.035, 0.155], [0.013, 0.165]],               // 2 bubble
  [[0, 0], [0.05, 0.005], [0.09, 0.05], [0.1, 0.12], [0.085, 0.18], [0.045, 0.215], [0.013, 0.225]],                 // 3 bigger
  [[0, 0], [0.06, 0], [0.066, 0.012], [0.105, 0.07], [0.116, 0.11], [0.09, 0.17], [0.046, 0.222], [0.038, 0.262], [0.042, 0.29], [0.013, 0.3]], // 4 vase
].map(resample);
const OPEN_LIP = [[0.038, 0.262], [0.05, 0.302]];
function profileAt(k, open = 0) {   // k in [0, 4]
  const i = Math.min(3, Math.floor(k)), f = smooth(k - i), a = SHAPES[i], b = SHAPES[i + 1];
  const p = a.map((pa, j) => [lerp(pa[0], b[j][0], f), lerp(pa[1], b[j][1], f)]);
  if (open > 0) { p[N - 1] = lerp3([...p[N - 1], 0], [...OPEN_LIP[1], 0], open).slice(0, 2); }
  return p;
}
function glassMat() {
  return new THREE.MeshPhysicalMaterial({ color: '#e9fbf7', roughness: 0.06, metalness: 0, transmission: 0.95, thickness: 0.25, ior: 1.5,
    side: THREE.DoubleSide, emissive: '#ff6a00', emissiveIntensity: 0, specularIntensity: 1, clearcoat: 1, clearcoatRoughness: 0.05 });
}
function setHeat(mat, h) {   // 1 = glowing gather, 0 = cold clear glass
  mat.emissive.set('#ff4e00').lerp(new THREE.Color('#ff8a1e'), clamp((h - 0.6) * 2.5)); mat.emissiveIntensity = h * 1.25;
  mat.color.set('#e9fbf7').lerp(new THREE.Color('#ff5a10'), clamp(h * 1.4));
  mat.transmission = clamp(0.95 - h * 1.3); mat.roughness = 0.06 + h * 0.25;
}
function glassMesh(parent, mat) {
  const m = new THREE.Mesh(lathe(profileAt(0), 48), mat); m.castShadow = true; parent.add(m);
  let last = '';
  m.userData.shape = (k, open = 0) => {
    const key = k.toFixed(3) + open.toFixed(3); if (key === last) return; last = key;
    m.geometry.dispose(); m.geometry = lathe(profileAt(k, open), 48);
    const top = profileAt(k, open)[N - 1][1]; m.userData.h = top;
  };
  return m;
}
// generic keyed track: [{t, d=0.6, v:[...]}] -> v at t, gliding (smootherstep) into each key over d seconds
function track(keys) {
  return t => {
    let i = 0; while (i + 1 < keys.length && keys[i + 1].t <= t) i++;
    const k = keys[i], d = k.d ?? 0.6;
    if (i === 0 || d === 0 || t >= k.t + d) return k.v;
    const p = track(keys.slice(0, i))(k.t), x = smoother((t - k.t) / d);
    return k.v.map((v, j) => lerp(p[j], v, x));
  };
}

export function build({ scene, words }) {
  const w = i => words[i].s, we = i => words[i].e;
  const DUR = Math.round((words[words.length - 1].e + 0.9) * 30) / 30;
  const set = backyard(scene, { seed: 3 });
  const R = rng(5);
  const upd = [];   // per-frame updaters

  // ---------------------------------------------------------------- stations
  const T = [0, 0, 1.6], Wt = [-3.4, 0, -1.2], S = [-1.7, 0, -3.0], Mb = [0.5, 0, -3.3], TH = [1.75, 0, -3.25], F = [3.0, 0, -2.1], RM = [2.4, 0, 0.7], O = [4.7, 0, 0.3];
  const at = (s, dx = 0, dy = 0, dz = 0) => [s[0] + dx, s[1] + dy, s[2] + dz];
  const sandMat = pbr('coast_sand_01', { repeat: [0.6, 0.6], color: '#f3e2bd', normal: 0.8, fallback: std('#ffffff', 0.95, 0, { map: TEX.sand() }) });

  // hero table: the finished vase next to a bucket of sand (first and last shot: the loop)
  const table = roundTable(scene, T, 0.55);
  const heroMat = glassMat(); setHeat(heroMat, 0);
  const hero = glassMesh(group(scene, at(T, -0.12, 0.75, 0)), heroMat); hero.userData.shape(4, 1);
  const hb = bucket(scene, at(T, 0.2, 0.75, -0.02), 0.11, 0.2, '#2f78c4');
  const hbs = pile(hb, [0, 0.16, 0], 0.1, 0.07, sandMat); hbs.userData.size(1);
  mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.005, 32), sandMat, [0, 0.165, 0], [0, 0, 0], hb);
  const heroSpark = sparkles(scene, at(T, -0.12, 0.8, 0.02), 0.12, -1, 1e9, { n: 9, size: 0.05 });
  upd.push(heroSpark.update);

  // wash tub: sand poured in, salt + shells on top, murky water that runs clear
  const tb = tub(scene, Wt, 0.55, 0.55);
  const tubSand = fillDisc(tb, sandMat, 0.5, 0.52, 0.03, 0.16);
  const water = fillDisc(tb, new THREE.MeshStandardMaterial({ color: '#7c6a45', roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.88 }), 0.5, 0.54, 0.05, 0.47);
  const pourB = model('wooden_bucket_01', scene, { pos: at(Wt, 0.85, 0, 0.35), height: 0.34 }) || bucket(scene, at(Wt, 0.85, 0, 0.35), 0.15, 0.27, '#f2b52b');
  model('watering_can_metal_01', scene, { pos: at(Wt, 0.75, 0, -0.75), height: 0.4, rotY: 2.2 });
  model('potted_plant_02', scene, { pos: at(T, -1.05, 0, -0.5), height: 0.85 });
  model('potted_plant_02', scene, { pos: at(O, -0.85, 0, -0.35), height: 0.8, rotY: 1.3 });
  const bits = new THREE.Group(); tb.add(bits);
  for (let i = 0; i < 26; i++) {
    const shell = i % 3 !== 0;
    const b = mesh(shell ? new THREE.ConeGeometry(0.012 + R() * 0.008, 0.03, 8, 1, true) : rbox(0.008, 0.008, 0.008),
      std(shell ? ['#f3e6d6', '#e8cfc0', '#fff7ec'][i % 3] : '#ffffff', 0.5, 0, { side: THREE.DoubleSide }),
      [(R() - 0.5) * 0.6, 0.17, (R() - 0.5) * 0.6], [Math.PI / 2 + R(), R() * 6, R()], bits);
    b.castShadow = false;
  }
  const paddle = group(tb, [0, 0, 0]);
  mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.9, 8), std('#c79a62', 0.8), [0, 0.6, 0], [0, 0, 0.25], paddle);
  const ripples = [...Array(4)].map(() => { const r = mesh(new THREE.RingGeometry(0.9, 1, 40), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }), [0, 0.48, 0], [-Math.PI / 2, 0, 0], tb); r.castShadow = false; return r; });
  upd.push(grainStream(scene, { from: at(Wt, 0.2, 0.8, 0.12), spread: 0.04, floorY: 0.1, t0: w(18) - 0.2, t1: w(22), fall: 0.35, v0: [-0.5, 0, -0.3], n: 220, seed: 2 }).userData.update);
  upd.push(t => {
    tubSand.userData.fill(smooth(seg(t, w(18) - 0.2, w(22) + 0.3)));
    const wk = smooth(seg(t, w(28), w(30)));
    water.userData.fill(wk);
    water.material.color.set('#7c6a45').lerp(new THREE.Color('#57b3d9'), smooth(seg(t, w(31), w(35))));
    water.material.opacity = lerp(0.9, 0.5, smooth(seg(t, w(31), w(35))));
    bits.visible = t < w(33); bits.position.y = wk * 0.3; bits.children.forEach((b, i) => { b.position.x += 0; });
    const tilt = smooth(seg(t, w(18) - 0.5, w(18) - 0.1)) * (1 - smooth(seg(t, w(22), w(22) + 0.4)));
    const lift = smooth(seg(t, w(18) - 0.9, w(18) - 0.4)) * (1 - smooth(seg(t, w(22) + 0.3, w(22) + 0.8)));
    pourB.position.set(...lerp3(at(Wt, 0.85, 0, 0.35), at(Wt, 0.42, 0.72, 0.22), lift)); pourB.rotation.z = tilt * 1.9; pourB.rotation.x = -tilt * 0.6;
    const stir = smooth(seg(t, w(29), w(29) + 0.3)) * (1 - smooth(seg(t, w(35), w(35) + 0.4)));
    paddle.visible = stir > 0.01; paddle.rotation.y = (t - w(29)) * 5; paddle.position.set(Math.cos((t - w(29)) * 5) * 0.12, 0, Math.sin((t - w(29)) * 5) * 0.12);
    ripples.forEach((r, i) => { const a = ((t - w(29)) * 0.9 + i / 4) % 1; r.scale.setScalar(0.05 + a * 0.45); r.material.opacity = stir * 0.45 * (1 - a); r.position.y = 0.475; });
  });

  // sieve over a tray on a bench
  const sb = bench(scene, S, 1.2, 0.6);
  const tray = group(sb, [0, 0.72, 0]);
  const trayMat = M.steel();
  mesh(rbox(0.6, 0.01, 0.45), trayMat, [0, 0.005, 0], [0, 0, 0], tray);
  for (const [x, z, sx, sz] of [[0, 0.22, 0.6, 0.01], [0, -0.22, 0.6, 0.01], [0.3, 0, 0.01, 0.45], [-0.3, 0, 0.01, 0.45]]) mesh(rbox(sx, 0.05, sz), trayMat, [x, 0.025, z], [0, 0, 0], tray);
  const trayPile = pile(tray, [0, 0.01, 0], 0.2, 0.08, sandMat);
  const sieve = group(sb, [0, 0.95, 0]);
  const frameMat = std('#ffffff', 0.7, 0, { map: TEX.wood([1, 1], '#c48f5a') });
  for (const [x, z, sx, sz] of [[0, 0.22, 0.5, 0.04], [0, -0.22, 0.5, 0.04], [0.23, 0, 0.04, 0.48], [-0.23, 0, 0.04, 0.48]]) mesh(rbox(sx, 0.07, sz), frameMat, [x, 0, z], [0, 0, 0], sieve);
  const grid = new THREE.CanvasTexture((() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.strokeStyle = '#333'; g.lineWidth = 2; for (let i = 0; i <= 256; i += 8) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); } return c; })());
  mesh(new THREE.PlaneGeometry(0.44, 0.44), new THREE.MeshStandardMaterial({ map: grid, transparent: true, alphaTest: 0.2, side: THREE.DoubleSide, color: '#666' }), [0, -0.02, 0], [-Math.PI / 2, 0, 0], sieve).castShadow = false;
  const sievePile = pile(sieve, [0, -0.02, 0], 0.17, 0.08, sandMat);
  const leftovers = group(sieve, [0, -0.015, 0]);
  for (let i = 0; i < 14; i++) mesh(new THREE.IcosahedronGeometry(0.008 + R() * 0.01, 0), std(['#8b8378', '#efe4d4', '#6d665e'][i % 3], 0.8), [(R() - 0.5) * 0.3, 0.005, (R() - 0.5) * 0.3], [R(), R(), R()], leftovers);
  upd.push(grainStream(sb, { from: [0, 0.92, 0], spread: 0.18, floorY: 0.73, t0: w(38), t1: w(50), fall: 0.2, n: 260, seed: 5 }).userData.update);
  upd.push(t => {
    const sh = pulse(t, w(38), w(50) + 0.2, 0.2);
    sieve.position.x = Math.sin(t * 70) * 0.018 * sh; sieve.position.z = Math.cos(t * 55) * 0.01 * sh;
    const k = smooth(seg(t, w(38), w(50)));
    sievePile.userData.size(1 - k); trayPile.userData.size(k);
    leftovers.visible = t > w(36);
  });

  // thermometer board
  const th = group(scene, TH);
  mesh(rbox(0.06, 1.0, 0.06), std('#7a5a3a', 0.9), [0, 0.5, -0.04], [0, 0, 0], th);
  const scaleTex = new THREE.CanvasTexture((() => { const c = document.createElement('canvas'); c.width = 128; c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#fbfbf7'; g.fillRect(0, 0, 128, 512); g.fillStyle = '#222'; g.font = 'bold 20px sans-serif';
    for (let i = 0; i <= 10; i++) { const y = 470 - i * 42; g.fillRect(70, y, 40, 3); if (i % 2 === 0) g.fillText(`${i * 200}`, 8, y + 7); } return c; })());
  scaleTex.colorSpace = THREE.SRGBColorSpace;
  mesh(rbox(0.3, 1.1, 0.03), std('#ffffff', 0.6, 0, { map: scaleTex }), [0, 1.3, 0], [0, 0, 0], th);
  mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.95, 16), std('#ffffff', 0.1, 0, { transparent: true, opacity: 0.45 }), [0.05, 1.3, 0.03], [0, 0, 0], th);
  mesh(new THREE.SphereGeometry(0.045, 20, 12), std('#e3241b', 0.3, 0, { emissive: '#600' }), [0.05, 0.8, 0.03], [0, 0, 0], th);
  const red = mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 12), std('#e3241b', 0.3, 0, { emissive: '#600' }), [0.05, 0.85, 0.03], [0, 0, 0], th);
  upd.push(t => {
    const lvl = lerp(0.05, 0.86, outCubic(seg(t, w(54), w(57)))) - 0.34 * smoother(seg(t, w(72), w(77)));
    red.scale.y = lvl * 0.92; red.position.y = 0.83 + lvl * 0.46;
  });

  // mixing bowl: sand + soda ash + lime -> one blended batch; then a little rain cloud
  const mb = bench(scene, Mb, 1.0, 0.6, 0.72, '#9a6a3f');
  const bowl = group(mb, [0, 0.72, 0]);
  mesh(lathe([[0, 0], [0.18, 0], [0.28, 0.08], [0.32, 0.16], [0.335, 0.165]], 48), std('#d9dde2', 0.25, 0.9, { side: THREE.DoubleSide }), [0, 0, 0], [0, 0, 0], bowl);
  const pSand = pile(bowl, [-0.08, 0.01, 0.02], 0.15, 0.1, sandMat);
  const pSoda = pile(bowl, [0.09, 0.01, 0.05], 0.12, 0.09, std('#fbfbf8', 0.9));
  const pLime = pile(bowl, [0.0, 0.01, -0.1], 0.1, 0.08, std('#d5d7d2', 0.9));
  const pMix = pile(bowl, [0, 0.01, 0], 0.24, 0.13, std('#ffffff', 0.95, 0, { map: canvasTexMix() }));
  upd.push(grainStream(bowl, { from: [0.09, 0.5, 0.05], spread: 0.03, floorY: 0.05, t0: w(65), t1: w(68), fall: 0.32, n: 120, color: '#ffffff', seed: 7 }).userData.update);
  upd.push(grainStream(bowl, { from: [0.0, 0.5, -0.1], spread: 0.03, floorY: 0.05, t0: w(80), t1: w(83), fall: 0.32, n: 120, color: '#d5d7d2', seed: 8 }).userData.update);
  const cloud = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.puff(4), color: '#7d8590', transparent: true, depthWrite: false })); bowl.add(cloud);
  upd.push(grainStream(bowl, { from: [0, 0.55, 0], spread: 0.15, floorY: 0.06, t0: w(90), t1: w(94), fall: 0.28, n: 90, color: '#9fd3ff', size: 0.006, seed: 9 }).userData.update);
  upd.push(t => {
    const mixK = smooth(seg(t, w(84), w(87)));
    pSand.userData.size((t > w(51) ? 1 : 0) * (1 - mixK));
    pSoda.userData.size(outBack(seg(t, w(66), w(68))) * (1 - mixK));
    pLime.userData.size(outBack(seg(t, w(81), w(83))) * (1 - mixK));
    pMix.userData.size(mixK * (1 - smooth(seg(t, w(95), w(97)))));
    pMix.rotation.y = t * 2 * mixK;
    const c = pulse(t, w(89), w(94), 0.3); cloud.visible = c > 0.01; cloud.material.opacity = c; cloud.position.set(0, 0.6, 0); cloud.scale.set(0.6 * c, 0.35 * c, 1);
  });

  // furnace with a hinged lid, clay pot (crucible), propane, clock on a crate
  const f = group(scene, F);
  mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.06, 64), pbr('brushed_concrete', { repeat: [1.5, 1.5], fallback: std('#ffffff', 0.9, 0, { map: TEX.concrete() }) }), [0, 0.03, 0], [0, 0, 0], f);
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 8), M.darkSteel(), [Math.cos(a) * 0.3, 0.2, Math.sin(a) * 0.3], [0, 0, 0], f); }
  const refr = pbr('concrete', { repeat: [1, 1], color: '#b3ada5', fallback: std('#ffffff', 0.9, 0, { map: TEX.refractory([3, 1]) }) });
  mesh(lathe([[0.42, 0.33], [0.42, 1.0], [0.27, 1.0], [0.27, 0.5], [0.0, 0.5]], 48), pbr('metal_plate_02', { repeat: [3, 1], color: '#6a7078', metal: 0.85, extra: { side: THREE.DoubleSide }, fallback: new THREE.MeshStandardMaterial({ color: '#4a4f57', roughness: 0.4, metalness: 0.7, side: THREE.DoubleSide }) }), [0, 0, 0], [0, 0, 0], f);
  mesh(new THREE.CylinderGeometry(0.262, 0.262, 0.5, 40, 1, true), std('#ffffff', 0.9, 0, { map: TEX.refractory([3, 1]), side: THREE.BackSide, emissive: '#ff5a00', emissiveIntensity: 0 }), [0, 0.75, 0], [0, 0, 0], f);
  const inner = f.children[f.children.length - 1]; inner.castShadow = inner.receiveShadow = false; inner.material.emissive.set('#ff4a00');
  for (const y of [0.45, 0.9]) mesh(new THREE.TorusGeometry(0.425, 0.012, 8, 48), M.steel(), [0, y, 0], [Math.PI / 2, 0, 0], f);
  const lidP = group(f, [0, 1.0, -0.42]);
  const lid = group(lidP, [0, 0, 0.42]);
  mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.08, 40), refr, [0, 0.04, 0], [0, 0, 0], lid);
  mesh(new THREE.TorusGeometry(0.07, 0.012, 8, 20, Math.PI), M.steel(), [0, 0.08, 0.25], [0, 0, 0], lid);
  mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 12), M.steel(), [0.42, 0.55, 0], [0, 0, Math.PI / 2], f);   // burner
  const tank = group(f, [0.85, 0, -0.6]);
  if (!model('propane_tank', tank, { height: 0.62 })) {
  mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.5, 24), std('#f3f3f0', 0.4, 0.2), [0, 0.3, 0], [0, 0, 0], tank);
  mesh(new THREE.SphereGeometry(0.16, 24, 12, 0, 7, 0, 1.57), std('#f3f3f0', 0.4, 0.2), [0, 0.55, 0], [0, 0, 0], tank);
  }
  const hose = new THREE.CatmullRomCurve3([V(0.85, 0.65, -0.6), V(0.8, 0.2, -0.3), V(0.6, 0.15, 0), V(0.57, 0.55, 0)]);
  mesh(new THREE.TubeGeometry(hose, 30, 0.012, 6), M.rubber(), [0, 0, 0], [0, 0, 0], f);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow(), color: '#ff7a1a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); f.add(glow);
  const fLight = new THREE.PointLight('#ff7b2a', 0, 3, 1.5); fLight.position.set(0, 1.3, 0.1); f.add(fLight);
  // crucible
  const pot = group(scene, at(F, 0.85, 0, 0.45));
  if (!model('planter_pot_clay', pot, { height: 0.25 })) mesh(lathe([[0, 0], [0.12, 0], [0.16, 0.2], [0.165, 0.25], [0.15, 0.25]], 40), std('#ffffff', 0.85, 0, { map: TEX.terracotta(), side: THREE.DoubleSide }), [0, 0, 0], [0, 0, 0], pot);
  const potFill = fillDisc(pot, std('#ffffff', 0.95, 0, { map: canvasTexMix() }), 0.11, 0.135, 0.03, 0.21);
  const moltenTex = TEX.molten();
  const molten = fillDisc(pot, new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffffff', emissiveMap: moltenTex, emissiveIntensity: 1.0 }), 0.125, 0.132, 0.14, 0.17);
  upd.push(grainStream(pot, { from: [0, 0.75, 0], spread: 0.04, floorY: 0.05, t0: w(94) - 0.1, t1: w(98), fall: 0.4, n: 140, color: '#e6d3ac', seed: 12 }).userData.update);
  const crate = group(scene, at(F, 0.95, 0, 0.6));
  const stool = model('folding_wooden_stool', crate, { height: 0.45, rotY: 0.3 });
  if (!stool) mesh(rbox(0.4, 0.4, 0.4), std('#ffffff', 0.85, 0, { map: TEX.wood([1, 1], '#b98a55') }), [0, 0.2, 0], [0, 0.3, 0], crate);
  const clock = alarmClock(crate, [0, stool ? 0.45 : 0.4, 0], 1.2); clock.rotation.y = 0.5;
  const potPath = t => {   // ground -> up and over -> into the furnace
    const k = smoother(seg(t, w(100), w(104)));
    const a = at(F, 0.85, 0, 0.45), b = at(F, 0, 0.5, 0);
    return [lerp(a[0], b[0], k), lerp(a[1], b[1], k) + Math.sin(k * Math.PI) * 0.75, lerp(a[2], b[2], k)];
  };
  upd.push(t => {
    potFill.userData.fill(smooth(seg(t, w(94), w(98) + 0.3)) * (t < w(110) ? 1 : 0));
    molten.userData.fill(t > w(110) ? 1 : 0); moltenTex.offset.set(t * 0.03, t * 0.02);
    pot.position.set(...potPath(t));
    const open = Math.max(pulse(t, w(98), w(105) + 0.3, 0.35), pulse(t, w(110), w(132), 0.4), pulse(t, w(155) - 0.2, w(156), 0.15));
    lidP.rotation.x = -open * 1.75;
    const hot = t < w(104) ? 0 : clamp(seg(t, w(104), w(107)) * 0.6 + smooth(seg(t, w(110), w(112))) * 0.4);
    inner.material.emissiveIntensity = hot * (0.1 + 0.3 * open);
    glow.visible = hot > 0.02; glow.position.set(0, 1.05 + open * 0.2, 0); glow.scale.setScalar(0.4 + 1.1 * open * hot); glow.material.opacity = hot * (0.2 + 0.35 * open) * (0.92 + 0.08 * Math.sin(t * 23));
    fLight.intensity = hot * (0.4 + 1.0 * open) * (0.9 + 0.1 * Math.sin(t * 17));
    crate.visible = t > w(105);
    clock.userData.time(10 + 12 * smoother(seg(t, w(107), w(110))) + 12 * smoother(seg(t, w(183), w(188))));
  });
  upd.push(steam(f, [0, 1.15, 0], w(104), w(132), { n: 10, rise: 0.8, size: 0.35, color: '#fff4e6', seed: 3, life: 2 }).update);

  // marver (steel table) with a pipe rest
  const rm = group(scene, RM);
  mesh(rbox(1.0, 0.05, 0.5), pbr('metal_plate', { repeat: [1, 0.5], color: '#e2e5e8', metal: 0.9, rough: 0.7, fallback: M.steel() }), [0, 0.85, 0], [0, 0, 0], rm);
  for (const sx of [-0.45, 0.45]) for (const sz of [-0.2, 0.2]) mesh(rbox(0.05, 0.83, 0.05), M.darkSteel(), [sx, 0.415, sz], [0, 0, 0], rm);
  const yoke = group(rm, [0.95, 0, 0]);
  mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.88, 8), M.darkSteel(), [0, 0.44, 0], [0, 0, 0], yoke);
  mesh(new THREE.TorusGeometry(0.04, 0.01, 6, 12, Math.PI), M.darkSteel(), [0, 0.92, 0], [0, Math.PI / 2, Math.PI], yoke);

  // annealing oven on a stand, towel crate for the drop
  const ov = group(scene, O);
  for (const sx of [-0.3, 0.3]) for (const sz of [-0.22, 0.22]) mesh(rbox(0.05, 0.5, 0.05), M.darkSteel(), [sx, 0.25, sz], [0, 0, 0], ov);
  const ovMat = std('#f5f5f2', 0.5, 0.1);
  mesh(rbox(0.75, 0.05, 0.55), ovMat, [0, 0.525, 0], [0, 0, 0], ov);
  mesh(rbox(0.75, 0.05, 0.55), ovMat, [0, 1.075, 0], [0, 0, 0], ov);
  for (const sx of [-0.35, 0.35]) mesh(rbox(0.05, 0.55, 0.55), ovMat, [sx, 0.8, 0], [0, 0, 0], ov);
  mesh(rbox(0.75, 0.55, 0.05), ovMat, [0, 0.8, -0.25], [0, 0, 0], ov);
  const ovIn = mesh(rbox(0.64, 0.5, 0.45), new THREE.MeshStandardMaterial({ color: '#3a2a22', side: THREE.BackSide, emissive: '#ff6a1a', emissiveIntensity: 0 }), [0, 0.8, 0], [0, 0, 0], ov); ovIn.castShadow = ovIn.receiveShadow = false;
  const doorP = group(ov, [0, 0.55, 0.275]);
  const door = mesh(rbox(0.72, 0.5, 0.04), ovMat, [0, 0.25, 0.02], [0, 0, 0], doorP);
  mesh(rbox(0.3, 0.2, 0.01), new THREE.MeshStandardMaterial({ color: '#221a16', emissive: '#ff7a2a', emissiveIntensity: 0.4 }), [0, 0.28, 0.045], [0, 0, 0], doorP);
  mesh(rbox(0.25, 0.03, 0.03), M.steel(), [0, 0.45, 0.06], [0, 0, 0], doorP);
  const knob = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 16), std('#333', 0.4, 0.4), [0.28, 1.0, 0.29], [Math.PI / 2, 0, 0], ov);
  const ovLight = new THREE.PointLight('#ff8a3a', 0, 2.5, 1.5); ovLight.position.set(0, 0.85, 0.5); ov.add(ovLight);
  const towel = group(scene, at(O, 0.0, 0, 0.9));
  mesh(rbox(0.45, 0.42, 0.4), pbr('brown_planks_05', { repeat: [0.5, 0.5], fallback: std('#ffffff', 0.85, 0, { map: TEX.wood([1, 1], '#b98a55') }) }), [0, 0.21, 0], [0, 0, 0], towel);
  mesh(rbox(0.42, 0.04, 0.37), std('#e7f0f7', 1.0), [0, 0.44, 0], [0, 0, 0], towel);
  upd.push(t => {
    const open = Math.max(pulse(t, w(177) - 0.3, w(181), 0.3), smooth(seg(t, w(189), w(190) + 0.3)), t > w(177) && t < w(190) ? 0.2 : 0);
    doorP.rotation.x = open * 1.45;
    const warm = pulse(t, w(176), w(190), 0.5);
    ovIn.material.emissiveIntensity = warm * 0.8 * (1 - 0.6 * smooth(seg(t, w(185), w(188))));
    ovLight.intensity = warm * open * 1.5;
  });

  // ---------------------------------------------------------------- blowpipe + working glass
  const pipe = group(scene);   // origin = tip; +y runs toward the mouthpiece
  mesh(new THREE.CylinderGeometry(0.011, 0.011, 1.4, 12), M.steel(), [0, 0.7, 0], [0, 0, 0], pipe);
  mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.35, 12), std('#8a5a32', 0.8), [0, 0.95, 0], [0, 0, 0], pipe);
  mesh(new THREE.CylinderGeometry(0.016, 0.011, 0.05, 12), std('#c9a46a', 0.4, 0.6), [0, 1.42, 0], [0, 0, 0], pipe);
  const gHolder = group(pipe), gSpin = group(gHolder);
  const gMat = glassMat(); const gl = glassMesh(gSpin, gMat);
  const gGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow(), color: '#ff8a2a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); gSpin.add(gGlow);
  const gLight = new THREE.PointLight('#ff8a2a', 0, 1.6, 1.5); gSpin.add(gLight);
  const tipAt = (s, dx, dy, dz) => at(s, dx, dy, dz);
  // pose: tip x,y,z, yaw (deg, 0 = pipe runs toward +x), elev (deg, + = mouth end up)
  const crucTop = at(F, 0, 0.66, 0);
  const pose = track([
    { t: 0, v: [...tipAt(F, 0.45, 1.6, 0.35), -40, 50] },
    { t: w(121), d: 0.55, v: [...crucTop, -40, 55] },
    { t: w(128), d: 0.9, v: [...tipAt(F, 0.25, 1.25, 0.2), -40, 40] },
    { t: w(132), d: 0, v: [...tipAt(RM, -0.25, 0.94, 0), 0, 0] },
    { t: w(142), d: 0.5, v: [...tipAt(RM, -0.32, 1.1, 0), 0, 4] },
    { t: w(155), d: 0, v: [...tipAt(F, 0.05, 0.95, 0.05), -60, 28] },
    { t: w(156), d: 0, v: [...tipAt(RM, -0.32, 1.1, 0), 0, 4] },
    { t: w(176), d: 0, v: [...tipAt(O, 0, 0.84, 0.5), 90, 0] },
    { t: w(177) + 0.2, d: 0.9, v: [...tipAt(O, 0, 0.84, 0.16), 90, 0] },
    { t: w(189), d: 0.9, v: [...tipAt(O, 0, 0.84, 0.16), 90, 0] },
    { t: w(190), d: 0.7, v: [...tipAt(O, 0, 0.82, 1.05), 90, 0] },
  ]);
  // glass: shape k, heat, scale
  const shapeK = t => t < w(132) ? 0 : t < w(142) ? smooth(seg(t, w(132), w(141))) : t < w(153) ? 1 + smooth(seg(t, w(144), w(152))) :
    t < w(156) ? 2 + 0.4 * smooth(seg(t, w(154), w(155))) : 2.4 + 1.6 * smooth(seg(t, w(156), w(164)));
  const heat = t => {
    if (t < w(153)) return 1 - 0.25 * seg(t, w(142), w(153));
    if (t < w(156)) return lerp(0.75, 1, smooth(seg(t, w(155), w(155) + 0.25)));
    if (t < w(165)) return lerp(1, 0.4, seg(t, w(156), w(165)));
    if (t < w(175)) return lerp(0.4, 0, smooth(seg(t, w(167), w(170))));
    if (t < w(183)) return 0.3;
    return lerp(0.3, 0, smooth(seg(t, w(183), w(188))));
  };
  const crackAt = w(172), rewind = w(175) - 0.15;
  const shardPts = []; { const pr = profileAt(4); for (let i = 0; i < 70; i++) { const p = pr[Math.floor(R() * N)], a = R() * Math.PI * 2; shardPts.push(V(Math.cos(a) * p[0], -0.3 + p[1], Math.sin(a) * p[0])); } }
  const shardRoot = group(scene);
  const sh = shards(shardRoot, shardPts, crackAt, { floorY: -0.2, rewindAt: rewind, rewindDur: 0.5 });
  upd.push(t => sh.userData.update(t));
  const dropT = w(192) + 0.05;
  const q0 = new THREE.Quaternion(), yAx = V(0, 1, 0);
  upd.push(t => {
    const live = t >= w(120) && t < w(197);
    pipe.visible = live && t < w(197); gl.visible = live && !(t > crackAt && t < rewind + 0.5);
    if (!live) return;
    const [x, y, z, yaw, el] = pose(t);
    const dir = V(Math.cos(el * Math.PI / 180) * Math.cos(-yaw * Math.PI / 180), Math.sin(el * Math.PI / 180), Math.cos(el * Math.PI / 180) * Math.sin(-yaw * Math.PI / 180) * -1).normalize();
    pipe.position.set(x, y, z); pipe.quaternion.setFromUnitVectors(yAx, dir);
    const k = shapeK(t); gl.userData.shape(k, 0); gl.position.y = -gl.userData.h;
    const grow = t < w(132) ? smooth(seg(t, w(127), w(131))) : 1; gHolder.scale.setScalar(Math.max(0.001, grow));
    const spinRate = t < w(132) ? (t > w(126) ? 6 : 0) : t < w(153) ? 3 : t < w(156) ? 9 : t < w(165) ? 4 : t < w(176) ? 1 : 0;
    gSpin.rotation.y = spinRate * t;
    const h = heat(t); setHeat(gMat, h);
    gGlow.position.y = -gl.userData.h * 0.5; gGlow.scale.setScalar(0.35 * h + 0.001); gGlow.material.opacity = h * 0.7; gGlow.visible = h > 0.02;
    gLight.position.y = -gl.userData.h * 0.5; gLight.intensity = h * 1.2;
    shardRoot.position.copy(pipe.position); shardRoot.quaternion.copy(pipe.quaternion);
    // tap off the pipe: the vase drops onto the towel and turns upright as it falls
    if (t > dropT) {
      gl.userData.shape(4, smooth(seg(t, dropT, dropT + 0.3)));
      const k2 = clamp((t - dropT) / 0.32);
      pipe.updateMatrixWorld();
      const target = V(x, towel.position.y + 0.46, z).add(dir.clone().multiplyScalar(-0.15)); target.y = towel.position.y + 0.46;
      const local = pipe.worldToLocal(target.clone());
      gHolder.position.set(0, 0, 0).lerp(local, k2 * k2);
      const upLocal = pipe.worldToLocal(target.clone().add(V(0, 1, 0))).sub(local).normalize();
      q0.setFromUnitVectors(yAx, upLocal); gHolder.quaternion.identity().slerp(q0, smooth(k2));
      gl.position.y = -gl.userData.h * (1 - smooth(k2));
    } else { gHolder.position.set(0, 0, 0); gHolder.quaternion.identity(); }
  });
  // the puff that travels down the pipe on "blow"
  const puff = spriteSwarm(scene, 1, TEX.glow(), '#ffffff', (i, t) => {
    const a = seg(t, w(143), w(143) + 0.45); if (a <= 0 || a >= 1) return null;
    const [x, y, z, yaw, el] = pose(t);
    return { pos: [x + 1.4 * (1 - a), y + 0.01, z], scale: 0.07, opacity: Math.sin(a * Math.PI) * 0.9 };
  }, { additive: true });
  upd.push(puff.update);

  // ---------------------------------------------------------------- day -> night -> morning
  const skyU = set.sky.material.uniforms;
  upd.push(t => {
    const night = smooth(seg(t, w(183), w(186))) * (1 - smooth(seg(t, w(188), w(189) + 0.3)));
    skyU.dim.value = 1 - 0.8 * night; scene.backgroundIntensity = 1 - 0.85 * night;
    set.hemi.intensity = 0.55 - 0.42 * night; scene.environmentIntensity = 0.85 * (1 - 0.8 * night); set.sun.intensity = 2.7 * (1 - 0.92 * night);
    set.hemi.color.set('#d6e9ff').lerp(new THREE.Color('#5a6fa8'), night);
    scene.fog.color.set('#dce8f1').lerp(new THREE.Color('#1c2438'), night);
    hero.parent.visible = hb.visible = t < w(120) || t >= w(197);
  });

  // ---------------------------------------------------------------- people
  // wide shot: someone carries the bucket of sand across the yard to the wash tub, then sets it down
  const carried = model('wooden_bucket_01', null, { height: 0.34 });
  if (carried) { carried.userData.hang = 0.36; }
  const person = walker(scene, { who: 'Michelle', animsFrom: 'Soldier', carry: carried, visible: [w(9), w(18) - 0.2], path: [
    { t: 0, x: 1.4, z: 2.6 }, { t: w(11), x: 1.4, z: 2.6 }, { t: w(17) + 0.1, x: Wt[0] + 1.3, z: Wt[2] + 0.75 }, { t: 1e9, x: Wt[0] + 1.3, z: Wt[2] + 0.75 }] });
  if (person) upd.push(t => { person.update(t); pourB.visible = t >= w(18) - 0.2 || t < w(9); });
  // first-person gloved hands on whatever is being worked
  const gL = glove(scene, { left: true }), gR = glove(scene);
  const camPos = t => cam.at(t).pos;
  const paddleStick = paddle.children[0], toW = (o, x, y, z) => o.localToWorld(V(x, y, z));
  upd.push(t => {
    gL.visible = gR.visible = false;
    const eye = camPos(t), side = (p, k) => eye.clone().sub(p).normalize().add(V(0, 0.6, 0)).add(k || V(0, 0, 0));
    scene.updateMatrixWorld();
    if (t > w(18) - 0.6 && t < w(22) + 0.6) {   // tipping the bucket into the tub: hands on both sides of the rim
      const top = pourB.userData.size ? pourB.userData.size.y : 0.3;
      for (const [g, sx] of [[gL, -1], [gR, 1]]) {
        const pt = toW(pourB, sx * 0.17, top * 0.8, 0), ax = toW(pourB, sx * 0.17, top * 0.8, 1).sub(pt);
        grip(g, pt, ax, side(pt, toW(pourB, sx, top, 0).sub(toW(pourB, 0, top, 0)).multiplyScalar(0.8)));
      }
    } else if (paddle.visible) {   // stirring
      const top = toW(paddleStick, 0, 0.4, 0), ax = toW(paddleStick, 0, 1, 0).sub(toW(paddleStick, 0, 0, 0));
      grip(gR, top, ax, side(top)); grip(gL, toW(paddleStick, 0, 0.22, 0), ax, side(top, V(-0.4, 0, 0)));
    } else if (t > w(38) - 0.2 && t < w(50) + 0.2) {   // shaking the sieve by its frame
      for (const [g, sx] of [[gL, -1], [gR, 1]]) { const pt = toW(sieve, sx * 0.24, 0.02, 0.05); grip(g, pt, toW(sieve, sx * 0.24, 0.02, 1).sub(pt), side(pt, V(sx * 0.5, 0, 0))); }
    } else if (pipe.visible && t < dropT) {   // two hands on the blowpipe, behind the hot end
      const ax = toW(pipe, 0, 1, 0).sub(toW(pipe, 0, 0, 0));
      for (const [g, d] of [[gL, 0.62], [gR, 0.95]]) { const pt = toW(pipe, 0, d, 0); grip(g, pt, ax, side(pt)); }
    }
    for (const g of [gL, gR]) if (g.visible && g.position.distanceTo(eye) < 0.55) g.visible = false;   // never fill the lens
  });

  // ---------------------------------------------------------------- camera
  const K = (t, s, p, l, o = {}) => ({ t, pos: at(s, ...p), look: at(s, ...l), ...o });
  const cam = new CamRig([
    K(0, T, [0.12, 1.12, 1.35], [0.0, 0.9, 0], { fov: 34, creep: 0.06, cut: true }),
    K(w(5) - 0.1, T, [0.55, 1.12, 1.1], [0.18, 0.88, -0.02], { d: 0.7, fov: 34 }),
    K(w(10) - 0.1, [0, 0, 0], [1.2, 4.6, 9.8], [0.6, 0.4, -1.6], { d: 1.5, fov: 44, creep: 0.015 }),
    K(w(18) - 0.2, Wt, [1.0, 1.3, 1.45], [0, 0.32, 0], { d: 1.0, fov: 40 }),
    K(w(29) - 0.1, Wt, [0.55, 1.4, 0.85], [0, 0.42, 0], { d: 0.7, fov: 40 }),
    K(w(36) - 0.15, S, [0.55, 1.35, 1.15], [0, 0.85, 0], { d: 0.9, fov: 40 }),
    K(w(44), S, [0.25, 1.08, 0.62], [0, 0.82, 0], { d: 0.6, fov: 40 }),
    K(w(51) - 0.1, TH, [0.35, 1.1, 1.35], [0, 0.95, 0], { d: 0.8, fov: 40 }),
    K(w(59) - 0.05, TH, [0.15, 1.55, 0.72], [0.02, 1.5, 0], { d: 0.35, fov: 40 }),
    K(w(63) - 0.1, Mb, [0.45, 1.45, 0.95], [0, 0.76, 0], { d: 0.8, fov: 40 }),
    K(w(69), TH, [0.28, 1.35, 1.0], [0.02, 1.3, 0], { cut: true, fov: 40 }),
    K(w(79), Mb, [0.32, 1.28, 0.62], [0, 0.78, 0], { cut: true, fov: 40 }),
    K(w(88), Mb, [0.5, 1.5, 1.25], [0, 1.0, 0], { d: 0.7, fov: 40 }),
    K(w(94) - 0.15, at(F, 0.85, 0, 0.45), [0.55, 0.95, 0.95], [0, 0.18, 0], { d: 0.9, fov: 40 }),
    K(w(99), F, [1.5, 1.95, 2.5], [0.35, 0.7, 0], { d: 0.8, fov: 40 }),
    K(w(107), F, [1.45, 1.0, 1.75], [0.8, 0.55, 0.55], { cut: true, fov: 40 }),
    K(w(110), F, [0.3, 1.95, 0.75], [0, 0.8, 0], { d: 1.0, fov: 40 }),
    K(w(120) - 0.1, F, [0.95, 1.6, 1.15], [0.1, 0.95, 0], { d: 0.7, fov: 40 }),
    K(w(128), F, [1.05, 1.75, 1.35], [0.25, 1.15, 0.15], { d: 0.9, fov: 40 }),
    K(w(132), RM, [-0.05, 1.4, 1.25], [-0.32, 0.92, 0], { cut: true, fov: 38 }),
    K(w(142), RM, [-0.2, 1.3, 1.0], [-0.4, 1.06, 0], { d: 0.5, fov: 38 }),
    K(w(155), F, [0.85, 1.35, 1.05], [0.02, 0.95, 0], { cut: true, fov: 40 }),
    K(w(156), RM, [-0.12, 1.35, 1.15], [-0.42, 1.03, 0], { cut: true, fov: 38 }),
    K(w(165), RM, [-0.25, 1.22, 0.9], [-0.45, 1.0, 0], { d: 0.6, fov: 36 }),
    K(w(176), O, [0.95, 1.45, 2.15], [0, 0.76, 0.2], { cut: true, fov: 40 }),
    K(w(188), O, [0.7, 1.15, 2.0], [0, 0.65, 0.65], { d: 0.9, fov: 40 }),
    K(w(197), T, [0.16, 1.15, 1.55], [0.0, 0.9, 0], { cut: true, fov: 34, creep: 0.06 }),
  ]).shake(w(172), 0.03, 0.4).shake(w(192), 0.012, 0.25);

  // ---------------------------------------------------------------- overlays
  const L = (i, j, text, color = 'yellow', o = {}) => ({ t0: w(i) - 0.05, t1: typeof j === 'number' && j < 1000 ? w(j) - 0.05 : j, text, color, ...o });
  const labels = [
    L(7, 10, 'BEACH SAND'), L(16, 18, 'YOUR BACKYARD', 'green'), L(23, 29, 'SALT + SHELLS', 'white'), L(29, 36, 'WASH IT CLEAN', 'blue'),
    L(42, 51, 'FINE MESH'), L(56, 59, '1700°C', 'orange'), L(59, 63, 'HOTTER THAN LAVA', 'red'), L(67, 69, 'SODA ASH', 'white'),
    L(70, 79, '-700°C', 'green'), L(81, 86, 'LIME'), L(90, 94, 'RAIN-PROOF', 'blue'), L(98, 100, 'CLAY POT', 'orange'),
    L(105, 107, 'FURNACE', 'orange'), L(107, 114, '+12 HOURS'), L(115, 120, 'LIQUID GLASS', 'orange'), L(123, 132, 'BLOWPIPE'),
    L(136, 142, 'STEEL TABLE', 'white'), L(144, 149, 'ONE PUFF'), L(153, 154, 'SPIN', 'blue'), L(154, 155, 'BLOW', 'white'),
    L(155, 156, 'REHEAT', 'orange'), L(156, 165, 'AGAIN & AGAIN'), L(169, 175, 'TOO FAST', 'red'), L(180, 186, 'ANNEALING OVEN', 'orange'),
    L(186, 188, 'ALL NIGHT', 'blue'),
  ];
  const stamps = [{ t0: w(204) - 0.05, t1: DUR, text: 'REAL GLASS', color: 'green', y: 0.24 }];
  const glassCenter = t => { pipe.updateMatrixWorld(); const p = gl.localToWorld(V(0, gl.userData.h * 0.45, 0)); return [p.x, p.y, p.z]; };
  const arrows = [{ t0: w(149) - 0.05, t1: w(153), at: glassCenter, ang: Math.PI / 4, gap: 28 }];
  const lens = [{ t0: w(23) - 0.1, t1: w(29) - 0.1, x: 0.5, y: 0.36, r: 0.24, pos: at(Wt, 0.05, 0.5, 0.12), look: at(Wt, 0, 0.17, 0), fov: 24 }];
  const flashes = [{ t: w(155), dur: 0.3, a: 0.55, color: '255,140,40' }, { t: crackAt, dur: 0.2, a: 0.6 }, { t: w(197), dur: 0.2, a: 0.35 }];

  // ---------------------------------------------------------------- sound cues (read by tools/mix.py)
  const sfx = [];
  for (const k of cam.keys) if (!k.cut && k.t > 0.2 && (k.d ?? 0.9) >= 0.5) sfx.push({ t: k.t, s: 'whoosh', g: 0.35 });
  for (const k of cam.keys) if (k.cut && k.t > 0.2) sfx.push({ t: k.t, s: 'swish', g: 0.3 });
  for (const l of labels) sfx.push({ t: l.t0, s: 'pop', g: 0.4 });
  sfx.push({ t: 0, s: 'chime', g: 0.4 }, { t: w(197), s: 'chime', g: 0.4 }, { t: w(204), s: 'stamp', g: 0.7 });
  sfx.push({ t: w(18) - 0.2, s: 'pour', d: w(22) - w(18) + 0.5, g: 0.45 }, { t: w(38), s: 'pour', d: w(50) - w(38), g: 0.3 });
  sfx.push({ t: w(65), s: 'pour', d: 0.9, g: 0.35 }, { t: w(80), s: 'pour', d: 0.9, g: 0.35 }, { t: w(94), s: 'pour', d: 1.2, g: 0.4 });
  sfx.push({ t: w(28), s: 'splash', g: 0.5 }, { t: w(29), s: 'water', d: w(35) - w(29), g: 0.35 }, { t: w(90), s: 'rain', d: 1.6, g: 0.3 });
  sfx.push({ t: w(104), s: 'fire', d: w(132) - w(104), g: 0.32 }, { t: w(107), s: 'tick', d: w(110) - w(107), g: 0.5 }, { t: w(183), s: 'tick', d: w(188) - w(183), g: 0.45 });
  sfx.push({ t: w(105), s: 'thud', g: 0.5 }, { t: w(121), s: 'sizzle', d: 1.0, g: 0.4 }, { t: w(143), s: 'blow', g: 0.5 }, { t: w(154), s: 'blow', g: 0.4 });
  sfx.push({ t: w(155), s: 'fire', d: 0.9, g: 0.5 }, { t: crackAt, s: 'shatter', g: 0.75 }, { t: rewind, s: 'rewind', g: 0.45 }, { t: w(192), s: 'tink', g: 0.7 });
  sfx.push({ t: dropT + 0.3, s: 'thud', g: 0.25 }, { t: w(56), s: 'riser', g: 0.35 });

  return {
    duration: DUR, handle: '@backyardlab', captionY: 0.6, cam, labels, stamps, arrows, lens, flashes, sfx,
    music: { bpm: 100, duck: 0.45, cutAt: [[crackAt - 0.05, rewind + 0.3]] },
    update: t => { for (const u of upd) u(t); },
  };
}

function canvasTexMix() {   // sand + white ash + grey lime speckle
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#e3d2ad'; g.fillRect(0, 0, 256, 256); const R = rng(17);
  for (let i = 0; i < 5000; i++) { g.fillStyle = ['#ffffff', '#cfc9bd', '#c9a86a', '#f3ead6'][i % 4]; g.globalAlpha = 0.5; g.beginPath(); g.arc(R() * 256, R() * 256, 0.5 + R(), 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
