// Sets (locations). Each set builder returns { root, marks, bounds, look }:
//   marks  - named floor positions [x, y, z] (+ facing deg) where actors stand / sit, and the camera can aim
//   bounds - camera-safe box (the camera solver keeps the lens inside it; interiors = the room minus 0.25 m)
//   look   - default look (looks.ts) when the shot does not override it
// Units: metres, y up, the "front" of a set (where the audience sits) is +z. Walls are one-sided planes facing the room,
// so a camera that is pushed outside a wall sees through it (cutaway) instead of into a black box.
import * as THREE from "three";
import { B, Bf, C, P, M, glow, group, at, V3 } from "./kit";
import { blocks, carpet, ceiling, wood, wallpaper, stone, marble, grass, dirt, rug, tiles, plaster, fit, tone, screen } from "./paint";
import * as K from "./props";
import { penalty, laserTrack } from "./football";

export type Mark = { p: V3; face?: number; sit?: boolean };
export type SetBuild = { root: THREE.Group; marks: Record<string, Mark>; bounds: [V3, V3]; look: string; floorY?: number };
type O = Record<string, any>;
const deg = (d: number) => (d * Math.PI) / 180;

/** a textured plane surface: texture repeats every `tile` metres */
const surf = (tex: THREE.Texture, w: number, h: number, tile: number, key: string) => M(fit(tex, w, h, tile), { key: `${key}${w}x${h}` });

/** the box room every interior starts from */
export const room = (o: { w: number; d: number; h: number; floor: THREE.Material; wall: THREE.Material | Record<"n" | "s" | "e" | "w", THREE.Material>; ceil?: THREE.Material | null; trim?: string; skirting?: string; open?: ("n" | "s" | "e" | "w")[] }) => {
  const { w, d, h } = o, g = new THREE.Group();
  const wm = (k: "n" | "s" | "e" | "w") => ((o.wall as THREE.Material).isMaterial ? (o.wall as THREE.Material) : (o.wall as Record<string, THREE.Material>)[k]);
  g.add(P(w, d, o.floor, [0, 0, 0], [-Math.PI / 2, 0, 0]));
  const open = new Set(o.open ?? []);
  const wall = (k: "n" | "s" | "e" | "w", len: number, p: V3, ry: number) => { if (open.has(k)) return; const m = P(len, h, wm(k), p, [0, ry, 0]); m.castShadow = false; g.add(m); if (o.skirting) { const s = B(len, 0.12, 0.03, M(o.skirting), [0, 0.06, 0]); s.castShadow = false; const holder = new THREE.Group(); holder.position.set(p[0], 0, p[2]); holder.rotation.y = ry; s.position.z = 0.015; holder.add(s); g.add(holder); } };
  wall("n", w, [0, h / 2, -d / 2], 0);
  wall("s", w, [0, h / 2, d / 2], Math.PI);
  wall("w", d, [-w / 2, h / 2, 0], Math.PI / 2);
  wall("e", d, [w / 2, h / 2, 0], -Math.PI / 2);
  if (o.ceil) { const c = P(w, d, o.ceil, [0, h, 0], [Math.PI / 2, 0, 0]); c.castShadow = false; g.add(c); }
  return g;
};
/** place a prop against a wall: side n/s/e/w, offset along the wall (m, from its centre), height y */
const onWall = (o: THREE.Object3D, side: "n" | "s" | "e" | "w", w: number, d: number, along: number, y: number, out = 0.02) => {
  const r = { n: 0, s: 180, w: 90, e: -90 }[side];
  const p: V3 = side === "n" ? [along, y, -d / 2 + out] : side === "s" ? [-along, y, d / 2 - out] : side === "w" ? [-w / 2 + out, y, -along] : [w / 2 - out, y, along];
  return at(o, p, r);
};
/** a soft additive light shaft painted on a surface (the reference's diagonal yellow sun band) */
export const lightBand = (w: number, h: number, col = "#ffe07a", k = 0.55) => {
  const c = document.createElement("canvas"); c.width = 256; c.height = 256; const g2 = c.getContext("2d")!;
  const gr = g2.createLinearGradient(0, 0, 256, 0); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(0.25, "rgba(255,255,255,1)"); gr.addColorStop(0.75, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(0,0,0,0)");
  g2.fillStyle = gr; g2.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  const m = new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(col).multiplyScalar(k), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: true });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.renderOrder = 2;
  return p;
};
const marksIn = (pairs: [string, number, number, number?, boolean?][]) => Object.fromEntries(pairs.map(([k, x, z, face, sit]) => [k, { p: [x, sit ? 0 : 0, z] as V3, face: face ?? 0, sit: !!sit }]));

