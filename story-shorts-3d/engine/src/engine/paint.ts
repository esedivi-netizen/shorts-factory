// Hand-painted procedural textures (Canvas2D): every surface of the world carries a painted texture with darker
// seams and soft value variation, never a flat colour (the reference look: "no blank walls").
// Deterministic (seeded), cached by key, sRGB. Repeat is set by the caller (props/sets) in metres.
import * as THREE from "three";

export const FONT = "Montserrat"; // loaded by Film.tsx before any texture is painted (public/fonts)

const cache = new Map<string, THREE.CanvasTexture>();
export const rng = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

export const hex = (c: string) => { const n = parseInt(c.replace("#", ""), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const rgb = (r: number, g: number, b: number) => `rgb(${Math.max(0, Math.min(255, r | 0))},${Math.max(0, Math.min(255, g | 0))},${Math.max(0, Math.min(255, b | 0))})`;
/** multiply a colour's value (k < 1 darker), optional hue push toward violet in the darks (cool shadows) */
export const tone = (c: string, k: number, cool = 0) => { const [r, g, b] = hex(c); return rgb(r * k - cool * 6, g * k - cool * 3, b * k + cool * 10); };
export const mixc = (a: string, b: string, t: number) => { const A = hex(a), B = hex(b); return rgb(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); };

const canvas = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
const finish = (key: string, c: HTMLCanvasElement, repeat = true) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  cache.set(key, t);
  return t;
};
const memo = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, r: () => number) => void, repeat = true) => {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = canvas(w, h), g = c.getContext("2d")!;
  let s = 0; for (let i = 0; i < key.length; i++) s = (s * 31 + key.charCodeAt(i)) >>> 0;
  draw(g, rng(s || 1));
  return finish(key, c, repeat);
};

/** soft painterly value noise over the whole canvas (big blotches + fine speckle) */
const brush = (g: CanvasRenderingContext2D, r: () => number, w: number, h: number, amt = 0.06, n = 140) => {
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, rad = (0.04 + r() * 0.16) * Math.max(w, h);
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    const dark = r() < 0.5;
    gr.addColorStop(0, dark ? `rgba(20,10,40,${amt * r()})` : `rgba(255,250,235,${amt * r()})`);
    gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  for (let i = 0; i < (w * h) / 220; i++) {
    g.fillStyle = r() < 0.5 ? `rgba(0,0,30,${0.035 * r()})` : `rgba(255,255,255,${0.04 * r()})`;
    g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
  }
};

// ------------------------------------------------------------------ surfaces
/** plain painted plaster / paint (walls) */
export const plaster = (col: string) => memo(`plaster${col}`, 512, 512, (g, r) => { g.fillStyle = col; g.fillRect(0, 0, 512, 512); brush(g, r, 512, 512, 0.07); });

/** square tiles (one texture = 4x4 tiles) with darker grout; `b` alternates for a checker */
export const tiles = (a: string, b = a, grout = "") => memo(`tiles${a}${b}${grout}`, 512, 512, (g, r) => {
  const n = 4, s = 512 / n, gc = grout || tone(a, 0.62, 1);
  g.fillStyle = gc; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const base = (i + j) % 2 ? b : a, k = 0.95 + r() * 0.08;
    g.fillStyle = tone(base, k); g.fillRect(i * s + 3, j * s + 3, s - 6, s - 6);
    const gr = g.createLinearGradient(i * s, j * s, i * s + s, j * s + s);
    gr.addColorStop(0, "rgba(255,255,255,0.07)"); gr.addColorStop(1, "rgba(0,0,40,0.06)");
    g.fillStyle = gr; g.fillRect(i * s + 3, j * s + 3, s - 6, s - 6);
  }
  brush(g, r, 512, 512, 0.04, 60);
});

/** office carpet: saturated colour with speckle and a faint tile grid every 0.5 m (1 texture = 2 m) */
export const carpet = (col: string) => memo(`carpet${col}`, 512, 512, (g, r) => {
  g.fillStyle = col; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) { g.fillStyle = r() < 0.5 ? tone(col, 0.82, 1) : tone(col, 1.12); g.fillRect(r() * 512, r() * 512, 2, 2); }
  g.strokeStyle = tone(col, 0.8, 1); g.lineWidth = 2;
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, 512); g.moveTo(0, i * 128); g.lineTo(512, i * 128); g.stroke(); }
  brush(g, r, 512, 512, 0.05, 50);
});

