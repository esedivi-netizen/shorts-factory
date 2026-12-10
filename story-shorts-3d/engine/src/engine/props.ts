// Procedural props, each built to real size in metres. Origin = floor centre, front faces +z.
// Every prop is registered in PROPS by name so film.json can place it: { "prop": "wall_clock", "at": [x,y,z], "rot": 0, "opts": {...} }.
// Text on props (door signs, scoreboards, calendars) is painted with paint.ts and shown with an unlit material.
import * as THREE from "three";
import { B, Bf, C, S, P, T, M, glow, printed, group, onTick, lampLight, V3 } from "./kit";
import { NOINK } from "./ink";
import { sign, screen, picture, wood, tufted, crowd as crowdTex, blob, FONT, tone } from "./paint";

type O = Record<string, any>;
const deg = (d: number) => (d * Math.PI) / 180;
const INK = "#1d1b24";

// ------------------------------------------------------------------ office
export const desk = (o: O = {}) => {
  const w = o.w ?? 1.4, d = o.d ?? 0.72, h = o.h ?? 0.75, top = M(o.top ?? "#e9e6df"), body = M(o.color ?? "#c9cbd3");
  const g = group(Bf(w, 0.05, d, top, [0, h - 0.05, 0], [0, 0, 0], 0.015));
  if (o.drawers !== false) {
    g.add(Bf(0.42, h - 0.05, d - 0.04, body, [w / 2 - 0.23, 0, 0]));
    for (let i = 0; i < 3; i++) g.add(Bf(0.36, 0.17, 0.01, M(tone(o.color ?? "#c9cbd3", 0.92)), [w / 2 - 0.23, 0.08 + i * 0.21, d / 2 - 0.015]));
    g.add(Bf(0.04, h - 0.05, d - 0.06, body, [-w / 2 + 0.04, 0, 0]));
  } else {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(Bf(0.045, h - 0.05, 0.045, M(INK), [sx * (w / 2 - 0.05), 0, sz * (d / 2 - 0.05)]));
  }
  g.add(Bf(w - 0.5, 0.35, 0.02, body, [-0.2, h - 0.42, -d / 2 + 0.05]));
  if (o.monitor) g.add(placed(monitor({ screen: o.screen ?? "#4f8fe0" }), [-0.15, h, -0.12]));
  if (o.keyboard !== false && o.monitor) g.add(Bf(0.42, 0.02, 0.14, M("#3b3f4d"), [-0.15, h, 0.14], [0, 0, 0], 0.005));
  if (o.papers) g.add(Bf(0.3, 0.04, 0.22, M("#f6f4ee"), [0.38, h, 0.05], [0, 0.2, 0]));
  if (o.mug) g.add(C(0.04, 0.035, 0.1, M(o.mug === true ? "#e2553c" : o.mug), [0.5, h + 0.05, -0.15]));
  if (o.nameplate) { const t = sign(o.nameplate, { bg: "#f7f3e6", fg: "#24324a", w: 512, h: 128 }); g.add(B(0.3, 0.075, 0.012, printed(t), [0.15, h + 0.045, d / 2 - 0.08], [deg(-15), 0, 0])); }
  if (o.tray) g.add(placed(tray({ label: typeof o.tray === "string" ? o.tray : undefined }), [0.3, h, -0.1]));
  if (o.plant) g.add(placed(plant({ s: 0.45 }), [w / 2 - 0.18, h, -0.18]));
  return g;
};
const placed = (o: THREE.Object3D, p: V3, rotY = 0) => { o.position.set(...p); o.rotation.y = deg(rotY); return o; };

export const monitor = (o: O = {}) => {
  const scr = screen(o.screen ?? "#4f8fe0", o.kind ?? "ui");
  return group(
    Bf(0.2, 0.02, 0.16, M("#2b2e38"), [0, 0, 0]),
    Bf(0.04, 0.22, 0.04, M("#2b2e38"), [0, 0, -0.02]),
    B(0.56, 0.36, 0.035, M("#2b2e38"), [0, 0.4, 0], [0, 0, 0], 0.01),
    P(0.52, 0.32, glow("#ffffff", o.glow ?? 1.15, scr), [0, 0.4, 0.019]),
  );
};

export const tray = (o: O = {}) => { // a desk in-tray with the reference's spiderweb "TO DO" joke option
  const g = group(Bf(0.36, 0.08, 0.26, M(o.color ?? "#2f6fd6"), [0, 0, 0], [0, 0, 0], 0.01));
  if (o.label) g.add(P(0.2, 0.05, printed(sign(o.label, { bg: o.color ?? "#2f6fd6", fg: "#ffffff", w: 256, h: 64 })), [0.06, 0.04, 0.131]));
  return g;
};

export const officeChair = (o: O = {}) => {
  const c = M(o.color ?? "#3b4150"), k = M(INK);
  const g = group(
    C(0.03, 0.03, 0.36, k, [0, 0.2, 0]),
    Bf(0.5, 0.08, 0.48, c, [0, 0.42, 0], [0, 0, 0], 0.03),
    Bf(0.46, 0.55, 0.07, c, [0, 0.55, -0.24], [deg(-8), 0, 0], 0.03),
  );
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; g.add(B(0.3, 0.03, 0.04, k, [Math.sin(a) * 0.15, 0.04, Math.cos(a) * 0.15], [0, a + Math.PI / 2, 0])); }
  for (const s of [-1, 1]) g.add(Bf(0.04, 0.2, 0.3, k, [s * 0.27, 0.48, 0]));
  return g;
};

export const chair = (o: O = {}) => {
  const c = M(o.color ?? "#9a6a43"), g = group(Bf(0.46, 0.05, 0.44, c, [0, 0.44, 0], [0, 0, 0], 0.01), Bf(0.46, 0.5, 0.05, c, [0, 0.49, -0.2], [0, 0, 0], 0.01));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(Bf(0.04, 0.44, 0.04, c, [sx * 0.2, 0, sz * 0.19]));
  return g;
};

export const table = (o: O = {}) => {
  const w = o.w ?? 1.6, d = o.d ?? 0.9, h = o.h ?? 0.76, c = M(o.color ?? "#a8744a");
  const g = group(Bf(w, 0.06, d, o.cloth ? M(o.cloth) : c, [0, h - 0.06, 0], [0, 0, 0], 0.015));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(Bf(0.07, h - 0.06, 0.07, c, [sx * (w / 2 - 0.08), 0, sz * (d / 2 - 0.08)]));
  return g;
};

/** door in a frame; `open` 0..1 (animated with `openAt` [t0,t1] seconds); sign text taped to it */
export const door = (o: O = {}) => {
  const w = o.w ?? 0.92, h = o.h ?? 2.08, frame = M(o.frame ?? "#e9ecf1"), leaf = M(o.color ?? "#9fc0dd");
  const g = group(Bf(0.08, h + 0.08, 0.14, frame, [-w / 2 - 0.04, 0, 0]), Bf(0.08, h + 0.08, 0.14, frame, [w / 2 + 0.04, 0, 0]), Bf(w + 0.16, 0.08, 0.14, frame, [0, h, 0]));
  const hinge = new THREE.Group(); hinge.position.set(-w / 2, 0, 0); g.add(hinge);
  const lf = group(Bf(w, h, 0.045, leaf, [w / 2, 0, 0], [0, 0, 0], 0.008));
  if (o.window !== false) lf.add(Bf(w * 0.34, h * 0.26, 0.05, glow(o.glass ?? "#bfe0f0", 1.0), [w / 2, h * 0.62, 0]));
  lf.add(B(0.13, 0.03, 0.05, M("#b8bcc6"), [w - 0.12, h * 0.47, 0.045]));
  lf.add(B(0.18, 0.045, 0.012, M("#c79a3a"), [w / 2, h * 0.38, 0.03]));
  if (o.sign) lf.add(P(w * 0.62, w * 0.34, printed(sign(o.sign, { bg: "#ffffff", fg: o.signColor ?? "#1f4f9a", border: o.signBorder ?? "#1f4f9a", tape: true, sub: o.signSub, w: 512, h: 280 })), [w / 2, h * 0.46, 0.026]));
  hinge.add(lf);
  const set = (u: number) => { hinge.rotation.y = -deg(100) * u; };
  set(o.open ?? 0);
  if (o.openAt) onTick(g, (t) => { const [a, b] = o.openAt; const u = Math.min(1, Math.max(0, (t - a) / (b - a))); set(u * u * (3 - 2 * u) * (o.openTo ?? 1)); });
  return g;
};

