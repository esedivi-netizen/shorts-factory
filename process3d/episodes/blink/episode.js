// "What would happen if you stopped blinking?" - photoreal 3D explainer in the Zack D-style format (zackd/ZACKD_PROMPT.md).
// Mixamo character (Remy) in a sunny park, eye close-ups with glowing overlays, an x-ray brain cutaway, a blurry POV,
// and a stopwatch payoff. Every beat is anchored to a word of words.json (w(i) = start of word i).
import {
  THREE, V, clamp, seg, smooth, smoother, outBack, outCubic, lerp, pulse, rng, std, mesh, group, backyard, house, rbox, pbr, model, A, canvasTex, steam,
} from '../../engine/lib.js';
import { loadPerson, shotCam, chunks, glow } from '../../engine/zd.js';

const BRAND = 'FACTFRAME';

export async function build({ scene, camera, words }) {
  const w = i => words[i].s, we = i => words[i].e;
  const END = we(words.length - 1) + 0.3;

  // ---------------- set: sunny park, clean cyan sky (refs: #3fa3d6 -> #bfe3f3), hedges, houses, a branded sign
  const yard = backyard(scene, { seed: 3, fenceZ: -9 });
  const sk = yard.sky.material.uniforms; sk.top.value.set('#2f97d4'); sk.mid.value.set('#8fcbeb'); sk.bot.value.set('#cfeaf6');
  scene.fog.color.set('#cfe7f3');
  const path = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 40), pbr('brushed_concrete', { repeat: [1.5, 27], color: '#e6e3dc', fallback: std('#d9d6cf', 0.9) }));
  path.rotation.x = -Math.PI / 2; path.position.set(0, 0.004, 4); path.receiveShadow = true; scene.add(path);
  for (const x of [-1.15, 1.15]) mesh(rbox(0.12, 0.1, 40, 0.02), std('#cfcac0', 0.85), [x, 0.05, 4], [0, 0, 0], scene);   // kerbs
  const R = rng(7);
  for (let i = 0; i < 7; i++) yard.tree((i % 2 ? 1 : -1) * (4 + R() * 3), 7 + i * 3.2, 1.1 + R() * 0.4);
  if (A.models.shrub_04) for (let i = 0; i < 6; i++) model('shrub_04', scene, { pos: [(i % 2 ? 1 : -1) * (1.8 + R() * 0.6), 0, -3 + i * 2.2], width: 1.3, rotY: R() * 6 });
  if (A.models.potted_plant_02) model('potted_plant_02', scene, { pos: [-1.5, 0, 1.2], height: 0.9 });
  house(scene, [-6, 0, 24], 10, 6, 7, '#e9e4d8', '#55606e', R); house(scene, [8, 0, 26], 9, 5.5, 7, '#dfe3e8', '#6a5547', R);
  // park sign, readable from his point of view (faces -z, toward him)
  const sign = group(scene, [0.12, 0, 3.4]); sign.rotation.y = Math.PI + 0.06;
  const wood = pbr('fine_grained_wood', { repeat: [1, 1], color: '#a87b4f', fallback: std('#8a5f3a', 0.8) });
  for (const x of [-0.55, 0.55]) mesh(rbox(0.08, 1.5, 0.08), wood, [x, 0.75, 0], [0, 0, 0], sign);
  const signTex = canvasTex(1024, 420, (g, W, H) => {
    g.fillStyle = '#2f5d3a'; g.fillRect(0, 0, W, H); g.strokeStyle = '#e9dcb8'; g.lineWidth = 16; g.strokeRect(24, 24, W - 48, H - 48);
    g.fillStyle = '#f4ead0'; g.textAlign = 'center'; g.font = '900 150px Nunito'; const tw = g.measureText(BRAND).width; if (tw > W - 110) g.font = `900 ${Math.floor(150 * (W - 110) / tw)}px Nunito`; g.fillText(BRAND, W / 2, 215);
    g.font = '900 96px Nunito'; g.fillText('PARK', W / 2, 340);
  });
  mesh(rbox(1.3, 0.55, 0.05), [wood, wood, wood, wood, std('#ffffff', 0.7, 0, { map: signTex }), wood], [0, 1.25, 0], [0, 0, 0], sign);

  // ---------------- Remy + Mixamo clips (from the Xbot file: idle, headShake, agree, sad_pose, walk)
  const remy = await loadPerson('/ph/people/Remy.fbx', { height: 1.78, clipsFrom: 'Xbot' });
  scene.add(remy.root);
  const T = { burn0: w(30), burn1: w(35), sad0: w(95) - 0.4 };
  const weights = t => {
    const shake = pulse(t, T.burn0, T.burn1 + 0.2, 0.25) * 0.85, sad = smooth(seg(t, T.sad0, T.sad0 + 0.7)) * 0.5;
    return { idle: Math.max(0, 1 - shake - sad), headShake: shake, sad_pose: sad };
  };
  const extra = (t, B) => {   // squint-tremble while it burns, a tired head drop at the end
    const j = pulse(t, T.burn0, T.burn1, 0.15) * 0.04;
    if (j) B.head.rotation.x += Math.sin(t * 43) * j; B.head.rotation.z += Math.sin(t * 37 + 1) * j * 0.6;
  };
  const pose = t => remy.pose(t, weights, extra);
  pose(0);

  // head frame: a group that follows the head (x = his left, y = up, z = facing); eye effects live in it
  const HF = new THREE.Group(); scene.add(HF);
  const m4 = new THREE.Matrix4();
  const syncHF = P => { HF.quaternion.copy(P.headQ); HF.position.copy(P.head); HF.updateMatrixWorld(true); };
  const P0 = pose(0); syncHF(P0);
  const inv = new THREE.Matrix4().copy(HF.matrixWorld).invert();
  const EL = P0.eyeL.clone().applyMatrix4(inv), ER = P0.eyeR.clone().applyMatrix4(inv), TOP = P0.top.clone().applyMatrix4(inv);
  const eyes = [EL, ER], ER_ = 0.0165;   // eyeball radius (m), measured from the Eyes mesh (centre = eye bone)

  // tear-film shells: glowing cyan caps over each cornea
  const shellMat = new THREE.MeshPhysicalMaterial({ color: '#7fe9ff', emissive: '#28c8ff', emissiveIntensity: 0.9, transparent: true, opacity: 0, roughness: 0.05, depthWrite: false });
  const shells = eyes.map(e => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(ER_ * 1.03, 40, 20, 0, Math.PI * 2, 0, 0.62), shellMat);
    m.rotation.x = Math.PI / 2; m.position.copy(e); m.renderOrder = 5; HF.add(m); return m;
  });
  const front = (e, d = ER_ * 1.1) => e.clone().add(V(0, 0, d));

  // evaporation: cyan specks lifting off the eyes
  const evap = eyes.map((e, i) => steam(HF, [e.x, e.y + 0.004, e.z + ER_ + 0.003], w(27), w(30) + 0.2, { n: 18, seed: 3 + i, rise: 0.03, size: 0.012, color: '#e6fbff', spread: 0.012, life: 0.9 }));
  // burn glow
  const burn = eyes.map(e => { const s = glow('#ff4a1a', 0.08, HF); s.position.copy(front(e, ER_ + 0.003)); return s; });
  // straining lids: yellow glowing arcs above and below each eye
  const lidMat = new THREE.MeshBasicMaterial({ color: '#ffd23a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const lids = [];
  for (const e of eyes) for (const s of [1, -1]) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.0024, 8, 32, Math.PI * 0.8), lidMat);
    m.position.copy(front(e, ER_ + 0.002)); m.rotation.z = s > 0 ? Math.PI * 0.1 : Math.PI * 1.1; m.scale.y = 0.6; HF.add(m); lids.push(m);
  }
  // tears
  const water = new THREE.MeshPhysicalMaterial({ color: '#e8fbff', transmission: 0.9, roughness: 0.02, thickness: 0.01, ior: 1.33, transparent: true });
  const tears = []; const tr = rng(5);
  for (const e of eyes) for (let i = 0; i < 7; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 16, 12), water); d.scale.y = 1.35; HF.add(d);
    d.userData = { e, t0: w(54) + i * 0.32 + tr() * 0.15, x: (tr() - 0.5) * 0.008 }; tears.push(d);
  }
  // x-ray brain + nerve pulses to the eyes
  const brain = brainModel(); brain.scale.setScalar(0.125);
  brain.position.set(0, (EL.y + ER.y) / 2 + 0.02, (EL.z + ER.z) / 2 - 0.075); HF.add(brain);
  const brainMat = brain.userData.cortex;
  const nerveMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, depthTest: false,
    uniforms: { p: { value: 0 }, a: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform float p,a; varying vec2 vUv; void main(){ float d = abs(fract(vUv.x - p) - 0.5); float k = 0.35 + 1.6*smoothstep(0.12,0.0,abs(vUv.x - fract(p))); gl_FragColor = vec4(vec3(1.0,0.85,0.25)*k, a*min(1.,k)); }' });
  const nerves = eyes.map(e => {
    const c = new THREE.CatmullRomCurve3([brain.position.clone().add(V(0, -0.01, 0.05)), e.clone().lerp(brain.position, 0.5).add(V(0, -0.01, 0.02)), e.clone().add(V(0, 0, -0.004))]);
    const m = new THREE.Mesh(new THREE.TubeGeometry(c, 40, 0.0022, 8), nerveMat); m.renderOrder = 9; HF.add(m); return m;
  });
  // light rays focusing into the pupil (and scattering on a dry eye)
  const rayMat = new THREE.MeshBasicMaterial({ color: '#fff0a0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const rays = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.0009, 0.0009, 1, 6), rayMat); HF.add(m); return m; });
  const between = (m, a, b) => { m.position.copy(a).add(b).multiplyScalar(0.5); m.scale.set(1, a.distanceTo(b), 1); m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); };
  // blink wipe: a bright band sweeping top -> bottom across each cornea (shader on a second shell)
  const wipeMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { band: { value: 2 }, a: { value: 0 } },
    vertexShader: 'varying float vy; void main(){ vy = position.z; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform float band,a; varying float vy; void main(){ float k = exp(-pow((vy/' + (ER_ * 1.05).toFixed(4) + ' - band)/0.18, 2.)); gl_FragColor = vec4(vec3(0.75,1.,1.)*k*a, k*a); }' });
  const wipes = eyes.map(e => { const m = new THREE.Mesh(new THREE.SphereGeometry(ER_ * 1.05, 40, 20, 0, Math.PI * 2, 0, 0.62), wipeMat); m.rotation.x = Math.PI / 2; m.position.copy(e); m.renderOrder = 6; HF.add(m); return m; });
  const sweep = glow('#e8ffff', 0.03, HF);
  // dust
  const dustMat = new THREE.MeshStandardMaterial({ color: '#9a8a74', roughness: 1 });
  const dust = []; const dr = rng(21);
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.0016 + dr() * 0.0014, 0), dustMat); HF.add(m);
    const ang = dr() * Math.PI * 2, rr = 0.004 + dr() * 0.008;
    m.userData = { th: w(84) + i * 0.16 + dr() * 0.1, from: EL.clone().add(V(Math.cos(ang) * 0.05, Math.sin(ang) * 0.05, 0.2)), hit: front(EL, ER_ * 1.12).add(V(Math.cos(ang) * rr, Math.sin(ang) * rr, 0)), out: V(Math.cos(ang), Math.sin(ang), 0.8).normalize() };
    dust.push(m);
  }
  const hitGlow = glow('#bff8ff', 0.04, HF); hitGlow.position.copy(front(EL, 0.012));

  // stopwatch (3D prop with a live canvas face)
  const sw = new THREE.Group(); scene.add(sw);
  const chrome = new THREE.MeshStandardMaterial({ color: '#d8dde2', metalness: 1, roughness: 0.18 });
  const faceCan = document.createElement('canvas'); faceCan.width = faceCan.height = 512; const faceTex = new THREE.CanvasTexture(faceCan); faceTex.colorSpace = THREE.SRGBColorSpace;
  let lastFace = '';
  const drawFace = (sec, red) => {
    const key = sec.toFixed(1) + red; if (key === lastFace) return; lastFace = key;
    const g = faceCan.getContext('2d'); g.fillStyle = '#fbfbf7'; g.fillRect(0, 0, 512, 512);
    g.translate(256, 256); for (let i = 0; i < 60; i++) { g.save(); g.rotate(i / 60 * Math.PI * 2); g.fillStyle = '#222'; g.fillRect(-2, -236, i % 5 ? 3 : 7, i % 5 ? 18 : 34); g.restore(); }
    g.fillStyle = '#222'; g.font = '900 44px Nunito'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI * 2; g.fillText(String(i * 5), Math.sin(a) * 175, -Math.cos(a) * 175); }
    const s = Math.floor(sec); g.font = '900 70px Nunito'; g.fillStyle = red ? '#e3262b' : '#1d1d1d';
    g.fillText(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, 0, 95);
    g.save(); g.rotate(sec / 60 * Math.PI * 2); g.fillStyle = '#e3262b'; g.fillRect(-4, -215, 8, 250); g.restore();
    g.beginPath(); g.arc(0, 0, 14, 0, 7); g.fillStyle = '#222'; g.fill(); g.setTransform(1, 0, 0, 1, 0, 0); faceTex.needsUpdate = true;
  };
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.058, 64), new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.5, color: '#dcdcd6' })); face.position.z = 0.009; sw.add(face);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.018, 64), chrome); body.rotation.x = Math.PI / 2; sw.add(body);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.006, 16, 64), chrome); rim.position.z = 0.01; sw.add(rim);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.059, 64), new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.05, roughness: 0, clearcoat: 1, color: '#ffffff' })); glass.position.z = 0.012; sw.add(glass);
  mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.02, 24), chrome, [0, 0.074, 0], [0, 0, 0], sw);
  mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.008, 24), chrome, [0, 0.087, 0], [0, 0, 0], sw);
  sw.traverse(o => { if (o.isMesh) o.castShadow = true; });
  const SW = [{ t0: w(14) - 0.05, t1: w(18), s0: 0, s1: 10, run: [w(14), w(18) - 0.1] }, { t0: w(95), t1: END + 1, s0: 57, s1: 60, run: [w(95) + 0.2, w(102)] }];

  // ---------------- camera: one moving shot per phrase (offsets in his frame: x = his left, y = up, z = toward camera)
  const shots = [
    { t: 0, a: 'head', p0: [0.06, 0.03, 0.62], p1: [0.02, 0.02, 0.44], l: [0, 0.02, 0], fov: 30 },
    { t: w(4), a: 'eyeL', p0: [0.025, 0.004, 0.13], p1: [0.012, 0.002, 0.09], fov: 28 },
    { t: w(7), cut: true, a: 'root', p0: [-1.25, 0.95, 2.4], p1: [-0.9, 1.0, 2.0], l: [0, 1.45, 0], fov: 34 },
    { t: w(13), a: 'head', p0: [0.5, -0.02, 0.78], p1: [0.4, -0.01, 0.64], l: [0.1, -0.01, 0.05], fov: 30 },
    { t: w(18), a: 'eyeL', p0: [0.07, 0.02, 0.11], p1: [0.05, 0.012, 0.08], l: [0, 0, 0.004], fov: 30 },
    { t: w(26), a: 'eye', p0: [0, 0.0, 0.24], p1: [0, 0.004, 0.29], l: [0, 0.004, 0], fov: 34 },
    { t: w(30), a: 'head', p0: [0, 0.0, 0.46], p1: [0, -0.01, 0.36], l: [0, 0.02, 0], fov: 32, shake: 0.004 },
    { t: w(35), a: 'head', p0: [0.2, 0.06, 0.82], p1: [0.14, 0.06, 0.68], l: [0, 0.07, 0.0], fov: 30 },
    { t: w(42), a: 'eye', p0: [0, 0, 0.23], p1: [0, 0, 0.17], fov: 30 },
    { t: w(48), a: 'eyeL', p0: [0.03, -0.004, 0.095], p1: [0.018, -0.006, 0.075], fov: 28 },
    { t: w(53), a: 'eyeL', p0: [0.13, -0.045, 0.15], p1: [0.1, -0.05, 0.12], l: [0, -0.03, 0.01], fov: 32 },
    { t: w(57), cut: true, a: 'eye', p0: [0, -0.005, 0.035], p1: [0, -0.005, 0.08], l: [0.12, -0.45, 3.4], fov: 52 },
    { t: w(64), cut: true, a: 'eyeL', p0: [0.12, 0.03, 0.15], p1: [0.095, 0.025, 0.12], l: [0, 0, 0.03], fov: 32 },
    { t: w(72), a: 'eyeL', p0: [0.006, 0.006, 0.09], p1: [0.003, 0.003, 0.07], fov: 28 },
    { t: w(79), a: 'eyeL', p0: [0.09, 0.04, 0.17], p1: [0.07, 0.03, 0.14], l: [0, 0, 0.03], fov: 32 },
    { t: w(88), fly: 0.6, a: 'root', p0: [1.25, 0.9, 2.1], p1: [0.85, 0.95, 1.75], l: [0, 1.4, 0], fov: 34 },
    { t: w(95), a: 'head', p0: [-0.06, -0.02, 0.78], p1: [-0.05, -0.03, 0.64], l: [-0.04, -0.07, 0.05], fov: 30 },
  ];
  const cam = shotCam(shots, t => pose(t), END);

  // ---------------- per-frame update
  let xray = null;
  const setXray = on => {
    if (xray === on) return; xray = on;
    remy.fbx.traverse(o => { if (!o.isMesh) return; for (const m of [].concat(o.material)) { m.transparent = on; m.opacity = on ? 0.38 : 1; m.depthWrite = !on; m.needsUpdate = true; } });
  };
  const update = t => {
    const P = pose(t); syncHF(P);
    // tear film: visible from "thin layer" to "evaporate"; then red phase; then the blink refresh and dust shield
    const film = Math.max(pulse(t, w(19), w(30), 0.3) * (1 - 0.7 * seg(t, w(27), w(30))), pulse(t, w(74), w(88), 0.2) * (0.3 + 0.35 * smooth(seg(t, w(79), w(81)))));
    const red = pulse(t, w(48), w(57), 0.25);
    shellMat.opacity = Math.max(film * 0.55, red * 0.45);
    shellMat.color.set('#7fe9ff').lerp(new THREE.Color('#ff3a3a'), red); shellMat.emissive.set('#28c8ff').lerp(new THREE.Color('#ff1d1d'), red);
    shellMat.emissiveIntensity = (t > w(72) ? 0.35 + 0.9 * Math.max(0, Math.sin((t - w(74)) / 1.1 * Math.PI * 2)) : 0.9 + 0.6 * Math.sin(t * 6)) * Math.max(film, red);
    shells.forEach(s => s.visible = shellMat.opacity > 0.01);
    // evaporation specks
    evap.forEach(e => e.update(t));
    const bn = pulse(t, w(30), w(35) + 0.2, 0.2) * (0.75 + 0.25 * Math.sin(t * 20));
    burn.forEach(s => { s.visible = bn > 0; s.material.opacity = bn; s.scale.setScalar(0.065 + 0.015 * Math.sin(t * 13)); });
    const ld = pulse(t, w(45), w(48), 0.15);
    lidMat.opacity = ld * (0.65 + 0.35 * Math.sin(t * 18)); lids.forEach(l => l.visible = ld > 0);
    for (const d of tears) {
      const u = d.userData, a = t - u.t0, on = a > 0 && t < w(57); d.visible = on; if (!on) continue;
      const k = a % 2.2, slide = clamp(k / 0.7), fall = Math.max(0, k - 0.7);
      d.position.copy(u.e).add(V(u.x, -ER_ * 0.85 - 0.05 * smooth(slide) - 2.5 * fall * fall, ER_ + 0.004 + 0.01 * slide));
    }
    // x-ray brain
    const xr = pulse(t, w(35), w(42), 0.12); setXray(xr > 0.01); brain.visible = xr > 0.01; nerves.forEach(n => n.visible = xr > 0.01);
    brainMat.emissiveIntensity = 0.03 + 0.25 * pulse(t, w(38), w(41) + 0.2, 0.1);
    nerveMat.uniforms.a.value = pulse(t, w(37), w(42), 0.1); nerveMat.uniforms.p.value = (t - w(37)) * 1.4;
    // light rays: crisp into the pupil, then scattering
    const rv = pulse(t, w(64), w(72), 0.2), sc = smooth(seg(t, w(66), w(67) + 0.3));
    rayMat.opacity = rv * 0.9; rays.forEach((r, i) => {
      r.visible = rv > 0; const ang = i / 4 * Math.PI * 2 + 0.4;
      const a = EL.clone().add(V(Math.cos(ang) * 0.03, Math.sin(ang) * 0.03, 0.35));
      const b = front(EL, ER_ * 0.95).add(V(Math.cos(ang * 3 + t * 2) * 0.007 * sc, Math.sin(ang * 2 + t * 3) * 0.007 * sc, 0));
      between(r, a, b);
    });
    // blink sweep: a glowing band wiping top -> bottom across the eye, three passes
    const sv = pulse(t, w(74), w(79), 0.15), ph = ((t - w(74)) / 1.1) % 1;
    sweep.visible = false; wipes.forEach(m => m.visible = sv > 0); wipeMat.uniforms.a.value = sv * 1.4; wipeMat.uniforms.band.value = 1.1 - 2.2 * smooth(ph); sweep.material.opacity = sv * (1 - ph * 0.3); sweep.scale.set(0.05, 0.012, 1);
    sweep.position.copy(front(EL, ER_ * 1.05)).add(V(0, 0.016 - 0.032 * smooth(ph), 0));
    // dust bounced by the tear film
    let hit = 0;
    for (const d of dust) {
      const u = d.userData, a = t - u.th, on = t > u.th - 0.9 && t < w(88); d.visible = on; if (!on) continue;
      if (a < 0) d.position.copy(u.hit).lerp(u.from, -a / 0.9);
      else { d.position.copy(u.hit).addScaledVector(u.out, a * 0.12).add(V(0, -0.2 * a * a, 0)); hit = Math.max(hit, 1 - a / 0.25); }
      d.rotation.set(t * 3 + u.th, t * 2, 0);
    }
    hitGlow.visible = hit > 0; hitGlow.material.opacity = hit * 0.8;
    // stopwatch
    const s = SW.find(s => t >= s.t0 && t < s.t1); sw.visible = !!s;
    if (s) {
      const k = outBack(clamp((t - s.t0) / 0.3)), sec = lerp(s.s0, s.s1, clamp((t - s.run[0]) / (s.run[1] - s.run[0])));
      drawFace(sec, sec >= 59.99);
      sw.position.copy(P.head).add(t > w(90) ? V(-0.085, -0.095, 0.32) : V(0.2, -0.12, 0.2));   // body frame: stays put when the head droops
      sw.scale.setScalar(Math.max(0.001, k)); const c = cam.at(t).pos; sw.lookAt(c); sw.rotateZ(Math.sin(t * 2) * 0.05);
      pose(t);
    }
  };

  // ---------------- captions, sound
  const starts = [0, 3, 6, 7, 10, 13, 14, 17, 18, 21, 23, 26, 28, 30, 32, 35, 37, 40, 42, 45, 48, 50, 53, 55, 57, 59, 61, 64, 65, 68, 70, 72, 74, 76, 79, 81, 83, 85, 88, 91, 93, 95, 97, 99, 101];
  const sfx = [];
  for (const s of shots.slice(1)) sfx.push({ t: s.t - 0.06, s: 'swish', g: 0.18 });
  sfx.push({ t: w(14), s: 'tick', d: w(18) - w(14), g: 0.5 }, { t: w(27), s: 'sizzle', d: 1.6, g: 0.25 }, { t: w(37), s: 'riser', g: 0.25 },
    { t: w(54), s: 'water', d: 2.2, g: 0.2 }, { t: w(84), s: 'tink', g: 0.25 }, { t: w(85), s: 'tink', g: 0.2 }, { t: w(86), s: 'tink', g: 0.2 },
    { t: w(96), s: 'tick', d: w(102) - w(96), g: 0.5 }, { t: w(102) + 0.25, s: 'stamp', g: 0.55 });

  return {
    duration: END, cam, update, chunks: chunks(words, starts), cleanSky: true, noWatermark: true, handle: '',
    grade: { grain: 0.008, vig: 0.12 },
    aperture: t => 1 + 60 * smooth(seg(t, w(61), w(63) + 0.4)) * (t < w(64) ? 1 : 0),
    maxblur: t => (t >= w(57) && t < w(64) ? 0.006 + 0.05 * smooth(seg(t, w(61), w(63) + 0.4)) : 0.006),
    focus: (t, d) => (t >= w(57) && t < w(64) ? lerp(3.4, 0.15, smooth(seg(t, w(61), w(63) + 0.3))) : d),   // vision going blurry: focus collapses
    sfx, music: { level: 0 },
  };
}

