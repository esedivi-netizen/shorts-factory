// Page runtime: builds the episode, then renders any time t on demand (window.renderAt) or plays live (?play).
import { THREE, clamp, makeEnv } from './lib.js';
import { Overlay } from './overlay.js';

const q = new URLSearchParams(location.search);
const EP = q.get('ep') || 'glass', W = +(q.get('w') || 1080), H = +(q.get('h') || 1920);
const glc = document.getElementById('gl'), uic = document.getElementById('ui');
for (const c of [glc, uic]) { c.style.width = W + 'px'; c.style.height = H + 'px'; }

const font = new FontFace('Montserrat', 'url(/engine/fonts/Montserrat-VF.ttf)', { weight: '100 900' });
await font.load(); document.fonts.add(font);
const words = (await (await fetch(`/episodes/${EP}/words.json`)).json());

const renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, W / H, 0.02, 700);
const mod = await import(`/episodes/${EP}/episode.js`);
const film = mod.build({ scene, camera, renderer, words: words.words, W, H });
if (!scene.environment) makeEnv(renderer, scene);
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

function renderAt(t) {
  film.update(t);
  film.cam.apply(camera, t);
  scene.updateMatrixWorld();
  renderer.autoClear = true; renderer.setRenderTarget(null); renderer.render(scene, camera);
  const lenses = (film.lens || []).filter(l => t >= l.t0 && t < l.t1);
  for (const l of lenses) {
    zoomCam.position.set(...l.pos); zoomCam.lookAt(...l.look); zoomCam.fov = l.fov || 14; zoomCam.updateProjectionMatrix();
    renderer.setRenderTarget(rt); renderer.render(scene, zoomCam); renderer.setRenderTarget(null);
    const k = Math.min(1, (t - l.t0) / 0.25), r = l.r * W * (k < 1 ? k * (1.2 - 0.2 * k) : 1);
    lensDisc.position.set(l.x * W, (1 - l.y) * H, 0); lensDisc.scale.set(r, r, 1);
    renderer.autoClear = false; renderer.clearDepth(); renderer.render(hud, hudCam); renderer.autoClear = true;
  }
  // ---- 2D layer
  ui.clear(); ui.vignette(0.22);
  for (const f of film.flashes || []) { const a = t - f.t; if (a >= 0 && a < (f.dur || 0.25)) ui.flash((1 - a / (f.dur || 0.25)) * (f.a || 0.7), f.color); }
  for (const l of lenses) ui.lens(l.x * W, l.y * H, l.r * W, t - l.t0);
  for (const a of film.arrows || []) if (t >= a.t0 && t < a.t1) {
    const p = screen(typeof a.at === 'function' ? a.at(t) : a.at);
    if (p[2] < 1) ui.arrow(p[0] - (a.gap ?? 12), p[1] - (a.gap ?? 12), a.ang ?? Math.PI / 4, t - a.t0);
  }
  for (const l of film.labels || []) if (t >= l.t0 && t < l.t1) ui.label(l.text, t - l.t0, l.t1 - t, l);
  for (const s of film.stamps || []) if (t >= s.t0 && t < s.t1) ui.stamp(s.text, t - s.t0, s);
  const w = wordAt(t); if (w && !(film.noCaption || []).some(([a, b]) => t >= a && t < b)) ui.caption(w.w, w.age, film.captionY);
  ui.watermark();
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