/** wall clock: real hands, `time` "h:mm" at t = 0, `speed` x real time (60 = a minute per second, for time-lapses) */
export const wallClock = (o: O = {}) => {
  const r = o.r ?? 0.22, rim = M(o.rim ?? "#d63a3a"), face = M("#fbfaf6", { flat: true });
  const g = group(C(r, r, 0.05, rim, [0, 0, 0], 40, [deg(90), 0, 0]), C(r * 0.88, r * 0.88, 0.052, face, [0, 0, 0.002], 40, [deg(90), 0, 0]));
  const tick = new THREE.Group(); g.add(tick);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; tick.add(B(i % 3 ? 0.012 : 0.02, i % 3 ? 0.04 : 0.06, 0.01, M(INK, { flat: true }), [Math.sin(a) * r * 0.74, Math.cos(a) * r * 0.74, 0.03], [0, 0, -a])); }
  const hand = (len: number, w: number, col: string, z: number) => { const p = new THREE.Group(); p.add(B(w, len, 0.01, M(col, { flat: true }), [0, len / 2 - 0.02, 0])); p.position.z = z; g.add(p); return p; };
  const hh = hand(r * 0.48, 0.025, INK, 0.035), mh = hand(r * 0.7, 0.018, INK, 0.04), sh = hand(r * 0.76, 0.006, "#d63a3a", 0.045);
  g.add(C(0.015, 0.015, 0.02, M(INK, { flat: true }), [0, 0, 0.048], 12, [deg(90), 0, 0]));
  const [H, Mi] = String(o.time ?? "9:00").split(":").map(Number), speed = o.speed ?? 1;
  onTick(g, (t) => { const s = (H * 3600 + Mi * 60) + t * speed; sh.rotation.z = -((s % 60) / 60) * Math.PI * 2; mh.rotation.z = -((s % 3600) / 3600) * Math.PI * 2; hh.rotation.z = -((s % 43200) / 43200) * Math.PI * 2; });
  return g;
};

export const wallCalendar = (o: O = {}) => {
  const t = sign(String(o.day ?? "7"), { lines: [String(o.day ?? "7")], bg: "#ffffff", fg: "#1a1a2a", w: 256, h: 300, size: 150, sub: o.month ?? "MON", subCol: "#d33a2c" });
  return group(B(0.26, 0.3, 0.01, printed(t), [0, 0, 0]), B(0.26, 0.06, 0.012, M("#d33a2c"), [0, 0.17, 0.001]));
};

export const window_ = (o: O = {}) => {
  const w = o.w ?? 1.4, h = o.h ?? 1.3, f = M(o.frame ?? "#eef0f4"), view = o.view ?? "sky";
  const col = view === "night" ? "#2c3a7a" : view === "sunset" ? "#f2a77a" : "#a9d2f2";
  const g = group(P(w, h, glow(col, view === "night" ? 1.0 : 1.25, view === "city" || view === "night" ? cityTex(view === "night") : undefined), [0, h / 2, -0.02]));
  for (const x of [-w / 2, 0, w / 2]) g.add(Bf(0.06, h, 0.08, f, [x, 0, 0]));
  for (const y of [0, h / 2, h]) g.add(B(w + 0.06, 0.06, 0.08, f, [0, y, 0]));
  g.add(B(w + 0.2, 0.05, 0.2, f, [0, -0.02, 0.06]));
  return g;
};
const cityTex = (night: boolean) => {
  const key = `city${night}`;
  const c = document.createElement("canvas"); c.width = 512; c.height = 512; const g = c.getContext("2d")!;
  const sky = g.createLinearGradient(0, 0, 0, 512); sky.addColorStop(0, night ? "#1b2560" : "#8ec5ea"); sky.addColorStop(1, night ? "#e0856a" : "#cfe6f6");
  g.fillStyle = sky; g.fillRect(0, 0, 512, 512);
  let x = 0; let s = 7; const r = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  while (x < 512) { const bw = 40 + r() * 70, bh = 150 + r() * 300; g.fillStyle = night ? "#232a55" : "#9fb3cc"; g.fillRect(x, 512 - bh, bw, bh);
    for (let yy = 512 - bh + 12; yy < 500; yy += 22) for (let xx = x + 8; xx < x + bw - 10; xx += 16) if (r() < (night ? 0.45 : 0.8)) { g.fillStyle = night ? "#ffd27a" : "#e4f0fa"; g.fillRect(xx, yy, 8, 12); }
    x += bw + 6; }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.name = key; return t;
};

export const bookshelf = (o: O = {}) => {
  const w = o.w ?? 1.0, h = o.h ?? 1.9, d = 0.34, c = M(o.color ?? "#8a5a3a"), n = o.shelves ?? 5;
  const g = group(Bf(w, 0.04, d, c, [0, 0, 0]), Bf(w, 0.04, d, c, [0, h - 0.04, 0]), Bf(0.04, h, d, c, [-w / 2 + 0.02, 0, 0]), Bf(0.04, h, d, c, [w / 2 - 0.02, 0, 0]), Bf(w, h, 0.02, M(tone(o.color ?? "#8a5a3a", 0.7)), [0, 0, -d / 2 + 0.01]));
  const cols = ["#d4483b", "#3a6fc4", "#e3b53e", "#4f9a5a", "#7a4fa8", "#e07a3a", "#2f8f9a", "#f2efe6"];
  let s = 3; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < n; i++) {
    const y = 0.04 + (i * (h - 0.08)) / n; g.add(Bf(w - 0.06, 0.03, d - 0.02, c, [0, y, 0]));
    if (o.empty) continue;
    let x = -w / 2 + 0.06;
    while (x < w / 2 - 0.1) { const bw = 0.03 + r() * 0.05, bh = (h / n) * (0.55 + r() * 0.3); if (r() < 0.12) { x += 0.08; continue; } g.add(Bf(bw, bh, 0.22, M(cols[Math.floor(r() * cols.length)]), [x + bw / 2, y + 0.03, 0.01])); x += bw + 0.005; }
  }
  return g;
};