// ---- anatomical brain (matches the owner's reference picture): two pink folded hemispheres meeting at a thin midline
// fissure, wide yellow-green temporal lobes bulging low on each side, a blue brainstem with a rounded pons, and a wide
// striped purple cerebellum underneath at the back. Unit model ~1 wide (x), facing +z.
export function brainModel() {
  const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
  const vnoise = (x, y, z) => {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
    const f = k => k * k * (3 - 2 * k), u = f(xf), v = f(yf), w = f(zf); let r = 0;
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++)
      r += hash(xi + a, yi + b, zi + c) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w);
    return r;
  };
  const folds = (x, y, z, fr) => {   // rounded gyri with sharp sulci; domain warp makes them worm-like
    const k = 6, q = 0.16, wx = x + q * vnoise(x * k + 7, y * k, z * k), wy = y + q * vnoise(x * k, y * k + 3, z * k), wz = z + q * vnoise(x * k, y * k, z * k + 5);
    const a = Math.pow(Math.abs(vnoise(wx * fr, wy * fr, wz * fr) * 2 - 1), 0.55), b = Math.pow(Math.abs(vnoise(wx * fr * 2.1 + 9, wy * fr * 2.1, wz * fr * 2.1) * 2 - 1), 0.55);
    return 0.75 * a + 0.25 * b;
  };
  // a folded blob: unit sphere -> shape(x,y,z) -> displaced along the normal by the folds, coloured by depth
  const blob = (shape, base, deep, { fr = 15, depth = 0.05, detail = 110, seed = 0 } = {}) => {
    const geo = new THREE.IcosahedronGeometry(1, detail), p = geo.attributes.position, col = new Float32Array(p.count * 3);
    const B = new THREE.Color(base), D = new THREE.Color(deep), v = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.set(p.getX(i), p.getY(i), p.getZ(i)); n.copy(v); shape(v);
      const f = folds(v.x + seed, v.y, v.z, fr); v.addScaledVector(n, depth * (f - 0.6));
      p.setXYZ(i, v.x, v.y, v.z); const c = B.clone().lerp(D, clamp((0.5 - f) * 2.2)); col.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals(); return geo;
  };
  const g = new THREE.Group();
  const cortex = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4, sheen: 0.3, emissive: '#ff5f8a', emissiveIntensity: 0 });
  for (const side of [-1, 1]) {
    // hemisphere: dome on top, medial wall nearly touching the other side (thin fissure), flattened underside
    g.add(new THREE.Mesh(blob(v => {
      const u = v.x * side; v.x = side * (0.008 + 0.2 * (u + 1)); v.y *= 0.42; v.z *= 0.5;
      if (v.y < -0.08) v.y = -0.08 + (v.y + 0.08) * 0.5; v.y += 0.06;
    }, '#d98d97', '#8e4552', { seed: side * 3 }), cortex));
    // temporal lobe: wide, low, bulging outward
    g.add(new THREE.Mesh(blob(v => { v.x = side * 0.31 + v.x * 0.15; v.y = -0.15 + v.y * 0.14; v.z = 0.04 + v.z * 0.28; },
      '#cfdc7e', '#7f8a35', { fr: 17, depth: 0.04, detail: 80, seed: side * 7 }), cortex));
  }
  // cerebellum: wide, striped, underneath at the back, visible on both sides of the stem
  const cg = new THREE.SphereGeometry(1, 128, 64), cp = cg.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i), r = 1 + 0.045 * Math.sin(y * 34 + Math.abs(x) * 6) + (Math.abs(x) < 0.08 ? -0.1 : 0);
    cp.setXYZ(i, x * 0.27 * r, y * 0.11 * r, z * 0.17 * r);
  }
  cg.computeVertexNormals();
  const cer = new THREE.Mesh(cg, new THREE.MeshPhysicalMaterial({ color: '#7d3f84', roughness: 0.45, clearcoat: 0.3 })); cer.position.set(0, -0.27, -0.2); g.add(cer);
  // brainstem: blue, midbrain -> rounded pons -> medulla tapering down
  const blue = new THREE.MeshPhysicalMaterial({ color: '#5b7fd0', roughness: 0.38, clearcoat: 0.4 });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.36, 40), blue); stem.position.set(0, -0.38, -0.04); g.add(stem);
  const pons = new THREE.Mesh(new THREE.SphereGeometry(0.1, 48, 24), blue); pons.scale.set(1.3, 1.0, 0.9); pons.position.set(0, -0.23, 0.0); g.add(pons);
  const mid = new THREE.Mesh(new THREE.SphereGeometry(0.07, 32, 16), blue); mid.position.set(0, -0.1, -0.03); g.add(mid);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.userData.cortex = cortex; return g;
}