/** cinder blocks (1 texture = 4 courses x 2 blocks, running bond): the reference's green block wall */
export const blocks = (col: string) => memo(`blocks${col}`, 512, 512, (g, r) => {
  const rows = 4, cols = 2, bh = 512 / rows, bw = 512 / cols, m = 7;
  g.fillStyle = tone(col, 0.7, 1); g.fillRect(0, 0, 512, 512);
  for (let j = 0; j < rows; j++) for (let i = -1; i < cols + 1; i++) {
    const x = i * bw + (j % 2 ? bw / 2 : 0), y = j * bh, k = 0.94 + r() * 0.1;
    g.fillStyle = tone(col, k); g.fillRect(x + m / 2, y + m / 2, bw - m, bh - m);
    g.fillStyle = "rgba(255,255,255,0.10)"; g.fillRect(x + m / 2, y + m / 2, bw - m, 5);
    g.fillStyle = "rgba(0,0,40,0.10)"; g.fillRect(x + m / 2, y + bh - m / 2 - 6, bw - m, 6);
  }
  brush(g, r, 512, 512, 0.05, 80);
});

/** red brick (1 texture = 8 courses x 4 bricks) */
export const bricks = (col: string) => memo(`bricks${col}`, 512, 512, (g, r) => {
  const rows = 8, cols = 4, bh = 512 / rows, bw = 512 / cols, m = 6;
  g.fillStyle = "#d9cfc0"; g.fillRect(0, 0, 512, 512);
  for (let j = 0; j < rows; j++) for (let i = -1; i < cols + 1; i++) {
    const x = i * bw + (j % 2 ? bw / 2 : 0), y = j * bh;
    g.fillStyle = tone(col, 0.85 + r() * 0.25); g.fillRect(x + m / 2, y + m / 2, bw - m, bh - m);
  }
  brush(g, r, 512, 512, 0.06, 80);
});

/** suspended ceiling: white acoustic tiles with a grid (1 texture = 2 x 2 tiles of 0.6 m) and pinholes */
export const ceiling = () => memo("ceiling", 512, 512, (g, r) => {
  g.fillStyle = "#c9ccd6"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    g.fillStyle = tone("#f3f3f6", 0.97 + r() * 0.04); g.fillRect(i * 256 + 5, j * 256 + 5, 246, 246);
    for (let k = 0; k < 260; k++) { g.fillStyle = "rgba(90,90,120,0.25)"; g.fillRect(i * 256 + 10 + r() * 236, j * 256 + 10 + r() * 236, 2, 2); }
  }
  brush(g, r, 512, 512, 0.03, 30);
});

/** wood planks (floors, desks, panelling): `vertical` for wall panels; 1 texture = 6 planks */
export const wood = (col: string, vertical = false) => memo(`wood${col}${vertical}`, 512, 512, (g, r) => {
  const n = 6, s = 512 / n;
  g.fillStyle = tone(col, 0.55, 1); g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < n; i++) {
    const k = 0.9 + r() * 0.18;
    g.fillStyle = tone(col, k);
    if (vertical) g.fillRect(i * s + 3, 0, s - 6, 512); else g.fillRect(0, i * s + 3, 512, s - 6);
    g.strokeStyle = tone(col, k * 0.82); g.lineWidth = 2;
    for (let l = 0; l < 5; l++) {
      g.beginPath();
      const o = (l + 0.5) * (s - 6) / 5 + 3 + i * s;
      for (let t = 0; t <= 512; t += 32) { const w = Math.sin(t / 60 + l + i * 3) * 3; if (vertical) g.lineTo(o + w, t); else g.lineTo(t, o + w); }
      g.stroke();
    }
    if (!vertical) { const x = r() * 512; g.fillStyle = tone(col, 0.6, 1); g.fillRect(x, i * s + 3, 3, s - 6); }
  }
  brush(g, r, 512, 512, 0.05, 60);
});

/** ornate wallpaper: base colour with a repeating diamond / fleur motif */
export const wallpaper = (col: string, motif: string) => memo(`wp${col}${motif}`, 512, 512, (g, r) => {
  g.fillStyle = col; g.fillRect(0, 0, 512, 512);
  g.fillStyle = motif;
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const x = i * 128 + (j % 2 ? 64 : 0), y = j * 128 + 64;
    g.beginPath(); g.moveTo(x, y - 26); g.lineTo(x + 16, y); g.lineTo(x, y + 26); g.lineTo(x - 16, y); g.closePath(); g.fill();
    g.beginPath(); g.arc(x, y - 34, 6, 0, 7); g.arc(x, y + 34, 6, 0, 7); g.fill();
  }
  brush(g, r, 512, 512, 0.06, 60);
});