// ================================================================== interiors
/** open-plan office: blue carpet, white walls, desk rows with monitors, windows on the back wall, panel lights */
const office = (o: O): SetBuild => {
  const w = 14, d = 11, h = 3.0;
  const root = room({ w, d, h, floor: surf(carpet(o.carpet ?? "#2f55c8"), w, d, 2, "carpet" + (o.carpet ?? ""), ), wall: M(plaster(o.wall ?? "#f1f1ee"), { key: "ofwall" + (o.wall ?? "") }), ceil: surf(ceiling(), w, d, 1.2, "ceil"), skirting: "#c9ccd6" });
  // accent stripe (the reference's teal line) along the walls
  for (const [p, r, len] of [[[0, 1.05, -d / 2 + 0.012], 0, w], [[-w / 2 + 0.012, 1.05, 0], 90, d], [[w / 2 - 0.012, 1.05, 0], -90, d]] as [V3, number, number][]) root.add(at(B(len, 0.06, 0.004, glow(o.stripe ?? "#3fd0c0", 0.95)), p, r));
  for (let i = -1; i <= 1; i++) root.add(onWall(K.window_({ w: 2.6, h: 1.5, view: o.night ? "night" : "city" }), "n", w, d, i * 4.2, 0.95));
  for (let x = -5; x <= 5; x += 2.5) for (let z = -3; z <= 3; z += 3) root.add(at(K.lamp({ kind: "panel" }), [x, h - 0.03, z]));
  const desks: [string, number, number][] = [];
  const cols = ["#e2553c", "#3a6fc4", "#4f9a5a", "#e3b53e", "#7a4fa8", "#2f8f9a"];
  let n = 0;
  for (const z of [-2.6, 0.4]) for (const x of [-4.2, -1.4, 1.4, 4.2]) {
    root.add(at(K.desk({ monitor: true, screen: ["#4f8fe0", "#57b37a", "#e08a4f", "#9a6fe0"][n % 4], papers: n % 2 === 0, mug: n % 3 === 0 ? cols[n % 6] : undefined, color: "#d6d8de" }), [x, 0, z]));
    root.add(at(K.officeChair({ color: cols[(n + 2) % 6] }), [x - 0.15, 0, z + 0.75], 180));
    desks.push([`desk${++n}`, x - 0.15, z + 0.75]);
  }
  root.add(onWall(K.corkboard({}), "w", w, d, -1, 1.3));
  root.add(onWall(K.wallClock({ time: o.clock ?? "9:00", speed: o.clockSpeed ?? 1 }), "w", w, d, 2.5, 2.2));
  root.add(at(K.waterCooler(), [-w / 2 + 0.5, 0, 3.6], 90));
  root.add(at(K.plant({}), [w / 2 - 0.6, 0, -d / 2 + 0.6]));
  root.add(at(K.plant({ s: 0.8 }), [-w / 2 + 0.6, 0, -d / 2 + 0.6]));
  root.add(at(K.cabinet({}), [w / 2 - 0.4, 0, 2.5], -90));
  root.add(onWall(K.door({ sign: o.doorSign, color: "#9fc0dd" }), "e", w, d, -2.5, 0));
  return { root, look: o.night ? "lamp_night" : "office_day", bounds: [[-w / 2 + 0.25, 0.3, -d / 2 + 0.25], [w / 2 - 0.25, h - 0.15, d / 2 - 0.25]],
    marks: { ...marksIn(desks.map(([k, x, z]) => [k, x, z, 0, true])), aisle: { p: [0, 0, -1.1] }, front: { p: [0, 0, 3.2] }, door: { p: [w / 2 - 0.8, 0, -2.5], face: -90 }, cooler: { p: [-w / 2 + 1.2, 0, 3.6], face: 90 }, center: { p: [0, 0, 1.8] } } };
};

