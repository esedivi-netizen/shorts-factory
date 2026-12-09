// Football: the "penalty" set - one end of a floodlit night stadium, built to real FIFA dimensions around the goal.
// Goal line z = 0 (goal centred at the origin, net behind, -z), penalty spot (0, 0, 11), pitch toward +z.
// Detail list (taken from studying the reference football short, rebuilt from scratch, all brands fictional):
//   mown stripes, crisp white lines + spot + D arc, 3D grass tufts around the box (seen in low shots), real net that
//   bulges, LED ad boards (glowing), a stepped stand of stick-figure fans (round heads, O mouths, caps, flags, both
//   teams' colours) that jump up and cheer on cue, side stands, a scoreboard with flip-card digits that changes on cue
//   and an analog clock on top, four floodlight towers with bloom, palm silhouettes against a violet night sky.
// opts: { home, away, title, sub, clock, scores: [[frame, hs, as], ...], cheer: [[f0, f1], ...], fansA: [shirt, alt],
//         fansB: [shirt, alt], boards: string[] }
import * as THREE from "three";
import { B, Bf, C, P, M, glow, printed, group, at, onTick, V3 } from "./kit";
import { grass, fit, FONT, tone, rng } from "./paint";
import { NOINK } from "./ink";
import * as K from "./props";
import type { SetBuild } from "./sets";

type O = Record<string, any>;
const deg = (d: number) => (d * Math.PI) / 180;
const LINE = "#f4f4ee";
const canvas = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")!] as const; };
const tex = (c: HTMLCanvasElement, repeat = false) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
const inCue = (f: number, cues: [number, number][]) => cues.some(([a, b]) => f >= a && f < b);

// ------------------------------------------------------------------ crowd: one painted strip of fans per stand row
const fanRow = (seed: number, cheer: boolean, teams: string[][], wpx = 2048, hpx = 190) => {
  const [c, g] = canvas(wpx, hpx), r = rng(seed * 977 + (cheer ? 0 : 0));
  // seat backs / concrete behind them (bottom band), transparent above the heads
  g.fillStyle = "#5d6178"; g.fillRect(0, hpx - 52, wpx, 52);
  g.fillStyle = "#4a4e63"; g.fillRect(0, hpx - 52, wpx, 6);
  const sp = 46, ink = "#1b1a22";
  for (let i = 0, x = 12 + r() * 10; x < wpx - 10; i++, x += sp * (0.85 + r() * 0.3)) {
    if (r() < 0.06) continue; // an empty seat now and then
    const tm = teams[Math.floor(r() * teams.length)], shirt = r() < 0.75 ? tm[0] : tm[1];
    const hop = cheer ? -10 - r() * 14 : r() * 3, by = hpx - 50 + hop, hy = by - 64;
    const skin = ["#f1c9a5", "#d9a27a", "#b97f58", "#8a5a3c", "#f4d7bd"][Math.floor(r() * 5)];
    g.lineJoin = "round"; g.lineCap = "round";
    // arms (behind the body): calm = down / on knees, cheer = up in a V with hands
    g.strokeStyle = ink; g.lineWidth = 7;
    const arm = (sx: number, ex: number, ey: number) => { g.beginPath(); g.moveTo(x + sx, by - 40); g.lineTo(x + ex, ey); g.stroke(); g.strokeStyle = shirt; g.lineWidth = 4; g.beginPath(); g.moveTo(x + sx, by - 40); g.lineTo(x + ex, ey); g.stroke(); g.strokeStyle = ink; g.lineWidth = 7; g.fillStyle = skin; g.beginPath(); g.arc(x + ex, ey, 5, 0, 7); g.fill(); g.lineWidth = 2; g.stroke(); g.lineWidth = 7; };
    if (cheer) { const sp2 = 14 + r() * 10; arm(-10, -sp2, hy - 22 - r() * 10); arm(10, sp2, hy - 22 - r() * 10); }
    else { arm(-11, -14, by - 12); arm(11, 14, by - 12); }
    // body
    g.fillStyle = shirt; g.strokeStyle = ink; g.lineWidth = 3;
    g.beginPath(); g.roundRect(x - 15, by - 50, 30, 50, 9); g.fill(); g.stroke();
    if (r() < 0.35) { g.fillStyle = tm[1]; g.fillRect(x - 15, by - 34, 30, 7); }
    // head: big round, dark outline, O mouth (open when cheering), dot eyes, sometimes a cap
    g.fillStyle = skin; g.beginPath(); g.arc(x, hy, 17, 0, 7); g.fill(); g.lineWidth = 3; g.stroke();
    g.fillStyle = ink; g.beginPath(); g.arc(x - 6, hy - 3, 2.2, 0, 7); g.arc(x + 6, hy - 3, 2.2, 0, 7); g.fill();
    g.fillStyle = "#5a1d24"; g.beginPath(); g.ellipse(x, hy + 7, cheer ? 5 : 3, cheer ? 6.5 : 2, 0, 0, 7); g.fill();
    const hc = r();
    if (hc < 0.28) { g.fillStyle = tm[r() < 0.5 ? 0 : 1]; g.beginPath(); g.arc(x, hy - 5, 17.5, Math.PI, 0); g.fill(); g.strokeStyle = ink; g.lineWidth = 2.5; g.stroke(); g.fillRect(x - 2, hy - 7, 24, 5); }
    else if (hc < 0.7) { g.fillStyle = ["#2a1d16", "#4a3020", "#16120f", "#7a5232"][Math.floor(r() * 4)]; g.beginPath(); g.arc(x, hy - 4, 17.5, Math.PI * 1.05, Math.PI * 1.95); g.fill(); }
    // a flag on a stick now and then (waving when cheering)
    if (r() < 0.07) { const fx = x + 18, fy = hy - (cheer ? 70 : 45); g.strokeStyle = "#3a3030"; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 14, by - 30); g.lineTo(fx, fy); g.stroke(); g.fillStyle = tm[0]; g.beginPath(); g.moveTo(fx, fy); g.quadraticCurveTo(fx + 22, fy + (cheer ? -6 : 6), fx + 44, fy + 2); g.lineTo(fx + 44, fy + 26); g.quadraticCurveTo(fx + 22, fy + (cheer ? 18 : 30), fx, fy + 24); g.closePath(); g.fill(); g.fillStyle = tm[1]; g.fillRect(fx + 2, fy + 9, 40, 7); }
  }
  return tex(c, true);
};

