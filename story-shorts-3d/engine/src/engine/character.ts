// Flat 2D cartoon characters drawn on a canvas (the reference look: big round head, tiny dot eyes, pill body,
// black stick limbs, dark ink outline, no blush). One drawing = one state (expression, mouth, blink, pose, anim
// phase, held item, effect); actors.ts caches drawings by state key and shows them on camera-facing cards.
// Design space: 600 x 1000 units, feet on y = 975, x = 300 is the body axis. Characters face the viewer; `look`
// (-1 .. 1) turns the face toward screen left / right (3/4 view).
export const INK = "#1c1a24";
const MOUTH = "#5a1e28", TONGUE = "#e86e78", WHITE = "#ffffff";

export type Hair = "none" | "short" | "side" | "bowl" | "spiky" | "balding" | "long" | "bun" | "curly" | "ponytail" | "mohawk" | "fringe" | "afro" | "dreads" | "buzz" | "slick" | "cone" | "killua" | "minato" | "leecut" | "zoro" | "kizaru" | "whis";
export type Hat = "none" | "cap" | "official" | "crown" | "helmet" | "tophat" | "police" | "chef" | "beanie" | "hardhat" | "headband" | "wizard" | "turban";
export type Outfit = "suit" | "shirt" | "jersey" | "robe" | "dress" | "hoodie" | "labcoat" | "uniform" | "tshirt" | "armor";
export type Build = "adult" | "kid" | "stout" | "tall";
export type Expr = "neutral" | "smile" | "grin" | "laugh" | "sad" | "worried" | "shocked" | "angry" | "smug" | "sleepy" | "determined" | "surprised" | "scared" | "cry" | "love" | "dead" | "nervous" | "proud";
export type Pose = "stand" | "hips" | "wave" | "point" | "arms_up" | "hands_head" | "shrug" | "cross" | "think" | "hold" | "present" | "facepalm" | "salute" | "type" | "walk" | "run" | "jump" | "clap" | "fist" | "reach" | "phone" | "sit" | "sit_type" | "kick" | "bow" | "dance" | "beg" | "lean" | "raise" | "cheek" | "cuffed" | "block" | "dive" | "keeper" | "celebrate" | "dribble" | "jockey" | "swagger";
export type Item = "none" | "phone" | "paper" | "cup" | "trophy" | "keys" | "briefcase" | "sign" | "ball" | "goblet" | "scroll" | "book" | "money" | "microphone" | "flag" | "umbrella" | "box" | "pen" | "coin" | "letter" | "map" | "food" | "katana" | "lightfinger";
export type Fx = "none" | "sweat" | "question" | "exclaim" | "anger" | "sparkle" | "zzz" | "hearts" | "tears" | "dizzy" | "idea" | "blush" | "steam" | "shine" | "lightning" | "aura";

export type CharSpec = {
  skin?: string;          // face colour: the reference uses off-white "#f4f1ec"; peach "#ffe2c2", tan "#e8b98f", brown "#b9805a", dark "#7a4e33"
  hair?: Hair; hairColor?: string;
  hat?: Hat; hatColor?: string;
  outfit?: Outfit; color?: string; color2?: string; tie?: string | null; pants?: string; shoes?: string;
  socks?: string; boots?: string;  // footballer likeness: sock colour, boot colour (jersey outfit)
  number?: string;        // jersey number / badge text
  backName?: string;      // name printed on the back of a jersey (back view)
  stickArms?: boolean;    // plain ink stick arms (default: outlined skin-core arms that read on dark backgrounds)
  stripes?: boolean;      // vertical color2 stripes on a jersey / shirt
  hoops?: boolean;        // horizontal color2 hoops on a jersey / shirt
  shorts?: string;        // jersey shorts colour (default color2)
  badge?: { color: string; color2?: string; text?: string; star?: boolean; crest?: "ars" | "rma" } | null; // ORIGINAL shield badge (never a real crest)
  blush?: boolean;        // always-on pink cheeks (the football reference look)
  lanyard?: boolean; glasses?: boolean; eyeshade?: string | null; mustache?: string | null; beard?: string | null; earrings?: boolean;
  build?: Build; height?: number; // metres (default adult 1.72, kid 1.2)
  headShape?: "round" | "bean" | "wide" | "egg";
  bean?: boolean;
  sleeves?: string; trim?: string; sponsor?: string; // jersey sleeve colour, collar/side trim colour, chest sponsor text         // capsule-body style: round head on a pill body, thin ink legs, no arms at rest
  brows?: boolean;        // always show brows (expressive characters)
  // power-race gear (original takes on anime archetypes; never exact costumes or symbols)
  gear?: ("swords" | "cape" | "coat" | "staff" | "ring" | "weights" | "plate" | "scar" | "shades" | "sash")[];
  eyeColor?: string; capeColor?: string; capeHem?: string; auraColor?: string; orb?: string;
};
export type CharState = {
  expr: Expr; mouth: number;   // 0 closed .. 1 open (talking)
  blink: number;               // 0 open, 0.5 half, 1 shut
  pose: Pose; phase: number;   // walk / wave / clap cycle 0..1
  look: number;                // -1 .. 1 face turn
  item: Item; itemText?: string;
  fx: Fx; fxPhase: number;
  light: number;               // -1 light from screen left, +1 from right (crescent shading side)
  pointDir?: number;           // -1 point to screen left, +1 to screen right
  back?: boolean;              // seen from behind: hair covers the head, no face, name + number on the jersey
};

type P2 = [number, number];
const rad = (d: number) => (d * Math.PI) / 180;
export const mixHex = (a: string, b: string, t: number) => {
  const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((A >> s) & 255) * (1 - t) + ((B >> s) & 255) * t).toString(16).padStart(2, "0");
  return `#${ch(16)}${ch(8)}${ch(0)}`;
};
const darker = (c: string, k: number) => mixHex(c, "#2a2350", 1 - k);

const DEF: Required<Omit<CharSpec, "number" | "mustache" | "beard" | "tie" | "backName" | "stripes" | "hoops" | "shorts" | "badge" | "socks" | "boots" | "blush" | "stickArms" | "bean" | "sleeves" | "trim" | "sponsor" | "gear" | "eyeColor" | "capeColor" | "capeHem" | "auraColor" | "orb">> & Pick<CharSpec, "number" | "mustache" | "beard" | "tie" | "backName" | "stripes" | "hoops" | "shorts" | "badge" | "socks" | "boots" | "blush" | "stickArms" | "bean" | "sleeves" | "trim" | "sponsor" | "gear" | "eyeColor" | "capeColor" | "capeHem" | "auraColor" | "orb"> = {
  skin: "#f4f1ec", hair: "short", hairColor: "#22202a", hat: "none", hatColor: "#2b2b33", outfit: "shirt", color: "#4a8fd8", color2: "#ffffff",
  tie: null, pants: "#2b3040", shoes: INK, number: undefined, lanyard: false, glasses: false, eyeshade: null, mustache: null, beard: null, earrings: false,
  build: "adult", height: 1.72, headShape: "round", brows: false,
};
export const fullSpec = (s: CharSpec) => ({ ...DEF, ...s });

/** body geometry for a build (design units) */
const geom = (b: Build) => {
  if (b === "kid") return { hx: 300, hy: 330, hr: 185, hv: 172, sh: 515, hip: 745, tw: 150, tb: 165, arm: 105, leg: 215, legGap: 30 };
  if (b === "stout") return { hx: 300, hy: 215, hr: 172, hv: 160, sh: 400, hip: 700, tw: 250, tb: 280, arm: 125, leg: 255, legGap: 50 };
  if (b === "tall") return { hx: 300, hy: 185, hr: 160, hv: 150, sh: 360, hip: 680, tw: 190, tb: 200, arm: 140, leg: 280, legGap: 38 };
  return { hx: 300, hy: 205, hr: 168, hv: 156, sh: 385, hip: 690, tw: 200, tb: 215, arm: 130, leg: 270, legGap: 40 };
};

class Pen {
  constructor(public g: CanvasRenderingContext2D) {}
  path(pts: P2[], close = true) { const g = this.g; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); }
  fill(pts: P2[], col: string, ol = 8, ink = INK) { this.path(pts); const g = this.g; g.fillStyle = col; g.fill(); if (ol) { g.lineWidth = ol; g.strokeStyle = ink; g.lineJoin = "round"; g.stroke(); } }
  stroke(pts: P2[], w: number, col = INK, close = false) { const g = this.g; this.path(pts, close); g.lineWidth = w; g.strokeStyle = col; g.lineCap = "round"; g.lineJoin = "round"; g.stroke(); }
  dot(x: number, y: number, r: number, col = INK) { const g = this.g; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = col; g.fill(); }
  ell(x: number, y: number, rx: number, ry: number, col: string, ol = 8, rot = 0) { const g = this.g; g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); g.fillStyle = col; g.fill(); if (ol) { g.lineWidth = ol; g.strokeStyle = INK; g.stroke(); } }
  /** soft crescent shading on the side away from the light, clipped to the shape */
  crescent(pts: P2[], cx: number, cy: number, R: number, light: number, col: string, k = 0.16) {
    const g = this.g; g.save(); this.path(pts); g.clip();
    const gr = g.createRadialGradient(cx + light * R * 0.45, cy - R * 0.25, R * 0.2, cx + light * R * 0.45, cy - R * 0.25, R * 1.35);
    gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(0.72, "rgba(0,0,0,0)"); gr.addColorStop(1, `rgba(${col},${k})`);
    g.fillStyle = gr; g.fillRect(cx - R * 2, cy - R * 2, R * 4, R * 4); g.restore();
  }
}

const superEll = (cx: number, cy: number, rx: number, ry: number, nTop: number, nBot: number, taper = 0, n = 72): P2[] => {
  const pts: P2[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = s > 0 ? nBot : nTop;
    const x = Math.sign(c) * Math.abs(c) ** (2 / e) * rx * (1 - taper * Math.max(0, s)), y = Math.sign(s) * Math.abs(s) ** (2 / e) * ry;
    pts.push([cx + x, cy + y]);
  }
  return pts;
};
const rrect = (x0: number, y0: number, x1: number, y1: number, r: number, rb = r): P2[] => {
  const pts: P2[] = [], seg = (cx: number, cy: number, rr: number, a0: number) => { for (let i = 0; i <= 8; i++) { const a = rad(a0 + (90 * i) / 8); pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]); } };
  seg(x1 - r, y0 + r, r, -90); seg(x1 - rb, y1 - rb, rb, 0); seg(x0 + rb, y1 - rb, rb, 90); seg(x0 + r, y0 + r, r, 180);
  return pts;
};