/** the small side room: green cinder blocks, one empty desk, a clock, a calendar, a door with a sign, a sun band */
const sideRoom = (o: O): SetBuild => {
  const w = 4.6, d = 4.6, h = 2.9;
  const root = room({ w, d, h, floor: surf(tiles(o.floor ?? "#8fa3c8", o.floor2 ?? "#7f94bd"), w, d, 1.6, "srfloor" + (o.floor ?? "")), wall: surf(blocks(o.wall ?? "#86c77a"), w, h, 1.6, "srwall" + (o.wall ?? "")), ceil: surf(ceiling(), w, d, 1.2, "ceil"), skirting: "#5f8f56" });
  root.add(at(K.desk({ drawers: true, tray: o.tray ?? "TO DO", color: "#cfd3dc", nameplate: o.nameplate }), [0, 0, -0.9]));
  root.add(at(K.officeChair({ color: "#4a5160" }), [-0.15, 0, -0.15], 180));
  root.add(at(K.cactus({}), [-0.55, 0.75, -1.05]));
  root.add(onWall(K.wallClock({ time: o.clock ?? "9:00", speed: o.clockSpeed ?? 1 }), "n", w, d, 0.2, 2.15));
  root.add(onWall(K.wallCalendar({ day: o.day ?? 7, month: o.month ?? "MON" }), "w", w, d, 0.9, 1.6));
  root.add(onWall(K.door({ sign: o.doorSign ?? "CAREER\nDEVELOPMENT", signSub: o.doorSub ?? "ROOM", color: o.doorColor ?? "#9fc0dd", openAt: o.doorOpenAt, open: o.doorOpen ?? 0 }), "s", w, d, 1.1, 0));
  root.add(at(K.box({ label: o.boxLabel }), [1.6, 0, -1.5], 15));
  root.add(at(K.box({ w: 0.4, h: 0.3, d: 0.35 }), [1.6, 0.38, -1.45], -10));
  if (o.band !== false) { const b = lightBand(1.3, 3.6, o.bandColor ?? "#ffe07a", 0.5); b.position.set(-0.6, 1.7, -d / 2 + 0.03); b.rotation.z = deg(-52); root.add(b); }
  root.add(at(K.lamp({ kind: "pendant", drop: 0.35, intensity: 2 }), [0, h, 0]));
  return { root, look: "side_room", bounds: [[-w / 2 + 0.25, 0.3, -d / 2 + 0.25], [w / 2 - 0.25, h - 0.15, d / 2 - 0.25]],
    marks: { desk: { p: [-0.15, 0, -0.15], face: 0, sit: true }, door: { p: [1.1, 0, d / 2 - 0.5], face: 180 }, center: { p: [0, 0, 0.6] }, corner: { p: [1.4, 0, -0.6], face: -30 } } };
};

/** the boss's office: wood panels + wallpaper, big desk, calligraphy scroll, night city window, warm lamps */
const bossOffice = (o: O): SetBuild => {
  const w = 6, d = 5.5, h = 3.1;
  const root = room({ w, d, h, floor: surf(wood("#6b4a32"), w, d, 1.5, "bofloor"), wall: surf(wood(o.wall ?? "#8a5a3a", true), w, h, 1.6, "bowall" + (o.wall ?? "")), ceil: surf(plaster("#e9dcc6"), w, d, 2, "boceil"), skirting: "#4a3020" });
  root.add(at(K.desk({ w: 2.0, d: 0.9, color: "#5a3622", top: "#6a4028", monitor: false, papers: true, nameplate: o.nameplate ?? "PRESIDENT" }), [0, 0, -1.2]));
  root.add(at(K.officeChair({ color: "#7a2a2a" }), [0, 0, -1.95], 0));
  root.add(at(K.redButton({ label: o.buttonLabel }), [1.6, 0, -0.6], -20));
  root.add(onWall(K.scroll({ text: o.scroll ?? "誠" }), "n", w, d, 0, 2.0));
  root.add(onWall(K.window_({ w: 1.4, h: 1.6, view: "night" }), "n", w, d, -2.0, 0.9));
  root.add(onWall(K.bookshelf({ w: 1.2 }), "e", w, d, -1.2, 0, 0.18));
  root.add(at(K.lamp({ kind: "desk", intensity: 4 }), [-0.75, 0.75, -1.3]));
  root.add(at(K.lamp({ kind: "floor", intensity: 4 }), [-2.5, 0, 0.5]));
  root.add(at(K.plant({}), [2.4, 0, -2.3]));
  root.add(onWall(K.lamp({ kind: "sconce", intensity: 2.5 }), "w", w, d, 0.5, 1.9));
  return { root, look: o.night ? "lamp_night" : "warm_interior", bounds: [[-w / 2 + 0.25, 0.3, -d / 2 + 0.25], [w / 2 - 0.25, h - 0.15, d / 2 - 0.25]],
    marks: { boss: { p: [0, 0, -1.95], face: 0, sit: false }, guest: { p: [0.4, 0, 0.3], face: 180 }, button: { p: [1.2, 0, -0.2], face: -30 }, door: { p: [0, 0, d / 2 - 0.6], face: 180 } } };
};

