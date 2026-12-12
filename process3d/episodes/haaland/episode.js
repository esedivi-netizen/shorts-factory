// "Why Haaland scores so many goals" - photoreal 3D football explainer, Zack D-style format, own brand ESE SPORT FILMS.
// Night stadium under floodlights, the rigged Haaland model (built-in keepy-uppy clip + retargeted Mixamo run +
// procedural kick and meditation pose), grey mannequin defenders, a goal with a bulging net.
import { THREE, V, clamp, seg, smooth, smoother, outBack, outCubic, lerp, pulse, rng, std, mesh, group, rbox, canvasTex, steam } from '../../engine/lib.js';
import { loadPerson, addClip, shotCam, chunks, glow, rotW, ik2, loadMocap, applyMocap, refilter } from '../../engine/zd.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);   // character frame: he faces +z, his left is +x

// ---- ESE SPORT FILMS logo: heavy slanted wordmark + a lens/ball badge with a play wedge (our own mark)
export function drawLogo(g, x, y, s, { fg = '#ffffff', accent = '#29d3ff', shadow = true } = {}) {
  g.save(); g.translate(x, y); g.transform(1, 0, -0.18, 1, 0, 0);   // italic shear
  if (shadow) { g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = s * 0.08; g.shadowOffsetY = s * 0.03; }
  g.fillStyle = fg; g.textBaseline = 'alphabetic'; g.font = `900 ${s}px Montserrat`;
  g.fillText('ESE', 0, 0); const w1 = g.measureText('ESE ').width;
  g.fillText('SPORT', w1, 0); const w2 = w1 + g.measureText('SPORT').width;
  g.font = `900 ${s * 0.93}px Montserrat`; g.fillText('FILMS', s * 0.12, s * 0.98);
  // badge: ring (ball/lens) with a play wedge, sitting after "SPORT"
  const r = s * 0.36, cx = w2 + r * 1.35, cy = -s * 0.36;
  g.shadowBlur = 0; g.lineWidth = s * 0.11; g.strokeStyle = accent; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
  g.fillStyle = accent; g.beginPath(); g.moveTo(cx - r * 0.32, cy - r * 0.48); g.lineTo(cx + r * 0.55, cy); g.lineTo(cx - r * 0.32, cy + r * 0.48); g.closePath(); g.fill();
  // accent underline swoosh under FILMS
  const fw = g.measureText('FILMS').width;
  g.fillRect(s * 0.12 + fw + s * 0.18, s * 0.98 - s * 0.32, w2 - fw - s * 0.2, s * 0.16);
  g.restore();
  return w2 + r * 2.8;
}

function ballTex() {   // our own match ball: white with cyan/navy swirl panels
  return canvasTex(1024, 512, (g, W, H) => {
    g.fillStyle = '#f7f7f4'; g.fillRect(0, 0, W, H); const R = rng(4);
    for (let i = 0; i < 14; i++) {
      const x = R() * W, y = 60 + R() * (H - 120), r = 40 + R() * 50;
      g.fillStyle = i % 3 ? '#14284b' : '#21c4f0'; g.beginPath();
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + R() * 0.3; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8); } g.fill();
      g.strokeStyle = '#d64a2a'; g.lineWidth = 6; g.stroke();
    }
  });
}