export const plant = (o: O = {}) => {
  const s = o.s ?? 1, leaf = M(o.leaf ?? "#4f9a4a"), g = group(C(0.17 * s, 0.13 * s, 0.32 * s, M(o.pot ?? "#d9744a"), [0, 0.16 * s, 0]));
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; g.add(S(0.13 * s, leaf, [Math.sin(a) * 0.1 * s, (0.48 + (i % 3) * 0.12) * s, Math.cos(a) * 0.1 * s], [1, 1.5, 0.55])); }
  g.add(S(0.15 * s, leaf, [0, 0.72 * s, 0], [1, 1.3, 1]));
  return g;
};
export const cactus = (o: O = {}) => group(C(0.06, 0.05, 0.08, M("#d9744a"), [0, 0.04, 0]), C(0.035, 0.035, 0.14, M("#4f9a4a"), [0, 0.15, 0]), S(0.035, M("#4f9a4a"), [0, 0.22, 0]));

export const box = (o: O = {}) => {
  const w = o.w ?? 0.5, h = o.h ?? 0.38, d = o.d ?? 0.4, c = M(o.color ?? "#c99a62");
  const g = group(Bf(w, h, d, c, [0, 0, 0], [0, 0, 0], 0.01), Bf(w + 0.002, 0.012, 0.08, M("#e7d2a6"), [0, h - 0.006, 0]));
  if (o.label) g.add(P(w * 0.6, h * 0.35, printed(sign(o.label, { bg: "#f3e6c8", fg: "#3a2a1a", w: 256, h: 128 })), [0, h * 0.5, d / 2 + 0.003]));
  return g;
};
export const crate = (o: O = {}) => { const s = o.s ?? 0.6, w = M(wood(o.color ?? "#b07a45"), { key: "crate" + (o.color ?? "") }); return group(Bf(s, s, s, w, [0, 0, 0], [0, 0, 0], 0.01)); };

export const cabinet = (o: O = {}) => { const c = M(o.color ?? "#b8bcc6"), g = group(Bf(0.5, 1.3, 0.6, c, [0, 0, 0], [0, 0, 0], 0.01)); for (let i = 0; i < 4; i++) { g.add(Bf(0.44, 0.28, 0.01, M(tone(o.color ?? "#b8bcc6", 0.93)), [0, 0.04 + i * 0.32, 0.3])); g.add(B(0.12, 0.025, 0.03, M(INK), [0, 0.26 + i * 0.32, 0.31])); } return g; };

export const waterCooler = () => group(Bf(0.34, 0.95, 0.34, M("#eceff3"), [0, 0, 0], [0, 0, 0], 0.02), C(0.15, 0.15, 0.4, glow("#7fc4ef", 0.9), [0, 1.15, 0]), B(0.05, 0.05, 0.05, M("#3a6fc4"), [0, 0.75, 0.18]));
export const trashcan = (o: O = {}) => group(C(0.15, 0.12, 0.36, M(o.color ?? "#5a6070"), [0, 0.18, 0]));

export const whiteboard = (o: O = {}) => {
  const w = o.w ?? 1.6, h = o.h ?? 1.0, lines = (o.text ?? "").split("\n");
  const g = group(B(w + 0.06, h + 0.06, 0.03, M("#a9afbd"), [0, h / 2, 0]));
  g.add(P(w, h, printed(sign(o.text ?? "", { lines, bg: "#fbfbf8", fg: o.ink ?? "#1d2a50", w: 1024, h: Math.round(1024 * h / w), align: "left", weight: 700 })), [0, h / 2, 0.017]));
  if (o.legs) for (const s of [-1, 1]) g.add(Bf(0.04, 0.8, 0.04, M("#8a8f9c"), [s * w * 0.42, -0.8, 0]));
  return g;
};
export const corkboard = (o: O = {}) => {
  const w = o.w ?? 1.0, h = o.h ?? 0.7, g = group(B(w, h, 0.03, M("#c99a62"), [0, h / 2, 0]), B(w + 0.05, h + 0.05, 0.02, M("#8a5a3a"), [0, h / 2, -0.01]));
  const cols = ["#fff27a", "#ffffff", "#9fd6ff", "#ffb3c7"]; for (let i = 0; i < 6; i++) g.add(B(0.16, 0.13, 0.005, M(cols[i % 4]), [-w / 2 + 0.15 + (i % 3) * (w / 3), h * (i < 3 ? 0.7 : 0.3), 0.02], [0, 0, (i % 2 ? 1 : -1) * 0.08]));
  return g;
};
export const poster = (o: O = {}) => { const w = o.w ?? 0.6, h = o.h ?? 0.8; const tex = o.text ? sign(o.text, { bg: o.bg ?? "#f4efe2", fg: o.fg ?? "#c0392b", w: 384, h: 512, border: o.border ?? "#c0392b" }) : picture(o.kind ?? "landscape", o.seed ?? 1); return group(B(w + 0.06, h + 0.06, 0.02, M(o.frame ?? "#2b2b33"), [0, 0, 0]), P(w, h, printed(tex), [0, 0, 0.011])); };
export const fireAlarm = () => group(B(0.14, 0.18, 0.05, M("#d63a3a"), [0, 0, 0], [0, 0, 0], 0.01), S(0.03, glow("#ff5040", 2.0), [0, 0.13, 0.02]));
export const scroll = (o: O = {}) => { const t = sign(o.text ?? "誠", { bg: "#f1e7cf", fg: "#1a1410", w: 256, h: 512, size: o.size ?? 190, weight: 900 }); return group(P(0.5, 1.0, printed(t), [0, 0, 0]), C(0.02, 0.02, 0.6, M("#6a3a22"), [0, 0.52, 0.01], 12, [0, 0, deg(90)]), C(0.02, 0.02, 0.6, M("#6a3a22"), [0, -0.52, 0.01], 12, [0, 0, deg(90)])); };

/** desk lamp / floor lamp / ceiling pendant / wall sconce with a real light (warm pools at night) */
export const lamp = (o: O = {}) => {
  const kind = o.kind ?? "desk", col = o.light ?? "#ffc77a", I = o.intensity ?? 3, g = new THREE.Group();
  if (kind === "desk") { g.add(C(0.08, 0.09, 0.03, M(o.color ?? "#2f3340"), [0, 0.015, 0]), C(0.012, 0.012, 0.36, M(o.color ?? "#2f3340"), [0, 0.2, 0], 8, [0, 0, deg(10)]), C(0.05, 0.11, 0.12, M(o.shade ?? "#2f6f5a"), [-0.04, 0.4, 0.02], 20, [deg(20), 0, 0]), S(0.035, glow(col, 3), [-0.04, 0.36, 0.04])); g.add(lampLight(col, I, 3.2, [-0.04, 0.3, 0.06])); }
  if (kind === "pendant") { const drop = o.drop ?? 0.6; g.add(C(0.006, 0.006, drop, M(INK), [0, -drop / 2, 0], 6), C(0.06, 0.2, 0.16, M(o.shade ?? "#f2efe6"), [0, -drop - 0.06, 0], 24), S(0.05, glow(col, 3.2), [0, -drop - 0.12, 0])); g.add(lampLight(col, I, 6, [0, -drop - 0.25, 0])); }
  if (kind === "sconce") { g.add(B(0.08, 0.14, 0.04, M("#c79a3a"), [0, 0, 0]), C(0.1, 0.06, 0.14, M(o.shade ?? "#f2e3c4"), [0, 0.12, 0.08]), S(0.04, glow(col, 3), [0, 0.1, 0.08])); g.add(lampLight(col, I, 4, [0, 0.15, 0.25])); }
  if (kind === "floor") { g.add(C(0.14, 0.16, 0.03, M(INK), [0, 0.015, 0]), C(0.015, 0.015, 1.5, M(INK), [0, 0.76, 0], 8), C(0.13, 0.22, 0.28, M(o.shade ?? "#f2e3c4"), [0, 1.58, 0]), S(0.05, glow(col, 3), [0, 1.52, 0])); g.add(lampLight(col, I, 5, [0, 1.45, 0.1])); }
  if (kind === "panel") { g.add(B(1.2, 0.04, 0.6, glow("#f4f8ff", o.glow ?? 1.25), [0, 0, 0])); }
  if (kind === "torch") { g.add(C(0.03, 0.02, 0.4, M("#5a3a22"), [0, 0, 0], 8, [deg(25), 0, 0]), S(0.08, glow("#ffb347", 4), [0, 0.22, 0.09], [1, 1.6, 1])); g.add(lampLight("#ffa04a", I, 6, [0, 0.3, 0.3])); }
  return g;
};