// ------------------------------------------------------------------ poses
// Arm angles in degrees: shoulder angle from straight down (0) outward (+) / across the body (-); elbow bend (+ = outward).
// Legs: hip angle from straight down outward (+); knee bend (+ = foot kicks back/outward).
type Limbs = { la: [number, number]; ra: [number, number]; ll: [number, number]; rl: [number, number]; bob: number; lean: number; sitDrop: number; hands?: "front" | "chin" | "face" | "head" | "cross" | "phone" | "cheek" | "cuffed" };
const poseLimbs = (p: Pose, ph: number): Limbs => {
  const s = Math.sin(ph * Math.PI * 2), base: Limbs = { la: [12, 4], ra: [12, 4], ll: [3, 0], rl: [3, 0], bob: 0, lean: 0, sitDrop: 0 };
  switch (p) {
    case "hips": return { ...base, la: [48, -118], ra: [48, -118] };
    case "wave": return { ...base, ra: [150 + 10 * s, 25 + 25 * s], la: [10, 4] };
    case "point": return { ...base, ra: [88, 0], la: [10, 4] };
    case "arms_up": return { ...base, la: [158 + 4 * s, 8], ra: [158 - 4 * s, 8], bob: -6 * Math.abs(s) };
    case "hands_head": return { ...base, la: [128, -132], ra: [128, -132], hands: "head" };
    case "shrug": return { ...base, la: [42, -95], ra: [42, -95], bob: -4 };
    case "cross": return { ...base, la: [10, 4], ra: [10, 4], hands: "cross" };
    case "think": return { ...base, ra: [18, -150], la: [40, -110], hands: "chin" };
    case "hold": return { ...base, la: [14, -78], ra: [14, -78], hands: "front" };
    case "present": return { ...base, ra: [62, 22], la: [12, 4] };
    case "facepalm": return { ...base, ra: [30, -158], la: [12, 4], hands: "face" };
    case "salute": return { ...base, ra: [120, -140], la: [10, 4] };
    case "type": return { ...base, la: [-2, -62 - 10 * Math.max(0, s)], ra: [-2, -62 - 10 * Math.max(0, -s)], hands: "front" };
    case "phone": return { ...base, ra: [24, -140], la: [12, 4], hands: "phone" };
    case "walk": return { ...base, la: [8 + 18 * s, 6], ra: [8 - 18 * s, 6], ll: [3 + 16 * -s, Math.max(0, 26 * -s)], rl: [3 + 16 * s, Math.max(0, 26 * s)], bob: -12 * Math.abs(Math.cos(ph * Math.PI * 2)), lean: 0 };
    // footballer sprint: big counter-swing with bent elbows, high knee/back-kick, forward lean
    case "run": return { ...base, la: [10 + 46 * s, -78], ra: [10 - 46 * s, -78], ll: [4 + 40 * -s, 8 + Math.max(0, 72 * -s)], rl: [4 + 40 * s, 8 + Math.max(0, 72 * s)], bob: 6 - 22 * Math.abs(Math.cos(ph * Math.PI * 2)), lean: 9 };
    // close control: crouched, knees always bent, short quick steps, arms out wide for balance
    case "dribble": return { ...base, la: [34 + 12 * s, -38], ra: [34 - 12 * s, -38], ll: [5 + 24 * -s, 18 + Math.max(0, 42 * -s)], rl: [5 + 24 * s, 18 + Math.max(0, 42 * s)], bob: 12 - 10 * Math.abs(Math.cos(ph * Math.PI * 2)), lean: 10 };
    // defender jockeying: wide low stance, knees bent, arms out, small shuffles
    case "jockey": return { ...base, la: [50, -26 + 10 * s], ra: [50, -26 - 10 * s], ll: [21 + 5 * s, 30], rl: [21 - 5 * s, 30], bob: 18 + 4 * Math.abs(s), lean: 6 };
    // cocky idle: hands on hips, shins crossed, weight shifting
    case "swagger": return { ...base, la: [48, -118], ra: [48, -118], ll: [-3 + 2 * s, 0], rl: [-15, 8], bob: 3 * s, lean: 2 * s };
    case "jump": return { ...base, la: [150, 20], ra: [150, 20], ll: [25, 60], rl: [25, 60], bob: -60 * Math.sin(Math.min(1, ph) * Math.PI) };
    case "clap": return { ...base, la: [18 - 10 * Math.abs(s), -80], ra: [18 - 10 * Math.abs(s), -80], hands: "front" };
    case "fist": return { ...base, ra: [150, -60 + 20 * s], la: [12, 4], bob: -5 * Math.abs(s) };
    case "reach": return { ...base, ra: [70 + 8 * s, -10], la: [55, -10] };
    // kick: wind-up (heel back, knee bent) -> snap through the ball -> follow-through, planted knee bent, arm up for balance
    case "kick": { const w = Math.min(1, ph / 0.35), k = ph < 0.35 ? 0 : Math.min(1, (ph - 0.35) / 0.22), f = Math.max(0, (ph - 0.7) / 0.3);
      return { ...base, la: [40 + 45 * k, 10], ra: [28 + 10 * w, -20], ll: [6, 16], rl: [-8 * w * (1 - k) + 78 * k * (1 - 0.55 * f), 88 * w * (1 - k) + 12 * k], bob: 6, lean: -3 - 7 * k }; }
    case "bow": return { ...base, la: [6, 0], ra: [6, 0], lean: 0, bob: 28 };
    case "dance": return { ...base, la: [100 + 50 * s, -40], ra: [100 - 50 * s, -40], ll: [8 + 12 * s, 10], rl: [8 - 12 * s, 10], bob: -8 * Math.abs(s), lean: 4 * s };
    case "beg": return { ...base, la: [20, -95], ra: [20, -95], hands: "front", bob: 10 };
    case "dive": return { ...base, la: [172, -4], ra: [172, 4], ll: [10, 18], rl: [22, 30] };
    case "keeper": return { ...base, la: [62, -30 + 8 * s], ra: [62, -30 - 8 * s], ll: [14, 8], rl: [14, 8], bob: 10 + 4 * Math.abs(s) };
    case "celebrate": return { ...base, la: [118, -10], ra: [118, -10], ll: [16, 0], rl: [16, 0], bob: -8 };
    case "raise": return { ...base, ra: [122, 48], la: [14, 6], lean: -3 };
    case "cheek": return { ...base, la: [12, 4], ra: [30, -150], hands: "cheek" };
    case "cuffed": return { ...base, la: [10, -40], ra: [10, -40], hands: "cuffed", bob: 4 };
    case "block": return { ...base, la: [78, -6], ra: [78, -6], lean: 0 };
    case "lean": return { ...base, la: [30, -100], ra: [12, 4], lean: -6 };
    case "sit": return { ...base, la: [10, -30], ra: [10, -30], ll: [14, 0], rl: [14, 0], sitDrop: 1 };
    case "sit_type": return { ...base, la: [-4, -62 - 10 * Math.max(0, s)], ra: [-4, -62 - 10 * Math.max(0, -s)], ll: [14, 0], rl: [14, 0], sitDrop: 1, hands: "front" };
    default: return { ...base, la: [12 + 1.5 * s, 4], ra: [12 - 1.5 * s, 4] };
  }
};
/** joint chain: shoulder -> elbow -> hand; side = -1 (screen left arm) or +1 */
const limb = (x: number, y: number, side: number, [a, b]: [number, number], len: number): P2[] => {
  const a1 = rad(a) * side, e: P2 = [x + Math.sin(a1) * len, y + Math.cos(a1) * len];
  const a2 = a1 + rad(b) * side, h: P2 = [e[0] + Math.sin(a2) * len, e[1] + Math.cos(a2) * len];
  return [[x, y], e, h];
};