/** corridor with doors both sides and panel lights */
const hallway = (o: O): SetBuild => {
  const w = 2.6, d = 16, h = 2.9;
  const root = room({ w, d, h, floor: surf(tiles("#c9d2e0", "#b9c4d6"), w, d, 1.2, "hlfloor"), wall: M(plaster(o.wall ?? "#eef0f2"), { key: "hlwall" + (o.wall ?? "") }), ceil: surf(ceiling(), w, d, 1.2, "ceil"), skirting: "#9aa3b5" });
  const doors = o.doors ?? ["MEETING", "HR", "STORAGE", "ACCOUNTS"];
  doors.forEach((s: string, i: number) => root.add(onWall(K.door({ sign: s, color: ["#9fc0dd", "#c9a27a", "#d6a0a0", "#a8c9a0"][i % 4] }), i % 2 ? "e" : "w", w, d, -5 + i * 3, 0)));
  for (let z = -6; z <= 6; z += 3) root.add(at(K.lamp({ kind: "panel" }), [0, h - 0.03, z]));
  root.add(onWall(K.fireAlarm(), "w", w, d, 1.5, 1.5));
  root.add(onWall(K.poster({ text: "SAFETY\nFIRST", w: 0.5, h: 0.65 }), "e", w, d, 3.5, 1.55));
  return { root, look: "office_day", bounds: [[-w / 2 + 0.25, 0.3, -d / 2 + 0.25], [w / 2 - 0.25, h - 0.15, d / 2 - 0.25]], marks: { far: { p: [0, 0, -6], face: 0 }, mid: { p: [0, 0, 0] }, near: { p: [0, 0, 5] } } };
};

/** classroom: whiteboard, rows of desks, windows */
const classroom = (o: O): SetBuild => {
  const w = 9, d = 9, h = 3;
  const root = room({ w, d, h, floor: surf(wood("#c49a6c"), w, d, 1.5, "clfloor"), wall: M(plaster(o.wall ?? "#f2e6c9"), { key: "clwall" + (o.wall ?? "") }), ceil: surf(ceiling(), w, d, 1.2, "ceil"), skirting: "#8a5a3a" });
  root.add(onWall(K.whiteboard({ text: o.board ?? "", w: 3.4, h: 1.3 }), "n", w, d, 0, 0.9));
  for (let i = -1; i <= 1; i++) root.add(onWall(K.window_({ w: 1.6, h: 1.4, view: "sky" }), "e", w, d, i * 2.6, 0.95));
  const marks: Record<string, Mark> = { teacher: { p: [0, 0, -3.2], face: 0 } };
  let n = 0;
  for (const z of [-1, 0.8, 2.6]) for (const x of [-2.6, -0.9, 0.9, 2.6]) { root.add(at(K.desk({ w: 1.0, d: 0.6, drawers: false, color: "#c49a6c", top: "#d9b48a" }), [x, 0, z])); root.add(at(K.chair({}), [x, 0, z + 0.55], 180)); marks[`seat${++n}`] = { p: [x, 0, z + 0.55], face: 0, sit: true }; }
  root.add(onWall(K.wallClock({ time: o.clock ?? "10:00" }), "n", w, d, 3, 2.4));
  return { root, look: "office_day", bounds: [[-w / 2 + 0.25, 0.3, -d / 2 + 0.25], [w / 2 - 0.25, h - 0.15, d / 2 - 0.25]], marks };
};

/** living room: sofa, rug, TV, floor lamp, window */
const livingRoom = (o: O): SetBuild => {
  const w = 6, d = 5.5, h = 2.8;
  const root = room({ w, d, h, floor: surf(wood("#b07a4a"), w, d, 1.5, "lrfloor"), wall: surf(wallpaper(o.wall ?? "#e8c9a0", o.motif ?? "#d9b48a"), w, h, 1.5, "lrwall" + (o.wall ?? "")), ceil: surf(plaster("#f4efe6"), w, d, 2, "lrceil"), skirting: "#f4efe6" });
  const r = P(3.2, 2.2, M(rug("#b5523b", "#e3b53e", "#f4efdc"), { key: "lrrug" }), [0, 0.006, 0.3], [-Math.PI / 2, 0, 0]); root.add(r);
  root.add(at(K.sofa({ color: o.sofa ?? "#3f6fb5" }), [0, 0, -1.6]));
  root.add(at(K.table({ w: 1.1, d: 0.6, h: 0.42, color: "#8a5a3a" }), [0, 0, 0.1]));
  root.add(at(group(Bf(1.4, 0.5, 0.4, M("#5a3a2a"), [0, 0, 0]), B(1.2, 0.7, 0.05, M("#1d1f26"), [0, 0.9, 0]), P(1.12, 0.62, glow("#ffffff", 1.1, screen(o.tv ?? "#3a6fc4", "photo")), [0, 0.9, 0.03])), [0, 0, 2.4], 180));
  root.add(onWall(K.window_({ w: 1.5, h: 1.4, view: o.night ? "night" : "sky" }), "w", w, d, -0.5, 0.9));
  root.add(at(K.lamp({ kind: "floor", intensity: 3.5 }), [2.3, 0, -2.0]));
  root.add(at(K.plant({}), [-2.4, 0, -2.2]));
  root.add(onWall(K.poster({ kind: "landscape", w: 0.9, h: 0.7 }), "n", w, d, 0, 1.75));
  return { root, look: o.night ? "lamp_night" : "warm_interior", bounds: [[-w / 2 + 0.25, 0.3, -d / 2 + 0.25], [w / 2 - 0.25, h - 0.15, d / 2 - 0.25]], marks: { sofa: { p: [0, 0, -1.45], face: 0, sit: true }, center: { p: [0, 0, 0.9] }, window: { p: [-2.2, 0, -0.5], face: -90 } } };
};