/** a stepped stand of fans facing +z: front edge at z = 0. Rows cheer (jump, arms up, bob) during `cheer` frames. */
const fanStand = (o: { w: number; rows: number; teams: string[][]; cheer: [number, number][]; seed?: number; roof?: boolean }) => {
  const g = new THREE.Group(), step = 0.62, rise = 0.46, concrete = M("#8c90a8");
  const strips = [0, 1, 2].map((k) => ({ calm: fanRow((o.seed ?? 1) * 10 + k, false, o.teams), cheer: fanRow((o.seed ?? 1) * 10 + k, true, o.teams) }));
  g.add(Bf(o.w, 1.1, 0.25, M("#3a3f52"), [0, 0, 0.1])); // front wall
  for (let i = 0; i < o.rows; i++) {
    g.add(Bf(o.w, rise * (i + 1) + 1.1, step, concrete, [0, 0, -i * step - step / 2]));
    const s = strips[i % 3], calm = s.calm.clone(), ch = s.cheer.clone();
    for (const t of [calm, ch]) { t.needsUpdate = true; t.repeat.set(o.w / 24, 1); t.offset.set((i * 0.37) % 1, 0); }
    const m = new THREE.MeshLambertMaterial({ map: calm, alphaTest: 0.5, side: THREE.DoubleSide });
    const p = P(o.w, 1.25, m, [0, 1.1 + rise * (i + 1) + 0.5, -i * step - 0.05]); p.layers.set(NOINK); p.castShadow = false;
    const y0 = p.position.y, ph = (i * 1.7) % 6.28;
    onTick(p, (_t, f) => { const on = inCue(f, o.cheer); m.map = on ? ch : calm; p.position.y = y0 + (on ? Math.abs(Math.sin(f * 0.42 + ph)) * 0.09 : 0); });
    g.add(p);
  }
  const top = 1.1 + rise * (o.rows + 1), back = -o.rows * step;
  g.add(Bf(o.w, 0.3, 1.2, M("#3a3f52"), [0, top + 1.2, back - 0.2]));
  if (o.roof !== false) { g.add(B(o.w + 2, 0.35, 7, M("#2d3242"), [0, top + 4.4, back + 2.5], [deg(-8), 0, 0])); for (let x = -o.w / 2; x <= o.w / 2; x += 12) g.add(C(0.18, 0.18, 4.4, M("#2d3242"), [x, top + 2.2, back - 0.4], 10)); }
  return g;
};