/** dressed stone blocks (castle walls, palace floors): 1 texture = 4 courses */
export const stone = (col: string) => memo(`stone${col}`, 512, 512, (g, r) => {
  const rows = 4, bh = 512 / rows;
  g.fillStyle = tone(col, 0.62, 1); g.fillRect(0, 0, 512, 512);
  for (let j = 0; j < rows; j++) {
    let x = -r() * 120;
    while (x < 512) {
      const w = 110 + r() * 90, k = 0.88 + r() * 0.2;
      g.fillStyle = tone(col, k); g.fillRect(x + 4, j * bh + 4, w - 8, bh - 8);
      g.fillStyle = "rgba(255,255,255,0.09)"; g.fillRect(x + 4, j * bh + 4, w - 8, 6);
      x += w;
    }
  }
  brush(g, r, 512, 512, 0.07, 90);
});

/** marble checker (palace / bank floors) */
export const marble = (a: string, b: string) => memo(`marble${a}${b}`, 512, 512, (g, r) => {
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const c = (i + j) % 2 ? b : a; g.fillStyle = c; g.fillRect(i * 128, j * 128, 128, 128);
    g.strokeStyle = tone(c, 0.85, 1); g.lineWidth = 2;
    for (let k = 0; k < 3; k++) { g.beginPath(); let x = i * 128 + r() * 128, y = j * 128; g.moveTo(x, y); for (let t = 0; t < 6; t++) { x += (r() - 0.5) * 50; y += 22; g.lineTo(Math.min(Math.max(x, i * 128), i * 128 + 128), y); } g.stroke(); }
  }
  g.strokeStyle = "rgba(30,20,40,0.35)"; g.lineWidth = 3;
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, 512); g.moveTo(0, i * 128); g.lineTo(512, i * 128); g.stroke(); }
  brush(g, r, 512, 512, 0.04, 40);
});

/** mown grass with stripes (pitch / lawn); 1 texture = 2 stripes */
export const grass = (col: string, stripes = true) => memo(`grass${col}${stripes}`, 512, 512, (g, r) => {
  g.fillStyle = col; g.fillRect(0, 0, 512, 512);
  if (stripes) { g.fillStyle = tone(col, 1.1); g.fillRect(0, 0, 256, 512); }
  for (let i = 0; i < 14000; i++) { g.fillStyle = r() < 0.5 ? tone(col, 0.85, 1) : tone(col, 1.15); g.fillRect(r() * 512, r() * 512, 1.5, 3); }
  brush(g, r, 512, 512, 0.04, 50);
});

/** dirt / sand road */
export const dirt = (col: string) => memo(`dirt${col}`, 512, 512, (g, r) => {
  g.fillStyle = col; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 600; i++) { g.fillStyle = tone(col, 0.8 + r() * 0.35); g.beginPath(); g.arc(r() * 512, r() * 512, 1 + r() * 4, 0, 7); g.fill(); }
  brush(g, r, 512, 512, 0.08, 100);
});

/** patterned runner / rug: field colour, border band and inner diamonds (1 texture = whole rug) */
export const rug = (field: string, border: string, motif: string) => memo(`rug${field}${border}${motif}`, 512, 1024, (g, r) => {
  g.fillStyle = border; g.fillRect(0, 0, 512, 1024);
  g.fillStyle = field; g.fillRect(48, 48, 416, 928);
  g.strokeStyle = motif; g.lineWidth = 8; g.strokeRect(70, 70, 372, 884);
  g.fillStyle = motif;
  for (let j = 0; j < 5; j++) { const y = 160 + j * 175; g.beginPath(); g.moveTo(256, y - 60); g.lineTo(316, y); g.lineTo(256, y + 60); g.lineTo(196, y); g.closePath(); g.fill(); }
  brush(g, r, 512, 1024, 0.06, 90);
}, false);