/** throne hall: stone walls, marble floor, red runner, pillars, banners, throne on a dais, torches */
const throneHall = (o: O): SetBuild => {
  const w = 14, d = 24, h = 9;
  const root = room({ w, d, h, floor: surf(marble(o.marble ?? "#e9e2d4", o.marble2 ?? "#b9ad9a"), w, d, 2.4, "thfloor"), wall: surf(stone(o.stone ?? "#b9ae9c"), w, h, 3, "thwall"), ceil: surf(wood("#5a3a2a"), w, d, 3, "thceil") });
  root.add(P(3.0, d - 4, M(fit(rug(o.carpet ?? "#9e1f2c", "#e3b53e", "#123a6e"), 3, d - 4, d - 4), { key: "thrug" }), [0, 0.008, 1.5], [-Math.PI / 2, 0, 0]));
  root.add(Bf(5, 0.45, 3, M(stone("#a89c88"), { key: "thdais" }), [0, 0, -d / 2 + 2.2]));
  root.add(Bf(3.2, 0.2, 1.2, M("#9e1f2c"), [0, 0, -d / 2 + 4.1]));
  root.add(at(K.throne({}), [0, 0.45, -d / 2 + 1.7]));
  for (const s of [-1, 1]) for (let z = -8; z <= 8; z += 4) { root.add(at(K.pillar({ h }), [s * 4.6, 0, z])); root.add(at(K.banner({ color: o.banner ?? "#9e1f2c", emblem: "#e3b53e", symbol: o.symbol ?? "♛" }), [s * 4.6, 6.6, z + 0.5])); root.add(at(K.lamp({ kind: "torch", intensity: 3 }), [s * 4.6, 2.6, z + 0.55])); }
  for (const s of [-1, 1]) root.add(at(K.banner({ w: 1.6, h: 4.2, color: o.banner ?? "#9e1f2c", emblem: "#e3b53e", symbol: o.symbol ?? "♛" }), [s * 2.6, 7.6, -d / 2 + 0.05]));
  const rose = new THREE.Mesh(new THREE.CircleGeometry(1.3, 40), glow("#7fa8e0", 1.3)); rose.position.set(0, 7.2, -d / 2 + 0.03); root.add(rose);
  for (const s of [-1, 1]) for (let z = -6; z <= 6; z += 6) root.add(onWall(K.window_({ w: 1.6, h: 3.2, view: o.night ? "night" : "sky", frame: "#8a7c66" }), s < 0 ? "w" : "e", w, d, z, 3.6));
  return { root, look: o.night ? "lamp_night" : "warm_interior", bounds: [[-w / 2 + 0.3, 0.3, -d / 2 + 0.3], [w / 2 - 0.3, h - 0.3, d / 2 - 0.3]],
    marks: { throne: { p: [0, 0.45, -d / 2 + 1.9], face: 0 }, before_throne: { p: [0, 0, -d / 2 + 5.2], face: 180 }, hall: { p: [0, 0, 0] }, entrance: { p: [0, 0, d / 2 - 2] , face: 180 }, left: { p: [-2.6, 0, -2], face: 30 }, right: { p: [2.6, 0, -2], face: -30 } } };
};

/** flat explainer card: a cream cyclorama (floor curving into the backdrop) for diagrams and scoreboards */
const card = (o: O): SetBuild => {
  const col = o.color ?? "#f2ecdc", root = new THREE.Group();
  root.add(P(60, 40, M(col), [0, 0, 0], [-Math.PI / 2, 0, 0]));
  const curve = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 60, 24, 1, true, 0, Math.PI / 2), M(col, { side: THREE.BackSide }));
  curve.rotation.z = Math.PI / 2; curve.position.set(0, 4, -8); root.add(curve);
  root.add(P(60, 30, M(col), [0, 19, -12], [0, 0, 0]));
  if (o.ground) root.add(P(30, 16, M(fit(grass(o.ground), 30, 16, 6), { key: "cardgrass" + o.ground }), [0, 0.005, 0], [-Math.PI / 2, 0, 0]));
  return { root, look: "card", bounds: [[-20, 0.2, -6], [20, 20, 20]], marks: { left: { p: [-0.9, 0, 0] }, right: { p: [0.9, 0, 0] }, center: { p: [0, 0, 0] } } };
};