// ------------------------------------------------------------------ the drawing
export function drawCharacter(g: CanvasRenderingContext2D, spec: CharSpec, st: CharState) {
  const S = fullSpec(spec), G = S.bean ? { hx: 300, hy: 250, hr: 150, hv: 146, sh: 370, hip: 690, tw: 270, tb: 270, arm: 120, leg: 275, legGap: 36 } : geom(S.build), p = new Pen(g), L = poseLimbs(st.pose, st.phase);
  const light = st.light >= 0 ? 1 : -1, look = Math.max(-1, Math.min(1, st.look));
  const drop = L.sitDrop ? 190 : 0, bob = L.bob;
  const hx = G.hx + look * 6, hy = G.hy + drop + bob, sh = G.sh + drop + bob, hip = G.hip + drop + bob * 0.6;
  g.save();
  if (L.lean) { g.translate(300, 975); g.rotate(rad(L.lean) * (st.pointDir ?? 1) * (st.pose === "walk" || st.pose === "run" ? Math.sign(look || 1) : 1)); g.translate(-300, -975); }
  const skin = S.skin, robe = S.outfit === "robe" || S.outfit === "dress";

  const gear = new Set(S.gear ?? []);
  if (st.fx === "aura") { const ac = S.auraColor ?? "#ffd76a", rg = g.createRadialGradient(300, 560, 60, 300, 560, 520);
    rg.addColorStop(0, ac + "cc"); rg.addColorStop(0.55, ac + "55"); rg.addColorStop(1, ac + "00"); g.fillStyle = rg; g.fillRect(-150, -150, 900, 1150); }
  if (gear.has("cape") || gear.has("coat")) {
    const cc = S.capeColor ?? "#f6f4ee", wave = Math.sin(st.phase * Math.PI * 2) * 14, moving = st.pose === "run" || st.pose === "dribble";
    const yb = gear.has("coat") ? 930 : 900, fl = moving ? 70 : 0;
    const back: P2[] = [[300 - G.tw / 2 - 10, sh - 30], [300 + G.tw / 2 + 10, sh - 30], [300 + G.tb / 2 + 70 + fl, yb + wave], [300 - G.tb / 2 - 70 - fl, yb - wave]];
    p.fill(back, darker(cc, 0.86), 10);
    if (S.capeHem) { const n = 7, x0 = back[3][0], x1 = back[2][0]; const pts: P2[] = [[x0, back[3][1]]];
      for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, yy = back[3][1] + (back[2][1] - back[3][1]) * i / n; pts.push([x, yy - (i % 2 ? 90 : 40)]); }
      pts.push([x1, back[2][1]]); p.fill(pts, S.capeHem, 0); p.path(back); g.lineWidth = 10; g.strokeStyle = INK; g.stroke(); }
  }

  // ---- back hair (long / ponytail) behind everything
  if (S.hair === "long") p.fill(rrect(hx - G.hr * 0.98, hy - G.hv * 0.4, hx + G.hr * 0.98, hy + G.hv * 1.35, 60, 30), S.hairColor);
  if (S.hair === "ponytail") p.fill(superEll(hx - look * 40 + 120 * (look >= 0 ? -1 : 1), hy + 40, 50, 110, 2, 2), S.hairColor);

  // ---- legs (sticks, shoes)
  const legY0 = hip - 12, legLen = L.sitDrop ? G.leg * 0.48 : G.leg;
  if (!robe || st.pose === "run" || st.pose === "jump" || st.pose === "kick") {
    for (const side of [-1, 1]) {
      const ang = side < 0 ? L.ll : L.rl, ch = limb(300 + side * G.legGap, legY0, side, [ang[0], -ang[1]], legLen / 2);
      if (L.sitDrop) { ch[1] = [300 + side * (G.legGap + 22), legY0 + legLen * 0.35]; ch[2] = [300 + side * (G.legGap + 16), 960]; }
      const pantsCol = S.outfit === "jersey" ? (S.shorts ?? S.color2) : S.pants;
      if (S.bean) { p.stroke(ch, 9); if (S.socks) { const k = ch[1], f2 = ch[2], m: P2 = [k[0] + (f2[0] - k[0]) * 0.35, k[1] + (f2[1] - k[1]) * 0.35]; p.stroke([m, f2], 13, INK); p.stroke([m, f2], 6, S.socks); } }
      else if (S.outfit === "jersey") { p.stroke([ch[0], ch[1]], 26, INK); p.stroke([ch[0], ch[1]], 15, pantsCol); p.stroke([ch[1], ch[2]], 11); if (S.socks) { const k = ch[1], f2 = ch[2], m: P2 = [k[0] + (f2[0] - k[0]) * 0.25, k[1] + (f2[1] - k[1]) * 0.25]; p.stroke([m, f2], 19, INK); p.stroke([m, f2], 11, S.socks); } }
      else p.stroke(ch, 11);
      const f = ch[2]; p.ell(f[0] + side * (S.bean ? 8 : 12), f[1] + 2, S.bean ? 20 : 26, S.bean ? 10 : 13, S.outfit === "jersey" ? (S.boots ?? INK) : S.shoes, S.boots ? 4 : 0);
    }
  } else {
    for (const side of [-1, 1]) p.ell(300 + side * 32, 966, 26, 12, S.shoes, 0);
  }

  if (gear.has("weights") && (!robe || st.pose === "run")) for (const side of [-1, 1]) {
    const ang = side < 0 ? L.ll : L.rl, ch = limb(300 + side * G.legGap, legY0, side, [ang[0], -ang[1]], legLen / 2), k = ch[1], f2 = ch[2];
    const m: P2 = [k[0] + (f2[0] - k[0]) * 0.72, k[1] + (f2[1] - k[1]) * 0.72];
    p.fill(rrect(m[0] - 30, m[1] - 26, m[0] + 30, m[1] + 26, 9), "#6b4a2e", 7); p.stroke([[m[0] - 30, m[1]], [m[0] + 30, m[1]]], 5, "#4a3220"); }

  // ---- torso / clothing
  const tTop = sh - 30, tBot = robe ? 955 : hip + 25, tw = G.tw / 2, tb = G.tb / 2;
  const torso: P2[] = robe ? [[300 - tw, tTop + 40], [300 + tw, tTop + 40], [300 + tb + 60, tBot], [300 - tb - 60, tBot]] : [];
  const body = S.bean ? rrect(300 - tw, tTop, 300 + tw, robe ? tBot : hip + 30, tw * 0.98, tw * 0.75) : robe ? superEll(300, (tTop + tBot) / 2, tw + 40, (tBot - tTop) / 2, 4, 6, -0.25) : rrect(300 - tw, tTop, 300 + tw, tBot, tw * 0.85, tw * 0.6);
  void torso;
  const cloth = S.outfit === "labcoat" ? "#f6f6f2" : S.color;
  p.fill(body, cloth);
  p.crescent(body, 300, (tTop + tBot) / 2, (tBot - tTop) * 0.6, light, "40,30,80", 0.22);
  g.save(); p.path(body); g.clip();
  if (S.outfit === "suit" || S.outfit === "labcoat") {
    p.fill([[300 - 46, tTop], [300 + 46, tTop], [300, tTop + 150]], S.outfit === "labcoat" ? S.color : S.color2, 0);
    if (S.tie) p.fill([[290, tTop + 8], [310, tTop + 8], [318, tTop + 120], [300, tTop + 150], [282, tTop + 120]], S.tie, 5);
    p.stroke([[300 - 46, tTop], [300 - 12, tTop + 165], [300 - 12, tBot]], 6, darker(cloth, 0.55));
    p.stroke([[300 + 46, tTop], [300 + 12, tTop + 165]], 6, darker(cloth, 0.55));
    for (const y of [tTop + 190, tTop + 240]) p.dot(282, y, 6, darker(cloth, 0.5));
  }
  if (S.outfit === "shirt" || S.outfit === "uniform") {
    p.fill([[300 - 40, tTop], [300, tTop + 40], [300 + 40, tTop], [300 + 30, tTop + 34], [300, tTop + 58], [300 - 30, tTop + 34]], S.color2 === "#ffffff" && S.outfit === "shirt" ? darker(cloth, 0.85) : S.color2, 5);
    if (S.tie) p.fill([[292, tTop + 40], [308, tTop + 40], [314, tTop + 130], [300, tTop + 150], [286, tTop + 130]], S.tie, 5);
    if (S.outfit === "uniform") { p.fill(rrect(338, tTop + 70, 368, tTop + 104, 6), "#e8c23a", 5); p.stroke([[300 - tw, tBot - 60], [300 + tw, tBot - 60]], 18, INK); }
  }
  if (S.outfit === "tshirt") p.stroke(superEll(300, tTop + 6, 38, 22, 2, 2).slice(36), 6, darker(cloth, 0.6));
  if (S.stripes) { g.fillStyle = S.color2; for (let x = 300 - tw + 22; x < 300 + tw; x += 58) g.fillRect(x, tTop - 10, 26, tBot - tTop + 20); }
  if (S.hoops) { g.fillStyle = S.color2; for (let y = tTop + 34; y < tBot; y += 56) g.fillRect(300 - tw - 30, y, 2 * tw + 60, 26); }
  if (S.outfit === "jersey" && !st.back) {
    if (S.bean && S.sleeves) { g.fillStyle = S.sleeves; for (const sd of [-1, 1]) { g.beginPath(); g.ellipse(300 + sd * tw, tTop + 150, 62, 150, 0, 0, Math.PI * 2); g.fill(); } }
    if (S.bean && S.trim) for (const sd of [-1, 1]) p.stroke([[300 + sd * (tw - 66), tTop + 40], [300 + sd * (tw - 58), hip - 60]], 8, S.trim);
    if (S.sponsor) { const [a, b] = S.sponsor.split("|"); g.fillStyle = S.color === "#f6f4ee" || S.color === "#e3dd3a" ? "#1d2a6e" : "#ffffff"; g.textAlign = "center"; g.textBaseline = "middle";
      g.font = `italic 900 32px Montserrat`; g.fillText(a, 300, tTop + 150); if (b) { g.font = `italic 800 16px Montserrat`; g.fillText(b, 300, tTop + 180); } }
  }
  if (S.bean && !robe) { g.fillStyle = S.outfit === "jersey" ? (S.shorts ?? S.color2) : S.pants; g.fillRect(300 - tw - 10, hip - 50, 2 * tw + 20, 120); p.stroke([[300 - tw - 10, hip - 50], [300 + tw + 10, hip - 50]], 6, INK); }
  if (S.outfit === "jersey") {
    const numCol = S.stripes || S.hoops ? "#1c1c28" : S.color2;
    if (!st.back) {
      p.fill([[300 - 44, tTop], [300 + 44, tTop], [300 + 30, tTop + 30], [300, tTop + 44], [300 - 30, tTop + 30]], S.stripes ? "#1c1c28" : S.color2, 5);
      if (!S.bean) for (const side of [-1, 1]) p.stroke([[300 + side * tw * 0.85, tTop + 10], [300 + side * tw * 1.05, tTop + 120]], 16, S.color2);
      if (S.badge) {
        const bx = 345, by = tTop + 62, B = S.badge;
        if (B.crest) { drawCrest(p, g, B.crest, S.bean ? 360 : 345, by + 22, S.bean ? 1.5 : 1); } else {
        p.fill([[bx - 19, by], [bx + 19, by], [bx + 19, by + 22], [bx, by + 42], [bx - 19, by + 22]], B.color, 4);
        p.fill([[bx - 12, by + 6], [bx + 12, by + 6], [bx + 12, by + 21], [bx, by + 33], [bx - 12, by + 21]], B.color2 ?? "#ffffff", 0);
        if (B.star) { const pts: [number, number][] = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 4 : 9, a = -Math.PI / 2 + i * Math.PI / 5; pts.push([bx + r * Math.cos(a), by + 19 + r * Math.sin(a)]); } p.fill(pts, B.color, 0); }
        else if (B.text) { g.fillStyle = B.color; g.font = `900 ${B.text.length > 2 ? 10 : 13}px Montserrat`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(B.text, bx, by + 18); }
      } } else p.fill(superEll(345, tTop + 80, 16, 20, 2, 2.4), S.color2, 4);
      if (S.number) { g.fillStyle = numCol; g.font = `900 56px Montserrat`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(S.number, 300, S.bean ? (S.sponsor ? hip - 105 : hip - 130) : tBot - 70); }
    } else {
      p.stroke([[300 - 40, tTop + 4], [300 + 40, tTop + 4]], 12, S.stripes ? "#1c1c28" : S.color2);
      g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
      if (S.backName) { let fs = 40; g.font = `900 ${fs}px Montserrat`; while (fs > 16 && g.measureText(S.backName).width > tw * 1.55) { fs -= 2; g.font = `900 ${fs}px Montserrat`; } g.lineWidth = 8; g.strokeStyle = S.stripes ? "#ffffff" : INK; g.strokeText(S.backName, 300, tTop + 52); g.fillStyle = numCol; g.fillText(S.backName, 300, tTop + 52); }
      if (S.hoops) { g.fillStyle = "#ffffff"; g.fillRect(300 - 62, tTop + 82, 124, 118); }
      if (S.number) { g.font = `900 120px Montserrat`; g.lineWidth = 10; g.strokeStyle = S.stripes ? "#ffffff" : INK; g.strokeText(S.number, 300, tTop + 140); g.fillStyle = numCol; g.fillText(S.number, 300, tTop + 140); }
    }
  }
  if (S.outfit === "hoodie") { p.stroke([[300 - 50, tTop + 10], [300 - 40, tTop + 120]], 5); p.stroke([[300 + 50, tTop + 10], [300 + 40, tTop + 120]], 5); p.fill(rrect(240, tBot - 110, 360, tBot - 40, 18), darker(cloth, 0.88), 5); }
  if (S.outfit === "robe") { p.fill([[300 - 60, tTop + 20], [300, tTop + 150], [300 + 60, tTop + 20]], S.color2, 6); p.stroke([[300 - tw - 30, tTop + 250], [300 + tw + 30, tTop + 250]], 26, S.color2); p.stroke([[300 - tw - 30, tTop + 250], [300 + tw + 30, tTop + 250]], 26, S.color2); }
  if (S.outfit === "dress") { p.stroke([[300 - tw, tTop + 160], [300 + tw, tTop + 160]], 14, S.color2); }
  if (S.outfit === "armor") { for (let i = 0; i < 4; i++) p.stroke([[300 - tw, tTop + 60 + i * 55], [300 + tw, tTop + 60 + i * 55]], 6, darker(cloth, 0.6)); }
  if (S.lanyard) { p.stroke([[300 - 34, tTop], [300, tTop + 150], [300 + 34, tTop]], 5, "#3a6fc4"); p.fill(rrect(282, tTop + 145, 318, tTop + 192, 5), "#f4f4f2", 4); p.fill(rrect(286, tTop + 150, 314, tTop + 162, 2), "#3a6fc4", 0); }
  g.restore();
  p.path(body); g.lineWidth = 8; g.strokeStyle = INK; g.stroke();
  if (gear.has("coat") && !st.back) { const cc = S.capeColor ?? "#f6f4ee";
    for (const sd of [-1, 1]) { p.fill([[300 + sd * (tw - 46), tTop - 4], [300 + sd * (tw + 16), tTop - 4], [300 + sd * (tb + 30), tBot + 60], [300 + sd * (tb - 30), tBot + 60]], cc, 8);
      p.fill(rrect(300 + sd * (tw - 10) - 34, tTop - 26, 300 + sd * (tw - 10) + 34, tTop + 6, 10), "#e8b632", 6); } }
  if (gear.has("sash")) { p.fill(rrect(300 - tb - 6, tBot - 46, 300 + tb + 6, tBot - 12, 6), "#d6303a", 6); p.fill([[300 + tb - 20, tBot - 30], [300 + tb + 50, tBot + 50], [300 + tb + 20, tBot + 60]], "#d6303a", 6); }
  if (gear.has("swords")) for (let i = 0; i < 3; i++) { const x = 300 - tb - 10 + i * 16, y = tBot - 30 - i * 10;
    p.stroke([[x - 90, y + 150], [x + 70, y - 60]], 20, ["#1d1d24", "#f1efe8", "#7a1f2a"][i]); p.stroke([[x + 70, y - 60], [x + 110, y - 112]], 14, "#2b2b33"); p.ell(x + 66, y - 55, 16, 10, "#e8b632", 4); }

  // ---- arms (black sticks) + hands; "cross" draws folded forearms across the chest
  const shY = sh + 8, shX = tw - 4;
  const hand = (x: number, y: number) => p.dot(x, y, 14);
  const arms: Record<number, P2[]> = {};
  for (const side of [-1, 1]) {
    const a = side < 0 ? L.la : L.ra;
    let ch = limb(300 + side * shX, shY, side, a, G.arm);
    if (st.pose === "point" && (st.pointDir ?? 1) !== side) ch = limb(300 + side * shX, shY, side, [12, 4], G.arm);
    if (st.pose === "point" && (st.pointDir ?? 1) === side) ch = limb(300 + side * shX, shY, side, [88, 0], G.arm);
    if (L.hands === "cross") ch = [[300 + side * shX, shY], [300 + side * (shX + 10), shY + 110], [300 - side * 40, shY + 95]];
    if (L.hands === "head") ch = [[300 + side * shX, shY], [300 + side * (G.hr + 30), hy + 40], [300 + side * (G.hr - 20), hy - 30]];
    if (L.hands === "chin" && side > 0) ch = [[300 + shX, shY], [300 + shX + 50, shY + 70], [hx + 30, hy + G.hv - 10]];
    if (L.hands === "face" && side > 0) ch = [[300 + shX, shY], [300 + shX + 40, shY + 60], [hx + 20, hy + 10]];
    if (L.hands === "cheek" && side > 0) ch = [[300 + shX, shY], [300 + shX + 55, shY + 40], [hx + G.hr * 0.72, hy + G.hv * 0.32]];
    if (L.hands === "cuffed") ch = [[300 + side * shX, shY], [300 + side * (shX + 22), shY + 100], [300 + side * 16, shY + 175]];
    if (L.hands === "phone" && side > 0) ch = [[300 + shX, shY], [300 + shX + 55, shY + 80], [300 + 70, shY - 10]];
    if (L.hands === "front") { const y = shY + 140 - (st.item !== "none" ? 20 : 0); ch = [[300 + side * shX, shY], [300 + side * (shX + 30), shY + 90], [300 + side * 38, y]]; }
    arms[side] = ch;
  }
  const behindHead = L.hands === "head" || L.hands === "face" || L.hands === "chin" || L.hands === "cheek";
  // arms: ink outline + a skin-coloured core, so they read on ANY background (pure ink sticks vanish against dark
  // night stands / interiors). spec.stickArms = true restores the plain ink sticks.
  const restPose = st.pose === "stand" || st.pose === "hips" || st.pose === "swagger" || st.pose === "lean";
  const drawArm = (side: number) => { const ch = arms[side]; if (S.bean) { if (restPose && st.item === "none" && !gear.has("staff")) return; p.stroke(ch, 9); p.dot(ch[2][0], ch[2][1], 11); return; } if (S.stickArms) p.stroke(ch, 11); else { p.stroke(ch, 17); p.stroke(ch, 7, skin); }
    if (st.pose === "raise" && side > 0) { const [x, y] = ch[2]; p.ell(x + 4, y - 8, 22, 26, INK, 0); for (const k of [-14, -4, 6, 16]) p.stroke([[x + k * 0.6, y - 20], [x + k, y - 44]], 9); p.stroke([[x - 16, y], [x - 30, y - 18]], 9); }
    else hand(ch[2][0], ch[2][1]); };
  if (!behindHead) { drawArm(-1); drawArm(1); }
  if (L.hands === "cuffed") { const y = shY + 175; for (const sd of [-1, 1]) { g.beginPath(); g.ellipse(300 + sd * 16, y, 17, 12, 0, 0, Math.PI * 2); g.lineWidth = 7; g.strokeStyle = "#9aa3b2"; g.stroke(); } p.stroke([[300 - 4, y], [300 + 4, y]], 5, "#9aa3b2"); }
  else { drawArm(-1); if (L.hands === "head") drawArm(1); }

  if (gear.has("ring")) { g.beginPath(); g.ellipse(300, sh - 22, G.tw * 0.62, 34, 0, 0, Math.PI * 2); g.lineWidth = 30; g.strokeStyle = INK; g.stroke(); g.lineWidth = 18; g.strokeStyle = "#7ec8f2"; g.stroke(); }
  if (gear.has("staff")) { const [x, y] = arms[1][2]; p.stroke([[x + 6, y + 260], [x - 10, y - 330]], 22, INK); p.stroke([[x + 6, y + 260], [x - 10, y - 330]], 11, "#e3ddd0");
    p.fill([[x - 40, y - 330], [x + 22, y - 330], [x + 2, y - 380], [x - 22, y - 380]], "#e8b632", 6); p.ell(x - 10, y - 412, 34, 34, S.orb ?? "#5a7bea", 7); p.dot(x - 20, y - 424, 8, "rgba(255,255,255,0.8)"); }

  // ---- head
  const shapeK = S.headShape === "bean" ? [2.2, 2.6, 0.06] : S.headShape === "wide" ? [2.5, 2.2, 0.0] : S.headShape === "egg" ? [2.0, 2.4, 0.12] : [2.15, 2.25, 0.03];
  const head = superEll(hx, hy, G.hr * (S.headShape === "wide" ? 1.08 : 1), G.hv, shapeK[0], shapeK[1], shapeK[2]);
  if (S.hat === "official") { p.fill(rrect(hx - G.hr * 1.45, hy - G.hv * 0.86, hx - G.hr * 1.0, hy - G.hv * 0.72, 8), S.hatColor, 8); p.fill(rrect(hx + G.hr * 1.0, hy - G.hv * 0.86, hx + G.hr * 1.45, hy - G.hv * 0.72, 8), S.hatColor, 8); }
  p.fill(head, skin, 12);
  p.crescent(head, hx, hy, G.hr, light, "70,50,110", 0.14);
  p.path(head); g.lineWidth = 12; g.strokeStyle = INK; g.stroke();
  // heavier ink on the bottom / shadow side
  g.save(); p.path(head); g.clip(); g.beginPath(); g.ellipse(hx - light * 12, hy + 10, G.hr + 3, G.hv + 3, 0, rad(10), rad(170)); g.lineWidth = 10; g.strokeStyle = INK; g.stroke(); g.restore();

  // ---- face (front) or the back of the head
  const fx0 = hx + look * G.hr * 0.32, ey = hy + G.hv * 0.02, eg = 44 * (1 - Math.abs(look) * 0.22), my = hy + G.hv * 0.5;
  if (st.back) {
    if (S.hair !== "none") {
      const cover = S.hair === "balding" ? 0.35 : S.hair === "short" || S.hair === "spiky" || S.hair === "mohawk" ? 0.92 : 1.0;
      g.save(); p.path(head); g.clip();
      p.fill(rrect(hx - G.hr * 1.2, hy - G.hv * 1.2, hx + G.hr * 1.2, hy + G.hv * (cover * 2 - 1), 30), S.hairColor, 0);
      for (let i = -3; i <= 3; i++) p.stroke([[hx + i * 22, hy - G.hv * 0.95], [hx + i * 26 + 6, hy + G.hv * (cover * 2 - 1.15)]], 4, mixHex(S.hairColor, "#ffffff", 0.18));
      g.restore();
      p.path(head); g.lineWidth = 12; g.strokeStyle = INK; g.stroke();
      if (S.hair === "spiky") drawHair(p, g, S, hx, hy, G.hr, G.hv, 0);
      if (S.hair === "ponytail") p.fill(superEll(hx, hy + 70, 40, 90, 2, 2), S.hairColor);
      if (S.hair === "bun") p.ell(hx, hy - G.hv * 0.9, 40, 34, S.hairColor, 10);
    }
    for (const s2 of [-1, 1]) p.ell(hx + s2 * G.hr * 0.98, hy + 10, 14, 22, skin, 7); // ears
    if (S.eyeshade) { const ey2 = hy + G.hv * 0.02; g.save(); p.path(head); g.clip(); p.fill(rrect(hx - G.hr * 1.3, ey2 - 14, hx + G.hr * 1.3, ey2 + 12, 8), S.eyeshade, 0); g.restore(); p.path(head); g.lineWidth = 12; g.strokeStyle = INK; g.stroke(); p.fill(rrect(hx - 18, ey2 - 20, hx + 18, ey2 + 18, 6), mixHex(S.eyeshade, "#000000", 0.25), 6); }
    drawHat(p, g, S, hx, hy, G.hr, G.hv, 0);
  } else {
  drawFace(p, g, st, S, fx0, ey, eg, my, G.hr);
  if (S.blush && st.fx !== "blush") for (const s2 of [-1, 1]) p.ell(fx0 + s2 * (eg + 24), ey + 40, 24, 13, "rgba(240,110,130,0.42)", 0);

  // ---- hair & hats (front)
  drawHair(p, g, S, hx, hy, G.hr, G.hv, look);
  drawHat(p, g, S, hx, hy, G.hr, G.hv, look);
  if (S.eyeshade) { const c = S.eyeshade; g.save(); p.path(head); g.clip(); p.fill(rrect(hx - G.hr * 1.3, ey - 13, hx + G.hr * 1.3, ey + 11, 8), c, 0); g.restore();
    p.fill(rrect(fx0 - eg - 44, ey - 34, fx0 + eg + 44, ey + 30, 30), c, 9);
    p.stroke([[fx0 - eg - 22, ey - 20], [fx0 + eg + 22, ey - 20]], 6, mixHex(c, "#ffffff", 0.28)); }
  if (S.glasses) { for (const s of [-1, 1]) p.ell(fx0 + s * eg, ey, 34, 30, "rgba(255,255,255,0.15)", 8); p.stroke([[fx0 - eg + 34, ey], [fx0 + eg - 34, ey]], 7); }
  if (S.mustache) { for (const s of [-1, 1]) p.fill([[fx0, my - 22], [fx0 + s * 46, my - 14], [fx0 + s * 58, my + 4], [fx0 + s * 30, my - 8]], S.mustache, 0); }
  if (S.beard) { const b = S.bean ? superEll(hx + look * 30, hy + G.hv * 0.86, G.hr * 0.6, G.hv * 0.3, 2.4, 2.0) : superEll(hx + look * 30, hy + G.hv * 0.72, G.hr * 0.74, G.hv * 0.4, 2.4, 2.0); g.save(); p.path(head); g.clip(); g.globalAlpha = S.bean ? 0.38 : 0.82; p.fill(b, S.beard, 0); g.globalAlpha = 1; g.restore(); p.path(head); g.lineWidth = 12; g.strokeStyle = INK; g.stroke(); drawMouth(p, g, st, fx0, my + 6); }
  if (S.earrings) for (const s of [-1, 1]) p.dot(hx + s * G.hr * 0.96, hy + G.hv * 0.4, 9, "#e8c23a");
  if (gear.has("plate")) { const top = hy - G.hv; p.fill(rrect(hx - G.hr * 1.02, top + G.hv * 0.34, hx + G.hr * 1.02, top + G.hv * 0.58, 12), S.hatColor === "#2b2b33" ? "#2c3d6e" : S.hatColor, 8);
    p.fill(rrect(fx0 - 62, top + G.hv * 0.3, fx0 + 62, top + G.hv * 0.62, 10), "#c9ced8", 7); p.ell(fx0, top + G.hv * 0.46, 16, 16, "#ffffff", 5);
    p.stroke([[fx0 - 16, top + G.hv * 0.46], [fx0 + 16, top + G.hv * 0.46]], 4); }
  if (gear.has("scar")) { const x = fx0 - eg; p.stroke([[x - 10, ey - 60], [x + 8, ey + 62]], 9, "#b3262f"); for (const k of [-30, 0, 30]) p.stroke([[x - 14, ey + k], [x + 14, ey + k + 4]], 5, "#b3262f"); }
  if (gear.has("shades")) { for (const s of [-1, 1]) p.ell(fx0 + s * eg, ey, 40, 34, "rgba(245,150,40,0.92)", 8); p.stroke([[fx0 - eg + 40, ey - 6], [fx0 + eg - 40, ey - 6]], 7); for (const s of [-1, 1]) p.dot(fx0 + s * eg - 12, ey - 12, 7, "rgba(255,255,255,0.8)"); }
  }

  // ---- arms in front of the face
  if (behindHead && L.hands !== "head") drawArm(1);

  // ---- held item
  drawItem(p, g, st, arms);
  g.restore();
  // ---- effects around the head
  drawFx(p, g, st, hx, hy, G.hr, G.hv);
}