// ------------------------------------------------------------------ LED ad boards (fictional brands only)
const BRANDS: [string, string, string][] = [["ORBIT AIR", "#1f5fd0", "#ffffff"], ["SUNNY COLA", "#d62b2b", "#ffe14a"], ["MAPLE BANK", "#1e8a4c", "#ffffff"], ["TURBO TYRES", "#16161c", "#ffd23a"], ["PIXEL PHONE", "#7a3fd0", "#ffffff"], ["GOLDEN GRAIN", "#f2a33a", "#2a1a10"],
  // fictional Brazilian brands (boards: [...] to pick them)
  ["AÇAÍ BOM", "#4b1f6b", "#f7d117"], ["SAMBA TEL", "#169b45", "#ffffff"], ["CARIOCA AIR", "#1f4fa3", "#f7d117"], ["PRAIA COLA", "#f7d117", "#169b45"], ["RIO BANCO", "#0f3a2a", "#ffffff"]];
const boardTex = (names?: string[]) => {
  const list: [string, string, string][] = names ? names.map((n) => BRANDS.find((b) => b[0] === n) ?? [n, "#111118", "#ffd23a"]) : BRANDS.slice(0, 6); // unknown names = channel boards (e.g. "@FOOTBALLESE")
  const [c, g] = canvas(512 * list.length, 96);
  list.forEach(([t, bg, fg], i) => { g.fillStyle = bg; g.fillRect(i * 512, 0, 512, 96); g.fillStyle = fg; g.font = `900 54px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, i * 512 + 256, 50); g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(i * 512 + 508, 0, 4, 96); });
  // LED pixel grid
  g.fillStyle = "rgba(0,0,0,0.16)"; for (let x = 0; x < c.width; x += 4) g.fillRect(x, 0, 1, 96); for (let y = 0; y < 96; y += 4) g.fillRect(0, y, c.width, 1);
  return tex(c, true);
};
const adBoards = (w: number, names?: string[]) => {
  const t = boardTex(names); t.repeat.set(w / (3.2 * (names?.length ?? 6)), 1);
  return group(Bf(w, 0.95, 0.12, M("#22252f"), [0, 0, -0.07]), P(w, 0.82, glow("#ffffff", 1.25, t), [0, 0.47, 0.0]));
};

// ------------------------------------------------------------------ scoreboard with flip digits + clock on top
const scoreboard = (o: O) => {
  const [c, g] = canvas(1024, 720), t = tex(c);
  const scores: [number, number, number][] = o.scores ?? [[0, 0, 0]];
  const at = (f: number) => { let s = scores[0], prev = scores[0]; for (const x of scores) if (f >= x[0]) { prev = s; s = x; } return { s, prev }; };
  const draw = (hs: number, as: number, flipH: number, flipA: number, ph: number, pa: number) => {
    g.fillStyle = "#123a2e"; g.fillRect(0, 0, 1024, 720); g.strokeStyle = "#e9e3c9"; g.lineWidth = 12; g.strokeRect(10, 10, 1004, 700);
    g.fillStyle = "#1f4fa8"; g.fillRect(22, 22, 980, 96); g.fillStyle = "#ffffff"; g.textAlign = "center"; g.textBaseline = "middle";
    g.font = `900 52px ${FONT}`; g.fillText(o.title ?? "PENALTY SHOOTOUT", 512, 72);
    g.fillStyle = "#f4efdc"; g.font = `900 66px ${FONT}`; g.fillText(o.home ?? "HOME", 266, 175); g.fillText(o.away ?? "AWAY", 758, 175);
    const card = (x: number, v: number, prev: number, flip: number) => {
      g.fillStyle = "#0b1f19"; g.fillRect(x - 115, 225, 230, 270);
      const show = flip < 0.5 ? prev : v, k = Math.abs(Math.cos(flip * Math.PI)); // the card folds shut, then opens on the new digit
      g.save(); g.translate(x, 360); g.scale(1, Math.max(0.04, k)); g.fillStyle = "#fbfbf6"; g.font = `900 240px ${FONT}`; g.fillText(String(show), 0, 8); g.restore();
      g.fillStyle = "#0b1f19"; g.fillRect(x - 115, 356, 230, 6);
    };
    card(266, hs, ph, flipH); card(758, as, pa, flipA);
    g.fillStyle = "#ffffff"; g.fillRect(457, 350, 110, 20);
    g.fillStyle = "#101010"; g.fillRect(392, 520, 240, 86); g.fillStyle = "#f2c230"; g.font = `900 60px ${FONT}`; g.fillText(o.clock ?? "PENS", 512, 566);
    g.fillStyle = "#f4efdc"; g.font = `800 38px ${FONT}`; g.fillText(o.sub ?? "FRIENDLY CHALLENGE", 512, 660);
    t.needsUpdate = true;
  };
  let key = "";
  const w = o.w ?? 9, h = w * (720 / 1024);
  const board = group(B(w + 0.5, h + 0.5, 0.35, M("#2b3444"), [0, h / 2, -0.2]), P(w, h, glow("#ffffff", 1.05, t), [0, h / 2, 0.0]));
  for (const s of [-1, 1]) board.add(Bf(0.35, o.pole ?? 6, 0.35, M("#2b3444"), [s * w * 0.3, -(o.pole ?? 6), -0.2]));
  const clock = K.wallClock({ r: 0.75, rim: "#e9e3c9", time: o.time ?? "21:47", speed: 1 }); clock.position.set(0, h + 1.05, -0.1); board.add(clock);
  board.add(Bf(0.3, 0.5, 0.2, M("#2b3444"), [0, h + 0.2, -0.15]));
  onTick(board, (_t, f) => {
    const { s, prev } = at(f), d = f - s[0], fl = d >= 0 && d < 8 ? d / 8 : 1;
    const fh = s[1] !== prev[1] ? fl : 1, fa = s[2] !== prev[2] ? fl : 1;
    const k = `${s[1]}${s[2]}${fh.toFixed(2)}${fa.toFixed(2)}`;
    if (k !== key) { key = k; draw(s[1], s[2], fh, fa, prev[1], prev[2]); }
  });
  draw(scores[0][1], scores[0][2], 1, 1, scores[0][1], scores[0][2]);
  return board;
};

// ------------------------------------------------------------------ grass tufts (3 crossed blades) around the box
const tufts = (region: [number, number, number, number], n: number, avoid: [number, number, number][]) => {
  const blade = new THREE.BufferGeometry();
  const v: number[] = [];
  for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI, ca = Math.cos(a) * 0.022, sa = Math.sin(a) * 0.022, lean = (k - 1) * 0.012; v.push(-ca, 0, -sa, ca, 0, sa, lean, 1, 0); }
  blade.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); blade.computeVertexNormals();
  // unlit: thin blades lit from behind read as black spikes; these are painted strokes a shade off the turf
  const m = new THREE.MeshBasicMaterial({ color: "#ffffff", side: THREE.DoubleSide });
  const im = new THREE.InstancedMesh(blade, m, n), r = rng(77), mt = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
  let i = 0;
  while (i < n) {
    const x = region[0] + r() * (region[1] - region[0]), z = region[2] + r() * (region[3] - region[2]);
    if (avoid.some(([ax, az, rr]) => (x - ax) ** 2 + (z - az) ** 2 < rr * rr)) continue;
    q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.4, r() * 6.28, (r() - 0.5) * 0.4)); const h = 0.035 + r() * 0.045;
    mt.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(1, h, 1)); im.setMatrixAt(i, mt);
    im.setColorAt(i, col.set(r() < 0.5 ? "#2f7a2c" : r() < 0.5 ? "#3f9338" : "#286a27")); i++;
  }
  im.layers.set(NOINK); im.userData.noCollide = true; im.receiveShadow = true;
  return im;
};

// ------------------------------------------------------------------ the set
export const penalty = (o: O): SetBuild => {
  const root = new THREE.Group();
  const teams: string[][] = [o.fansA ?? ["#c8102e", "#1f7a3a"], o.fansB ?? ["#7db4e6", "#ffffff"], ["#f4f4f4", "#2a2a33"]];
  const cheer: [number, number][] = o.cheer ?? [];
  // turf: mown stripes parallel to the goal line (5 m bands) + a darker apron behind the goal
  const turf = grass("#3f8f39"); const tt = fit(turf, 1, 1, 1); tt.repeat.set(1, 120 / 10); tt.rotation = Math.PI / 2; tt.center.set(0.5, 0.5);
  root.add(P(120, 120, M(tt, { key: "pen_turf" }), [0, 0, 44], [-Math.PI / 2, 0, 0]));
  root.add(P(120, 30, M(fit(grass("#357a31", false), 120, 30, 8), { key: "pen_apron" }), [0, -0.005, -15], [-Math.PI / 2, 0, 0]));
  // lines
  const lm = M(LINE, { flat: true }), y = 0.012, lw = 0.12;
  const line = (w: number, d: number, p: [number, number]) => { const m = P(w, d, lm, [p[0], y, p[1]], [-Math.PI / 2, 0, 0]); m.layers.set(NOINK); root.add(m); };
  line(68, lw, [0, 0]);
  for (const [hw, dp] of [[9.16, 5.5], [20.16, 16.5]]) { line(lw, dp, [-hw, dp / 2]); line(lw, dp, [hw, dp / 2]); line(hw * 2 + lw, lw, [0, dp]); }
  line(lw, 60, [-34, 30]); line(lw, 60, [34, 30]);
  const spot = new THREE.Mesh(new THREE.CircleGeometry(0.13, 24), lm); spot.rotation.x = -Math.PI / 2; spot.position.set(0, y + 0.001, 11); spot.layers.set(NOINK); root.add(spot);
  const arc = new THREE.Mesh(new THREE.RingGeometry(9.15 - lw / 2, 9.15 + lw / 2, 64, 1, Math.PI + 0.6448, Math.PI - 1.2896), lm);
  arc.rotation.x = -Math.PI / 2; arc.position.set(0, y, 11); arc.layers.set(NOINK); root.add(arc);
  // goal
  root.add(at(K.goal({}), [0, 0, 0]));
  // boards behind the goal and along the touchlines
  root.add(at(adBoards(64, o.boards), [0, 0, -4.6]));
  for (const s of [-1, 1]) root.add(at(adBoards(40, o.boards), [s * 38, 0, 18], s < 0 ? 90 : -90));
  // torcida banners: painted cloth banners hung on the front of the stands (opts.banners: [[text, bg, fg], ...])
  const banners: [string, string, string][] = o.banners ?? [];
  banners.forEach(([t, bg, fg], i) => {
    const [c, g] = canvas(1024, 256); g.fillStyle = bg; g.fillRect(0, 0, 1024, 256); g.strokeStyle = fg; g.lineWidth = 14; g.strokeRect(14, 14, 996, 228);
    g.fillStyle = fg; let fs = 130; g.font = `900 ${fs}px ${FONT}`; while (fs > 40 && g.measureText(t).width > 940) { fs -= 4; g.font = `900 ${fs}px ${FONT}`; } g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, 512, 134);
    const bw = 9, x = (i - (banners.length - 1) / 2) * (bw + 2.5), m = P(bw, bw / 4, printed(tex(c)), [x, 2.15, -6.45]); m.rotation.z = (i % 2 ? 1 : -1) * 0.015; root.add(m);
  });
  // stands
  root.add(at(fanStand({ w: 96, rows: 16, teams, cheer, seed: 1 }), [0, 0, -6.6]));
  for (const s of [-1, 1]) root.add(at(fanStand({ w: 70, rows: 12, teams: s < 0 ? [teams[0], teams[2]] : [teams[1], teams[2]], cheer, seed: s < 0 ? 2 : 3 }), [s * 41.5, 0, 26], s < 0 ? 90 : -90));
  // scoreboard high on the back stand (right of the goal, like the reference framing)
  root.add(at(scoreboard({ home: o.home, away: o.away, title: o.title, sub: o.sub, clock: o.clock, scores: o.scores, w: 7, pole: 4 }), [12, 13.3, -17.5], -8));
  // floodlights + palms
  for (const [x, z, r] of [[-44, -20, 40], [44, -20, -40], [-48, 62, 140], [48, 62, -140]] as V3[]) root.add(at(K.floodlight({ h: 30 }), [x, 0, z], r));
  for (let i = 0; i < 9; i++) root.add(at(K.palm({ h: 14 + (i % 3) * 2.5 }), [-56 + i * 14 + (i % 2) * 3, 0, -30 - (i % 2) * 5]));
  // grass tufts around the area (kept off the spot, the run-up line and the keeper's line)
  root.add(tufts([-12, 12, 2.5, 21], 5200, [[0, 11, 0.35]]));
  return {
    root, look: o.look ?? "stadium_night", bounds: [[-36, 0.15, -30], [36, 40, 70]], // the colliders keep the lens out of the stands / boards / goal
    marks: {
      spot: { p: [0, 0, 11], face: 180 }, runup: { p: [-1.6, 0, 13.6], face: 150 }, keeper: { p: [0, 0, 0.35], face: 0 },
      wait: { p: [-5.5, 0, 17.5], face: 200 }, wait2: { p: [-6.3, 0, 18.2], face: 200 }, ref: { p: [3.2, 0, 13.5], face: 200 }, goal: { p: [0, 0, 0] },
    },
  };
};
