// Loads the Poly Haven assets (process3d/ph/, fetched by tools/fetch_assets.py) before an episode is built.
// Everything is optional: a missing file yields null and the episode falls back to its procedural version.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

export const A = { tex: {}, models: {}, people: {}, hdri: null, hdriTex: null, sunDir: null };

const ok = async url => { try { const r = await fetch(url, { method: 'HEAD' }); return r.ok; } catch { return false; } };

export async function loadAssets(renderer, manifest = null) {
  if (!manifest) { try { manifest = await (await fetch('/assets.json')).json(); } catch { return A; } }
  const tl = new THREE.TextureLoader(), gl = new GLTFLoader(), jobs = [];
  for (const t of manifest.textures || []) jobs.push((async () => {
    if (!await ok(`/ph/tex/${t}/diff.jpg`)) return;
    const [diff, nor, rough] = await Promise.all(['diff', 'nor', 'rough'].map(k => tl.loadAsync(`/ph/tex/${t}/${k}.jpg`).catch(() => null)));
    diff.colorSpace = THREE.SRGBColorSpace;
    for (const x of [diff, nor, rough]) if (x) { x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 8; }
    A.tex[t] = { diff, nor, rough };
  })());
  for (const m of manifest.models || []) jobs.push((async () => {
    const url = `/ph/models/${m}/${m}.gltf`; if (!await ok(url)) return;
    const g = await gl.loadAsync(url); A.models[m] = g.scene;
  })());
  for (const n of Object.keys(manifest.people || {})) jobs.push((async () => {
    const url = `/ph/people/${n}.glb`; if (!await ok(url)) return;
    A.people[n] = await gl.loadAsync(url);
  })());
  for (const h of (manifest.hdris || []).slice(0, 1)) jobs.push((async () => {
    const url = `/ph/hdri/${h}.hdr`; if (!await ok(url)) return;
    const tex = await new RGBELoader().loadAsync(url); tex.mapping = THREE.EquirectangularReflectionMapping;
    A.hdriTex = tex; A.sunDir = brightest(tex);
  })());
  await Promise.all(jobs);
  return A;
}

// direction of the sun in an equirect HDR (the brightest texel), so the key light matches the sky
function brightest(tex) {
  const { data, width, height } = tex.image; let best = -1, bi = 0;
  const half = data instanceof Uint16Array, f = half ? THREE.DataUtils.fromHalfFloat : x => x, st = data.length / (width * height);
  for (let i = 0; i < width * height / 2; i++) {   // upper half only: the sun is above the horizon
    const l = f(data[i * st]) + f(data[i * st + 1]) + f(data[i * st + 2]);
    if (l > best) { best = l; bi = i; }
  }
  // three's equirect lookup: u = atan(z, x) / 2pi + 0.5, v = asin(y) / pi + 0.5; row 0 is the top (flipY)
  const u = (bi % width + 0.5) / width, v = 1 - (Math.floor(bi / width) + 0.5) / height;
  const phi = (u - 0.5) * Math.PI * 2, lat = (v - 0.5) * Math.PI;
  return new THREE.Vector3(Math.cos(lat) * Math.cos(phi), Math.sin(lat), Math.cos(lat) * Math.sin(phi)).normalize();
}

// PBR material from a fetched texture set, or the fallback material when it's missing
export function pbr(name, { repeat = [1, 1], color = '#ffffff', rough = 1, metal = 0, normal = 1, fallback = null, extra = {} } = {}) {
  const t = A.tex[name];
  if (!t) return fallback || new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
  const c = x => { if (!x) return null; const y = x.clone(); y.repeat.set(...repeat); y.needsUpdate = true; return y; };
  return new THREE.MeshStandardMaterial({ map: c(t.diff), normalMap: c(t.nor), roughnessMap: c(t.rough), color, roughness: rough, metalness: metal,
    normalScale: new THREE.Vector2(normal, normal), ...extra });
}

// a clone of a fetched model scaled to `height` (or `width`) metres, base on y = 0, centred in x/z
export function model(name, parent, { pos = [0, 0, 0], height = null, width = null, rotY = 0, shadows = true, tint = null } = {}) {
  const src = A.models[name]; if (!src) return null;
  const inner = src.clone(true), g = new THREE.Group();
  const box = new THREE.Box3().setFromObject(inner), size = box.getSize(new THREE.Vector3());
  const s = height ? height / size.y : width ? width / Math.max(size.x, size.z) : 1;
  inner.scale.setScalar(s);
  inner.position.set(-(box.min.x + size.x / 2) * s, -box.min.y * s, -(box.min.z + size.z / 2) * s);
  inner.traverse(o => { if (o.isMesh) { o.castShadow = shadows; o.receiveShadow = true; if (tint) { o.material = o.material.clone(); o.material.color.multiply(new THREE.Color(tint)); } } });
  g.add(inner); g.position.set(...pos); g.rotation.y = rotY; g.userData.size = size.multiplyScalar(s);
  if (parent) parent.add(g);
  return g;
}