function drawMouth(p: Pen, g: CanvasRenderingContext2D, st: CharState, x: number, y: number) {
  const e = st.expr, open = st.mouth;
  if (open > 0.2 && e !== "grin") { p.ell(x, y + 4, 22 + 6 * open, 10 + 22 * open, MOUTH, 7); p.ell(x, y + 8 + 14 * open, 12 + 3 * open, 5 + 6 * open, TONGUE, 0); return; }
  switch (e) {
    case "smile": case "proud": case "love": p.stroke(arc(x, y - 12, 34, 22, 20, 160), 9); break;
    case "grin": { const w = 64, h = 34 + 10 * open; p.fill(rrect(x - w, y - 18, x + w, y - 18 + h, 16), WHITE, 8); for (let i = -2; i <= 2; i++) p.stroke([[x + i * 21, y - 18], [x + i * 21, y - 18 + h]], 5); p.stroke([[x - w + 6, y - 18 + h / 2], [x + w - 6, y - 18 + h / 2]], 5); break; }
    case "laugh": p.fill([...arc(x, y - 16, 46, 46, 0, 180), [x - 46, y - 16]], MOUTH, 8); p.ell(x, y + 18, 18, 8, TONGUE, 0); break;
    case "sad": case "cry": p.stroke(arc(x, y + 16, 30, 18, 200, 340), 9); break;
    case "worried": case "nervous": p.stroke([[x - 30, y], [x - 15, y - 8], [x, y], [x + 15, y - 8], [x + 30, y]], 8); break;
    case "shocked": case "scared": p.ell(x, y + 4, 20, 28, MOUTH, 8); break;
    case "surprised": p.ell(x, y + 2, 13, 16, MOUTH, 7); break;
    case "angry": p.fill(rrect(x - 40, y - 12, x + 40, y + 12, 8), WHITE, 7); p.stroke([[x - 40, y], [x + 40, y]], 4); break;
    case "smug": p.stroke([[x - 26, y + 2], [x + 10, y], [x + 32, y - 14]], 9); break;
    case "sleepy": p.ell(x, y + 2, 9, 11, MOUTH, 6); break;
    case "determined": p.stroke([[x - 26, y], [x + 26, y - 3]], 10); break;
    case "dead": p.stroke([[x - 28, y], [x + 28, y]], 9); break;
    default: p.stroke([[x - 22, y], [x + 22, y]], 9);
  }
}
const arc = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n = 16): P2[] => { const o: P2[] = []; for (let i = 0; i <= n; i++) { const a = rad(a0 + ((a1 - a0) * i) / n); o.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); } return o; };