export const sofa = (o: O = {}) => { const c = M(o.color ?? "#3f6fb5"); return group(Bf(1.9, 0.42, 0.85, c, [0, 0, 0], [0, 0, 0], 0.06), Bf(1.9, 0.5, 0.2, c, [0, 0.4, -0.33], [0, 0, 0], 0.06), Bf(0.2, 0.3, 0.85, c, [-0.85, 0.4, 0], [0, 0, 0], 0.06), Bf(0.2, 0.3, 0.85, c, [0.85, 0.4, 0], [0, 0, 0], 0.06)); };
export const bench = (o: O = {}) => { const c = M(o.color ?? "#2f5fa8"), g = group(Bf(o.w ?? 2, 0.06, 0.4, c, [0, 0.42, 0], [0, 0, 0], 0.01)); for (const s of [-1, 1]) g.add(Bf(0.05, 0.42, 0.35, M(INK), [s * ((o.w ?? 2) / 2 - 0.15), 0, 0])); return g; };

/** the big red button on a pedestal (hook props love it) */
export const redButton = (o: O = {}) => {
  const g = group(Bf(0.6, 0.9, 0.6, M(o.base ?? "#3b4150"), [0, 0, 0], [0, 0, 0], 0.03), Bf(0.5, 0.06, 0.5, M("#e8c23a"), [0, 0.9, 0]), C(0.17, 0.19, 0.06, M(INK), [0, 0.99, 0], 32), C(0.14, 0.15, 0.08, glow("#ff3b2f", 1.15), [0, 1.05, 0], 32));
  if (o.label) g.add(P(0.42, 0.13, printed(sign(o.label, { bg: "#e8c23a", fg: "#c0392b", w: 512, h: 160, sub: o.sub })), [0, 0.7, 0.302]));
  return g;
};

// ------------------------------------------------------------------ palace / history
export const throne = (o: O = {}) => {
  const gold = M(o.gold ?? "#d9a637"), red = M(tufted(o.cushion ?? "#b5232f"), { key: "throne" + (o.cushion ?? "") });
  const g = group(Bf(1.1, 0.5, 0.8, gold, [0, 0, 0], [0, 0, 0], 0.03), Bf(0.9, 0.12, 0.66, red, [0, 0.5, 0.04], [0, 0, 0], 0.04), Bf(1.0, 1.9, 0.16, gold, [0, 0.5, -0.34], [0, 0, 0], 0.04), Bf(0.8, 1.5, 0.06, red, [0, 0.66, -0.25], [0, 0, 0], 0.03));
  for (const s of [-1, 1]) { g.add(Bf(0.14, 0.35, 0.72, gold, [s * 0.5, 0.55, 0.0], [0, 0, 0], 0.03)); g.add(S(0.08, gold, [s * 0.5, 0.95, 0.33])); g.add(C(0.04, 0.06, 0.3, gold, [s * 0.42, 2.5, -0.34], 8)); g.add(S(0.07, gold, [s * 0.42, 2.7, -0.34])); }
  g.add(C(0.0, 0.25, 0.45, gold, [0, 2.6, -0.34], 4));
  return g;
};
export const pillar = (o: O = {}) => { const h = o.h ?? 6, c = M(o.color ?? "#cfc4b4"); return group(Bf(0.9, 0.3, 0.9, c, [0, 0, 0]), C(0.32, 0.36, h - 0.6, c, [0, h / 2, 0], 24), Bf(0.9, 0.3, 0.9, c, [0, h - 0.3, 0])); };
export const banner = (o: O = {}) => {
  const w = o.w ?? 0.9, h = o.h ?? 2.6, c = o.color ?? "#b5232f", em = o.emblem ?? "#e8c23a";
  const cv = document.createElement("canvas"); cv.width = 256; cv.height = 768; const g2 = cv.getContext("2d")!;
  g2.fillStyle = c; g2.fillRect(0, 0, 256, 768); g2.beginPath(); g2.moveTo(0, 690); g2.lineTo(128, 768); g2.lineTo(256, 690); g2.lineTo(256, 768); g2.lineTo(0, 768); g2.fillStyle = "rgba(0,0,0,0)"; g2.globalCompositeOperation = "destination-out"; g2.fill(); g2.globalCompositeOperation = "source-over";
  g2.strokeStyle = em; g2.lineWidth = 10; g2.strokeRect(18, 18, 220, 640); g2.fillStyle = em; g2.beginPath(); g2.arc(128, 300, 60, 0, 7); g2.fill(); g2.fillStyle = c; g2.font = `900 80px ${FONT}`; g2.textAlign = "center"; g2.textBaseline = "middle"; g2.fillText(o.symbol ?? "✦", 128, 304);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return group(P(w, h, M(t, { key: "banner" + c + em + (o.symbol ?? ""), side: THREE.DoubleSide, alphaTest: 0.5 }), [0, -h / 2, 0], [0, 0, 0], true), C(0.03, 0.03, w + 0.2, M("#c79a3a"), [0, 0.02, 0.02], 8, [0, 0, deg(90)]));
};
export const urn = (o: O = {}) => { const c = M(o.color ?? "#8a8f9c"); return group(C(0.35, 0.28, 0.2, c, [0, 0.1, 0], 32), S(0.6, c, [0, 0.75, 0], [1, 1.05, 1]), C(0.3, 0.4, 0.4, c, [0, 1.35, 0], 32), C(0.22, 0.3, 0.2, c, [0, 1.62, 0], 32)); };
export const goblet = (o: O = {}) => group(C(0.06, 0.04, 0.02, M("#d9a637"), [0, 0.01, 0]), C(0.012, 0.012, 0.12, M("#d9a637"), [0, 0.08, 0]), C(0.07, 0.03, 0.1, M("#d9a637"), [0, 0.19, 0]));
export const chest = (o: O = {}) => group(Bf(0.8, 0.45, 0.5, M(wood("#8a5a3a"), { key: "chest" }), [0, 0, 0], [0, 0, 0], 0.02), Bf(0.82, 0.18, 0.52, M("#8a5a3a"), [0, 0.45, 0], [0, 0, 0], 0.08), B(0.12, 0.14, 0.03, M("#d9a637"), [0, 0.45, 0.27]));

// ------------------------------------------------------------------ sport
/** a full-size goal with a real net: top, sides and a back panel that can BULGE (userData.net.bulge(x, y, amount) in
 *  goal-local metres; the ball module drives it). Front = +z, goal line at z = 0, net behind (-z). */