export async function build({ scene, camera, renderer, words }) {
  const w = i => words[i].s, we = i => words[i].e;
  const END = we(words.length - 1) + 0.5;
  const R = rng(11);

  // ======================= stadium in bright daylight (Zack D high-key)
  scene.background = new THREE.Color('#64B3D9');
  scene.fog = new THREE.Fog('#9fd0ea', 70, 220);
  const hemi = new THREE.HemisphereLight('#cfe8ff', '#4d7a3a', 1.35); scene.add(hemi);
  const key = new THREE.DirectionalLight('#fff4e2', 3.6); key.position.set(-10, 22, 14); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 80 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight('#9fd4ff', 1.6); rim.position.set(16, 12, 30); scene.add(rim);

  // pitch: mowing stripes + lines, 68 x 105
  const PL = 105, PW = 68;
  const grass = canvasTex(1024, 2048, (g, W, H) => {
    for (let i = 0; i < 20; i++) { g.fillStyle = i % 2 ? '#2f7a2c' : '#3a8d34'; g.fillRect(0, i * H / 20, W, H / 20 + 1); }
    const img = g.getImageData(0, 0, W, H), d = img.data;
    for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 22; d[i] += n; d[i + 1] += n * 1.2; d[i + 2] += n * 0.6; }
    g.putImageData(img, 0, 0);
    const sx = W / PW, sy = H / PL; g.strokeStyle = 'rgba(245,245,240,.92)'; g.lineWidth = 0.12 * sx * 1.6;
    g.strokeRect(1 * sx, 1 * sy, (PW - 2) * sx, (PL - 2) * sy);
    g.beginPath(); g.moveTo(1 * sx, H / 2); g.lineTo(W - 1 * sx, H / 2); g.stroke();
    g.beginPath(); g.arc(W / 2, H / 2, 9.15 * sx, 0, Math.PI * 2); g.stroke();
    for (const e of [0, 1]) {
      const y0 = e ? H - 1 * sy : 1 * sy, dir = e ? -1 : 1;
      g.strokeRect(W / 2 - 20.16 * sx, Math.min(y0, y0 + dir * 16.5 * sy), 40.32 * sx, 16.5 * sy);
      g.strokeRect(W / 2 - 9.16 * sx, Math.min(y0, y0 + dir * 5.5 * sy), 18.32 * sx, 5.5 * sy);
      g.beginPath(); g.arc(W / 2, y0 + dir * 11 * sy, 0.25 * sx, 0, 7); g.fillStyle = '#f4f4ef'; g.fill();
    }
  }, { aniso: 16 });
  const pitch = mesh(new THREE.PlaneGeometry(PW + 12, PL + 12), std('#ffffff', 0.92, 0, { map: grass }), [0, 0, 0], [-Math.PI / 2, 0, 0], scene);
  grass.repeat.set(1, 1); pitch.receiveShadow = true;
  // grass is drawn on the inner PW x PL area: shrink UVs so the lines land on the real pitch, border = plain grass
  { const uv = pitch.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) - 0.5) * (PW + 12) / PW + 0.5, (uv.getY(i) - 0.5) * (PL + 12) / PL + 0.5); grass.wrapS = grass.wrapT = THREE.MirroredRepeatWrapping; }
  // centre-circle logo painted on the grass
  const paint = canvasTex(1024, 512, (g, W, H) => { g.clearRect(0, 0, W, H); drawLogo(g, 60, 250, 150, { fg: 'rgba(255,255,255,.9)', accent: 'rgba(41,211,255,.95)', shadow: false }); });
  const pm = mesh(new THREE.PlaneGeometry(11, 5.5), new THREE.MeshStandardMaterial({ map: paint, transparent: true, roughness: 0.9, depthWrite: false }), [0, 0.01, 0], [-Math.PI / 2, 0, Math.PI], scene);
  pm.renderOrder = 1;

  // LED advertising boards around the pitch: animated ESE SPORT FILMS loop
  const ledCv = document.createElement('canvas'); ledCv.width = 2048; ledCv.height = 128;
  const ledTex = new THREE.CanvasTexture(ledCv); ledTex.colorSpace = THREE.SRGBColorSpace; ledTex.wrapS = THREE.RepeatWrapping;
  const drawLED = t => {
    const g = ledCv.getContext('2d'), Wc = ledCv.width, Hc = ledCv.height;
    const gr = g.createLinearGradient(0, 0, Wc, 0); gr.addColorStop(0, '#062a55'); gr.addColorStop(0.5, '#0a4f8f'); gr.addColorStop(1, '#062a55');
    g.fillStyle = gr; g.fillRect(0, 0, Wc, Hc);
    for (let i = 0; i < 2; i++) drawLogo(g, 120 + i * 1024, 62, 50, { accent: '#ffd23a', shadow: false });
    g.fillStyle = 'rgba(255,255,255,.08)'; for (let x = 0; x < Wc; x += 4) g.fillRect(x, 0, 1, Hc);   // LED pixel grid
    ledTex.offset.x = -t * 0.05; ledTex.needsUpdate = true;
  };
  drawLED(0);
  const ledMat = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffffff', emissiveMap: ledTex, emissiveIntensity: 1.6, roughness: 0.5 });
  const board = (x, z, len, rotY) => { const m = mesh(new THREE.BoxGeometry(len, 0.9, 0.12), [std('#111'), std('#111'), std('#111'), std('#111'), ledMat, std('#111')], [x, 0.45, z], [0, rotY, 0], scene); ledTex.repeat.x = 1; return m; };
  const sideZ = [-45, -27, -9, 9, 27, 45];
  for (const z of sideZ) { board(-PW / 2 - 4, z, 18, Math.PI / 2); board(PW / 2 + 4, z, 18, -Math.PI / 2); }
  for (const x of [-24, -8, 8, 24]) { board(x, PL / 2 + 4, 16, Math.PI); board(x, -PL / 2 - 4, 16, 0); }

  // stands: tiers + instanced crowd (mostly sky blue)
  const crowdGeo = (() => {   // low-poly fan: torso, head, shoulders (instanced; colour = shirt)
    const torso = new THREE.CapsuleGeometry(0.15, 0.26, 3, 8); torso.translate(0, -0.05, 0);
    const head = new THREE.SphereGeometry(0.1, 8, 6); head.translate(0, 0.32, 0.02);
    const sh = new THREE.CapsuleGeometry(0.06, 0.3, 2, 6); sh.rotateZ(Math.PI / 2); sh.translate(0, 0.12, 0);
    return mergeGeometries([torso, head, sh]);
  })();
  const crowdMat = new THREE.MeshStandardMaterial({ roughness: 0.85 });
  const spots = [];
  const stand = (cx, cz, len, rotY) => {
    const g = group(scene, [cx, 0, cz]); g.rotation.y = rotY;
    for (let r = 0; r < 26; r++) {
      const y = 1.2 + r * 0.62, d = r * 0.85 + 2;
      mesh(new THREE.BoxGeometry(len, 0.62, 0.85), std(r % 7 === 6 ? '#1f2c44' : '#29324a', 0.9), [0, y - 0.31, -d], [0, 0, 0], g);
      for (let i = 0; i < len / 0.55; i++) if (R() < 0.93) spots.push({ g, p: V(-len / 2 + i * 0.55 + R() * 0.15, y + 0.3, -d) });
    }
    mesh(new THREE.BoxGeometry(len + 2, 1.2, 26 * 0.85 + 4), std('#0e1626', 0.9), [0, 1.2 + 26 * 0.62 + 4, -13], [0.18, 0, 0], g);   // roof
    return g;
  };
  stand(0, -PL / 2 - 12, PW + 20, 0); stand(0, PL / 2 + 12, PW + 20, Math.PI); stand(-PW / 2 - 7, 0, PL + 20, Math.PI / 2); stand(PW / 2 + 7, 0, PL + 20, -Math.PI / 2);
  const crowd = new THREE.InstancedMesh(crowdGeo, crowdMat, spots.length);
  const pal = ['#6cc6f0', '#6cc6f0', '#8fd3f5', '#ffffff', '#1c2b4a', '#e9e9e9', '#5ab5e6', '#c9473e'];
  const m4 = new THREE.Matrix4(), cq = new THREE.Quaternion(), col = new THREE.Color(), crowdBase = [];
  spots.forEach((s, i) => {
    s.g.updateMatrixWorld(true); const p = s.p.clone().applyMatrix4(s.g.matrixWorld), q = s.g.getWorldQuaternion(new THREE.Quaternion());
    crowdBase.push({ p, q, ph: R() * 6.28, sp: 4 + R() * 5 });
    m4.compose(p, q, V(1, 0.8 + R() * 0.4, 1)); crowd.setMatrixAt(i, m4); crowd.setColorAt(i, col.set(pal[Math.floor(R() * pal.length)]).multiplyScalar(0.55 + R() * 0.45));
  });
  scene.add(crowd);
  // camera flashes in the crowd
  const flashMat = new THREE.SpriteMaterial({ map: glowTexLocal(), color: '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const flashes = []; for (let i = 0; i < 60; i++) { const s = new THREE.Sprite(flashMat.clone()); const b = crowdBase[Math.floor(R() * crowdBase.length)]; s.position.copy(b.p).add(V(0, 0.4, 0)); s.scale.setScalar(1.2); s.userData.ph = R() * 10; scene.add(s); flashes.push(s); }

  // floodlight towers in the corners
  for (const [x, z] of [[-PW / 2 - 18, -PL / 2 - 18], [PW / 2 + 18, -PL / 2 - 18], [-PW / 2 - 18, PL / 2 + 18], [PW / 2 + 18, PL / 2 + 18]]) {
    mesh(new THREE.CylinderGeometry(0.5, 0.9, 42, 10), std('#2a3140', 0.6, 0.6), [x, 21, z], [0, 0, 0], scene);
    const head = group(scene, [x, 43, z]); head.lookAt(0, 0, 0);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const s = glow('#fff6dc', 5, head); s.position.set(-3 + i * 2, -1.5 + j * 1.5, 0.3); }
    mesh(new THREE.BoxGeometry(9, 5, 0.6), std('#222'), [0, 0, -0.3], [0, 0, 0], head);
  }
  // giant screen above the far stand: logo
  const scr = canvasTex(1600, 600, (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#0b3d7a'); gr.addColorStop(1, '#1da9e0'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    drawLogo(g, 230, 300, 190, { accent: '#ffd23a' });
  });
  const bigScreen = mesh(new THREE.BoxGeometry(32, 12, 0.6), [std('#111'), std('#111'), std('#111'), std('#111'), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#fff', emissiveMap: scr, emissiveIntensity: 1.2 }), std('#111')], [0, 30, PL / 2 + 30], [0, Math.PI, 0], scene);

  // goal at +z end (he attacks +z)
  const GZ = PL / 2 - 1, goal = group(scene, [0, 0, GZ]);
  const post_ = std('#f4f4f4', 0.35);
  for (const x of [-3.66, 3.66]) mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.44, 12), post_, [x, 1.22, 0], [0, 0, 0], goal);
  mesh(new THREE.CylinderGeometry(0.06, 0.06, 7.44, 12), post_, [0, 2.44, 0], [0, 0, Math.PI / 2], goal);
  const netTex = canvasTex(256, 256, (g, W, H) => { g.clearRect(0, 0, W, H); g.strokeStyle = '#fff'; g.lineWidth = 6; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, H); g.moveTo(0, i * 32); g.lineTo(W, i * 32); g.stroke(); } }, { repeat: [18, 7] });
  const netMat = new THREE.MeshStandardMaterial({ map: netTex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.9 });
  const netGeo = new THREE.PlaneGeometry(7.3, 2.4, 40, 14), net = mesh(netGeo, netMat, [0, 1.2, 1.8], [0, 0, 0], goal);
  const netBase = netGeo.attributes.position.array.slice();
  for (const x of [-3.66, 3.66]) mesh(new THREE.PlaneGeometry(1.8, 2.4), netMat, [x, 1.2, 0.9], [0, Math.PI / 2, 0], goal);
  mesh(new THREE.PlaneGeometry(7.3, 1.85), netMat, [0, 2.42, 0.9], [Math.PI / 2 + 0.05, 0, 0], goal);

  // ======================= Haaland
  const H = await loadPerson('/ph/people/haaland/haaland.fbx', { height: 1.94, clipsFrom: 'Xbot', tpose: true });
  await addClip(H, '/ph/mixamo/jog.fbx', 'mrun', { hipY: true });   // Mixamo Soccer Pack mocap run (natural arm drive and bounce), played fast for his top speed
  scene.add(H.root);
  const own = Object.keys(H.acts).find(k => k.startsWith('own:'));
  H.fbx.traverse(o => { if (o.isMesh && /shorts/i.test(o.name)) { o.material.normalMap = null; } });   // the shorts normal map is broken on one leg (khaki patch)
  let builtinBall = null; H.fbx.traverse(o => { if (o.isMesh && /ball/i.test(o.name)) builtinBall = o; });

  // our ball (used when he is not juggling)
  const ball = mesh(new THREE.SphereGeometry(0.11, 40, 24), std('#ffffff', 0.45, 0, { map: ballTex() }), [0, 0.11, 0], [0, 0, 0], scene);
  ball.castShadow = true;

  // timeline (word indices, see words.json) -- visual direction v2 (haaland-visual-direction.md)
  const T = {
    juggle1: w(12) + 0.4,               // keepy-uppy until "Well,"
    run0: w(22), run1: we(40) + 0.2,    // launches on "but" ... "out-run him."
    slow0: w(29) - 0.05,                // speed-ramp on "36"
    jump: w(36) - 0.15,                 // aerial duel on "out-jump"
    diet0: w(41), dim0: w(43), burst: w(45), lift: w(49), xray0: w(54), xray1: w(56) + 0.28, diet1: w(57),
    run2: w(57), kick: w(68) + 0.15,
    medi: w(74) - 0.05, sit: w(79), calm: w(81),
  };
  const RUN1_SPEED = 10, RUN1_Z0 = -40, RUN2_Z0 = 22, KICK_Z = 34.5, MEDI = V(6, 0, 43);
  // speed-ramp: 0.5 s at quarter speed for the run only
  const tw = t => (t < T.slow0 || t >= T.run1) ? t : t - 0.75 * Math.min(t - T.slow0, 0.5);
  const runPhase = t => t * 1.9;
  const celeb = t => t >= T.kick + 0.8 && t < T.medi;
  const weights = t => {
    const W = { _speed: { run: 1.9 } };
    if (t < T.juggle1) { W[own] = 1; return W; }
    if (t >= T.run0 && t < T.run1) { W.mrun = 1; W._speed.mrun = 1.75; return W; }
    if (t >= T.run2 && t < T.kick - 0.75) { W.mrun = 1; W._speed.mrun = 1.5; return W; }
    if (celeb(t)) { W.run = 1; return W; }
    W.idle = 1; return W;
  };
  const rootAt = t => {
    if (t < T.run0) return V(0, 0, 0);
    if (t < T.run1) return V(0, 0, RUN1_Z0 + (tw(t) - T.run0) * RUN1_SPEED);
    if (t < T.run2) return V(-6, 0, 10);
    if (t < T.kick) { const k = (t - T.run2) / (T.kick - T.run2); return V(0.3, 0, lerp(RUN2_Z0, KICK_Z, k)); }
    if (t < T.kick + 0.8) return V(0.3, 0, KICK_Z + 0.4 * outCubic(seg(t, T.kick, T.kick + 0.6)));
    if (t < T.medi) { const k = smooth(seg(t, T.kick + 0.8, T.medi - 0.1)); return V(0.3, 0, KICK_Z + 0.4).lerp(MEDI, k); }
    return MEDI.clone();
  };
  const yawAt = t => celeb(t) ? Math.atan2(MEDI.x - 0.3, MEDI.z - KICK_Z - 0.4) : 0;
  const kickPose = (t, B) => {
    const a = t - T.kick;
    if (a < -0.55 || a > 0.8) return;
    const wind = smooth(seg(a, -0.55, -0.12)) * (1 - smooth(seg(a, -0.12, 0.0)));
    const strike = smooth(seg(a, -0.12, 0.05)), back = 1 - smooth(seg(a, 0.4, 0.8));
    const thigh = (0.75 * wind - 1.25 * strike) * back, shin = (1.6 * wind + 0.05 * strike) * back;
    rotW(B.hips, Y, (-0.35 * wind + 0.25 * strike) * back);
    rotW(B.spine1, X, (-0.15 * wind + 0.12 * strike) * back);
    rotW(B.thighR, X, thigh); rotW(B.shinR, X, shin);
    rotW(B.thighL, X, -0.2 * back); rotW(B.shinL, X, 0.35 * back);
    rotW(B.armL, Z, 0.9 * (wind + strike) * back); rotW(B.armR, Z, -0.6 * (wind + strike) * back);
    rotW(B.armL, X, -0.5 * strike * back);
  };
  const jumpPose = (t, B) => {   // header: knees tuck, arms up for balance
    const j = t - T.jump; if (j < 0 || j > 0.8) return; const k = Math.sin(Math.PI * j / 0.8);
    rotW(B.thighL, X, -0.6 * k); rotW(B.shinL, X, 1.0 * k); rotW(B.armL, Z, 1.2 * k); rotW(B.armR, Z, -1.2 * k); rotW(B.head, X, -0.35 * k);
  };
  // sprint: CMU subject 9 run (real runner: knee lift, arm drive), one stride cycle (frames 12-33) looped and sped up for 10 m/s
  const RUNM = await loadMocap('/ph/mocap/run09_01.json'), RC0 = 12 / 30, RCP = 21 / 30, RSPD = 1.65;
  const KICK = await loadMocap('/ph/mocap/kick2.json'), JUMP = await loadMocap('/ph/mocap/runjump.json');
  const KICK_IMPACT = 87 / 30, JUMP_APEX = 38 / 30;
  const kickW = t => pulse(t, T.kick - 1.0, T.kick + 0.9, 0.25), jumpW = t => pulse(t, T.jump - 0.25, T.jump + 1.05, 0.2);
  let kickOrigin = null;
  const sitK = t => smooth(seg(t, T.sit, T.sit + 0.55));
  const mediPose = (t, B) => {   // stand -> cross-legged (IK), hands to the knees, chin up
    const k = sitK(t); if (k <= 0) return; const kk = Math.sqrt(k);
    const o = H.root.position, g = (x, y, z) => V(o.x + x, y, o.z + z);
    const tgt = (b, p) => b.getWorldPosition(V(0, 0, 0)).lerp(p, kk);
    ik2(B.thighL, B.shinL, B.footL, tgt(B.footL, g(-0.16, 0.08, 0.34)), V(1, 0.05, 0.25));
    ik2(B.thighR, B.shinR, B.footR, tgt(B.footR, g(0.16, 0.08, 0.42)), V(-1, 0.05, 0.25));
    rotW(B.spine1, X, -0.06 * k); rotW(B.neck, X, -0.12 * k); rotW(B.head, X, -0.22 * k);
    rotW(B.spine, X, 0.006 * Math.sin(t * 1.6) * k);
    const kL = B.shinL.getWorldPosition(V(0, 0, 0)), kR = B.shinR.getWorldPosition(V(0, 0, 0));
    ik2(B.armL, B.foreL, B.handL, tgt(B.handL, kL.clone().add(V(-0.03, 0.09, 0.02))), V(0.6, -0.2, -0.7));
    ik2(B.armR, B.foreR, B.handR, tgt(B.handR, kR.clone().add(V(0.03, 0.09, 0.02))), V(-0.6, -0.2, -0.7));
  };
  const extra = (t, B) => {
    const rw = pulse(t, T.run0, T.run1, 0.25) * (1 - pulse(t, T.jump - 0.3, T.jump + 1.0, 0.15));
    if (rw > 0) { applyMocap(H, RUNM, RC0 + ((t * RSPD) % RCP), H.root.position.clone().setY(0), rw, true); rotW(B.spine1, X, 0.1 * rw); }
    const kw = kickW(t); if (kw > 0 && kickOrigin) applyMocap(H, KICK, t - T.kick + KICK_IMPACT, kickOrigin, kw);
    const jw = jumpW(t); if (jw > 0) applyMocap(H, JUMP, t - T.jump - 0.4 + JUMP_APEX, H.root.position.clone(), jw);
    mediPose(t, B);
  };
  const pose = t => {
    H.root.position.copy(rootAt(t)); H.root.rotation.y = yawAt(t);
    { const j = t - T.jump; if (j > 0 && j < 0.8) H.root.position.y += 0.45 * Math.sin(Math.PI * j / 0.8); }   // he gets up above the defender H.fullReset = sitK(t) > 0;
    const P = H.pose(tw(t), weights, extra);
    const k = sitK(t);
    if (k > 0) { const hy = H.B.hips.getWorldPosition(V(0, 0, 0)).y; H.root.position.y += k * (0.2 - hy); H.root.updateMatrixWorld(true); H.pose(t, weights, extra); }
    P.root = H.root.position.clone(); P.root.y = 0; P.chest = H.B.spine.getWorldPosition(V(0, 0, 0)); P.footR = H.B.footR.getWorldPosition(V(0, 0, 0));
    return P;
  };
  { // kick origin: the mocap hips at impact land 0.3 m behind the ball spot
    const f = KICK.F[Math.round(KICK_IMPACT * 30)], sc = H.hipH / KICK.hip; kickOrigin = V(0.3, 0, KICK_Z).sub(V(f.root.x * sc, 0, f.root.z * sc));
    pose(T.kick); var KICK_FOOT = H.B.footR.getWorldPosition(V(0, 0, 0)); }
  pose(0);

  const ballAt = (t, P) => {
    if (t >= T.run0 && t < T.run1) { const f = ((tw(t) - T.run0) / 0.62) % 1, z = P.root.z + 0.55 + 1.3 * Math.sin(Math.PI * Math.min(1, f * 1.15)); return [V(0.15, 0.11, z), (tw(t) - T.run0) * RUN1_SPEED / 0.11]; }
    if (t >= T.run2 && t < T.kick) { const k = smooth(seg(t, T.kick - 1.0, T.kick)), z = lerp(rootAt(t).z + 0.85, KICK_FOOT.z + 0.12, k); return [V(lerp(0.25, KICK_FOOT.x, k), 0.11, z), t * 40]; }
    if (t >= T.kick && t < T.medi) {
      const k = clamp((t - T.kick) / 0.75), s = V(KICK_FOOT.x, 0.11, KICK_FOOT.z + 0.12), e = V(-2.6, 2.0, GZ + 0.9);
      const p = s.clone().lerp(e, outCubic(k)); p.y += Math.sin(k * Math.PI) * 0.6;
      if (t > T.kick + 0.75) { const a = t - T.kick - 0.75; p.copy(e).add(V(0.2 * a, -Math.min(1.9, 3 * a * a), 0.3 * Math.min(a, 0.3))); p.y = Math.max(0.11, p.y); }
      return [p, t * 60];
    }
    if (t >= T.medi) return [MEDI.clone().add(V(3.0, 0.11, 4.6)), 0.4];   // foreground ball for the meditation wide
    return [V(1.2, -1, 40.5), 0];
  };

  // grey mannequins: two defenders (passed during the run) + an "average man" for the height comparison
  const xb = A_people('Xbot');
  const defs = []; let ghost = null, ghostMx = null;
  const greyMat = () => new THREE.MeshStandardMaterial({ color: '#8c96a6', roughness: 0.55, metalness: 0.1, emissive: '#ffd23a', emissiveIntensity: 0 });
  if (xb) {
    ghost = SkeletonUtils.clone(xb.scene); const gm = new THREE.MeshStandardMaterial({ color: '#c9d3e2', roughness: 0.4, transparent: true, opacity: 0, depthWrite: false });
    ghost.traverse(o => { if (o.isMesh) o.material = gm; }); ghost.userData.mat = gm;
    const bb = new THREE.Box3().setFromObject(ghost); ghost.scale.setScalar(1.75 / (bb.max.y - bb.min.y)); scene.add(ghost);
    ghostMx = new THREE.AnimationMixer(ghost); ghostMx.clipAction(xb.animations.find(c => c.name === 'idle')).play();
  }

  // real players (Mixamo human, recoloured kits): two red-and-white defenders + a goalkeeper
  // other players: the same footballer model (proper shorts, socks, boots), recoloured; logos blurred away so no real club kit is shown
  const player = async (kitF, hairF, skinF) => { const p = await loadPerson('/ph/people/haaland/haaland.fbx', { height: 1.9, clipsFrom: 'Xbot', tpose: true });
    refilter(p, [[/uniform|shorts|shirt/i, kitF], [/hair/i, hairF], [/face|arm|leg|body/i, skinF]]);
    p.fbx.traverse(o => { if (o.isMesh && /ball/i.test(o.name)) o.visible = false; });
    p.topMat = null; p.fbx.traverse(o => { if (o.isMesh && /uniform|shirt/i.test(o.name)) { const m = Array.isArray(o.material) ? o.material[0] : o.material; m.emissive = new THREE.Color('#ffd23a'); m.emissiveIntensity = 0; p.topMat = m; } });
    scene.add(p.root); return p; };
  const RED = 'blur(5px) hue-rotate(160deg) saturate(2.2) brightness(0.85)', GK = 'blur(5px) hue-rotate(-75deg) saturate(2.4) brightness(1.1)';
  defs.push({ p: await player(RED, 'brightness(0.25)', 'sepia(0.35) brightness(0.72)'), x: -1.3, z0: RUN1_Z0 + 9, sp: 8.0 });
  defs.push({ p: await player(RED, 'brightness(0.4) sepia(0.4)', 'brightness(0.95)'), x: 1.6, z0: RUN1_Z0 + 13, sp: 7.8 });
  // Mixamo Soccer Pack mocap: defender 1 rises with him for the header, defender 2 slide-tackles thin air and is left on the grass
  const passTw = T.run0 + (defs[1].z0 - RUN1_Z0) / (RUN1_SPEED - defs[1].sp);
  const TACKLE_T = Math.min(T.run1 - 1.0, passTw + (passTw > T.slow0 ? 0.375 : 0) - 0.55);
  const HEAD_DUR = await addClip(defs[0].p, '/ph/mixamo/header.fbx', 'header', { hipY: true });
  const TACKLE_DUR = await addClip(defs[1].p, '/ph/mixamo/tackle2.fbx', 'tackle', { hipY: true });
  await addClip(defs[1].p, '/ph/mixamo/fallen.fbx', 'fallen', { hipY: true });
  // keeper: stylised rigged goalkeeper ("Goalkeeper Stylized" by dpducphong, CC BY 4.0, Sketchfab) with a real Mixamo
  // dive ("Goalkeeper Diving Save" by gareths111, CC BY 4.0) retargeted bone-for-bone (same Mixamo skeleton)
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const GL = new GLTFLoader(), gkG = await GL.loadAsync('/ph/sketchfab/gk_stylized.glb'), dvG = await GL.loadAsync('/ph/sketchfab/gk_dive.glb');
  const bname = n => { const m = n.replace(/^mixamorig/, '').match(/^([A-Za-z0-9]+?)_\d+$/); return m ? m[1] : n; };
  const gkB = {}; gkG.scene.traverse(n => { if (n.isBone) gkB[bname(n.name)] = n.name; });
  const diveClip = new THREE.AnimationClip('dive', dvG.animations[0].duration, dvG.animations[0].tracks.flatMap(tr => {
    const i = tr.name.lastIndexOf('.'), b = gkB[bname(tr.name.slice(0, i))]; if (!b || tr.name.slice(i + 1) !== 'quaternion') return [];
    const c = tr.clone(); c.name = b + '.quaternion'; return [c]; }));
  gkG.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  const keeper = { root: new THREE.Group() }; keeper.root.add(gkG.scene); gkG.scene.scale.setScalar(1.18); scene.add(keeper.root);
  const gkMix = new THREE.AnimationMixer(gkG.scene), gkReady = gkMix.clipAction(gkG.animations[0]), gkDive = gkMix.clipAction(diveClip);
  gkReady.play(); gkDive.play();
  const DIVE = T.kick + 0.12;

  // ======================= overlays & props
  const label = (txt, w_ = 1024, h_ = 256, size = 150, color = '#fff') => canvasTex(w_, h_, (g, W, Hh) => { g.clearRect(0, 0, W, Hh); g.font = `900 ${size}px Nunito`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = size * 0.12; g.strokeStyle = 'rgba(10,20,40,.9)'; g.strokeText(txt, W / 2, Hh / 2); g.fillStyle = color; g.fillText(txt, W / 2, Hh / 2); });
  const sprite = (tex, sx, sy, dt = false) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: dt, opacity: 0 })); s.scale.set(sx, sy, 1); s.renderOrder = 10; scene.add(s); return s; };
  // hero ring around the ball (Video 2's glowing outline)
  const ringTex = canvasTex(256, 256, (g, W, Hh) => { g.clearRect(0, 0, W, Hh); g.shadowColor = '#ffd23a'; g.shadowBlur = 24; g.strokeStyle = '#ffe36a'; g.lineWidth = 14; g.beginPath(); g.arc(128, 128, 96, 0, 7); g.stroke(); });
  const ring = sprite(ringTex, 0.34, 0.34); ring.material.blending = THREE.AdditiveBlending;
  // height bar
  const hBarMat = new THREE.MeshBasicMaterial({ color: '#29d3ff', transparent: true, opacity: 0 });
  const hBar = mesh(new THREE.BoxGeometry(0.03, 1, 0.03), hBarMat, [0, 0, 0], [0, 0, 0], scene);
  const hCap = mesh(new THREE.BoxGeometry(0.03, 0.025, 0.3), hBarMat, [0, 0, 0], [0, 0, 0], scene);
  const hLbl = sprite(label('1.95 m', 1024, 256, 170, '#29d3ff'), 0.9, 0.225);
  const avgLbl = sprite(label('AVERAGE 1.75 m', 1400, 256, 120, '#c9d3e2'), 0.8, 0.146);
  const spLbl = sprite(label('36 KM/H', 1024, 256, 170, '#ffd23a'), 1.6, 0.4);
  // plinth + plate + cloche, heart & liver
  const PLATE = V(-5.35, 0, 10.75);
  const plate = group(scene, [PLATE.x, 0, PLATE.z]); plate.visible = false;
  mesh(new THREE.CylinderGeometry(0.36, 0.3, 0.04, 48), std('#c8ccd2', 0.25, 0.85), [0, 1.2, 0], [0, 0, 0], plate);
  mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.2, 32), std('#9aa0a8', 0.3, 0.9), [0, 0.6, 0], [0, 0, 0], plate);
  const heart = heartModel(); heart.scale.setScalar(0.13); heart.position.set(-0.13, 1.38, 0); heart.rotation.set(0, 0.15, -0.1); plate.add(heart);
  const liver = liverModel(); liver.scale.setScalar(0.13); liver.position.set(0.16, 1.3, 0.02); liver.rotation.set(0, -0.15, 0); plate.add(liver);
  const cloche = mesh(new THREE.SphereGeometry(0.34, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), std('#aeb4bd', 0.28, 1), [0, 1.22, 0], [0, 0, 0], plate);
  mesh(new THREE.SphereGeometry(0.035, 16, 12), std('#e6e9ee', 0.12, 1), [0, 0.35, 0], [0, 0, 0], cloche);
  const clocheSteam = steam(scene, [PLATE.x, 1.45, PLATE.z], T.lift, T.lift + 1.2, { n: 12, seed: 5, rise: 0.6, size: 0.14, color: '#ffffff', spread: 0.2, life: 1.0 });
  // turf chunks thrown up by the plinth
  const turf = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.04, 0.07), std('#3d7a2f', 0.9), 26); scene.add(turf);
  const turfV = Array.from({ length: 26 }, (_, i) => { const a = i / 26 * 6.283 + R() * 0.3, s = 1.2 + R() * 2; return [Math.cos(a) * s, 2.5 + R() * 2.5, Math.sin(a) * s, R() * 9]; });
  // x-ray: glowing organ clones inside his chest
  const glowify = (o, c) => { o.traverse(m => { if (m.isMesh) m.material = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.35, roughness: 0.35, transparent: true, opacity: 0, depthTest: false }); }); o.renderOrder = 12; return o; };
  const xHeart = glowify(heart.clone(), '#ff4d6d'), xLiver = glowify(liver.clone(), '#ff8a3d'); scene.add(xHeart, xLiver);
  const xMats = []; xHeart.traverse(m => m.isMesh && xMats.push(m.material)); xLiver.traverse(m => m.isMesh && xMats.push(m.material));
  const bodyMats = []; H.fbx.traverse(o => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => bodyMats.push([m, m.color.clone()])); });
  const nutrG = new THREE.Group(); scene.add(nutrG); const nutr = steam(nutrG, [0, 0, 0], T.xray1 - 0.2, T.diet1, { n: 18, seed: 8, rise: 0.6, size: 0.06, color: '#7dff9a', spread: 0.6, life: 0.8 });
  // spotlight for the reveal
  const spot = new THREE.SpotLight('#fff1d6', 0, 30, 0.35, 0.6, 1.2); spot.position.set(-6, 9, 11); spot.target.position.set(-5.6, 1, 10.5); spot.castShadow = true; scene.add(spot, spot.target);
  // goal: big-screen replay with PAUSED, 36 slam, PL RECORD, confetti
  const goalsL = sprite(label('36', 512, 384, 300, '#ffd23a'), 12, 9, false);
  const recL = sprite(label('PL RECORD', 1024, 256, 150, '#ffffff'), 1.6, 0.4);
  const repTex = canvasTex(1600, 600, (g, W, Hh) => {   // replay card: the strike, paused
    const gr = g.createLinearGradient(0, 0, 0, Hh); gr.addColorStop(0, '#0c1f3d'); gr.addColorStop(1, '#14522b'); g.fillStyle = gr; g.fillRect(0, 0, W, Hh);
    g.fillStyle = '#2f8a34'; g.fillRect(0, Hh * 0.62, W, Hh * 0.38); g.strokeStyle = '#fff'; g.lineWidth = 10; g.strokeRect(W * 0.55, Hh * 0.28, W * 0.36, Hh * 0.34);
    g.fillStyle = '#6cc6f0'; g.beginPath(); g.ellipse(W * 0.3, Hh * 0.5, 40, 120, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(W * 0.7, Hh * 0.36, 22, 0, 7); g.fill();
    g.setLineDash([24, 18]); g.lineWidth = 8; g.beginPath(); g.moveTo(W * 0.36, Hh * 0.7); g.quadraticCurveTo(W * 0.55, Hh * 0.15, W * 0.69, Hh * 0.35); g.stroke(); g.setLineDash([]);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, W, Hh); g.font = '900 150px Nunito'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText('❚❚ PAUSED', W / 2, Hh * 0.6);
    g.font = '900 60px Nunito'; g.fillStyle = '#ffd23a'; g.fillText('REPLAY', W / 2, Hh * 0.2);
  });

  
  const pausedL = sprite(canvasTex(800, 300, (g, W, Hh) => { g.clearRect(0, 0, W, Hh); g.fillStyle = 'rgba(255,255,255,.9)'; g.font = '900 90px Nunito'; g.textAlign = 'center'; g.fillText('PAUSED', W / 2, 190); g.lineWidth = 10; g.strokeStyle = '#fff'; g.beginPath(); g.arc(W / 2, 250, 34, 0, 7); g.stroke(); g.fillRect(W / 2 - 14, 232, 9, 36); g.fillRect(W / 2 + 5, 232, 9, 36); }), 14, 5.25, true);
  pausedL.position.set(0, 30, PL / 2 + 29.5);
  const confN = 500, conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.18, 0.1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), confN); scene.add(conf);
  const confD = Array.from({ length: confN }, () => [-16 + R() * 32, 18 + R() * 22, 30 + R() * 45, R() * 6.28, 2.2 + R() * 1.6]);
  for (let i = 0; i < confN; i++) conf.setColorAt(i, col.set(['#6cc6f0', '#ffd23a', '#ffffff', '#29d3ff'][i % 4]));
  // meditation: halo + dust motes
  const halo = glow('#8fd8ff', 3.2, scene); halo.material.opacity = 0;
  const motes = steam(scene, [MEDI.x, 0.9, MEDI.z], T.calm, END, { n: 40, seed: 12, rise: 0.25, size: 0.025, color: '#dff4ff', spread: 2.2, life: 3 });

  // ======================= camera (visual direction v2: a new framing every ~0.9 s, whip-flights, 5 hard cuts)
  const F = 0.3;
  const shots = [
    // 0:00 intro
    { t: 0, a: 'ball', p0: [0.12, 0.04, 0.55], p1: [0.16, 0.1, 0.72], l: [0, 0, 0], fov: 30 },
    { t: w(2), a: 'root', p0: [0.35, 1.65, 1.8], p1: [0.3, 1.68, 1.5], l: [0, 1.55, 0], fov: 30, fly: 0.35 },
    { t: w(3), a: 'root', p0: [2.6, 2.4, 4.0], p1: [2.1, 2.0, 3.3], l: [0, 1.0, 0], fov: 40, fly: 0.35 },
    { t: w(6), a: 'root', p0: [0.9, 0.12, 1.4], p1: [-0.6, 0.14, 1.5], l: [0, 0.95, 0], fov: 62, cut: true },
    { t: w(9), a: 'root', p0: [-2.6, 1.35, 1.9], p1: [-2.5, 1.35, -1.5], l: [0, 1.25, 0], fov: 42, fly: F },
    { t: w(11), a: 'head', p0: [0.45, 0.1, 1.25], p1: [0.2, 0.05, 0.7], l: [0, 0, 0], fov: 32, fly: F },
    // 0:05 body + height
    { t: w(12), a: 'root', p0: [0.6, 0.8, 2.0], p1: [0.45, 1.25, 1.55], l: [0, 1.45, 0], l1: [0, 1.7, 0], fov: 45, fly: F },
    { t: w(18), a: 'root', p0: [5.4, 0.8, -0.05], p1: [5.2, 1.4, -0.05], l: [0, 1.0, -0.05], l1: [0, 1.4, -0.05], fov: 38, cut: true },
    { t: w(21), a: 'root', p0: [4.4, 1.0, -0.05], p1: [6.0, 1.0, -0.05], l: [0, 0.95, -0.05], fov: 38, roll: 4, fly: F },
    // 0:09 speed
    { t: w(22), a: 'root', p0: [2.6, 0.9, -0.3], p1: [2.6, 0.9, 0.2], l: [0, 0.95, 0.15], fov: 45, fly: F },
    { t: w(26), a: 'root', p0: [1.9, 0.45, 0.5], p1: [1.8, 0.4, 1.0], l: [0, 0.8, 0.4], fov: 50, fly: 0.25 },
    { t: w(29), a: 'root', p0: [0.5, 0.35, 3.6], p1: [0.3, 0.45, 1.4], l: [0, 1.0, 0], fov: 42, fly: F },
    { t: w(31), a: 'root', p0: [0, 1.2, -0.6], p1: [0.2, 1.4, -2.6], l: [0, 1.0, 4], fov: 44, cut: true },
    // 0:13 defenders
    // chase re-shot per zackd/ZACKD_STYLE_STUDY.md: 1-2 s shots, hard cuts or 0.25 s whips, low angle for power, follow at his speed
    { t: w(33), a: 'world', p0: [0, 17, -7.5], p1: [0, 15, -6.5], l: [0, 0, 1.2], fov: 46, cut: true },                          // top-down: defenders glow on "can't"
    { t: w(36) - 0.2, a: 'chest', p0: [4.6, -1.0, 1.2], p1: [4.1, -0.9, 0.7], l: [-0.6, 0.35, 0], fov: 46, cut: true },   // low side angle: both rise, he wins it
    { t: w(37), a: 'head', p0: [0.95, 0.12, 0.85], p1: [0.75, 0.08, 0.7], l: [0, 0.05, 0.25], fov: 30, fly: 0.25, roll: 0.1 }, // close-up: ball off the forehead
    { t: w(39), a: 'root', p0: [-4.0, 0.8, 0.6], p1: [-4.2, 0.75, 0.2], l: [0, 1.1, -0.3], fov: 56, fly: 0.25 },       // tracking alongside: the slide misses
    // 0:16 diet
    { t: T.diet0, a: 'root', p0: [0.9, 1.6, 2.8], p1: [-0.5, 1.62, 1.8], l: [0, 1.5, 0], fov: 36, cut: true },
    { t: T.burst, a: 'plate', p0: [0.7, 0.45, 1.8], p1: [0.6, 0.05, 1.5], l: [0, -0.1, 0], fov: 40, fly: F },
    { t: w(46), a: 'plate', p0: [0.8, 0.35, 1.7], p1: [0.6, 0.3, 1.35], l: [0, 0.06, 0], fov: 34, cut: true },
    { t: w(50), a: 'heart', p0: [0.6, 0.1, 0.5], p1: [-0.2, 0.12, 0.7], l: [0, 0, 0], fov: 32, fly: F },
    { t: w(53), a: 'liver', p0: [-0.4, 0.15, 0.5], p1: [0.2, 0.12, 0.55], l: [0, 0, 0], fov: 32, fly: F },
    { t: T.xray0, a: 'chest', p0: [0.12, 0.05, 0.95], p1: [0.05, 0.0, 0.62], l: [0, -0.06, 0], fov: 34, fly: 0.25 },
    { t: T.xray1, a: 'root', p0: [1.0, 1.4, 2.6], p1: [2.2, 2.0, 5.0], l: [0, 1.2, 0], fov: 40, fly: 0.25 },
    // 0:21 record
    { t: T.run2, a: 'world', p0: [1.2, 1.1, 31.5], p1: [1.0, 1.0, 32.2], l: [0.2, 0.9, 26], l1: [0.2, 1.0, 29.5], fov: 40, cut: true },
    { t: w(63), a: 'root', p0: [-2.2, 1.0, 0.8], p1: [-1.4, 1.0, -1.6], l: [0, 0.95, 0.4], fov: 38, fly: 0.35 },
    { t: w(65), a: 'root', p0: [1.6, 0.35, 2.2], p1: [1.5, 0.33, 2.0], l: [0, 0.6, 0.5], fov: 45, fly: F },
    { t: T.kick, a: 'ball', p0: [0.35, 0.15, -0.9], l: [0, 0, 1.5], fov: 50, cut: true, shake: 0.03 },
    { t: T.kick + 0.42, a: 'world', p0: [-2.4, 1.7, GZ + 2.7], p1: [-2.4, 1.7, GZ + 2.5], l: [-2.0, 1.4, GZ - 6], fov: 52, cut: true, shake: 0.05 },
    { t: T.kick + 0.95, a: 'world', p0: [0, 24, 46], p1: [0, 26, 54], l: [0, 30, PL / 2 + 30], l1: [0, 32, PL / 2 + 30], fov: 42, fly: F },
    { t: w(72), a: 'root', p0: [2.5, 6, 4.5], p1: [2.8, 2.2, 4.8], l: [0, 1.0, 0], fov: 40, fly: 0.35 },
    // 0:27 meditation
    { t: T.medi, a: 'root', p0: [3.5, 3.0, 6.0], p1: [2.2, 2.0, 4.2], l: [0, 0.9, 0], fov: 38, cut: true },
    { t: w(77), a: 'root', p0: [0.8, 1.5, 3.0], p1: [0.6, 0.75, 2.6], l: [0, 1.4, 0], l1: [0, 0.65, 0], fov: 38, fly: 0.4 },
    { t: T.calm, a: 'root', p0: [1.2, 0.85, 2.7], p1: [-0.5, 0.85, 2.3], l: [0, 0.65, 0], fov: 34, fly: 0.5 },
  ];
  let lastP = null;
  const anchors = t => {
    const P = pose(t);
    const [bp] = ballAt(t, P); P.ball = t < T.juggle1 && builtinBall ? builtinBall.getWorldPosition(V(0, 0, 0)) : bp;
    P.plate = V(PLATE.x, 1.3, PLATE.z); P.heart = heart.getWorldPosition(V(0, 0, 0)); P.liver = liver.getWorldPosition(V(0, 0, 0));
    lastP = P; return P;
  };
  const cam = shotCam(shots, anchors, END);

  const starts = [0]; let n = 0;
  for (let i = 1; i < words.length; i++) { n++; if (/[.,]$/.test(words[i - 1].w) || n >= 3 || (n >= 2 && words[i].s - words[i - 1].e > 0.25)) { starts.push(i); n = 0; } }

  const base = { key: key.intensity, rim: rim.intensity, hemi: hemi.intensity };
  let replayFrozen = false;
  const update = t => {
    const P = lastP && lastP._t === t ? lastP : anchors(t); P._t = t;
    if (builtinBall) builtinBall.visible = t < T.juggle1;
    const [bp, spin] = ballAt(t, P); ball.position.copy(bp); ball.rotation.x = spin; ball.visible = t >= T.juggle1;
    ring.position.copy(P.ball); ring.material.opacity = 0.9 * pulse(t, 0, 0.75, 0.12); ring.scale.setScalar(0.34 * (1 + 0.08 * Math.sin(t * 18)));
    key.target.position.copy(P.root); key.position.copy(P.root).add(V(-10, 22, 14)); key.target.updateMatrixWorld();
    // lighting: stage dim for the diet reveal, blue calm for the meditation
    const dim = pulse(t, T.dim0, T.xray1 + 0.1, 0.35), calm = smooth(seg(t, T.calm, T.calm + 0.7));
    const L = (1 - 0.6 * dim) * (1 - 0.55 * calm);
    key.intensity = base.key * L; rim.intensity = base.rim * (1 - 0.6 * dim); hemi.intensity = base.hemi * (1 - 0.7 * dim) * (1 - 0.3 * calm);
    hemi.color.set('#cfe8ff').lerp(new THREE.Color('#4f7dff'), calm);
    spot.intensity = 45 * dim; crowdMat.color.setScalar(1 - 0.7 * dim - 0.45 * calm);
    ledMat.emissiveIntensity = 1.6 * (1 - 0.7 * dim) * (1 - 0.4 * calm) + 2.5 * pulse(t, END - 0.6, END + 1, 0.15);
    // net bulge
    { const a = t - T.kick - 0.75, k = a > 0 ? Math.exp(-a * 3) * Math.sin(Math.min(a * 9, Math.PI / 2 + a * 14)) : 0; const p = netGeo.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = netBase[i * 3], y = netBase[i * 3 + 1], d2 = (x + 2.6) ** 2 + (y - 0.8) ** 2; p.setZ(i, netBase[i * 3 + 2] + 0.7 * k * Math.exp(-d2 / 1.2)); } p.needsUpdate = true; }
    // defenders (+ yellow highlight on "can't", defender 1 jumps for the header)
    const hl = pulse(t, w(35) - 0.05, w(35) + 0.55, 0.12);
    defs.forEach((d, i) => {
      const z = d.z0 + Math.max(0, tw(t) - T.run0) * d.sp, j = t - T.jump, y = i === 0 && j > 0 && j < 0.8 ? 0.35 * Math.sin(Math.PI * j / 0.8) : 0;
      d.p.root.visible = t >= T.run0 && t < T.run1;
      if (!d.p.root.visible) return;
      if (i === 0) {   // aerial duel: mocap header on "out-jump", lifted alongside him
        const hw = pulse(t, T.jump - 0.35, T.jump + 0.95, 0.15);
        d.p.root.position.set(d.x, y, z); d.p.root.rotation.y = 0;
        d.p.pose(tw(t) * 1.1 + i * 0.37, () => ({ run: 1 - hw, header: hw, _speed: { run: 1.8 }, _time: { header: t - T.jump + 0.75 } }));
      } else {         // slide tackle timed to the moment he goes past, then down on the grass
        const tk = TACKLE_T, a = t - tk, zs = d.z0 + Math.max(0, tw(tk) - T.run0) * d.sp;
        if (a < 0) { d.p.root.position.set(d.x, 0, z); d.p.root.rotation.y = 0; d.p.pose(tw(t) * 1.1 + i * 0.37, () => ({ run: 1, _speed: { run: 1.8 } })); }
        else { const sl = outCubic(clamp(a / 0.9)); d.p.root.position.set(d.x - 0.9 * sl, 0, zs + 3.2 * sl); d.p.root.rotation.y = -0.35 * smooth(clamp(a / 0.3));
          const fw = smooth(seg(a, TACKLE_DUR - 0.25, TACKLE_DUR + 0.1));
          d.p.pose(t, () => ({ tackle: 1 - fw, fallen: fw, _time: { tackle: a, fallen: a - TACKLE_DUR } })); }
      }
      if (d.p.topMat) d.p.topMat.emissiveIntensity = 1.2 * hl;
    });
    // keeper: set on his line, dives to his right (our left) for the top corner
    keeper.root.visible = t >= T.run2 && t < T.medi;
    if (keeper.root.visible) { const k = smooth(seg(t, DIVE, DIVE + 0.45)), air = Math.sin(Math.PI * clamp((t - DIVE) / 0.7)) * (t > DIVE ? 1 : 0);
      keeper.root.position.set(lerp(0, -1.9, k), 0.6 * air, GZ - 0.7); keeper.root.rotation.set(0, Math.PI, 0);
      const dv = t >= DIVE - 0.1; gkReady.weight = dv ? 0 : 1; gkDive.weight = dv ? 1 : 0;
      gkReady.time = ((t - T.run2) % gkG.animations[0].duration); gkDive.time = clamp(0.5 + (t - DIVE) * 1.1, 0, diveClip.duration); gkMix.update(0); }
    if (ghost) { const a = pulse(t, w(19), T.run0, 0.25); ghost.visible = a > 0.01; ghost.userData.mat.opacity = 0.55 * a; ghost.position.set(P.root.x, 0, P.root.z - 0.6); ghostMx.setTime(t);
      avgLbl.position.set(P.root.x, 1.95, P.root.z - 0.6); avgLbl.material.opacity = a; }
    // crowd bounce, flashes, LED
    const hype = 0.05 + 0.25 * pulse(t, T.kick + 0.7, T.calm, 0.3);
    crowdBase.forEach((b, i) => { m4.compose(V(b.p.x, b.p.y + Math.max(0, Math.sin(t * b.sp + b.ph)) * hype, b.p.z), b.q, V(1, 1, 1)); crowd.setMatrixAt(i, m4); });
    crowd.instanceMatrix.needsUpdate = true;
    const fl = t > T.kick + 0.7 && t < T.calm ? 3 : 1;
    for (const f of flashes) { const x = (t * 1.7 * fl + f.userData.ph) % 3.1; f.material.opacity = x < 0.08 ? (1 - x / 0.08) * (1 - dim) * (1 - calm) : 0; }
    drawLED(t);
    // height bar + labels
    const hb = pulse(t, w(18) - 0.1, T.run0, 0.2), grow = outCubic(seg(t, w(18), w(19) + 0.25));
    hBarMat.opacity = hb * 0.95; hBar.scale.y = Math.max(0.001, 1.95 * grow); hBar.position.set(P.root.x, 0.975 * grow, P.root.z + 0.5); hCap.position.set(P.root.x, 1.95 * grow, P.root.z + 0.5);
    hLbl.position.set(P.root.x, 1.95 * grow + 0.2, P.root.z + 0.5); hLbl.material.opacity = hb * smooth(seg(t, w(19), w(19) + 0.2));
    spLbl.position.set(P.root.x - 0.1, 2.35, P.root.z + 0.3); spLbl.material.opacity = pulse(t, w(29) - 0.05, w(33), 0.15); spLbl.scale.set(1.6, 0.4, 1).multiplyScalar(outBack(seg(t, w(29) - 0.05, w(29) + 0.25)));
    // diet props
    plate.visible = t >= T.diet0 && t < T.diet1 + 0.2;
    plate.position.y = lerp(-1.4, 0, outBack(seg(t, T.burst, T.burst + 0.35), 1.6));
    { const a = t - T.burst; turf.visible = a > 0 && a < 1.6 && plate.visible; if (turf.visible) turfV.forEach((v, i) => { m4.compose(V(PLATE.x + v[0] * a * 0.5, Math.max(0.02, 0.05 + v[1] * a - 4.9 * a * a), PLATE.z + v[2] * a * 0.5), new THREE.Quaternion().setFromEuler(new THREE.Euler(v[3] * a, v[3] * a * 0.7, 0)), V(1, 1, 1)); turf.setMatrixAt(i, m4); }); turf.instanceMatrix.needsUpdate = true; }
    { const a = smooth(seg(t, T.lift, T.lift + 0.45)); cloche.position.set(0.5 * a, 1.22 + 0.9 * a, -0.2 * a); cloche.rotation.z = -0.6 * a; cloche.visible = a < 0.98; }
    clocheSteam.update(t);
    const beat = Math.max(0, Math.sin(Math.PI * seg(t, w(51), w(51) + 0.45)));
    heart.scale.setScalar(0.13 * (1 + 0.07 * beat));
    // x-ray
    const xr = pulse(t, T.xray0 + 0.05, T.xray1 + 0.1, 0.12);
    for (const [m, c] of bodyMats) { m.transparent = xr > 0; m.opacity = 1 - 0.72 * xr; m.depthWrite = xr < 0.5; m.color.copy(c).lerp(new THREE.Color('#6fb7ff'), xr * 0.8); }
    xMats.forEach(m => m.opacity = 0.95 * xr * (0.8 + 0.2 * Math.sin(t * 14)));
    xHeart.position.copy(P.chest).add(V(0.04, -0.02, 0.05)); xHeart.scale.setScalar(0.055 * (1 + 0.08 * Math.max(0, Math.sin(t * 9)))); xHeart.visible = xr > 0;
    xLiver.position.copy(P.chest).add(V(-0.05, -0.2, 0.06)); xLiver.scale.setScalar(0.06); xLiver.visible = xr > 0;
    nutrG.position.copy(P.chest); nutr.update(t);
    // goal: replay on the big screen (frozen first, then live), 36 slam, confetti
    const rep = t >= T.kick + 0.95 && t < T.kick + 1.45;
    bigScreen.material[4].emissiveMap = rep ? repTex : scr;
    bigScreen.material[4].needsUpdate = true;
    pausedL.material.opacity = 0;
    const g36 = t - (T.kick + 1.45);
    goalsL.position.set(0, 31, PL / 2 + 27); goalsL.material.opacity = g36 > 0 && t < T.medi ? 1 : 0; goalsL.scale.set(12, 9, 1).multiplyScalar(0.2 + 0.8 * outBack(seg(g36, 0, 0.3), 2.2));
    recL.position.copy(P.root).add(V(0, 2.5, 0)); recL.material.opacity = pulse(t, w(72), T.medi, 0.12);
    { const a = t - (T.kick + 1.0); conf.visible = a > 0 && t < T.calm + 0.5; if (conf.visible) confD.forEach((d, i) => { m4.compose(V(d[0] + Math.sin(a * 2 + d[3]) * 0.6, d[1] - a * d[4], d[2]), new THREE.Quaternion().setFromEuler(new THREE.Euler(a * 5 + d[3], a * 3, d[3])), V(1, 1, 1)); conf.setMatrixAt(i, m4); }); conf.instanceMatrix.needsUpdate = true; }
    // meditation halo + motes
    halo.position.copy(MEDI).add(V(0, 1.0, -0.6)); halo.material.opacity = 0.55 * calm; motes.update(t);
  };

  const flashes2 = [{ t: T.burst, dur: 0.18, a: 0.4 }, { t: T.kick, dur: 0.15, a: 0.6 }, { t: T.kick + 0.75, dur: 0.2, a: 0.55 }, { t: T.kick + 1.45, dur: 0.2, a: 0.5, color: '255,210,58' }];
  const sfx = [];
  for (const s of shots.slice(1)) sfx.push({ t: s.t - 0.06, s: s.cut ? 'thud' : 'swish', g: s.cut ? 0.12 : 0.16 });
  sfx.push({ t: T.burst, s: 'thud', g: 0.6 }, { t: T.lift, s: 'blow', g: 0.25 }, { t: T.dim0, s: 'riser', g: 0.2 },
    { t: T.kick, s: 'thud', g: 0.8 }, { t: T.kick + 0.75, s: 'splash', g: 0.3 }, { t: T.kick + 0.8, s: 'rain', d: T.calm - T.kick - 0.8, g: 0.2 },
    { t: T.kick + 1.45, s: 'stamp', g: 0.5 }, { t: T.calm, s: 'chime', g: 0.3 },
    { t: 0.2, f: 'crowd_chant.wav', d: T.dim0 - 0.2, g: 0.16 }, { t: T.jump + 0.35, f: 'crowd_roar.wav', d: 2.2, g: 0.22 },
    { t: T.kick + 0.75, f: 'crowd_roar.wav', g: 0.5 }, { t: T.kick + 3.2, f: 'crowd_chant.wav', d: T.medi - T.kick - 3.2, g: 0.2 });

  return {
    duration: END, cam, update, chunks: chunks(words, starts), noWatermark: true, handle: '',
    grade: { grain: 0.01, vig: 0.2 }, flashes: flashes2,
    sfx, music: { level: 0 },
  };
}