function drawFace(p: Pen, g: CanvasRenderingContext2D, st: CharState, S: ReturnType<typeof fullSpec>, x: number, y: number, eg: number, my: number, hr: number) {
  const e = st.expr, blink = st.blink;
  const brow = (dy: number, tilt: number, w = 30) => { for (const s of [-1, 1]) p.stroke([[x + s * eg - w * 0.6, y - 46 + dy - s * tilt], [x + s * eg + w * 0.6, y - 46 + dy + s * tilt]], 9); };
  // eyes
  const happyClosed = e === "grin" || e === "laugh" || e === "proud";
  for (const s of [-1, 1]) {
    const ex = x + s * eg;
    if (e === "dead") { p.stroke([[ex - 12, y - 12], [ex + 12, y + 12]], 8); p.stroke([[ex + 12, y - 12], [ex - 12, y + 12]], 8); continue; }
    if (e === "love") { heart(p, ex, y, 18, "#e2384d"); continue; }
    if (happyClosed) { p.stroke(arc(ex, y + 8, 16, 14, 200, 340), 8); continue; }
    if (blink >= 0.9 || e === "sleepy") { p.stroke([[ex - 14, y + 2], [ex + 14, y + 2]], 8); continue; }
    if (e === "shocked" || e === "scared") { p.ell(ex, y, 24, 26 * (1 - blink * 0.8), WHITE, 7); p.dot(ex + st.look * 6, y + 2, 7); continue; }
    if (e === "smug") { if (S.eyeColor) p.ell(ex, y + 5, 14, 11, S.eyeColor, 4); p.ell(ex, y + 4, 8, 9, INK, 0); p.stroke([[ex - 16, y - 4], [ex + 16, y - 4]], 7); continue; }
    const ry = 15 * (1 - blink * 0.85);
    if (S.eyeColor) { p.ell(ex + st.look * 4, y, 17, Math.max(3, ry + 6), S.eyeColor, 5); p.ell(ex + st.look * 4, y + 1, 7, Math.max(2, ry - 4), INK, 0); p.dot(ex + st.look * 4 - 5, y - 5, 4, "#ffffff"); }
    else
    p.ell(ex + st.look * 4, y, 9, Math.max(2, ry), INK, 0);
  }
  if (e === "angry" || e === "determined") brow(10, e === "angry" ? -9 : -5);
  else if (e === "sad" || e === "worried" || e === "cry" || e === "nervous" || e === "scared") brow(4, 8);
  else if (e === "surprised" || e === "shocked") brow(-12, 0);
  else if (S.brows) brow(0, 0);
  if (e === "cry" || st.fx === "tears") for (const s of [-1, 1]) { g.fillStyle = "rgba(120,190,255,0.9)"; g.fillRect(x + s * eg - 7, y + 12, 14, 70); }
  if (st.fx === "blush" || e === "love") for (const s of [-1, 1]) p.ell(x + s * (eg + 22), y + 34, 22, 11, "rgba(240,110,130,0.45)", 0);
  drawMouth(p, g, st, x, my);
  void hr;
}
const heart = (p: Pen, x: number, y: number, r: number, col: string) => { const g = p.g; g.beginPath(); g.moveTo(x, y + r); g.bezierCurveTo(x - r * 1.6, y - r * 0.2, x - r * 0.6, y - r * 1.4, x, y - r * 0.4); g.bezierCurveTo(x + r * 0.6, y - r * 1.4, x + r * 1.6, y - r * 0.2, x, y + r); g.fillStyle = col; g.fill(); g.lineWidth = 5; g.strokeStyle = INK; g.stroke(); };