let NET_TEX: THREE.Texture | null = null;
const netTex = () => {
  if (NET_TEX) return NET_TEX;
  const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d")!;
  g.strokeStyle = "rgba(240,244,250,1)"; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 32); g.lineTo(32, 0); g.lineTo(64, 32); g.lineTo(32, 64); g.closePath(); g.stroke();
  NET_TEX = new THREE.CanvasTexture(c); NET_TEX.wrapS = NET_TEX.wrapT = THREE.RepeatWrapping; NET_TEX.colorSpace = THREE.SRGBColorSpace; return NET_TEX;
};
export const goal = (o: O = {}) => {
  const w = o.w ?? 7.32, h = o.h ?? 2.44, d = o.d ?? 1.8, white = M("#f7f7f2", { flat: true }), post = 0.06;
  const g = group(C(post, post, h, white, [-w / 2, h / 2, 0], 16), C(post, post, h, white, [w / 2, h / 2, 0], 16), C(post, post, w + 2 * post, white, [0, h, 0], 16, [0, 0, deg(90)]));
  for (const s of [-1, 1]) g.add(C(0.03, 0.03, Math.hypot(d, h), M("#d9dde4", { flat: true }), [s * w / 2, h / 2, -d / 2], 8, [Math.atan2(d, h), 0, 0]));
  const mat = (rx: number, ry: number) => { const t = netTex().clone(); t.needsUpdate = true; t.repeat.set(rx, ry); const m = new THREE.MeshLambertMaterial({ map: t, alphaTest: 0.35, side: THREE.DoubleSide, color: "#ffffff" }); return m; };
  const cell = 0.14;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 36, 14), mat(w / cell, h / cell)); back.position.set(0, h / 2, -d);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(w / cell, d / cell)); top.rotation.x = -Math.PI / 2; top.position.set(0, h, -d / 2);
  g.add(back, top);
  for (const s of [-1, 1]) { const sd = new THREE.Mesh(new THREE.PlaneGeometry(d, h), mat(d / cell, h / cell)); sd.rotation.y = Math.PI / 2; sd.position.set(s * w / 2, h / 2, -d / 2); g.add(sd); }
  for (const m of [back, top, ...g.children.slice(-2)]) { (m as THREE.Mesh).layers.set(NOINK); m.userData.noCollide = true; (m as THREE.Mesh).castShadow = true; }
  const base = (back.geometry.attributes.position.array as Float32Array).slice();
  let last = -1;
  g.userData.net = {
    bulge(x: number, y: number, a: number) {
      if (Math.abs(a - last) < 1e-4 && a === 0) return; last = a;
      const P = back.geometry.attributes.position as THREE.BufferAttribute, arr = P.array as Float32Array;
      for (let i = 0; i < P.count; i++) {
        const vx = base[i * 3], vy = base[i * 3 + 1] + h / 2; // panel-local -> goal-local
        const k = a === 0 ? 0 : Math.exp(-((vx - x) ** 2 + (vy - y) ** 2) / (2 * 0.6 * 0.6));
        // edges are tied to the frame: fade the bulge out toward the panel border
        const edge = Math.min(1, (w / 2 - Math.abs(vx)) / 0.5, vy / 0.35, (h - vy) / 0.35);
        arr[i * 3 + 2] = base[i * 3 + 2] - a * k * Math.max(0, edge);
      }
      P.needsUpdate = true; back.geometry.computeBoundingSphere();
    },
  };
  return g;
};
export const ball = (o: O = {}) => { const g = group(S(o.r ?? 0.11, M("#fbfbf8"), [0, o.r ?? 0.11, 0])); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.add(S(0.035, M(INK, { flat: true }), [Math.sin(a) * 0.08, 0.11 + Math.cos(a) * 0.08, 0.05], [1, 1, 0.4])); } return g; };
/** stadium scoreboard: { home, away, hs, as, clock, title, sub } */
export const scoreboard = (o: O = {}) => {
  const cv = document.createElement("canvas"); cv.width = 1024; cv.height = 640; const g2 = cv.getContext("2d")!;
  g2.fillStyle = "#123a2e"; g2.fillRect(0, 0, 1024, 640); g2.strokeStyle = "#e9e3c9"; g2.lineWidth = 10; g2.strokeRect(14, 14, 996, 612);
  g2.fillStyle = "#f4efdc"; g2.textAlign = "center"; g2.textBaseline = "middle";
  g2.font = `800 44px ${FONT}`; g2.fillText(o.title ?? "★ NATIONAL STADIUM ★", 512, 62);
  g2.font = `900 70px ${FONT}`; g2.fillText(o.home ?? "HOME", 270, 150); g2.fillText(o.away ?? "AWAY", 754, 150);
  for (const [x, v] of [[270, o.hs ?? 0], [754, o.as ?? 0]] as [number, number][]) { g2.fillStyle = "#0b1f19"; g2.fillRect(x - 110, 210, 220, 260); g2.fillStyle = "#ffffff"; g2.font = `900 230px ${FONT}`; g2.fillText(String(v), x, 350); }
  g2.fillStyle = "#ffffff"; g2.fillRect(452, 330, 120, 18); g2.fillStyle = "#f2c230"; g2.fillRect(412, 400, 200, 76); g2.fillStyle = "#1a1a1a"; g2.font = `900 54px ${FONT}`; g2.fillText(o.clock ?? "87:00", 512, 440);
  g2.fillStyle = "#f4efdc"; g2.font = `800 40px ${FONT}`; g2.fillText(o.sub ?? "CUP FINAL · QUALIFIER", 512, 560);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const w = o.w ?? 8, h = w * 0.625;
  return group(B(w + 0.4, h + 0.4, 0.3, M("#2b3444"), [0, h / 2, -0.16]), P(w, h, glow("#ffffff", o.glow ?? 1.05, t), [0, h / 2, 0.0]), Bf(0.3, o.pole ?? 0, 0.3, M("#2b3444"), [0, -(o.pole ?? 0), -0.16]));
};
export const floodlight = (o: O = {}) => { const h = o.h ?? 18, g = group(C(0.25, 0.35, h, M("#4a5266"), [0, h / 2, 0], 12), B(3.2, 1.6, 0.4, M("#2b3444"), [0, h + 0.6, 0])); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) g.add(C(0.35, 0.35, 0.1, glow("#ffffff", 4.5), [-1 + i, h + 0.2 + j * 0.8, 0.22], 16, [deg(90), 0, 0])); return g; };
/** a stepped stand of seats with a painted crowd on each row */
export const stand = (o: O = {}) => {
  const w = o.w ?? 40, rows = o.rows ?? 10, step = 0.55, rise = 0.45, pal = o.palette ?? ["#2f5fd0", "#f2a33a", "#f4f4f4", "#2f5fd0", "#d8d8e0"];
  const g = new THREE.Group(), tex = crowdTex(pal, o.seed ?? 1);
  for (let i = 0; i < rows; i++) {
    g.add(Bf(w, rise * (i + 1), step, M("#8c90a8"), [0, 0, -i * step]));
    const t = tex.clone(); t.needsUpdate = true; t.repeat.set(w / 10, 0.25); t.offset.set((i * 0.37) % 1, (i % 4) * 0.25);
    const m = new THREE.MeshLambertMaterial({ map: t }); g.add(P(w, 0.6, m, [0, rise * (i + 1) + 0.3, -i * step + 0.05]));
  }
  if (o.boards !== false) { const ad = sign(o.ad ?? "CORALCO BANK", { bg: "#1a8fa0", fg: "#ffffff", w: 1024, h: 128 }); const a2 = ad.clone(); a2.needsUpdate = true; a2.wrapS = THREE.RepeatWrapping; a2.repeat.set(w / 8, 1); g.add(P(w, 0.9, printed(a2), [0, 0.45, 1.2])); g.add(Bf(w, 0.9, 0.08, M("#145f6b"), [0, 0, 1.15])); }
  return g;
};
export const trophy = (o: O = {}) => { const gold = M("#e8b632"); return group(Bf(0.16, 0.08, 0.16, M("#3a2a22"), [0, 0, 0]), C(0.03, 0.05, 0.12, gold, [0, 0.14, 0], 16), C(0.13, 0.05, 0.2, gold, [0, 0.3, 0], 24), T(0.06, 0.012, gold, [-0.13, 0.32, 0], [0, 0, 0]), T(0.06, 0.012, gold, [0.13, 0.32, 0], [0, 0, 0])); };
export const pressTable = (o: O = {}) => { const g = table({ w: 2.2, d: 0.7, cloth: o.cloth ?? "#f4f4f2" }); const cols = ["#d4483b", "#3a6fc4", "#e3b53e", "#4f9a5a", "#2b2b33"]; for (let i = 0; i < 5; i++) { g.add(C(0.012, 0.012, 0.25, M(INK), [-0.3 + i * 0.15, 0.88, 0.1], 6, [deg(-25 + i * 10), 0, 0])); g.add(B(0.08, 0.06, 0.04, M(cols[i]), [-0.3 + i * 0.15, 0.78, 0.15])); } return g; };