/** quilted / tufted fabric (thrones, sofas) */
export const tufted = (col: string) => memo(`tuft${col}`, 256, 256, (g, r) => {
  g.fillStyle = col; g.fillRect(0, 0, 256, 256);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const x = i * 64 + (j % 2 ? 32 : 0), y = j * 64 + 32;
    const gr = g.createRadialGradient(x, y, 2, x, y, 34); gr.addColorStop(0, tone(col, 0.6, 1)); gr.addColorStop(0.25, tone(col, 1.05)); gr.addColorStop(1, tone(col, 0.92));
    g.fillStyle = gr; g.beginPath(); g.moveTo(x, y - 32); g.lineTo(x + 32, y); g.lineTo(x, y + 32); g.lineTo(x - 32, y); g.closePath(); g.fill();
    g.fillStyle = "#e8c45a"; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill();
  }
  brush(g, r, 256, 256, 0.05, 20);
});

// ------------------------------------------------------------------ text, signs and screens
export type SignOpts = { bg?: string; fg?: string; border?: string; w?: number; h?: number; size?: number; weight?: number; lines?: string[]; tape?: boolean; align?: CanvasTextAlign; sub?: string; subCol?: string };
/** a printed sign / label / poster. Several lines; optional sub-line, border and tape corners (the reference's door sign) */
export const sign = (text: string, o: SignOpts = {}) => {
  const w = o.w ?? 512, h = o.h ?? 256, key = `sign${text}${JSON.stringify(o)}`;
  return memo(key, w, h, (g, r) => {
    g.fillStyle = o.bg ?? "#ffffff"; g.fillRect(0, 0, w, h);
    brush(g, r, w, h, 0.03, 20);
    if (o.border) { g.strokeStyle = o.border; g.lineWidth = Math.max(4, w / 64); g.strokeRect(g.lineWidth, g.lineWidth, w - 2 * g.lineWidth, h - 2 * g.lineWidth); }
    const lines = o.lines ?? text.split("\n");
    const size = o.size ?? Math.min(h / (lines.length + (o.sub ? 0.8 : 0)) * 0.72, w / Math.max(...lines.map((l) => l.length)) * 1.55);
    g.fillStyle = o.fg ?? "#1a1a2a"; g.textAlign = o.align ?? "center"; g.textBaseline = "middle";
    g.font = `${o.weight ?? 800} ${size}px ${FONT}`;
    const total = lines.length * size * 1.08 + (o.sub ? size * 0.7 : 0);
    let y = h / 2 - total / 2 + size * 0.54;
    const x = o.align === "left" ? w * 0.08 : w / 2;
    for (const l of lines) { g.fillText(l, x, y); y += size * 1.08; }
    if (o.sub) { g.fillStyle = o.subCol ?? "#d33a2c"; g.font = `${o.weight ?? 800} ${size * 0.62}px ${FONT}`; g.fillText(o.sub, x, y - size * 0.15); }
    if (o.tape) {
      g.fillStyle = "rgba(240,235,200,0.75)";
      for (const [tx, ty, a] of [[0, 0, -0.6], [w, 0, 0.6], [0, h, 0.6], [w, h, -0.6]] as [number, number, number][]) { g.save(); g.translate(tx, ty); g.rotate(a); g.fillRect(-36, -12, 72, 24); g.restore(); }
    }
  }, false);
};

/** a glowing screen (monitor, phone, TV): gradient field + simple UI bars; emissive in the scene */
export const screen = (col: string, kind: "ui" | "chart" | "photo" | "blank" = "ui") => memo(`screen${col}${kind}`, 512, 320, (g, r) => {
  const gr = g.createLinearGradient(0, 0, 512, 320); gr.addColorStop(0, tone(col, 1.15)); gr.addColorStop(1, tone(col, 0.75));
  g.fillStyle = gr; g.fillRect(0, 0, 512, 320);
  g.fillStyle = "rgba(255,255,255,0.75)";
  if (kind === "ui") { g.fillRect(30, 28, 452, 26); for (let i = 0; i < 5; i++) g.fillRect(30, 80 + i * 44, 140 + r() * 300, 18); }
  if (kind === "chart") { for (let i = 0; i < 8; i++) { const hh = 40 + r() * 200; g.fillRect(40 + i * 56, 290 - hh, 36, hh); } }
  if (kind === "photo") { g.fillStyle = "#7fd0ff"; g.fillRect(0, 0, 512, 200); g.fillStyle = "#f6d36b"; g.beginPath(); g.arc(400, 70, 40, 0, 7); g.fill(); g.fillStyle = "#3aa86b"; g.fillRect(0, 200, 512, 120); }
}, false);