function drawHair(p: Pen, g: CanvasRenderingContext2D, S: ReturnType<typeof fullSpec>, hx: number, hy: number, hr: number, hv: number, look: number) {
  const c = S.hairColor, top = hy - hv, sx = look * 18;
  if (S.hair === "none" || S.hat === "helmet" || S.hat === "hardhat" || S.hat === "chef" || S.hat === "beanie" || S.hat === "turban" || S.hat === "wizard") return;
  const capPts = (depth: number, fringe: number): P2[] => {
    const pts: P2[] = [];
    for (let i = 0; i <= 40; i++) { const a = Math.PI + (i / 40) * Math.PI; pts.push([hx + Math.cos(a) * (hr + 4), hy + Math.sin(a) * (hv + 4)]); }
    for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push([hx + hr * 0.99 - t * hr * 1.98 + sx * Math.sin(t * Math.PI), hy - hv * depth + Math.sin(t * Math.PI) * fringe]); }
    return pts;
  };
  switch (S.hair) {
    case "short": p.fill(capPts(0.38, 18), c); break;
    case "fringe": p.fill(capPts(0.18, 30), c); break;
    case "bowl": p.fill(capPts(0.25, 6), c); for (let i = -3; i <= 3; i++) p.stroke([[hx + i * 34 + sx, hy - hv * 0.25], [hx + i * 30 + sx, hy - hv * 0.5]], 4, mixHex(c, "#000000", 0.3)); break;
    case "side": { const pts = capPts(0.32, 10); p.fill(pts, c); p.stroke([[hx - hr * 0.35 + sx, top + 8], [hx - hr * 0.1 + sx, hy - hv * 0.36], [hx + hr * 0.6, hy - hv * 0.45]], 6, mixHex(c, "#ffffff", 0.25)); break; }
    case "spiky": { const pts: P2[] = []; for (let i = 0; i <= 9; i++) { const a = Math.PI + (i / 9) * Math.PI; const r = i % 2 ? 1.18 : 1.0; pts.push([hx + Math.cos(a) * hr * r, hy - hv * 0.15 + Math.sin(a) * hv * r * 1.02]); } pts.push([hx + hr, hy - hv * 0.35]); pts.push([hx - hr, hy - hv * 0.35]); p.fill(pts, c); break; }
    case "balding": {
      // grey hair hugging the sides and the crown, clipped to the head (the reference boss), combed lines, no outline
      const head = superEll(hx, hy, hr, hv, 2.15, 2.25, 0.03);
      g.save(); p.path(head); g.clip();
      for (const s of [-1, 1]) p.fill(superEll(hx + s * hr * 0.95, hy - hv * 0.25, hr * 0.3, hv * 0.55, 2, 2), c, 0);
      p.fill(superEll(hx + sx, top + 10, hr * 0.62, 34, 2, 2), c, 0);
      for (let i = -3; i <= 3; i++) p.stroke([[hx + i * 22 + sx, top + 2], [hx + i * 20 + sx, top + 34]], 4, mixHex(c, "#000000", 0.35));
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) p.stroke([[hx + s * (hr - 8 - i * 14), hy - hv * 0.6 + i * 10], [hx + s * (hr - 14 - i * 14), hy - hv * 0.05]], 4, mixHex(c, "#000000", 0.35));
      g.restore(); p.path(head); g.lineWidth = 12; g.strokeStyle = INK; g.stroke();
      break; }
    case "long": p.fill(capPts(0.3, 10), c); break;
    case "bun": p.fill(capPts(0.32, 6), c); p.ell(hx + sx * 0.5, top - 26, 40, 34, c, 10); p.stroke([[hx - 50, top - 30], [hx + 50, top - 22]], 6, "#e8c23a"); break;
    case "ponytail": p.fill(capPts(0.3, 6), c); break;
    case "curly": { for (let i = 0; i <= 10; i++) { const a = Math.PI + (i / 10) * Math.PI; p.ell(hx + Math.cos(a) * hr * 0.98, hy + Math.sin(a) * hv * 0.98, 36, 32, c, 8); } p.fill(capPts(0.34, 0), c, 0); break; }
    case "mohawk": p.fill([[hx - 30, top + 10], [hx - 18, top - 70], [hx, top - 40], [hx + 12, top - 80], [hx + 30, top + 10]], c); break;
    // footballer silhouettes (likeness lives in the hair outline)
    case "afro": { for (let i = 0; i <= 16; i++) { const a = Math.PI * 0.92 + (i / 16) * Math.PI * 1.16; p.ell(hx + Math.cos(a) * hr * 1.08, hy - hv * 0.12 + Math.sin(a) * hv * 1.12, 44, 40, c, 6); } p.fill(capPts(0.3, 0), c, 0); break; }
    case "dreads": { for (const i of [-5.2, -4.4, -3.6, 3.6, 4.4, 5.2]) { const x = hx + i * hr * 0.19; p.stroke([[x, hy - hv * 0.5], [x + Math.sign(i) * 10, hy + hv * 0.55]], 20, c); } p.fill(capPts(0.36, 10), c); break; }
    case "buzz": p.fill(capPts(0.46, 0), mixHex(c, "#9a8a7a", 0.45)); break;
    case "cone": { p.fill(capPts(0.4, 8), c); const base = hy - hv * 0.55;
      p.fill([[hx - hr * 0.82, base], [hx - hr * 0.5, top - 120], [hx - hr * 0.12, top - 200], [hx + hr * 0.12, top - 210], [hx + hr * 0.5, top - 130], [hx + hr * 0.82, base]], c);
      for (let i = 1; i <= 3; i++) { const y = base - i * 62, w = hr * (0.8 - i * 0.17); p.stroke(arc(hx, y, w, 18, 10, 170), 6, mixHex(c, "#7a8aa0", 0.45)); } break; }
    case "leecut": { // glossy bowl cut: full dome down past the ears, dead-straight fringe
      const pts: P2[] = []; for (let i = 0; i <= 40; i++) { const a = Math.PI + (i / 40) * Math.PI; pts.push([hx + Math.cos(a) * (hr + 10), hy - 10 + Math.sin(a) * (hv + 12)]); }
      pts.push([hx + hr + 10, hy + hv * 0.15], [hx + hr * 0.72, hy + hv * 0.15], [hx + hr * 0.72, hy - hv * 0.3], [hx - hr * 0.72, hy - hv * 0.3], [hx - hr * 0.72, hy + hv * 0.15], [hx - hr - 10, hy + hv * 0.15]);
      p.fill(pts, c, 9); p.stroke(arc(hx - hr * 0.2, hy - hv * 0.72, hr * 0.45, hv * 0.2, 200, 300), 9, "rgba(255,255,255,0.55)"); break; }
    case "zoro": { // short jagged moss cap
      const pts: P2[] = []; for (let i = 0; i <= 14; i++) { const a = Math.PI * 0.98 + (i / 14) * Math.PI * 1.04, r = i % 2 ? 1.16 : 1.0; pts.push([hx + Math.cos(a) * (hr + 6) * r, hy - hv * 0.08 + Math.sin(a) * (hv + 6) * r]); }
      for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push([hx + hr - t * hr * 2, hy - hv * 0.42 + (i % 2 ? 26 : 0)]); }
      p.fill(pts, c, 9); for (let i = -2; i <= 2; i++) p.stroke([[hx + i * 40, hy - hv * 0.95], [hx + i * 46, hy - hv * 0.6]], 5, mixHex(c, "#000000", 0.3)); break; }
    case "killua": { // big white spikes flaring up and out, spiky fringe over the forehead
      const pts: P2[] = []; const n = 13;
      for (let i = 0; i <= n; i++) { const a = Math.PI * 0.88 + (i / n) * Math.PI * 1.24, r = i % 2 ? 1.5 : 1.08; pts.push([hx + Math.cos(a) * hr * r, hy - hv * 0.12 + Math.sin(a) * hv * r]); }
      for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push([hx + hr * 1.02 - t * hr * 2.04, hy - hv * 0.52 + (i % 2 ? 40 : 0)]); }
      p.fill(pts, c, 9); for (let i = -3; i <= 3; i++) p.stroke([[hx + i * 30, hy - hv * 0.35], [hx + i * 40, hy - hv * 0.9]], 4, mixHex(c, "#7a8aa0", 0.5)); break; }
    case "minato": { // spiky crown of long blond spikes, two bangs framing the face
      const pts: P2[] = []; const n = 15;
      for (let i = 0; i <= n; i++) { const a = Math.PI * 0.9 + (i / n) * Math.PI * 1.2, r = i % 2 ? 1.55 : 1.05; pts.push([hx + Math.cos(a) * hr * r, hy - hv * 0.2 + Math.sin(a) * hv * r]); }
      pts.push([hx + hr * 1.05, hy + hv * 0.45], [hx + hr * 0.78, hy - hv * 0.3], [hx - hr * 0.78, hy - hv * 0.3], [hx - hr * 1.05, hy + hv * 0.45]);
      p.fill(pts, c, 9); break; }
    case "kizaru": { // dark wavy slick-back
      p.fill(capPts(0.42, 6), c, 9); for (let i = 0; i < 5; i++) p.stroke(arc(hx - hr * 0.6 + i * hr * 0.3, hy - hv * 0.72, 22, 12, 180, 360), 5, mixHex(c, "#ffffff", 0.3)); break; }
    case "whis": { // dark short hair + a tall white flame-swirl crest
      p.fill(capPts(0.4, 12), S.hatColor && S.hatColor !== "#ffffff" ? S.hatColor : "#2a1d16", 9);
      const b = hy - hv * 0.7;
      p.fill([[hx - hr * 0.45, b + 10], [hx - hr * 0.55, top - 90], [hx - hr * 0.2, top - 190], [hx + hr * 0.25, top - 250], [hx + hr * 0.1, top - 170], [hx + hr * 0.45, top - 80], [hx + hr * 0.45, b + 10]], c, 9);
      for (let i = 0; i < 3; i++) p.stroke(arc(hx, b - 40 - i * 55, hr * (0.42 - i * 0.1), 16, 200, 340), 5, mixHex(c, "#7a8aa0", 0.45)); break; }
    case "slick": { p.fill(capPts(0.32, 4), c); for (let i = 0; i < 4; i++) p.stroke([[hx - hr * 0.7 + i * hr * 0.4, hy - hv * 0.55], [hx - hr * 0.3 + i * hr * 0.4, hy - hv * 0.95]], 5, mixHex(c, "#ffffff", 0.35)); break; }
  }
}