// ------------------------------------------------------------------ exterior
export const tree = (o: O = {}) => { const s = o.s ?? 1, leaf = M(o.leaf ?? "#4f8f3a"), g = group(C(0.12 * s, 0.18 * s, 2.2 * s, M("#7a5232"), [0, 1.1 * s, 0], 10)); for (const [x, y, z, r] of [[0, 2.9, 0, 1.2], [0.7, 2.5, 0.2, 0.8], [-0.7, 2.6, -0.1, 0.85], [0.1, 3.6, 0.1, 0.8]]) g.add(S(r * s, leaf, [x * s, y * s, z * s], [1, 0.85, 1])); return g; };
export const palm = (o: O = {}) => { const h = o.h ?? 6, g = group(C(0.15, 0.22, h, M("#8a6a4a"), [0, h / 2, 0], 10)); for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; g.add(B(2.2, 0.04, 0.5, M("#3f7f3a"), [Math.sin(a) * 1.0, h - 0.2, Math.cos(a) * 1.0], [0, a + Math.PI / 2, deg(-25)])); } return g; };
export const streetlamp = (o: O = {}) => { const g = group(C(0.06, 0.09, 4, M("#2b3040"), [0, 2, 0], 10), C(0.2, 0.08, 0.3, M("#2b3040"), [0, 4.1, 0], 16), S(0.12, glow("#ffd27a", o.on === false ? 0.6 : 3.5), [0, 3.9, 0])); if (o.on !== false) g.add(lampLight("#ffcf7a", o.intensity ?? 4, 9, [0, 3.7, 0])); return g; };
export const fence = (o: O = {}) => { const w = o.w ?? 4, c = M(o.color ?? "#f2efe6"), g = group(Bf(w, 0.08, 0.05, c, [0, 0.35, 0]), Bf(w, 0.08, 0.05, c, [0, 0.75, 0])); for (let x = -w / 2; x <= w / 2; x += 0.3) g.add(Bf(0.08, 1.0, 0.06, c, [x, 0, 0.03])); return g; };
/** a simple painted house / shop facade (exterior streets): { w, h, color, roof, door, windows } */
export const house = (o: O = {}) => {
  const w = o.w ?? 6, h = o.h ?? 7, d = o.d ?? 5, wall = M(o.color ?? "#e8d2a8"), trim = M(o.trim ?? "#f7f3ea"), roof = M(o.roof ?? "#b5523b");
  const g = group(Bf(w, h, d, wall, [0, 0, 0]), Bf(w + 0.3, 0.25, d + 0.3, trim, [0, h, 0]), Bf(w + 0.1, 0.4, 0.1, trim, [0, 0, d / 2 + 0.02]));
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.01, (d + 0.6) / 1.4, w + 0.4, 4, 1), roof); ridge.rotation.set(0, 0, deg(90)); ridge.rotation.x = deg(45); ridge.scale.set(1, 1, 0.55); ridge.position.set(0, h + 0.25 + d * 0.28, 0); ridge.castShadow = true; g.add(ridge);
  const nx = Math.max(1, Math.floor(w / 1.8)), floors = Math.max(1, Math.floor((h - 1) / 2.6));
  for (let f = 0; f < floors; f++) for (let i = 0; i < nx; i++) { const x = -w / 2 + ((i + 0.5) * w) / nx; if (f === 0 && i === Math.floor(nx / 2) && o.door !== false) { g.add(Bf(1.0, 2.2, 0.08, M(o.doorColor ?? "#3a5f8f"), [x, 0, d / 2 + 0.02])); continue; } g.add(Bf(0.9, 1.3, 0.06, glow(o.night ? "#ffd27a" : "#9fc6e6", o.night ? 1.6 : 0.95), [x, 0.9 + f * 2.6, d / 2 + 0.02])); g.add(Bf(1.05, 0.1, 0.15, trim, [x, 0.85 + f * 2.6, d / 2 + 0.06])); }
  if (o.sign) g.add(P(w * 0.6, 0.6, printed(sign(o.sign, { bg: o.signBg ?? "#2b3a5a", fg: "#f4efdc", w: 1024, h: 128 })), [0, 2.75, d / 2 + 0.07]));
  return g;
};
export const castleWall = (o: O = {}) => { const w = o.w ?? 20, h = o.h ?? 8, c = M(o.color ?? "#d8d0c0"), g = group(Bf(w, h, 2, c, [0, 0, 0])); for (let x = -w / 2 + 0.5; x < w / 2; x += 1.4) g.add(Bf(0.8, 0.8, 2, c, [x, h, 0])); return g; };

// ------------------------------------------------------------------ small hand props on the ground / tables
export const papers = () => group(Bf(0.3, 0.03, 0.22, M("#f6f4ee"), [0, 0, 0], [0, 0.15, 0]), Bf(0.3, 0.03, 0.22, M("#eeeae0"), [0.02, 0.03, 0.01], [0, -0.1, 0]));
export const mug = (o: O = {}) => group(C(0.045, 0.04, 0.1, M(o.color ?? "#e2553c"), [0, 0.05, 0]), T(0.03, 0.008, M(o.color ?? "#e2553c"), [0.05, 0.05, 0], [0, 0, 0], Math.PI * 2));
export const phone = () => group(B(0.08, 0.15, 0.01, M("#1d1f26"), [0, 0.005, 0], [deg(-90), 0, 0]));
export const shadowBlob = (r = 0.5) => { const m = new THREE.MeshBasicMaterial({ map: blob(), transparent: false, depthWrite: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true, toneMapped: false }); const p = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), m); p.rotation.x = -Math.PI / 2; p.position.y = 0.004; p.renderOrder = 1; return p; };


// ------------------------------------------------------------------ market + police
const stripeCache = new Map<string, THREE.Texture>();
const stripes = (a: string, b: string) => { const k = a + b; let t = stripeCache.get(k); if (t) return t;
  const c = document.createElement("canvas"); c.width = 256; c.height = 64; const g = c.getContext("2d")!;
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(i * 32, 0, 32, 64); }
  g.fillStyle = "rgba(0,0,0,0.12)"; g.fillRect(0, 56, 256, 8);
  t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; stripeCache.set(k, t); return t; };
