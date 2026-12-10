// Page runtime: builds the episode, then renders any time t on demand (window.renderAt) or plays live (?play).
import { THREE, clamp, makeEnv } from './lib.js';
import { loadAssets, A } from './assets.js';
import { Post } from './post.js';
import { Overlay } from './overlay.js';

const q = new URLSearchParams(location.search);
const EP = q.get('ep') || 'glass', W = +(q.get('w') || 1080), H = +(q.get('h') || 1920);
const glc = document.getElementById('gl'), uic = document.getElementById('ui');
for (const c of [glc, uic]) { c.style.width = W + 'px'; c.style.height = H + 'px'; }

const font = new FontFace('Montserrat', 'url(/engine/fonts/Montserrat-VF.ttf)', { weight: '100 900' });
await font.load(); document.fonts.add(font);
const font2 = new FontFace('Nunito', 'url(/engine/fonts/Nunito-900.woff2)', { weight: '900' });
await font2.load(); document.fonts.add(font2);
const words = (await (await fetch(`/episodes/${EP}/words.json`)).json());

const renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, W / H, 0.02, 700);
const mod = await import(`/episodes/${EP}/episode.js`);
const LITE = q.has('lite');   // ?lite: no post, no assets (fast previews)
if (!LITE) await loadAssets(renderer);
const film = await mod.build({ scene, camera, renderer, words: words.words, W, H, A });
const yard = scene.userData.yard;
if (A.hdriTex && yard) {   // photographed sky: background + image-based light, rotated so its sun sits where our key light is
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromEquirectangular(A.hdriTex).texture; scene.background = A.hdriTex; pm.dispose();
  const want = yard.sun.position.clone().sub(yard.sun.target.position).normalize();
  const th = Math.atan2(want.z, want.x) - Math.atan2(A.sunDir.z, A.sunDir.x);
  scene.backgroundRotation.set(0, th, 0); scene.environmentRotation.set(0, th, 0);
  const el = Math.max(0.45, Math.asin(A.sunDir.y)), az = Math.atan2(want.z, want.x);
  yard.sunDir = new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
  scene.environmentIntensity = 0.9; scene.backgroundIntensity = 1.0;
  if (film.cleanSky) { scene.background = null; yard.clouds.forEach(c => c.visible = false); }   // Zack D-style clean cyan sky
  else { yard.sky.visible = false; yard.clouds.forEach(c => c.visible = false); }
} else if (!scene.environment) makeEnv(renderer, scene);
const post = LITE ? null : new Post(renderer, scene, camera, W, H);
if (post && film.grade) Object.entries(film.grade).forEach(([k, v]) => { post.grade.uniforms[k].value = v; });
const ui = new Overlay(uic, W, H, { handle: film.handle });

// magnifier: zoom camera -> render target -> circle in a screen-space HUD pass
const rt = new THREE.WebGLRenderTarget(512, 512, { samples: 4 });
const hud = new THREE.Scene(), hudCam = new THREE.OrthographicCamera(0, W, H, 0, -1, 1);
const lensDisc = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshBasicMaterial({ map: rt.texture }));
hud.add(lensDisc);
const zoomCam = new THREE.PerspectiveCamera(20, 1, 0.005, 100);

const wordAt = t => {
  const ws = words.words; let i = -1;
  for (let k = 0; k < ws.length && ws[k].s <= t; k++) i = k;
  if (i < 0) return null;
  const w = ws[i], next = ws[i + 1];
  if (t > (next ? Math.min(next.s, w.e + 0.35) : w.e + 0.35)) return null;
  return { w: w.w, age: t - w.s };
};
const screen = (p) => { const v = new THREE.Vector3(...p).project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H, v.z]; };