function drawHat(p: Pen, g: CanvasRenderingContext2D, S: ReturnType<typeof fullSpec>, hx: number, hy: number, hr: number, hv: number, look: number) {
  const c = S.hatColor, top = hy - hv, sx = look * 14;
  switch (S.hat) {
    case "cap": p.fill(superEll(hx, top + hv * 0.42, hr * 0.98, hv * 0.48, 2, 6), c); p.fill(rrect(hx + sx - (look < 0 ? hr * 1.25 : -hr * 0.2), top + hv * 0.36, hx + sx + (look < 0 ? -hr * 0.2 : hr * 1.25), top + hv * 0.5, 14), mixHex(c, "#000000", 0.2)); break;
    case "official": p.fill(rrect(hx - hr * 0.95, top - 14, hx + hr * 0.95, top + hv * 0.42, 16, 4), c); p.fill(rrect(hx - hr * 0.6, top - 60, hx + hr * 0.6, top - 6, 10), c); p.stroke([[hx - hr * 0.95, top + hv * 0.3], [hx + hr * 0.95, top + hv * 0.3]], 10, "#c9a13a"); for (let i = -1; i <= 1; i++) p.dot(hx + i * 40, top + hv * 0.3, 9, ["#d9453a", "#3aa86b", "#3a6fd1"][i + 1]); break;
    case "crown": p.fill([[hx - hr * 0.62, top + 30], [hx - hr * 0.7, top - 70], [hx - hr * 0.32, top - 20], [hx, top - 90], [hx + hr * 0.32, top - 20], [hx + hr * 0.7, top - 70], [hx + hr * 0.62, top + 30]], "#f0c23a"); for (const x of [-0.7, 0, 0.7]) p.dot(hx + x * hr, top - 76 - (x === 0 ? 18 : 0), 11, "#d9453a"); break;
    case "helmet": p.fill([...arc(hx, hy - hv * 0.05, hr * 1.06, hv * 1.08, 180, 360), [hx + hr * 1.12, hy - hv * 0.05], [hx - hr * 1.12, hy - hv * 0.05]], c); p.stroke([[hx - hr * 1.12, hy - hv * 0.05], [hx + hr * 1.12, hy - hv * 0.05]], 14, mixHex(c, "#000000", 0.3)); break;
    case "hardhat": p.fill([...arc(hx, hy - hv * 0.15, hr * 1.0, hv * 0.95, 180, 360)], "#f2c230"); p.fill(rrect(hx - hr * 1.2, hy - hv * 0.2, hx + hr * 1.2, hy - hv * 0.08, 10), "#f2c230"); break;
    case "tophat": p.fill(rrect(hx - hr * 1.1, top + 18, hx + hr * 1.1, top + 42, 10), c); p.fill(rrect(hx - hr * 0.62, top - 170, hx + hr * 0.62, top + 26, 10), c); p.stroke([[hx - hr * 0.62, top - 10], [hx + hr * 0.62, top - 10]], 20, "#b5232f"); break;
    case "police": p.fill(rrect(hx - hr * 0.95, top - 40, hx + hr * 0.95, top + hv * 0.35, 30, 6), c); p.fill(rrect(hx - hr * 1.0, top + hv * 0.3, hx + hr * 1.0, top + hv * 0.44, 8), INK); p.fill(superEll(hx, top + 20, 22, 26, 2, 2), "#e8c23a", 6); break;
    case "chef": for (const x of [-0.5, 0, 0.5]) p.ell(hx + x * hr, top - 60, hr * 0.42, hv * 0.42, "#fbfbf8", 9); p.fill(rrect(hx - hr * 0.8, top - 40, hx + hr * 0.8, top + hv * 0.3, 10), "#fbfbf8"); break;
    case "beanie": p.fill([...arc(hx, hy - hv * 0.2, hr * 1.02, hv * 1.0, 180, 360)], c); p.fill(rrect(hx - hr * 1.04, hy - hv * 0.34, hx + hr * 1.04, hy - hv * 0.12, 12), mixHex(c, "#ffffff", 0.2)); p.ell(hx, top - 18, 26, 22, mixHex(c, "#ffffff", 0.3), 8); break;
    case "headband": p.fill(rrect(hx - hr * 1.0, top + hv * 0.42, hx + hr * 1.0, top + hv * 0.62, 10), c, 8); break;
    case "wizard": p.fill([[hx - hr * 1.25, top + 40], [hx + sx * 3, top - 260], [hx + hr * 1.25, top + 40]], c); p.fill(rrect(hx - hr * 1.3, top + 22, hx + hr * 1.3, top + 52, 14), c); break;
    case "turban": for (let i = 0; i < 3; i++) p.ell(hx, top + 20 - i * 34, hr * (1.0 - i * 0.18), 46, c, 9); break;
  }
  void g;
}