const PRODUCE: Record<string, [string, number]> = { apples: ["#d8402f", 0.045], oranges: ["#f0912a", 0.05], lemons: ["#f2d23a", 0.042], greens: ["#5fa83f", 0.06], tomatoes: ["#e0472f", 0.04], melons: ["#7fb04a", 0.11], eggplant: ["#5a3a78", 0.05], bread: ["#d6a05a", 0.07] };
/** a crate heaped with produce (apples, oranges, lemons, greens, tomatoes, melons, eggplant, bread) */
export const produceCrate = (o: O = {}) => {
  const w = o.w ?? 0.55, d = o.d ?? 0.4, h = o.h ?? 0.22, [col, r] = PRODUCE[o.kind ?? "apples"] ?? PRODUCE.apples;
  const g = group(Bf(w, h, d, M(wood(o.wood ?? "#b78450"), { key: "pcrate" + (o.wood ?? "") }), [0, 0, 0], [0, 0, 0], 0.01));
  const m = M(col), m2 = M(tone(col, 0.88)); let k = 0;
  for (let x = -w / 2 + r * 1.1; x < w / 2 - r * 0.6; x += r * 1.9) for (let z = -d / 2 + r * 1.1; z < d / 2 - r * 0.6; z += r * 1.9) {
    const hy = h + r * 0.55 + Math.sin(x * 9 + z * 7) * r * 0.25 + (1 - Math.abs(x) / w) * r * 0.6;
    g.add(S(r, k++ % 3 ? m : m2, [x + Math.sin(k) * r * 0.2, hy, z], o.kind === "eggplant" || o.kind === "bread" ? [1.5, 0.9, 0.9] : [1, 0.95, 1]));
  }
  return g;
};
/** a market stall: plank counter with produce crates, striped awning on four poles, a hand-painted sign */
export const stall = (o: O = {}) => {
  const w = o.w ?? 3, d = o.d ?? 1.4, a = o.awning ?? ["#d8402f", "#f4efe2"], wd = M(wood(o.wood ?? "#a8743f"), { key: "stall" + (o.wood ?? "") });
  const g = group(Bf(w, 0.85, d * 0.7, wd, [0, 0, 0.1], [0, 0, 0], 0.02), Bf(w + 0.1, 0.05, d * 0.75, M(tone(o.wood ?? "#a8743f", 0.8)), [0, 0.85, 0.1]));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(C(0.04, 0.04, 2.5, M("#5a4636"), [sx * (w / 2 - 0.05), 1.25, sz * (d / 2 - 0.05)], 8));
  const st = stripes(a[0], a[1]).clone(); st.repeat.set((w + 0.4) / 1.2, 1); st.needsUpdate = true;
  const at2 = M(st, { key: "awn" + a.join() + w, side: THREE.DoubleSide });
  const aw = B(w + 0.4, 0.04, d + 0.5, at2, [0, 2.6, 0.15], [deg(-14), 0, 0]); g.add(aw);
  for (let i = 0; i < Math.round((w + 0.4) / 0.3); i++) g.add(B(0.3, 0.16, 0.01, M(i % 2 ? a[1] : a[0]), [-(w + 0.4) / 2 + 0.15 + i * 0.3, 2.47, 0.15 + (d + 0.5) / 2 * Math.cos(deg(14)) + 0.02]));
  const kinds: string[] = o.goods ?? ["apples", "oranges", "greens", "tomatoes"];
  const n = Math.max(1, Math.floor(w / 0.62));
  for (let i = 0; i < n; i++) g.add(placed(produceCrate({ kind: kinds[i % kinds.length], w: 0.55, d: 0.42 }), [-w / 2 + 0.35 + i * ((w - 0.7) / Math.max(1, n - 1)), 0.9, 0.15], (i % 2 ? 4 : -3)));
  for (let i = 0; i < 2; i++) g.add(placed(produceCrate({ kind: kinds[(i + 2) % kinds.length], w: 0.6, d: 0.45, h: 0.3 }), [-w / 4 + i * (w / 2), 0, d / 2 + 0.25], i ? 8 : -6));
  if (o.sign) { const t = sign(o.sign, { bg: o.signBg ?? "#f6ecd2", fg: o.signFg ?? "#2b2b33", w: 512, h: 128, size: 70, weight: 900, border: "#2b2b33" }); g.add(P(Math.min(w * 0.6, 1.8), Math.min(w * 0.6, 1.8) / 4, printed(t), [0, 2.2, d / 2 + 0.43], [deg(-14), 0, 0])); }
  return g;
};
/** police car: white body with a blue stripe, black-and-white doors, light bar that flashes red / blue when on */
export const policeCar = (o: O = {}) => {
  const body = M(o.color ?? "#f3f4f6"), dark = M("#1f2430"), glass = glow("#9cc4e4", 0.7);
  const g = group(
    Bf(1.8, 0.62, 4.4, body, [0, 0.32, 0], [0, 0, 0], 0.12),
    Bf(1.6, 0.55, 2.2, body, [0, 0.94, -0.2], [0, 0, 0], 0.15),
    B(1.5, 0.42, 0.02, glass, [0, 1.22, 0.92], [deg(-28), 0, 0]),
    B(1.5, 0.4, 0.02, glass, [0, 1.22, -1.32], [deg(28), 0, 0]),
    B(1.82, 0.12, 4.42, M(o.stripe ?? "#2f5fd0"), [0, 0.72, 0]),
  );
  for (const sx of [-1, 1]) { g.add(B(0.02, 0.38, 1.9, glass, [sx * 0.81, 1.22, -0.2])); g.add(B(0.02, 0.5, 1.2, dark, [sx * 0.91, 0.62, -0.4]));
    for (const sz of [-1.35, 1.35]) g.add(C(0.36, 0.36, 0.26, dark, [sx * 0.86, 0.36, sz], 20, [0, 0, deg(90)])); }
  const sideSign = sign(o.text ?? "POLICE", { bg: "#2f5fd0", fg: "#ffffff", w: 512, h: 96, size: 70, weight: 900 });
  for (const sx of [-1, 1]) g.add(P(1.4, 0.26, printed(sideSign), [sx * 0.915, 0.72, 0.4], [0, sx * deg(90), 0]));
  g.add(B(1.2, 0.08, 0.3, dark, [0, 1.52, -0.2]));
  const red = glow("#ff2a2a", 0.4).clone(), blue = glow("#2a6bff", 0.4).clone();
  const rl = B(0.5, 0.14, 0.26, red, [-0.3, 1.62, -0.2]), bl = B(0.5, 0.14, 0.26, blue, [0.3, 1.62, -0.2]); g.add(rl, bl);
  const lR = lampLight("#ff3030", 0, 8, [-0.6, 1.8, 0.4]), lB = lampLight("#3060ff", 0, 8, [0.6, 1.8, 0.4]); g.add(lR, lB);
  g.add(B(1.6, 0.1, 0.1, M("#c8ccd4"), [0, 0.4, 2.22])); for (const sx of [-1, 1]) g.add(B(0.3, 0.12, 0.02, glow("#fff6d8", o.on ? 2.5 : 0.6), [sx * 0.6, 0.62, 2.21]));
  if (o.on !== false) onTick(g, (_t, f) => { const ph = Math.floor(f / 4) % 2; (rl.material as THREE.MeshBasicMaterial).color.set("#ff2a2a").multiplyScalar(ph ? 4.5 : 0.5); (bl.material as THREE.MeshBasicMaterial).color.set("#2a6bff").multiplyScalar(ph ? 0.5 : 4.5); lR.intensity = ph ? 6 : 0; lB.intensity = ph ? 0 : 6; });
  return g;
};
/** handcuffs (a small prop to place on a hand position or a table) */
export const cuffs = () => { const m = M("#b8bec9"); return group(T(0.05, 0.01, m, [-0.06, 0.05, 0], [deg(90), 0, 0]), T(0.05, 0.01, m, [0.06, 0.05, 0], [deg(90), 0, 0]), B(0.06, 0.008, 0.008, m, [0, 0.05, 0])); };