/** a framed picture (wall art): landscape, portrait or abstract */
export const picture = (kind: "landscape" | "portrait" | "abstract" | "map", seed = 1) => memo(`pic${kind}${seed}`, 384, 512, (g, r) => {
  if (kind === "landscape") { g.fillStyle = "#8ec5ea"; g.fillRect(0, 0, 384, 512); g.fillStyle = "#f2d16b"; g.beginPath(); g.arc(280, 140, 46, 0, 7); g.fill(); g.fillStyle = "#5f8f4a"; g.beginPath(); g.moveTo(0, 360); g.lineTo(140, 230); g.lineTo(260, 330); g.lineTo(384, 250); g.lineTo(384, 512); g.lineTo(0, 512); g.fill(); }
  if (kind === "portrait") { g.fillStyle = "#6a3b4a"; g.fillRect(0, 0, 384, 512); g.fillStyle = "#f3eee6"; g.beginPath(); g.arc(192, 220, 90, 0, 7); g.fill(); g.fillStyle = "#2b2b3a"; g.fillRect(100, 320, 184, 192); }
  if (kind === "abstract") { for (let i = 0; i < 7; i++) { g.fillStyle = ["#e2553c", "#f2b33d", "#3c7fd1", "#57a85a", "#f4efe2"][i % 5]; g.fillRect(r() * 300, r() * 420, 80 + r() * 120, 60 + r() * 140); } }
  if (kind === "map") { g.fillStyle = "#9fd0e8"; g.fillRect(0, 0, 384, 512); g.fillStyle = "#e9dca8"; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(r() * 384, r() * 512, 40 + r() * 80, 30 + r() * 70, r() * 3, 0, 7); g.fill(); } }
  brush(g, r, 384, 512, 0.05, 30);
}, false);

/** a sheet of tiny cartoon spectators for stadium stands (1 texture = 4 rows x 16 seats) */
export const crowd = (palette: string[], seed = 1) => memo(`crowd${palette.join()}${seed}`, 1024, 512, (g, r) => {
  g.fillStyle = "#59607a"; g.fillRect(0, 0, 1024, 512);
  const rows = 4, cols = 16, cw = 1024 / cols, rh = 512 / rows;
  for (let j = 0; j < rows; j++) {
    g.fillStyle = "#7d8199"; g.fillRect(0, j * rh + rh * 0.8, 1024, rh * 0.2);
    for (let i = 0; i < cols; i++) {
      const x = i * cw + cw / 2 + (r() - 0.5) * 8, y = j * rh + rh * 0.42, up = r() < 0.18;
      g.fillStyle = palette[Math.floor(r() * palette.length)];
      g.strokeStyle = "#1b1a24"; g.lineWidth = 3;
      g.beginPath(); g.ellipse(x, y + rh * 0.28, cw * 0.32, rh * 0.22, 0, 0, 7); g.fill(); g.stroke();
      g.fillStyle = "#f3efe8"; g.beginPath(); g.arc(x, y, cw * 0.3, 0, 7); g.fill(); g.stroke();
      g.fillStyle = "#1b1a24"; g.fillRect(x - 6, y - 2, 3, 6); g.fillRect(x + 4, y - 2, 3, 6);
      if (r() < 0.5) { g.fillStyle = ["#2a2230", "#6b4a2a", "#c9a14a"][Math.floor(r() * 3)]; g.beginPath(); g.arc(x, y - cw * 0.12, cw * 0.3, Math.PI, 0); g.fill(); }
      if (up) { g.beginPath(); g.moveTo(x - cw * 0.3, y + 10); g.lineTo(x - cw * 0.42, y - 26); g.moveTo(x + cw * 0.3, y + 10); g.lineTo(x + cw * 0.42, y - 26); g.stroke(); }
    }
  }
});

/** gradient for contact shadows under actors and props (radial, multiply-blended) */
export const blob = () => memo("blob", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgb(120,112,150)"); gr.addColorStop(0.55, "rgb(190,186,210)"); gr.addColorStop(1, "rgb(255,255,255)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
}, false);

/** set the texture repeat so one texture tile covers `metres` on a surface of size w x h (m) */
export const fit = (t: THREE.Texture, w: number, h: number, metres: number) => { const c = t.clone(); c.needsUpdate = true; c.repeat.set(w / metres, h / metres); return c; };
