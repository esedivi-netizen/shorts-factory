// "Why Haaland scores so many goals" - photoreal 3D football explainer, Zack D-style format, own brand ESE SPORT FILMS.
// Night stadium under floodlights, the rigged Haaland model (built-in keepy-uppy clip + retargeted Mixamo run +
// procedural kick and meditation pose), grey mannequin defenders, a goal with a bulging net.
import { THREE, V, clamp, seg, smooth, smoother, outBack, outCubic, lerp, pulse, rng, std, mesh, group, rbox, canvasTex } from '../../engine/lib.js';
import { loadPerson, shotCam, chunks, glow, rotW, ik2 } from '../../engine/zd.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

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

export async function build({ scene, camera, words }) {
  const w = i => words[i].s, we = i => words[i].e;
  const END = we(words.length - 1) + 0.5;
  const R = rng(11);

  // ======================= stadium at night
  scene.background = new THREE.Color('#081428');
  scene.fog = new THREE.Fog('#0b1a33', 60, 190);
  scene.add(new THREE.HemisphereLight('#a9c8ff', '#1d3a1a', 0.55));
  const key = new THREE.DirectionalLight('#fff4e2', 3.2); key.position.set(-14, 26, -10); key.castShadow = true;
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
  const paint = canvasTex(1024, 512, (g, W, H) => { g.clearRect(0, 0, W, H); drawLogo(g, 90, 250, 170, { fg: 'rgba(255,255,255,.55)', accent: 'rgba(41,211,255,.6)', shadow: false }); });
  const pm = mesh(new THREE.PlaneGeometry(14, 7), new THREE.MeshStandardMaterial({ map: paint, transparent: true, roughness: 0.9, depthWrite: false }), [0, 0.01, 0], [-Math.PI / 2, 0, Math.PI], scene);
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
  const crowdGeo = new THREE.BoxGeometry(0.38, 0.5, 0.3);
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
  mesh(new THREE.BoxGeometry(32, 12, 0.6), [std('#111'), std('#111'), std('#111'), std('#111'), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#fff', emissiveMap: scr, emissiveIntensity: 1.2 }), std('#111')], [0, 30, PL / 2 + 30], [0, Math.PI, 0], scene);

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
  console.log('set built');
  const H = await loadPerson('/ph/people/haaland/haaland.fbx', { height: 1.94, clipsFrom: 'Xbot', tpose: true });
  scene.add(H.root);
  const own = Object.keys(H.acts).find(k => k.startsWith('own:'));
  let builtinBall = null; H.fbx.traverse(o => { if (o.isMesh && /ball/i.test(o.name)) builtinBall = o; });

  // our ball (used when he is not juggling)
  const ball = mesh(new THREE.SphereGeometry(0.11, 40, 24), std('#ffffff', 0.45, 0, { map: ballTex() }), [0, 0.11, 0], [0, 0, 0], scene);
  ball.castShadow = true;

  // timeline (word indices, see words.json)
  const T = {
    juggle1: w(11) + 0.6,        // keepy-uppy until "Well,"
    run0: w(21), run1: we(40) + 0.2,   // first run: "tall, but he's been clocked ... out-run him."
    diet0: w(41), diet1: w(57),
    run2: w(57), kick: w(68) + 0.15, // run-up from "You see", strike on "scored"
    medi: w(74) - 0.05,
  };
  const RUN1_SPEED = 7.2, RUN1_Z0 = -40, RUN2_Z0 = 22, KICK_Z = 34.5;

  const runPhase = t => t * 1.45;   // Xbot run cycle speed-up to match 7 m/s strides
  const weights = t => {
    const W = { _speed: { run: 1.45 } };
    if (t < T.juggle1) { W[own] = 1; return W; }
    if (t >= T.run0 && t < T.run1) { W.run = 1; return W; }
    if (t >= T.run2 && t < T.kick - 0.55) { W.run = 1 - smooth(seg(t, T.kick - 0.9, T.kick - 0.55)) * 0.0; return W; }
    W.idle = 1; return W;
  };
  // where his root is (world) at time t
  const rootAt = t => {
    if (t < T.juggle1) return V(0, 0, 0);
    if (t < T.run0) return V(0, 0, 0);
    if (t < T.run1) return V(0, 0, RUN1_Z0 + (t - T.run0) * RUN1_SPEED);
    if (t < T.run2) return V(-6, 0, 10);
    if (t < T.kick) { const k = (t - T.run2) / (T.kick - T.run2); return V(0.3, 0, lerp(RUN2_Z0, KICK_Z, k)); }
    if (t < T.medi) return V(0.3, 0, KICK_Z + 0.4 * outCubic(seg(t, T.kick, T.kick + 0.6)));
    return V(1.5, 0, 40);
  };
  // procedural kick (right foot), relative to the idle pose: wind-up -> strike -> follow-through
  const kickPose = (t, B) => {
    const a = t - T.kick;
    if (a < -0.55 || a > 1.4) return;
    const wind = smooth(seg(a, -0.55, -0.12)) * (1 - smooth(seg(a, -0.12, 0.0)));
    const strike = smooth(seg(a, -0.12, 0.05)), back = 1 - smooth(seg(a, 0.6, 1.4));
    const thigh = (0.75 * wind - 1.25 * strike) * back, shin = (1.6 * wind + 0.05 * strike) * back;
    rotW(B.hips, Y, (-0.35 * wind + 0.25 * strike) * back);
    rotW(B.spine1, X, (-0.15 * wind + 0.12 * strike) * back);
    rotW(B.thighR, X, thigh); rotW(B.shinR, X, shin);
    rotW(B.thighL, X, -0.2 * back); rotW(B.shinL, X, 0.35 * back);
    rotW(B.armL, Z, 0.9 * (wind + strike) * back); rotW(B.armR, Z, -0.6 * (wind + strike) * back);
    rotW(B.armL, X, -0.5 * strike * back);
  };
  // meditation celebration: cross-legged on the grass, palms up on the knees, chin up, eyes to the sky
  const mediPose = (t, B) => {   // IK: knees out, shins crossed, hands resting on the knees (mudra), back tall, chin lifted
    if (t < T.medi) return;
    const o = H.root.position, at = (x, y, z) => V(o.x + x, o.y + y, o.z + z), hipY = 0.2 - o.y;   // y measured from the ground
    const g = (x, y, z) => at(x, y - o.y + 0 * hipY, z);   // ground-relative point
    ik2(B.thighL, B.shinL, B.footL, g(-0.16, 0.08, 0.34), V(1, 0.05, 0.25));
    ik2(B.thighR, B.shinR, B.footR, g(0.16, 0.08, 0.42), V(-1, 0.05, 0.25));
    rotW(B.spine1, X, -0.06); rotW(B.neck, X, -0.12); rotW(B.head, X, -0.22);
    const br = 0.006 * Math.sin(t * 1.6);   // slow breathing
    rotW(B.spine, X, br);
    const kL = B.shinL.getWorldPosition(V(0, 0, 0)), kR = B.shinR.getWorldPosition(V(0, 0, 0));
    ik2(B.armL, B.foreL, B.handL, kL.clone().add(V(-0.03, 0.09, 0.02)), V(0.6, -0.2, -0.7));
    ik2(B.armR, B.foreR, B.handR, kR.clone().add(V(0.03, 0.09, 0.02)), V(-0.6, -0.2, -0.7));
  };
  const extra = (t, B) => { kickPose(t, B); mediPose(t, B); };
  const pose = t => {
    H.root.position.copy(rootAt(t)); H.fullReset = t >= T.medi;
    const P = H.pose(t, weights, extra);
    if (t >= T.medi) { const hy = H.B.hips.getWorldPosition(V(0, 0, 0)).y; H.root.position.y += 0.2 - hy; H.root.updateMatrixWorld(true); H.pose(t, weights, extra); }
    P.root = H.root.position.clone(); P.root.y = 0; P.chest = H.B.spine.getWorldPosition(V(0, 0, 0)); P.footR = H.B.footR.getWorldPosition(V(0, 0, 0));
    return P;
  };
  pose(0); console.log('posed');

  // ball path
  const ballAt = (t, P) => {
    if (t >= T.run0 && t < T.run1) { const z = P.root.z + 0.75 + 0.12 * Math.abs(Math.sin(runPhase(t) * Math.PI)); return [V(0.15, 0.11, z), (t - T.run0) * RUN1_SPEED / 0.11]; }
    if (t >= T.run2 && t < T.kick) { const z = rootAt(t).z + 0.85 - 0.5 * smooth(seg(t, T.kick - 0.6, T.kick)); return [V(0.25, 0.11, z), t * 40]; }
    if (t >= T.kick && t < T.medi) {   // shot into the top corner
      const k = clamp((t - T.kick) / 0.75), s = V(0.25, 0.11, KICK_Z + 0.65), e = V(-2.6, 2.0, GZ + 0.9);
      const p = s.clone().lerp(e, outCubic(k)); p.y += Math.sin(k * Math.PI) * 0.6;
      if (t > T.kick + 0.75) { const a = t - T.kick - 0.75; p.copy(e).add(V(0.2 * a, -Math.min(1.9, 3 * a * a), 0.3 * Math.min(a, 0.3))); p.y = Math.max(0.11, p.y); }
      return [p, t * 60];
    }
    return [V(1.2, -1, 40.5), 0];
  };

  // defenders: two grey mannequins (Xbot) left behind during the first run
  const xb = A_people('Xbot');
  const defs = [];
  if (xb) for (const [x, dz] of [[-1.6, 9], [1.9, 16]]) {
    const d = SkeletonUtils.clone(xb.scene); d.traverse(o => { if (o.isMesh) { o.castShadow = true; o.material = std('#8c96a6', 0.55, 0.1); } });
    d.scale.setScalar(1.0); scene.add(d);
    const mx = new THREE.AnimationMixer(d), run = mx.clipAction(xb.animations.find(c => c.name === 'run')); run.play();
    defs.push({ d, mx, x, z0: RUN1_Z0 + dz });
  }

  // ======================= overlays in 3D: height line, speed readout, plate, 36 counter
  const label = (txt, w_ = 1024, h_ = 256, size = 150, color = '#fff') => canvasTex(w_, h_, (g, W, Hh) => { g.clearRect(0, 0, W, Hh); g.font = `900 ${size}px Nunito`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = size * 0.12; g.strokeStyle = 'rgba(10,20,40,.9)'; g.strokeText(txt, W / 2, Hh / 2); g.fillStyle = color; g.fillText(txt, W / 2, Hh / 2); });
  const sprite = (tex, sx, sy) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, opacity: 0 })); s.scale.set(sx, sy, 1); s.renderOrder = 10; scene.add(s); return s; };
  // height bar beside him
  const hBarMat = new THREE.MeshBasicMaterial({ color: '#29d3ff', transparent: true, opacity: 0 });
  const hBar = mesh(new THREE.BoxGeometry(0.03, 1, 0.03), hBarMat, [0, 0, 0], [0, 0, 0], scene);
  const hCap = mesh(new THREE.BoxGeometry(0.3, 0.025, 0.025), hBarMat, [0, 0, 0], [0, 0, 0], scene);
  const hLbl = sprite(label('1.95 m', 1024, 256, 170, '#29d3ff'), 0.9, 0.225);
  const spLbl = sprite(label('36 KM/H', 1024, 256, 170, '#ffd23a'), 1.6, 0.4);
  // plate with a cow heart and liver
  const plate = group(scene, [-5.2, 0, 10.6]); plate.visible = false;
  mesh(new THREE.CylinderGeometry(0.34, 0.26, 0.03, 48), std('#bfc3c9', 0.35, 0.4), [0, 1.2, 0], [0, 0, 0], plate);
  mesh(new THREE.CylinderGeometry(0.03, 0.05, 1.2, 12), std('#c9ccd2', 0.3, 0.8), [0, 0.6, 0], [0, 0, 0], plate);   // stand
  const organ = (color, sx, sy, sz, pos, seed) => {
    const g = new THREE.IcosahedronGeometry(1, 24), p = g.attributes.position, RR = rng(seed);
    const ph = [RR() * 6, RR() * 6, RR() * 6];
    for (let i = 0; i < p.count; i++) { const v = V(p.getX(i), p.getY(i), p.getZ(i)); const n = 1 + 0.06 * Math.sin(v.x * 5 + ph[0]) * Math.sin(v.y * 4 + ph[1]) + 0.04 * Math.sin(v.z * 7 + ph[2]); v.multiplyScalar(n); p.setXYZ(i, v.x * sx, v.y * sy, v.z * sz); }
    g.computeVertexNormals();
    return mesh(g, new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.3 }), pos, [0, 0, 0], plate);
  };
  const heart = heartModel(); heart.scale.setScalar(0.13); heart.position.set(-0.13, 1.38, 0); heart.rotation.set(0, 0.15, -0.1); plate.add(heart);
  const liver = liverModel(); liver.scale.setScalar(0.13); liver.position.set(0.16, 1.3, 0.02); liver.rotation.set(0, -0.15, 0); plate.add(liver);
  const goalsL = sprite(label('36', 512, 384, 300, '#ffd23a'), 1.5, 1.125);
  const recL = sprite(label('PL RECORD', 1024, 256, 150, '#ffffff'), 1.6, 0.4);

  // ======================= camera shot list (seconds; Zack D flights between framings)
  const shots = [
    { t: 0, a: 'ball', p0: [0.35, 0.2, 1.1], p1: [0.4, 0.5, 2.0], l: [0, 0.2, 0], fov: 32 },
    { t: w(2), a: 'head', p0: [0.25, 0.05, 1.3], p1: [0.18, 0.02, 1.05], l: [0, -0.05, 0], fov: 30, fly: 0.55 },
    { t: w(5), a: 'root', p0: [1.4, 1.0, 3.6], p1: [1.2, 0.95, 3.1], l: [0, 0.95, 0], fov: 38 },
    { t: w(12), a: 'root', p0: [-0.2, 0.25, 2.6], p1: [-0.15, 0.3, 2.3], l: [0, 1.4, 0], fov: 42, fly: 0.5 },           // low angle "his body"
    { t: w(17), a: 'root', p0: [1.6, 0.4, 2.2], p1: [1.4, 0.5, 2.0], l: [0, 1.1, 0], fov: 40 },                         // height bar
    { t: w(22), a: 'root', p0: [3.2, 0.9, 1.5], l: [0, 0.9, 0.6], fov: 40, fly: 0.5 },                                  // tracking beside the run
    { t: w(28), a: 'root', p0: [2.2, 0.5, 3.5], p1: [1.8, 0.45, 3.0], l: [0, 0.9, 0], fov: 34 },                        // front low, speed label
    { t: w(33), a: 'root', p0: [0.6, 2.4, -5.5], p1: [0.8, 2.2, -4.5], l: [0, 1.0, 3], fov: 40 },                       // from behind: defenders passed
    { t: w(41), a: 'root', p0: [1.8, 1.5, 2.6], p1: [1.5, 1.45, 2.2], l: [-0.4, 1.25, 0.3], fov: 36, cut: true },       // diet
    { t: w(50), a: 'plate', p0: [0.6, 0.35, 1.4], p1: [0.5, 0.3, 1.15], l: [0, 0, 0], fov: 34, fly: 0.5 },
    { t: w(57), a: 'root', p0: [2.4, 1.2, 4.2], p1: [2.0, 1.0, 3.2], l: [0, 1.0, 0], fov: 38, cut: true },            // run-up
    { t: T.kick - 0.55, a: 'root', p0: [1.4, 0.8, -2.8], p1: [1.2, 0.75, -2.4], l: [0, 0.75, 0.9], fov: 42, fly: 0.35 }, // strike, low behind
    { t: T.kick + 0.35, a: 'world', p0: [-1.5, 1.6, GZ - 6], p1: [-1.8, 1.7, GZ - 5], l: [-2.3, 1.6, GZ], fov: 40, fly: 0.3 },   // ball hits the net
    { t: w(70) + 0.2, a: 'world', p0: [0.5, 1.6, GZ - 8], p1: [0.4, 1.7, GZ - 7], l: [0, 1.6, GZ], fov: 44, fly: 0.4 },          // 36 counter
    { t: T.medi, a: 'root', p0: [1.5, 0.75, 3.6], p1: [0.7, 0.8, 2.9], l: [0, 0.5, 0], fov: 36, cut: true },                // meditation
  ];
  let lastP = null;
  const anchors = t => {
    const P = pose(t);
    const [bp] = ballAt(t, P); P.ball = t < T.juggle1 && builtinBall ? builtinBall.getWorldPosition(V(0, 0, 0)) : bp;
    P.plate = plate.position.clone().add(V(0, 1.3, 0)); lastP = P; return P;
  };
  const cam = shotCam(shots, anchors, END);

  // words -> 1-3 word chunks, breaking at punctuation
  const starts = [0]; let n = 0;
  for (let i = 1; i < words.length; i++) { n++; if (/[.,]$/.test(words[i - 1].w) || n >= 3 || (n >= 2 && words[i].s - words[i - 1].e > 0.25)) { starts.push(i); n = 0; } }

  const update = t => {
    const P = lastP && lastP._t === t ? lastP : anchors(t); P._t = t;
    // built-in ball only while juggling
    if (builtinBall) builtinBall.visible = t < T.juggle1;
    const [bp, spin] = ballAt(t, P); ball.position.copy(bp); ball.rotation.x = spin; ball.visible = t >= T.juggle1;
    // shadows follow him
    key.target.position.copy(P.root); key.position.copy(P.root).add(V(-14, 26, -10)); key.target.updateMatrixWorld();
    // net bulge where the ball hits
    { const a = t - T.kick - 0.75, k = a > 0 ? Math.exp(-a * 3) * Math.sin(Math.min(a * 9, Math.PI / 2 + a * 14)) : 0; const p = netGeo.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = netBase[i * 3], y = netBase[i * 3 + 1], d2 = (x + 2.6) ** 2 + (y - 0.8) ** 2; p.setZ(i, netBase[i * 3 + 2] + 0.7 * k * Math.exp(-d2 / 1.2)); } p.needsUpdate = true; }
    // defenders
    for (const d of defs) { const z = d.z0 + Math.max(0, t - T.run0) * 5.2; d.d.position.set(d.x, 0, z); d.mx.setTime(t * 1.1); d.d.visible = t >= T.run0 && t < T.run1; }
    // crowd bounce (more after the goal)
    const hype = 0.05 + 0.25 * pulse(t, T.kick + 0.7, T.medi + 3, 0.3);
    crowdBase.forEach((b, i) => { m4.compose(V(b.p.x, b.p.y + Math.max(0, Math.sin(t * b.sp + b.ph)) * hype, b.p.z), b.q, V(1, 1, 1)); crowd.setMatrixAt(i, m4); });
    crowd.instanceMatrix.needsUpdate = true;
    for (const f of flashes) { const x = (t * 1.7 + f.userData.ph) % 3.1; f.material.opacity = x < 0.08 ? 1 - x / 0.08 : 0; }
    drawLED(t);
    // height bar (words 17..22)
    const hb = pulse(t, w(18) - 0.2, T.run0, 0.2), grow = smooth(seg(t, w(18), w(20)));
    hBarMat.opacity = hb * 0.95; hBar.scale.y = Math.max(0.001, 1.95 * grow); hBar.position.set(P.root.x - 0.55, 0.975 * grow, P.root.z); hCap.position.set(P.root.x - 0.55, 1.95 * grow, P.root.z);
    hLbl.position.set(P.root.x - 0.6, 1.95 * grow + 0.2, P.root.z); hLbl.material.opacity = hb * smooth(seg(t, w(19), w(19) + 0.2));
    spLbl.position.set(P.root.x - 0.1, 2.35, P.root.z + 0.3); spLbl.material.opacity = pulse(t, w(29) - 0.05, w(33), 0.15); spLbl.scale.setScalar(1).multiply(V(1.6, 0.4, 1)).multiplyScalar(outBack(seg(t, w(29) - 0.05, w(29) + 0.25)));
    plate.visible = t >= T.diet0 && t < T.diet1 + 0.2; plate.position.y = lerp(-1.4, 0, outBack(seg(t, w(49), w(50)), 1.3));
    
    goalsL.position.set(0, 3.3, GZ - 0.5); goalsL.material.opacity = pulse(t, w(69), T.medi, 0.12); goalsL.scale.set(1.5, 1.125, 1).multiplyScalar(0.3 + 0.7 * outBack(seg(t, w(69), w(69) + 0.35)));
    recL.position.set(0, 2.45, GZ - 0.5); recL.material.opacity = pulse(t, w(72), T.medi, 0.12);
  };

  const sfx = [];
  for (const s of shots.slice(1)) if (!s.cut) sfx.push({ t: s.t - 0.06, s: 'swish', g: 0.16 });
  sfx.push({ t: T.kick, s: 'thud', g: 0.7 }, { t: T.kick + 0.75, s: 'splash', g: 0.25 }, { t: T.kick + 0.8, s: 'rain', d: 3.5, g: 0.35 }, { t: T.medi, s: 'chime', g: 0.3 });

  return {
    duration: END, cam, update, chunks: chunks(words, starts), noWatermark: true, handle: '',
    grade: { grain: 0.01, vig: 0.2 },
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