// ---- laser race: the turret (LX-0) and its beams. Beam opts: from/to [x,y,z] world points (relative to the prop's
// placement, so place beams at [0,0,0]), on: [[f0, f1], ...] global frames (grows from "from" over 2 frames), color.
export const laserMachine = (o: O = {}) => {
  const dark = M("#2b2f3a"), grey = M("#c9ccd3"), g = group();
  g.add(B(1.6, 0.3, 1.6, dark, [0, 0.15, 0], [0, 0, 0], 0.04));
  const [hc, hg] = (() => { const c = document.createElement("canvas"); c.width = 256; c.height = 32; return [c, c.getContext("2d")!] as const; })();
  for (let i = 0; i < 16; i++) { hg.fillStyle = i % 2 ? "#1b1b1b" : "#f2c230"; hg.beginPath(); hg.moveTo(i * 16, 32); hg.lineTo(i * 16 + 16, 0); hg.lineTo(i * 16 + 32, 0); hg.lineTo(i * 16 + 16, 32); hg.fill(); }
  const ht = new THREE.CanvasTexture(hc); ht.colorSpace = THREE.SRGBColorSpace;
  for (const r of [0, 90, 180, 270]) { const pl = P(1.6, 0.2, printed(ht), [Math.sin(deg(r)) * 0.81, 0.17, Math.cos(deg(r)) * 0.81], [0, deg(r), 0]); g.add(pl); }
  g.add(C(0.16, 0.2, 1.7, dark, [0, 1.15, 0], 16));
  g.add(B(1.25, 0.8, 0.9, grey, [0, 2.3, 0], [0, 0, 0], 0.06));
  g.add(B(1.27, 0.12, 0.92, M("#d6303a"), [0, 2.62, 0]));
  const lbl = P(0.9, 0.3, printed(sign("LX-0", { w: 256, h: 86, bg: "#1d2230", fg: "#ffffff", weight: 900 })), [-0.0, 2.25, 0.455]); g.add(lbl);
  g.add(C(0.2, 0.2, 0.35, dark, [0.3, 2.25, 0.6], 20, [deg(90), 0, 0]));
  const lens = C(0.13, 0.13, 0.05, glow("#ff3030", 6), [0.3, 2.25, 0.79], 20, [deg(90), 0, 0]); lens.layers.set(NOINK); g.add(lens);
  g.add(C(0.02, 0.02, 0.6, dark, [-0.45, 2.95, -0.2], 6)); const tip = S(0.05, glow("#ff3030", 4), [-0.45, 3.27, -0.2]); tip.layers.set(NOINK); g.add(tip);
  onTick(tip, (_t, f) => { tip.visible = Math.floor(f / 8) % 2 === 0; });
  return g;
};
export const laserBeam = (o: O = {}) => {
  const a = new THREE.Vector3(...((o.from ?? [0, 2.25, 0]) as V3)), b = new THREE.Vector3(...((o.to ?? [0, 1, 20]) as V3));
  const len = a.distanceTo(b), col = o.color ?? "#ff2a2a", on: [number, number][] = o.on ?? [[0, 1e9]];
  const g = group(), core = C(0.025, 0.025, 1, glow("#fff2f0", 5), [0, 0.5, 0], 8), halo = C(0.09, 0.09, 1, new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(3), transparent: true, opacity: 0.55, depthWrite: false }), [0, 0.5, 0], 10);
  const spark = S(0.22, new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(4), transparent: true, opacity: 0.8, depthWrite: false }), [0, 1, 0]);
  for (const m of [core, halo, spark]) { m.layers.set(NOINK); m.castShadow = false; g.add(m); }
  g.position.copy(a); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  onTick(g, (_t, f) => { const w = on.find(([f0, f1]) => f >= f0 && f < f1); g.visible = !!w; if (!w) return;
    const k = Math.min(1, (f - w[0] + 1) / 2) * len; g.scale.set(1, k, 1); const sp = 0.7 + 0.3 * Math.sin(f * 2.1); spark.scale.set(sp, sp / Math.max(0.001, k), sp); });
  return g;
};

// a thrown kunai: flies from "from" to "to" between global frames f0..f1 (spinning, slight arc), then sticks at "to"
// (tilted into the ground). hideAt: global frame it burns away (with a flash).
export const kunai = (o: O = {}) => {
  const a = new THREE.Vector3(...((o.from ?? [0, 1.3, 0]) as V3)), b = new THREE.Vector3(...((o.to ?? [0, 0.1, -10]) as V3));
  const f0 = o.f0 ?? 0, f1 = o.f1 ?? 10, hideAt = o.hideAt ?? 1e9, steel = M("#b9c0cc"), g = group(), k = group();
  k.add(C(0, 0.06, 0.32, steel, [0, 0.16, 0], 4)); k.add(C(0.06, 0.06, 0.03, steel, [0, -0.01, 0], 4));
  k.add(C(0.018, 0.018, 0.16, M("#2b2b33"), [0, -0.1, 0], 8)); k.add(T(0.035, 0.008, M("#2b2b33"), [0, -0.2, 0]));
  k.scale.setScalar(o.scale ?? 1.6); g.add(k);
  const fl = S(0.35, new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffb070").multiplyScalar(4), transparent: true, opacity: 0.85, depthWrite: false })); fl.layers.set(NOINK); g.add(fl);
  onTick(g, (_t, f) => {
    fl.visible = f >= hideAt && f < hideAt + 5; if (fl.visible) { fl.position.copy(k.position); fl.scale.setScalar(0.5 + (f - hideAt) * 0.15); }
    k.visible = f < hideAt && f >= (o.showFrom ?? -1e9);
    const u = Math.max(0, Math.min(1, (f - f0) / Math.max(1, f1 - f0)));
    k.position.lerpVectors(a, b, u); k.position.y += Math.sin(u * Math.PI) * (o.arc ?? 0.6);
    const dir = b.clone().sub(a).normalize();
    k.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    if (u < 1) k.rotateY(f * 0.9); else k.rotateX(0.5);
  });
  return g;
};

export const PROPS: Record<string, (o: O) => THREE.Object3D> = {
  laser_machine: laserMachine, laser_beam: laserBeam, kunai,
  desk, monitor, tray, office_chair: officeChair, chair, table, door, wall_clock: wallClock, calendar: wallCalendar, window: window_,
  bookshelf, plant, cactus, box, crate, cabinet, water_cooler: waterCooler, trashcan, whiteboard, corkboard, poster, fire_alarm: fireAlarm,
  scroll, lamp, sofa, bench, red_button: redButton, throne, pillar, banner, urn, goblet, chest, goal, ball, scoreboard, floodlight, stand,
  trophy, press_table: pressTable, tree, palm, streetlamp, fence, house, castle_wall: castleWall, papers, mug, phone,
  produce_crate: produceCrate, stall, police_car: policeCar, cuffs,
};
export const buildProp = (name: string, opts: O = {}) => {
  const f = PROPS[name];
  if (!f) throw new Error(`unknown prop "${name}" (have: ${Object.keys(PROPS).join(", ")})`);
  return f(opts);
};