// local helpers
function glowTexLocal() { return canvasTex(64, 64, (g, W, H) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, W, H); }); }
import { A } from '../../engine/lib.js';
function A_people(n) { return A.people[n]; }

// ---- organs matching the owner's reference pictures
// vertex-coloured, noise-displaced meshes; colours/marks painted procedurally
function vnoise3(x, y, z) {
  const h = (a, b, c) => { const t = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return t - Math.floor(t); };
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi, f = k => k * k * (3 - 2 * k);
  let r = 0; for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++) r += h(xi + a, yi + b, zi + c) * (a ? f(xf) : 1 - f(xf)) * (b ? f(yf) : 1 - f(yf)) * (c ? f(zf) : 1 - f(zf));
  return r;
}
const fbm = (x, y, z) => vnoise3(x, y, z) * 0.55 + vnoise3(x * 2.1, y * 2.1, z * 2.1) * 0.3 + vnoise3(x * 4.3, y * 4.3, z * 4.3) * 0.15;
function paintGeo(geo, fn) {   // fn(v, n, col) -> displacement along normal; sets col
  const p = geo.attributes.position, nrm = geo.attributes.normal, c = new Float32Array(p.count * 3), v = new THREE.Vector3(), n = new THREE.Vector3(), col = new THREE.Color();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); n.fromBufferAttribute(nrm, i); const d = fn(v, n, col); v.addScaledVector(n, d); p.setXYZ(i, v.x, v.y, v.z); c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); geo.computeVertexNormals(); return geo;
}
function worley(x, y, z) {   // distance to nearest + second nearest cell point
  const h = (a, b, c, k) => { const t = Math.sin(a * 127.1 + b * 311.7 + c * 74.7 + k * 19.3) * 43758.5453; return t - Math.floor(t); };
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z); let d1 = 9, d2 = 9;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
    const px = xi + a + h(xi + a, yi + b, zi + c, 1), py = yi + b + h(xi + a, yi + b, zi + c, 2), pz = zi + c + h(xi + a, yi + b, zi + c, 3);
    const d = Math.hypot(x - px, y - py, z - pz); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
  }
  return [d1, d2];
}
export function heartModel() {   // anatomical: two ventricles + interventricular groove, auricles, aorta/pulmonary trunk/vena cava; soft fat & thin vessels
  const g = new THREE.Group();
  const sstep = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
  // groove path (front), as a function of height: x position of the interventricular groove
  const grooveX = y => 0.12 - 0.28 * (1 - y) * 0.5;
  const geo = new THREE.SphereGeometry(1, 240, 180), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = (1 - y) / 2;   // 0 top, 1 apex
    const w = 1.0 - 0.7 * Math.pow(k, 1.8);
    x *= w * 0.92; z *= w * 0.75; y *= 1.18;
    x += 0.18 * Math.pow(k, 2.2);                     // apex swings to the heart's left (viewer's right)
    if (y > 0.75) { const t = (y - 0.75) / 0.45; x *= 1 - 0.25 * t; z *= 1 - 0.3 * t; }   // narrower base
    // interventricular groove on the front and back
    const gx = grooveX(y / 1.18), dg = Math.abs(x - gx);
    const dent = Math.exp(-dg * dg / 0.004) * (1 - k * 0.6) * 0.05;
    const n = Math.hypot(x, z) || 1; x -= x / n * dent; z -= z / n * dent;
    // right ventricle slightly fuller
    if (x < gx && z > 0) z *= 1.04;
    p.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  const muscle = new THREE.Color('#8a1f2a'), muscle2 = new THREE.Color('#b13a44'), pinkFat = new THREE.Color('#e49c9e'), fatHi = new THREE.Color('#f7d9d2'),
    artery = new THREE.Color('#9c1c26'), vein = new THREE.Color('#3b3570'), dark = new THREE.Color('#6d1c24');
  // vessel curves on the surface: [x(y)] paths, each with a colour
  const vessels = [
    { f: y => grooveX(y), w: 0.012, c: artery }, { f: y => grooveX(y) + 0.03, w: 0.008, c: vein },
    { f: y => -0.45 + 0.25 * (1 - y) + 0.05 * Math.sin(y * 9), w: 0.007, c: artery, y0: -0.4, y1: 0.7 },
    { f: y => 0.5 + 0.12 * (1 - y) + 0.04 * Math.sin(y * 11), w: 0.007, c: vein, y0: -0.5, y1: 0.75 },
    { f: y => 0.25 + 0.35 * (1 - y) * 0.6, w: 0.005, c: artery, y0: -0.2, y1: 0.4 },
  ];
  paintGeo(geo, (v, n, col) => {
    const y = v.y / 1.18, f = fbm(v.x * 3, v.y * 3, v.z * 3), fine = fbm(v.x * 22, v.y * 22, v.z * 22);
    // fat: thick around the top (coronary groove) and along the grooves, patchy elsewhere
    const top = sstep(0.35, 0.8, y), along = Math.exp(-Math.pow(v.x - grooveX(y), 2) / 0.02);
    const fat = clamp(sstep(0.0, 0.35, top * 0.9 + along * 0.6 + (f - 0.5) * 1.6));
    col.copy(muscle).lerp(muscle2, f * 0.6);
    // muscle fibres: fine diagonal striations, only where the muscle shows
    const fib = 0.5 + 0.5 * Math.sin((v.x * 0.6 + v.y) * 90 + fine * 4); col.lerp(dark, (1 - fat) * fib * 0.18);
    const [c1, c2] = worley(v.x * 11, v.y * 11, v.z * 11), cell = sstep(0.0, 0.09, c2 - c1);   // fat lobules
    col.lerp(pinkFat, fat).lerp(fatHi, fat * cell * 0.45).lerp(new THREE.Color('#c0565f'), fat * (1 - cell) * 0.5);
    let disp = fat * (0.012 * cell - 0.006) + 0.006 * fib * (1 - fat) + 0.004 * fine;
    if (v.z > -0.2) for (const ve of vessels) {
      if (ve.y0 !== undefined && (y < ve.y0 || y > ve.y1)) continue;
      const d = Math.abs(v.x - ve.f(y)) - 0.004 * Math.sin(y * 40);
      if (d < ve.w) { const a = 1 - sstep(ve.w * 0.4, ve.w, d); col.lerp(ve.c, a * 0.85); disp += 0.008 * a; }
    }
    return disp;
  });
  g.add(new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.38, clearcoat: 0.85, clearcoatRoughness: 0.16, sheen: 0.4, sheenColor: new THREE.Color('#ffb0b0') })));
  // vessels: tubes with tapering radius, closed with dark lumen discs
  const tube = (pts, r, color, { r1 = r, open = true, rough = 0.35 } = {}) => {
    const c = new THREE.CatmullRomCurve3(pts.map(a => V(...a))), segs = 90, rad = 32, tg = new THREE.TubeGeometry(c, segs, 1, rad, false), tp = tg.attributes.position, tmp = new THREE.Vector3();
    for (let i = 0; i < tp.count; i++) { const u = Math.floor(i / (rad + 1)) / segs, cp = c.getPoint(u); tmp.fromBufferAttribute(tp, i).sub(cp).multiplyScalar(lerp(r, r1, u)); tp.setXYZ(i, cp.x + tmp.x, cp.y + tmp.y, cp.z + tmp.z); }
    tg.computeVertexNormals();
    const C = new THREE.Color(color), H_ = new THREE.Color('#f6d6d0');
    paintGeo(tg, (v, n, col) => { const f = fbm(v.x * 6, v.y * 6, v.z * 6); col.copy(C).lerp(H_, f * 0.3); return 0.003 * f; });
    g.add(new THREE.Mesh(tg, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: rough, clearcoat: 0.8, clearcoatRoughness: 0.2 })));
    if (open) { const e = c.getPoint(1), d = c.getTangent(1); const ring = new THREE.Mesh(new THREE.RingGeometry(r1 * 0.72, r1 * 0.98, 32), std('#e9b2ad', 0.5)); ring.position.copy(e); ring.lookAt(e.clone().add(d)); g.add(ring);
      const hole = new THREE.Mesh(new THREE.CircleGeometry(r1 * 0.72, 32), std('#3a070c', 0.8)); hole.position.copy(e).addScaledVector(d, -0.02); hole.lookAt(e.clone().add(d)); g.add(hole); }
  };
  tube([[0.0, 0.9, 0.05], [-0.05, 1.35, 0.1], [0.2, 1.7, 0.05], [0.62, 1.68, -0.05], [0.9, 1.45, -0.1]], 0.2, '#e3a3a2', { r1: 0.16 });   // aortic arch
  tube([[0.28, 0.85, 0.25], [0.42, 1.2, 0.2], [0.6, 1.36, 0.05]], 0.17, '#dc9898', { r1: 0.14 });                                     // pulmonary trunk
  tube([[-0.42, 0.95, -0.05], [-0.45, 1.45, -0.05]], 0.13, '#5a4a7c', { r1: 0.12 });                                                   // superior vena cava (bluish)
  tube([[0.6, 0.15, 0.62], [0.58, 0.55, 0.6], [0.5, 0.95, 0.42], [0.36, 1.25, 0.28]], 0.055, '#15153a', { open: false, rough: 0.75 });  // great cardiac vein
  // auricles: flattened crinkly flaps either side of the vessels
  const flap = (pos, rot, sc, color) => {
    const fg = new THREE.SphereGeometry(1, 64, 40);
    paintGeo(fg, (v, n, col) => { col.set(color).lerp(new THREE.Color('#f0c4bf'), fbm(v.x * 4, v.y * 4, v.z * 4) * 0.4); return 0.08 * Math.sin(v.x * 14) * Math.sin(v.y * 12) * (v.x > 0.3 ? 1 : 0); });
    const m = new THREE.Mesh(fg, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.4, clearcoat: 0.8, clearcoatRoughness: 0.2 }));
    m.position.set(...pos); m.rotation.set(...rot); m.scale.set(...sc); g.add(m);
  };
  flap([-0.62, 0.82, 0.25], [0, 0.4, 0.5], [0.3, 0.16, 0.12], '#cf7a7f');   // right auricle
  flap([0.62, 0.78, 0.15], [0, -0.4, -0.6], [0.26, 0.13, 0.1], '#c46b72');  // left auricle
  return g;
}
export function liverModel() {   // ref: big lumpy wedge (tall rounded left lobe, smaller right lobe split by a groove), wet dark red, light speckled nodules
  const geo = new THREE.SphereGeometry(1, 220, 140), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = (x + 1) / 2;   // 0 = left (big rounded lobe), 1 = right (smaller lobe)
    const hgt = 0.46 - 0.2 * k * k, th = 0.36 - 0.1 * k;
    y = y * hgt + 0.06 * (1 - x * x) * (y > 0 ? 1 : 0.2) - (y < 0 ? 0.14 * (1 - k) * (-y) : 0);   // domed top, sagging rounded bottom on the left
    z *= th; x *= 1.3;
    p.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  const dark = new THREE.Color('#5a1517'), mid = new THREE.Color('#9a3532'), hi = new THREE.Color('#d6948a'), crev = new THREE.Color('#2a0507');
  paintGeo(geo, (v, n, col) => {
    const [c1, c2] = worley(v.x * 15, v.y * 15, v.z * 15), nod = 1 - Math.min(1, c1 * 1.5), edge = c2 - c1;   // nodules
    const fine = fbm(v.x * 25, v.y * 25, v.z * 25), big = fbm(v.x * 3, v.y * 3, v.z * 3);
    const groove = Math.exp(-Math.pow((v.x - 0.42 + 0.12 * v.y) / 0.035, 2));
    col.copy(dark).lerp(mid, nod * 0.8 + big * 0.3).lerp(hi, Math.max(0, fine - 0.6) * 2.2 * nod);
    if (edge < 0.08) col.lerp(crev, 0.6 * (1 - edge / 0.08));
    col.multiplyScalar(1 - groove * 0.6);
    return 0.022 * nod + 0.006 * fine - (edge < 0.08 ? 0.006 : 0) - 0.04 * groove;
  });
  return new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12 }));
}