// ================================================================== exteriors
/** floodlit football stadium: pitch, goal, two stands, scoreboard, floodlights, palms */
const stadium = (o: O): SetBuild => {
  const root = new THREE.Group(), L = 70, W = 46;
  root.add(P(L + 40, W + 40, M(fit(grass("#3e8f3a"), L + 40, W + 40, 6), { key: "stgrass" }), [0, 0, 0], [-Math.PI / 2, 0, 0]));
  const lines = M("#f4f4ee", { flat: true });
  for (const [w, d, p] of [[0.12, W, [0, 0.01, 0]], [L, 0.12, [0, 0.01, -W / 2]], [L, 0.12, [0, 0.01, W / 2]], [0.12, W, [-L / 2, 0.01, 0]], [0.12, W, [L / 2, 0.01, 0]], [0.12, 40, [-L / 2 + 16.5, 0.01, 0]], [16.5, 0.12, [-L / 2 + 8.25, 0.01, -20]], [16.5, 0.12, [-L / 2 + 8.25, 0.01, 20]]] as [number, number, V3][]) root.add(P(w, d, lines, p, [-Math.PI / 2, 0, 0]));
  root.add(at(K.goal({}), [-L / 2, 0, 0], 90));
  root.add(at(K.stand({ w: 90, rows: 14, palette: o.crowd ?? ["#2f5fd0", "#f2a33a", "#f4f4f4", "#e8c23a", "#d8d8e0"], ad: o.ad ?? "CORALCO BANK" }), [0, 0, -W / 2 - 6], 0));
  root.add(at(K.stand({ w: 70, rows: 12, palette: o.crowd2 ?? ["#2f5fd0", "#f4f4f4", "#2f5fd0", "#d8d8e0"], ad: o.ad2 ?? "SUNWAVE 97 FM", seed: 2 }), [-L / 2 - 10, 0, 0], 90));
  root.add(at(K.scoreboard({ home: o.home, away: o.away, hs: o.hs, as: o.as, clock: o.clock, title: o.title, sub: o.sub, w: 12, pole: 12 }), [8, 14, -W / 2 - 16], 0));
  for (const [x, z, r] of [[-L / 2 - 6, -W / 2 - 6, 45], [L / 2 + 6, -W / 2 - 6, -45], [-L / 2 - 6, W / 2 + 6, 135]] as [number, number, number][]) root.add(at(K.floodlight({ h: 26 }), [x, 0, z], r));
  for (let i = 0; i < 7; i++) root.add(at(K.palm({ h: 9 + (i % 3) * 2 }), [-40 + i * 13, 6, -W / 2 - 18 - (i % 2) * 4]));
  return { root, look: "stadium_night", bounds: [[-80, 0.3, -W / 2 - 4], [80, 60, 80]],
    marks: { goal: { p: [-L / 2 + 0.6, 0, 0], face: 90 }, penalty: { p: [-L / 2 + 11, 0, 0], face: -90 }, box: { p: [-L / 2 + 14, 0, 4], face: -90 }, center: { p: [0, 0, 0] }, bench: { p: [0, 0, -W / 2 + 1], face: 180 }, tunnel: { p: [10, 0, -W / 2 + 0.5] } } };
};

/** a street of painted houses with lamps and trees (day / golden / night) */
const street = (o: O): SetBuild => {
  const root = new THREE.Group(), len = 60;
  root.add(P(8, len, M(fit(dirt(o.road ?? "#9a8f86"), 8, len, 4), { key: "road" + (o.road ?? "") }), [0, 0, 0], [-Math.PI / 2, 0, 0]));
  root.add(P(200, 200, M(fit(grass(o.grass ?? "#6aa84f", false), 200, 200, 8), { key: "stgr2" }), [0, -0.02, 0], [-Math.PI / 2, 0, 0]));
  for (const s of [-1, 1]) {
    root.add(Bf(3, 0.15, len, M(fit(tiles("#d9d2c4", "#cfc7b6"), 3, len, 1.5), { key: "sidewalk" }), [s * 5.5, 0, 0]));
    let z = -len / 2 + 4, i = 0;
    while (z < len / 2 - 4) { const w = 6 + ((i * 7) % 3), hh = 6 + ((i * 5) % 4) * 1.4; root.add(at(K.house({ w, h: hh, color: ["#e8d2a8", "#d9a07a", "#b9cfe0", "#e6c3c3", "#c9d9a8", "#f0e2c0"][(i + (s > 0 ? 3 : 0)) % 6], roof: ["#b5523b", "#5a6b8a", "#8a5a3a"][i % 3], night: o.night, sign: i === 1 && s < 0 ? o.shop : undefined }), [s * 11, 0.15, z], s < 0 ? 90 : -90)); z += w + 0.6; i++; }
    for (let zz = -len / 2 + 6; zz < len / 2; zz += 10) root.add(at(K.streetlamp({ on: !!o.night || !!o.lamps }), [s * 4.5, 0.15, zz]));
    for (let zz = -len / 2 + 11; zz < len / 2; zz += 10) root.add(at(K.tree({ s: 0.8 }), [s * 6.3, 0.15, zz]));
  }
  return { root, look: o.night ? "night" : o.golden ? "golden" : "day", bounds: [[-9, 0.3, -len / 2], [9, 40, len / 2 + 30]], marks: { center: { p: [0, 0, 0] }, far: { p: [0, 0, -15] }, near: { p: [0, 0, 8] }, left: { p: [-3, 0, 2], face: 30 }, right: { p: [3, 0, 2], face: -30 } } };
};