// how many pixels the picture moves in one frame: sets the motion-blur sub-frame count
function motionPx(t) {
  const a = film.cam.at(t), b = film.cam.at(t + 1 / 30);
  const da = a.look.clone().sub(a.pos).normalize().angleTo(b.look.clone().sub(b.pos).normalize());
  const dp = a.pos.distanceTo(b.pos) / Math.max(0.3, a.pos.distanceTo(a.look));
  return (da + dp) / (a.fov * Math.PI / 180) * H;
}
function pose(t) {
  film.update(t); film.cam.apply(camera, t);
  if (yard) {   // keep a tight, sharp shadow map around whatever the camera looks at
    const look = film.cam.at(t).look, texel = 8 / 2048;
    const c = new THREE.Vector3(Math.round(look.x / texel) * texel, 0, Math.round(look.z / texel) * texel);
    yard.sun.target.position.copy(c); yard.sun.position.copy(c).addScaledVector(yard.sunDir || yard.sun.userData.dir, 25);
    Object.assign(yard.sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 }); yard.sun.shadow.camera.updateProjectionMatrix();
  }
  scene.updateMatrixWorld();
}
function renderAt(t) {
  if (post) {
    const p = film.cam.at(t), dist = p.pos.distanceTo(p.look);
    if (film.maxblur && post.dof) post.dof.uniforms.maxblur.value = film.maxblur(t);
    post.focus(film.focus ? film.focus(t, dist) : dist, clamp(0.005 / dist, 0.0004, 0.003) * (film.aperture ? film.aperture(t) : 1));
    const px = motionPx(t) + (film.blur || []).some(([a, b]) => t >= a && t < b) * 12;
    const n = px > 22 ? 5 : px > 7 ? 3 : 1, shutter = 0.5 / 30;
    post.draw(n, i => pose(n === 1 ? t : t + ((i + 0.5) / n - 0.5) * shutter), Math.round(t * 30));
    pose(t);   // overlays and lens are drawn for the frame's own time
  } else { pose(t); renderer.autoClear = true; renderer.setRenderTarget(null); renderer.render(scene, camera); }
  const lenses = (film.lens || []).filter(l => t >= l.t0 && t < l.t1);
  for (const l of lenses) {
    zoomCam.position.set(...l.pos); zoomCam.lookAt(...l.look); zoomCam.fov = l.fov || 14; zoomCam.updateProjectionMatrix();
    renderer.setRenderTarget(rt); renderer.render(scene, zoomCam); renderer.setRenderTarget(null);
    const k = Math.min(1, (t - l.t0) / 0.25), r = l.r * W * (k < 1 ? k * (1.2 - 0.2 * k) : 1);
    lensDisc.position.set(l.x * W, (1 - l.y) * H, 0); lensDisc.scale.set(r, r, 1);
    renderer.autoClear = false; renderer.clearDepth(); renderer.render(hud, hudCam); renderer.autoClear = true;
  }
  // ---- 2D layer
  ui.clear(); if (!post) ui.vignette(0.22);
  for (const f of film.flashes || []) { const a = t - f.t; if (a >= 0 && a < (f.dur || 0.25)) ui.flash((1 - a / (f.dur || 0.25)) * (f.a || 0.7), f.color); }
  for (const l of lenses) ui.lens(l.x * W, l.y * H, l.r * W, t - l.t0);
  for (const a of film.arrows || []) if (t >= a.t0 && t < a.t1) {
    const p = screen(typeof a.at === 'function' ? a.at(t) : a.at);
    if (p[2] < 1) ui.arrow(p[0] - (a.gap ?? 12), p[1] - (a.gap ?? 12), a.ang ?? Math.PI / 4, t - a.t0);
  }
  for (const l of film.labels || []) if (t >= l.t0 && t < l.t1) ui.label(l.text, t - l.t0, l.t1 - t, l);
  for (const s of film.stamps || []) if (t >= s.t0 && t < s.t1) ui.stamp(s.text, t - s.t0, s);
  if (film.chunks) {   // phrase captions (1-3 words), Zack D style: shown from the chunk's first word until the next chunk
    const ch = film.chunks.find(c => t >= c.t0 && t < c.t1); if (ch) ui.captionZ(ch.text, film.captionY ?? 0.78);
  } else { const w = wordAt(t); if (w && !(film.noCaption || []).some(([a, b]) => t >= a && t < b)) ui.caption(w.w, w.age, film.captionY); }
  if (film.draw2d) film.draw2d(ui, t);
  if (!film.noWatermark) ui.watermark();
}

window.FILM = { duration: film.duration, fps: 30, W, H, sfx: film.sfx || [], music: film.music || {} };
window.renderAt = t => { renderAt(t); return true; };
if (q.has('play')) {   // live preview with sound in a normal browser
  const au = new Audio(`/episodes/${EP}/${q.get('audio') || 'mix.wav'}`); let t0 = null;
  document.body.onclick = () => { au.currentTime = 0; au.play(); t0 = performance.now(); };
  const loop = () => { renderAt(t0 === null ? 0 : (performance.now() - t0) / 1000 % film.duration); requestAnimationFrame(loop); };
  loop();
} else renderAt(+(q.get('t') || 0));
window.READY = true;