function drawItem(p: Pen, g: CanvasRenderingContext2D, st: CharState, arms: Record<number, P2[]>) {
  if (st.item === "none") return;
  const r = arms[1][2], l = arms[-1][2], mid: P2 = [(r[0] + l[0]) / 2, (r[1] + l[1]) / 2];
  const two = st.pose === "hold" || st.pose === "clap" || st.pose === "beg" || st.pose === "type";
  const [x, y] = two ? mid : r;
  switch (st.item) {
    case "phone": p.fill(rrect(x - 22, y - 46, x + 22, y + 26, 8), "#22242c", 7); p.fill(rrect(x - 15, y - 38, x + 15, y + 14, 4), "#6fb3f0", 0); break;
    case "paper": case "letter": p.fill([[x - 50, y - 70], [x + 45, y - 76], [x + 52, y + 40], [x - 44, y + 46]], "#fbfaf4", 6); for (let i = 0; i < 4; i++) p.stroke([[x - 30, y - 46 + i * 22], [x + 30, y - 50 + i * 22]], 4, "#9aa3b5"); break;
    case "cup": p.fill(rrect(x - 22, y - 40, x + 22, y + 10, 6), "#f4f1ec", 6); p.stroke(arc(x + 24, y - 16, 14, 14, -80, 80), 6); break;
    case "trophy": p.fill([[x - 46, y - 120], [x + 46, y - 120], [x + 28, y - 50], [x - 28, y - 50]], "#f0c23a", 7); p.fill(rrect(x - 8, y - 52, x + 8, y - 16, 2), "#f0c23a", 5); p.fill(rrect(x - 30, y - 20, x + 30, y + 4, 4), "#8a5a3a", 6); for (const s of [-1, 1]) p.stroke(arc(x + s * 46, y - 100, 18, 22, s > 0 ? -90 : 90, s > 0 ? 90 : 270), 7, "#f0c23a"); break;
    case "keys": p.stroke([[x, y], [x + 4, y + 40]], 5); p.ell(x, y, 12, 12, "rgba(0,0,0,0)", 6); p.fill(rrect(x - 12, y + 40, x + 40, y + 150, 8), "#d9453a", 6); g.save(); g.translate(x + 14, y + 95); g.rotate(Math.PI / 2); g.fillStyle = "#fff"; g.font = "900 22px Montserrat"; g.textAlign = "center"; g.fillText((st.itemText ?? "STORAGE").slice(0, 8), 0, 8); g.restore(); break;
    case "briefcase": p.fill(rrect(x - 60, y + 6, x + 60, y + 90, 10), "#6a4028", 7); p.stroke([[x - 20, y + 6], [x - 20, y - 6], [x + 20, y - 6], [x + 20, y + 6]], 6); break;
    case "sign": { const tx = st.itemText ?? "!"; p.stroke([[x, y + 60], [x, y - 120]], 9, "#8a5a3a"); p.fill(rrect(x - 110, y - 250, x + 110, y - 110, 10), "#fbfaf4", 8); g.fillStyle = INK; g.font = "900 46px Montserrat"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(tx.slice(0, 10), x, y - 180); break; }
    case "ball": p.ell(x, y - 30, 40, 40, "#fbfbf8", 7); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; p.dot(x + Math.cos(a) * 22, y - 30 + Math.sin(a) * 22, 8); } break;
    case "goblet": p.fill([[x - 26, y - 70], [x + 26, y - 70], [x + 12, y - 30], [x - 12, y - 30]], "#e8b632", 6); p.stroke([[x, y - 30], [x, y]], 7, "#e8b632"); break;
    case "scroll": p.fill(rrect(x - 70, y - 30, x + 70, y + 30, 6), "#f1e7cf", 6); p.ell(x - 70, y, 12, 34, "#c9a36a", 5); p.ell(x + 70, y, 12, 34, "#c9a36a", 5); break;
    case "book": p.fill(rrect(x - 50, y - 64, x + 50, y + 10, 6), "#b5523b", 7); p.stroke([[x, y - 64], [x, y + 10]], 5); break;
    case "money": for (let i = 0; i < 3; i++) p.fill(rrect(x - 56 + i * 6, y - 40 - i * 10, x + 56 + i * 6, y + 10 - i * 10, 4), "#7cc77a", 5); g.fillStyle = INK; g.font = "900 34px Montserrat"; g.textAlign = "center"; g.fillText("$", x + 12, y - 4); break;
    case "microphone": p.stroke([[x, y], [x, y - 70]], 12, "#2b2b33"); p.ell(x, y - 88, 22, 26, "#9aa3b5", 7); break;
    case "flag": p.stroke([[x, y + 40], [x, y - 220]], 8, "#8a5a3a"); p.fill([[x, y - 220], [x + 140, y - 190], [x, y - 140]], st.itemText ?? "#d9453a", 6); break;
    case "umbrella": p.stroke([[x, y + 30], [x, y - 200]], 8); p.fill([...arc(x, y - 200, 150, 100, 180, 360), [x + 150, y - 200]], "#d9453a", 8); break;
    case "box": p.fill(rrect(x - 80, y - 110, x + 80, y + 20, 6), "#c99a62", 7); p.stroke([[x - 80, y - 70], [x + 80, y - 70]], 6, "#e7d2a6"); break;
    case "pen": p.stroke([[x - 10, y + 20], [x + 20, y - 60]], 10, "#3a6fc4"); break;
    case "coin": p.ell(x, y - 20, 26, 26, "#f0c23a", 6); break;
    case "map": p.fill([[x - 90, y - 90], [x + 90, y - 96], [x + 96, y + 30], [x - 84, y + 34]], "#efe2b8", 6); p.stroke([[x - 60, y - 30], [x - 10, y - 60], [x + 40, y - 10]], 5, "#d9453a"); break;
    case "katana": { p.stroke([[x - 6, y + 30], [x + 14, y - 40]], 22, INK); p.stroke([[x - 6, y + 30], [x + 14, y - 40]], 12, "#2b2b33");
      p.ell(x + 16, y - 44, 30, 10, "#e8b632", 5); p.fill([[x + 10, y - 48], [x + 26, y - 50], [x + 120, y - 330], [x + 104, y - 300]], "#e9edf3", 6);
      p.stroke([[x + 20, y - 60], [x + 108, y - 300]], 4, "#ffffff"); break; }
    case "lightfinger": { const rg = g.createRadialGradient(x, y, 4, x, y, 90); rg.addColorStop(0, "rgba(255,250,210,1)"); rg.addColorStop(0.4, "rgba(255,215,90,0.75)"); rg.addColorStop(1, "rgba(255,200,60,0)");
      g.fillStyle = rg; g.beginPath(); g.arc(x, y, 90, 0, 7); g.fill(); g.fillStyle = "rgba(255,226,120,0.9)"; g.fillRect(x, y - 9, 900, 18); g.fillStyle = "#fffbe8"; g.fillRect(x, y - 3, 900, 6); break; }
    case "food": p.ell(x, y - 20, 50, 22, "#e0a050", 7); p.ell(x, y - 30, 40, 12, "#7cc77a", 0); break;
  }
}

function drawFx(p: Pen, g: CanvasRenderingContext2D, st: CharState, hx: number, hy: number, hr: number, hv: number) {
  const ph = st.fxPhase, bob = Math.sin(ph * Math.PI * 2) * 6;
  const topY = hy - hv - 40;
  switch (st.fx) {
    case "sweat": { const x = hx + hr * 0.78, y = hy - hv * 0.5 + ph * 30; g.beginPath(); g.moveTo(x, y - 34); g.quadraticCurveTo(x + 22, y, x, y + 14); g.quadraticCurveTo(x - 22, y, x, y - 34); g.fillStyle = "#8fd3ff"; g.fill(); g.lineWidth = 6; g.strokeStyle = INK; g.stroke(); break; }
    case "question": case "exclaim": { g.font = "900 120px Montserrat"; g.textAlign = "center"; g.lineWidth = 14; g.strokeStyle = INK; g.fillStyle = st.fx === "question" ? "#ffffff" : "#ffd23a"; const t = st.fx === "question" ? "?" : "!"; g.strokeText(t, hx + hr * 0.75, topY + 30 + bob); g.fillText(t, hx + hr * 0.75, topY + 30 + bob); break; }
    case "anger": { const x = hx + hr * 0.6, y = hy - hv * 0.6; for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; p.stroke([[x + Math.cos(a) * 10, y + Math.sin(a) * 10], [x + Math.cos(a) * (32 + bob), y + Math.sin(a) * (32 + bob)]], 10, "#e2384d"); } break; }
    case "sparkle": case "shine": for (let i = 0; i < 3; i++) { const a = ph * 6 + i * 2.1, x = hx + Math.cos(a) * hr * 1.25, y = hy - hv * 0.4 + Math.sin(a) * hv; star(g, x, y, 22 + 8 * Math.sin(ph * 12 + i), "#ffe36a"); } break;
    case "lightning": { const r = (k: number) => (Math.sin(k * 91.7 + ph * 40) * 0.5 + 0.5);
      for (let b = 0; b < 5; b++) { const a = b * 1.26 + ph * 9, x0 = hx + Math.cos(a) * hr * 1.1, y0 = hy + 200 + Math.sin(a) * 380; const pts: P2[] = [[x0, y0]];
        for (let i = 1; i < 5; i++) pts.push([x0 + (r(b * 7 + i) - 0.5) * 120, y0 + i * 42 * (b % 2 ? 1 : -1)]);
        g.lineJoin = "miter"; p.stroke(pts, 16, "rgba(120,200,255,0.55)"); p.stroke(pts, 6, "#f2fbff"); } break; }
    case "zzz": { g.font = "900 60px Montserrat"; g.fillStyle = "#ffffff"; g.strokeStyle = INK; g.lineWidth = 8; for (let i = 0; i < 3; i++) { const yy = topY - i * 50 - ph * 30, xx = hx + hr * 0.6 + i * 34; g.strokeText("z", xx, yy); g.fillText("z", xx, yy); } break; }
    case "hearts": for (let i = 0; i < 3; i++) heart(p, hx - hr * 0.6 + i * hr * 0.6, topY - ((ph * 80 + i * 40) % 120), 18, "#e2384d"); break;
    case "dizzy": for (let i = 0; i < 4; i++) { const a = ph * Math.PI * 2 + (i * Math.PI) / 2; star(g, hx + Math.cos(a) * hr * 0.9, topY + 40 + Math.sin(a) * 24, 16, "#ffe36a"); } break;
    case "idea": { const x = hx + hr * 0.7, y = topY - 10 + bob; p.ell(x, y, 34, 36, "#ffe36a", 8); p.fill(rrect(x - 16, y + 30, x + 16, y + 52, 4), "#9aa3b5", 6); for (let i = 0; i < 5; i++) { const a = -Math.PI + (i / 4) * Math.PI; p.stroke([[x + Math.cos(a) * 50, y + Math.sin(a) * 50], [x + Math.cos(a) * 68, y + Math.sin(a) * 68]], 7, "#ffe36a"); } break; }
    case "steam": for (const s of [-1, 1]) { const x = hx + s * hr * 1.05, y = hy - hv * 0.2; p.ell(x + s * ph * 30, y - ph * 40, 26 + ph * 14, 20 + ph * 10, "rgba(255,255,255,0.9)", 6); } break;
  }
}
const star = (g: CanvasRenderingContext2D, x: number, y: number, r: number, col: string) => { g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, rr = i % 2 ? r * 0.35 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fillStyle = col; g.fill(); g.lineWidth = 5; g.strokeStyle = INK; g.stroke(); };

/** simplified club crests drawn in ink (fan-art shorthand, not the official artwork) */
function drawCrest(p: Pen, g: CanvasRenderingContext2D, kind: "ars" | "rma", x: number, y: number, k: number) {
  g.save(); g.translate(x, y); g.scale(k, k);
  if (kind === "ars") {
    const sh: P2[] = [[-24, -26], [24, -26], [24, 4], [0, 30], [-24, 4]];
    p.fill(sh, "#d6303a", 4); p.stroke([[-24, -26], [24, -26], [24, 4], [0, 30], [-24, 4]], 3, "#e8b632", true);
    p.fill([[-17, -22], [17, -22], [17, -14], [-17, -14]], "#e8b632", 0); g.fillStyle = "#d6303a"; g.font = "900 7px Montserrat"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("ARSENAL", 0, -18);
    p.fill([[-15, 2], [10, -6], [12, -1], [-13, 7]], "#ffffff", 2); p.ell(-12, 9, 5, 5, "#ffffff", 2); p.ell(-2, 9, 5, 5, "#ffffff", 2);
  } else {
    p.ell(0, 6, 22, 22, "#ffffff", 4); g.beginPath(); g.arc(0, 6, 18, 0, Math.PI * 2); g.lineWidth = 3; g.strokeStyle = "#e8b632"; g.stroke();
    g.save(); g.beginPath(); g.arc(0, 6, 17, 0, Math.PI * 2); g.clip(); g.translate(0, 6); g.rotate(-0.6); g.fillStyle = "#2a3a9e"; g.fillRect(-30, -4, 60, 8); g.restore();
    g.fillStyle = "#e8b632"; g.font = "900 11px Montserrat"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("MCF", 0, 7);
    p.fill([[-18, -16], [-14, -30], [-7, -20], [0, -34], [7, -20], [14, -30], [18, -16]], "#e8b632", 3); p.dot(0, -24, 3, "#d6303a");
  }
  g.restore();
}