/** castle gate / town wall seen from the road (history stories) */
const castleGate = (o: O): SetBuild => {
  const root = new THREE.Group();
  root.add(P(200, 200, M(fit(grass(o.grass ?? "#6aa84f", false), 200, 200, 8), { key: "stgr2" }), [0, -0.02, 0], [-Math.PI / 2, 0, 0]));
  root.add(P(7, 80, M(fit(dirt("#c9b08a"), 7, 80, 4), { key: "cgroad" }), [0, 0, 20], [-Math.PI / 2, 0, 0]));
  const c = o.stone ?? "#ddd5c4";
  for (const s of [-1, 1]) { root.add(at(K.castleWall({ w: 24, h: 10, color: c }), [s * 15, 0, -10])); root.add(at(group(C(4, 4.2, 16, M(stone(c), { key: "cgtower" }), [0, 8, 0], 24), C(0, 4.8, 4, M(o.roof ?? "#4a5a8a"), [0, 18, 0], 24)), [s * 4.6, 0, -10])); root.add(at(K.banner({ w: 1.6, h: 4, color: o.banner ?? "#b5232f", symbol: o.symbol ?? "✦" }), [s * 4.6, 13, -5.6])); }
  root.add(Bf(5.2, 4, 1.4, glow(o.night ? "#2a2f55" : "#9fc6e6", 0.9), [0, 0, -10.6]));
  root.add(Bf(7, 4, 2, M(stone(c), { key: "cgtower" }), [0, 7, -10]));
  for (let i = 0; i < 4; i++) root.add(at(K.tree({ s: 1.2 }), [(i % 2 ? 1 : -1) * (9 + i * 3), 0, 6 + i * 6]));
  return { root, look: o.night ? "night" : o.golden ? "golden" : "day", bounds: [[-30, 0.3, -8.5], [30, 50, 80]], marks: { gate: { p: [0, 0, -7] }, road: { p: [0, 0, 2] }, near: { p: [0, 0, 8] }, left: { p: [-2.2, 0, -3], face: 20 }, right: { p: [2.2, 0, -3], face: -20 } } };
};

/** open countryside: rolling grass, trees, a fence, distant hills */
const field = (o: O): SetBuild => {
  const root = new THREE.Group();
  root.add(P(300, 300, M(fit(grass(o.grass ?? "#6aa84f", false), 300, 300, 8), { key: "stgr2" }), [0, 0, 0], [-Math.PI / 2, 0, 0]));
  for (let i = 0; i < 9; i++) { const hill = new THREE.Mesh(new THREE.SphereGeometry(40 + (i % 3) * 15, 24, 12), M(tone(o.grass ?? "#6aa84f", 0.92 + (i % 3) * 0.05))); hill.scale.y = 0.25; hill.position.set(-120 + i * 30, -4, -110 - (i % 2) * 30); root.add(hill); }
  for (let i = 0; i < 12; i++) root.add(at(K.tree({ s: 0.8 + (i % 3) * 0.2 }), [-40 + ((i * 37) % 80), 0, -20 - ((i * 23) % 40)]));
  root.add(at(K.fence({ w: 12 }), [0, 0, -4]));
  return { root, look: o.night ? "night" : o.golden ? "golden" : "day", bounds: [[-100, 0.3, -100], [100, 80, 100]], marks: { center: { p: [0, 0, 0] }, left: { p: [-1, 0, 0], face: 30 }, right: { p: [1, 0, 0], face: -30 }, far: { p: [0, 0, -10] } } };
};


/** open-air market lane: cobbled ground, striped-awning stalls on both sides facing the lane, painted houses behind,
 *  bunting overhead. The lane runs along z (front = +z). Marks: center, a / b (a pair talking), left_stall / right_stall
 *  (vendors), far (lane end, where the police arrive), crowd1..crowd8 (a ring of onlookers). */
const market = (o: O): SetBuild => {
  const root = new THREE.Group(), len = 44;
  root.add(P(14, len, M(fit(stone(o.ground ?? "#cdbfa6"), 14, len, 3), { key: "mkground" + (o.ground ?? "") }), [0, 0, 0], [-Math.PI / 2, 0, 0]));
  root.add(P(200, 200, M(fit(dirt("#b9aa90"), 200, 200, 6), { key: "mkout" }), [0, -0.02, 0], [-Math.PI / 2, 0, 0]));
  const awnings = [["#d8402f", "#f4efe2"], ["#2f7fd0", "#f4efe2"], ["#3f9a4f", "#f4efe2"], ["#e8a92a", "#fff7e2"], ["#8a4fb0", "#f4efe2"]];
  const goods = [["apples", "oranges", "lemons"], ["greens", "tomatoes", "eggplant"], ["melons", "apples"], ["bread", "bread", "oranges"], ["tomatoes", "lemons", "greens"]];
  const signs = ["FRESH FRUIT", "VEGGIES", "MELONS", "BAKERY", "FARM FRESH"];
  for (const sd of [-1, 1]) {
    let i = sd > 0 ? 2 : 0;
    for (let z = -len / 2 + 4; z < len / 2 - 3; z += 3.8, i++) {
      root.add(at(K.stall({ w: 3.2, awning: awnings[i % 5], goods: goods[i % 5], sign: signs[i % 5] }), [sd * 4.3, 0, z], sd < 0 ? 90 : -90));
    }
    let z = -len / 2, j = 0;
    while (z < len / 2) { const w = 6 + ((j * 7) % 3), hh = 7 + ((j * 5) % 4) * 1.3; root.add(at(K.house({ w, h: hh, color: ["#e8d2a8", "#d9a07a", "#b9cfe0", "#e6c3c3", "#c9d9a8", "#f0e2c0"][(j + (sd > 0 ? 3 : 0)) % 6], roof: ["#b5523b", "#5a6b8a", "#8a5a3a"][j % 3] }), [sd * 9.5, 0, z + w / 2], sd < 0 ? 90 : -90)); z += w + 0.4; j++; }
  }
  // far end: an archway building closes the lane so long lenses never see the void
  root.add(at(K.house({ w: 18, h: 9, color: "#e9dcc0", roof: "#b5523b" }), [0, 0, -len / 2 - 4]));
  // bunting: rows of little flags across the lane
  const flagCols = ["#d8402f", "#f2c12e", "#2f7fd0", "#3f9a4f", "#f4efe2"];
  for (let z = -len / 2 + 5; z < 6; z += 8) { // back half only: cameras live in the front half
    for (let x = -4.6, k = 0; x < 4.6; x += 0.55, k++) {
      const sag = 5.25 - 0.4 * Math.cos((x / 4.6) * Math.PI * 0.5);
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 3), M(flagCols[(k + z) % 5 | 0]));
      f.rotation.x = Math.PI; f.position.set(x, sag - 0.1, z); f.castShadow = false; root.add(f);
    }
    const rope = B(9.2, 0.015, 0.015, M("#3a3340"), [0, 5.0, z]); rope.castShadow = false; root.add(rope);
  }
  for (const zz of [-12, 6, 15]) root.add(at(K.produceCrate({ kind: "melons", w: 0.7, d: 0.5, h: 0.35 }), [zz > 0 ? 2.4 : -2.6, 0, zz], 12));
  if (o.police) root.add(at(K.policeCar({ on: true }), [1.2, 0, -14], 15));
  const ring: [string, number, number, number?][] = [];
  for (let k = 0; k < 8; k++) { const a = (-70 + k * 20) * Math.PI / 180; ring.push([`crowd${k + 1}`, Math.sin(a) * 3.2, -0.6 - Math.cos(a) * 2.4 + 0.6, 180 - (-70 + k * 20)]); }
  return { root, look: o.night ? "night" : o.golden ? "golden" : "day", bounds: [[-6.8, 0.3, -len / 2 + 1], [6.8, 30, len / 2 + 20]],
    marks: { center: { p: [0, 0, 0] }, a: { p: [-0.75, 0, 0.4], face: 70 }, b: { p: [0.75, 0, 0.4], face: -70 }, far: { p: [0, 0, -13] }, near: { p: [0, 0, 6] },
      left_stall: { p: [-3.7, 0, -1], face: 90 }, right_stall: { p: [3.7, 0, 2], face: -90 },
      ...Object.fromEntries(ring.map(([k, x, z, f]) => [k, { p: [x, 0, z] as V3, face: f }])) } };
};

export const SETS: Record<string, (o: O) => SetBuild> = {
  office, side_room: sideRoom, boss_office: bossOffice, hallway, classroom, living_room: livingRoom, throne_hall: throneHall, card,
  stadium, street, castle_gate: castleGate, field, market, penalty, laser_track: laserTrack,
};
export const buildSet = (name: string, opts: O = {}) => {
  const f = SETS[name];
  if (!f) throw new Error(`unknown set "${name}" (have: ${Object.keys(SETS).join(", ")})`);
  const s = f(opts);
  s.root.name = `set:${name}`;
  return s;
};
