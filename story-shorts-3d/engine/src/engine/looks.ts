// Light + colour "looks" (one per shot). Every value is tuned for the stylised two-tone world shading (shade.ts),
// the PBR-Neutral tone map and the grade (grade.ts). The sun is CAMERA-RELATIVE and frozen per shot (world.ts):
// az = degrees from the camera's forward axis (0 = backlight, +90 = from screen right, 180 = from behind the camera),
// el = elevation. lit / shade / lift are LINEAR multipliers. Sky colours are ON-SCREEN targets (untone() inverts the
// tone map). Interiors set `interior: true`: no sky dome, the background is the room itself.
import type { GradeParams } from "./grade";

export type C3 = [number, number, number];
export type Look = {
  interior: boolean;
  az: number; el: number;                     // sun / key light, camera-relative
  lit: C3; shade: C3; lift: C3;               // two-tone world shading
  lambert: number; sideK: number; term: number; sat: number; bounce: C3;
  practical: number;                          // gain of lamps / screens (point + spot lights) on the world
  charTint: C3; charShade: number;            // character cards
  sky: { c: string[]; e: number[] };          // 5 stops by elevation (deg), exteriors only
  fog: string; fogNear: number; fogFar: number;
  bg: string;                                 // clear colour (seen through windows when no sky)
  sunCol: string; sunI: number; hemiSky: string; hemiGround: string; hemiI: number;
  shadowSoft: number;                         // shadow radius (PCF soft)
  bloom: { threshold: number; intensity: number };
  grade: GradeParams;
  exposure: number;
};

const G = (ky: number[], sat: C3, tintS: [number, number], tintH: [number, number], vig: [number, number]): GradeParams =>
  ({ ky, sat, tintS, tintM: [0, 0], tintH, vig });

// Reference-measured targets (references/look-targets.md): median luma ~.55 day, ~.38 night; lit chroma C* p90 ~55;
// shadows always cool / violet, never brown; blacks lifted (non-ink p5 ~.2); no grain.
export const LOOKS: Record<string, Look> = {
  // bright open-plan office: cool daylight from the windows, saturated blue carpet, white ceiling tiles
  office_day: {
    interior: true, az: 60, el: 42,
    lit: [1.42, 1.42, 1.38], shade: [0.62, 0.66, 0.86], lift: [0.03, 0.04, 0.08], lambert: 0.3, sideK: 0.88, term: 0.25, sat: 1.12, bounce: [0, 0, 0],
    practical: 0.6, charTint: [1, 0.99, 0.98], charShade: 0.9,
    sky: { c: ["#cfe2f6", "#b6d3f2", "#8fbbeb", "#6aa3e3", "#4a8ad8"], e: [0, 3, 8, 16, 40] },
    fog: "#dfe9f5", fogNear: 40, fogFar: 160, bg: "#cfe2f6",
    sunCol: "#ffffff", sunI: 2.4, hemiSky: "#eef4ff", hemiGround: "#8a94b8", hemiI: 0.7, shadowSoft: 3,
    bloom: { threshold: 1.0, intensity: 0.45 },
    grade: G([0, 0.105, 0.29, 0.6, 0.84, 0.95, 1], [1.0, 1.06, 1.0], [0.012, 0.0], [0.004, 0.0], [0.1, 0.45]),
    exposure: 1.0,
  },
  // small windowless room (the "career development room"): green cinder blocks, a warm shaft of light from one side
  side_room: {
    interior: true, az: 105, el: 35,
    lit: [1.55, 1.48, 1.2], shade: [0.5, 0.55, 0.78], lift: [0.03, 0.04, 0.09], lambert: 0.35, sideK: 0.86, term: 0.18, sat: 1.1, bounce: [0.02, 0.02, 0],
    practical: 0.8, charTint: [1, 0.98, 0.94], charShade: 0.88,
    sky: { c: ["#cfe2f6", "#b6d3f2", "#8fbbeb", "#6aa3e3", "#4a8ad8"], e: [0, 3, 8, 16, 40] },
    fog: "#dfe9f5", fogNear: 40, fogFar: 160, bg: "#cfe2f6",
    sunCol: "#fff2cf", sunI: 2.6, hemiSky: "#eef4ff", hemiGround: "#7a8a70", hemiI: 0.6, shadowSoft: 2,
    bloom: { threshold: 1.0, intensity: 0.5 },
    grade: G([0, 0.1, 0.28, 0.59, 0.835, 0.945, 1], [1.0, 1.08, 1.02], [0.014, 0.0], [-0.006, 0.004], [0.14, 0.42]),
    exposure: 1.0,
  },
  // night interior lit by warm practicals (desk lamps, wall lamps), deep blue-violet shadows
  lamp_night: {
    interior: true, az: 150, el: 30,
    lit: [0.62, 0.66, 0.95], shade: [0.2, 0.23, 0.48], lift: [0.03, 0.04, 0.12], lambert: 0.35, sideK: 0.85, term: 0.2, sat: 1.15, bounce: [0, 0, 0],
    practical: 1.6, charTint: [0.86, 0.88, 1.08], charShade: 0.8,
    sky: { c: ["#e78c6a", "#a65f86", "#5a4f93", "#323b7a", "#1d2557"], e: [0, 3, 8, 16, 40] },
    fog: "#2a3266", fogNear: 30, fogFar: 140, bg: "#1d2557",
    sunCol: "#a9b8ff", sunI: 1.2, hemiSky: "#5a66b0", hemiGround: "#1a1a33", hemiI: 0.5, shadowSoft: 3,
    bloom: { threshold: 0.95, intensity: 0.8 },
    grade: G([0, 0.085, 0.24, 0.53, 0.8, 0.93, 1], [1.05, 1.12, 1.1], [0.03, 0.004], [-0.014, 0.012], [0.22, 0.38]),
    exposure: 1.0,
  },
  // warm palace / boss office / wood-panelled interior: golden key, rich reds, violet shade
  warm_interior: {
    interior: true, az: 70, el: 40,
    lit: [1.6, 1.38, 1.08], shade: [0.42, 0.36, 0.52], lift: [0.04, 0.03, 0.09], lambert: 0.35, sideK: 0.84, term: 0.2, sat: 1.1, bounce: [0.04, 0.02, 0],
    practical: 1.1, charTint: [1, 0.95, 0.88], charShade: 0.86,
    sky: { c: ["#ffd9a0", "#f3c08a", "#d99a7a", "#a87a8e", "#6f5f8f"], e: [0, 4, 10, 20, 40] },
    fog: "#4a3248", fogNear: 35, fogFar: 160, bg: "#3a2a3a",
    sunCol: "#ffd9a8", sunI: 2.6, hemiSky: "#ffe2c0", hemiGround: "#5a3a3a", hemiI: 0.55, shadowSoft: 3,
    bloom: { threshold: 0.95, intensity: 0.7 },
    grade: G([0, 0.095, 0.26, 0.56, 0.82, 0.94, 1], [1.0, 1.1, 1.12], [0.02, 0.004], [-0.012, 0.008], [0.2, 0.4]),
    exposure: 1.0,
  },
  // floodlit stadium at dusk: cold white key from above, violet sky, glowing lamps
  stadium_night: {
    interior: false, az: 20, el: 55,
    lit: [1.45, 1.45, 1.5], shade: [0.32, 0.33, 0.56], lift: [0.03, 0.04, 0.12], lambert: 0.3, sideK: 0.86, term: 0.2, sat: 1.12, bounce: [0, 0, 0],
    practical: 1.0, charTint: [0.98, 0.98, 1.04], charShade: 0.84,
    sky: { c: ["#8f7fb0", "#6e6aa6", "#4d5394", "#36407f", "#232c63"], e: [0, 4, 10, 20, 45] },
    fog: "#6d6a9e", fogNear: 60, fogFar: 320, bg: "#232c63",
    sunCol: "#f4f6ff", sunI: 2.6, hemiSky: "#8d8fc9", hemiGround: "#2a4a2a", hemiI: 0.6, shadowSoft: 2,
    bloom: { threshold: 0.95, intensity: 0.9 },
    grade: G([0, 0.095, 0.26, 0.56, 0.82, 0.94, 1], [1.0, 1.1, 1.08], [0.025, 0.004], [-0.004, 0.002], [0.18, 0.42]),
    exposure: 1.0,
  },
  ucl_night: {
    interior: false, az: 20, el: 55,
    lit: [1.45, 1.45, 1.5], shade: [0.32, 0.33, 0.56], lift: [0.03, 0.04, 0.12], lambert: 0.3, sideK: 0.86, term: 0.2, sat: 1.12, bounce: [0, 0, 0],
    practical: 1.0, charTint: [0.98, 0.98, 1.04], charShade: 0.84,
    sky: { c: ["#3a4f9a", "#2a3c86", "#1d2c6e", "#142257", "#0b1640"], e: [0, 4, 10, 20, 45] },
    fog: "#2c3d7e", fogNear: 60, fogFar: 320, bg: "#0b1640",
    sunCol: "#f4f6ff", sunI: 2.6, hemiSky: "#9fb0e8", hemiGround: "#2a4a2a", hemiI: 0.6, shadowSoft: 2,
    bloom: { threshold: 0.95, intensity: 0.9 },
    grade: G([0, 0.095, 0.26, 0.56, 0.82, 0.94, 1], [1.0, 1.1, 1.08], [0.025, 0.004], [-0.004, 0.002], [0.18, 0.42]),
    exposure: 1.0,
  },
  // sunny exterior (upstream "day", measured on 20 reference shorts)
  day: {
    interior: false, az: 75, el: 48,
    lit: [1.58, 1.5, 1.33], shade: [0.3, 0.29, 0.36], lift: [0.05, 0.06, 0.11], lambert: 0.35, sideK: 0.84, term: 0.2, sat: 1.08, bounce: [0, 0, 0],
    practical: 0.5, charTint: [1, 0.97, 0.96], charShade: 0.86,
    sky: { c: ["#b8d0ec", "#9cbfea", "#6a9fe0", "#4f8cdb", "#3373cc"], e: [0, 3, 8, 16, 40] },
    fog: "#b8d0ec", fogNear: 25, fogFar: 300, bg: "#9cbfea",
    sunCol: "#fff3e0", sunI: 2.8, hemiSky: "#dcecff", hemiGround: "#b49a78", hemiI: 0.55, shadowSoft: 2,
    bloom: { threshold: 1.0, intensity: 0.5 },
    grade: G([0, 0.1, 0.28, 0.6, 0.835, 0.945, 1], [1.0, 1.05, 1.0], [0.01, 0.002], [0.006, 0], [0.12, 0.45]),
    exposure: 1.0,
  },
  // warm late-afternoon exterior (laser race): sun still high enough to light the ground, peach sky, true-colour
  // turf and track (golden's violet shade turns red track purple and grass blue)
  sunset_warm: {
    interior: false, az: 35, el: 26,
    lit: [1.62, 1.36, 1.05], shade: [0.42, 0.36, 0.38], lift: [0.05, 0.05, 0.08], lambert: 0.35, sideK: 0.84, term: 0.18, sat: 1.1, bounce: [0.03, 0.015, 0],
    practical: 0.7, charTint: [1, 0.94, 0.86], charShade: 0.88,
    sky: { c: ["#ffd6a0", "#f7b98a", "#e9a08a", "#b79bb4", "#7f93c4"], e: [0, 4, 10, 20, 40] },
    fog: "#f2c49a", fogNear: 60, fogFar: 420, bg: "#f2b98e",
    sunCol: "#ffe0b8", sunI: 3.2, hemiSky: "#ffe6cc", hemiGround: "#8a6a50", hemiI: 0.6, shadowSoft: 2,
    bloom: { threshold: 0.95, intensity: 0.7 },
    grade: G([0, 0.1, 0.28, 0.6, 0.835, 0.945, 1], [1.04, 1.02, 0.97], [0.012, 0.002], [0.004, 0], [0.12, 0.45]),
    exposure: 1.0,
  },
  school_haze: {
    interior: false, az: 35, el: 26,
    lit: [1.45, 1.28, 1.08], shade: [0.52, 0.46, 0.46], lift: [0.05, 0.05, 0.08], lambert: 0.35, sideK: 0.84, term: 0.18, sat: 0.82, bounce: [0.03, 0.015, 0],
    practical: 0.7, charTint: [1, 0.94, 0.86], charShade: 0.88,
    sky: { c: ["#ffd6a0", "#f7b98a", "#e9a08a", "#b79bb4", "#7f93c4"], e: [0, 4, 10, 20, 40] },
    fog: "#e9c9a8", fogNear: 25, fogFar: 230, bg: "#f2b98e",
    sunCol: "#ffe0b8", sunI: 3.2, hemiSky: "#ffe6cc", hemiGround: "#8a6a50", hemiI: 0.6, shadowSoft: 2,
    bloom: { threshold: 0.95, intensity: 0.45 },
    grade: G([0, 0.1, 0.28, 0.6, 0.835, 0.945, 1], [1.04, 1.02, 0.97], [0.012, 0.002], [0.004, 0], [0.12, 0.45]),
    exposure: 1.0,
  },
  // sunset exterior: backlit low sun, peach horizon, violet-blue shadows
  golden: {
    interior: false, az: 12, el: 9,
    lit: [1.5, 0.78, 0.36], shade: [0.17, 0.17, 0.33], lift: [0.04, 0.06, 0.17], lambert: 0.35, sideK: 0.82, term: 0.08, sat: 1.1, bounce: [0.04, 0.02, 0],
    practical: 1.0, charTint: [1, 0.8, 0.6], charShade: 0.88,
    sky: { c: ["#ffc47c", "#f7ae78", "#e8967c", "#c4848e", "#8a6f8a"], e: [0, 4, 10, 20, 40] },
    fog: "#efb489", fogNear: 50, fogFar: 380, bg: "#e8967c",
    sunCol: "#ffab5e", sunI: 5.0, hemiSky: "#d8b0b8", hemiGround: "#8a6a60", hemiI: 0.5, shadowSoft: 2,
    bloom: { threshold: 0.95, intensity: 0.8 },
    grade: G([0, 0.09, 0.245, 0.54, 0.8, 0.93, 1], [1.0, 1.12, 1.15], [0.02, 0.002], [-0.012, 0.006], [0.2, 0.4]),
    exposure: 1.0,
  },
  // moonlit exterior (city at night, castle walls)
  night: {
    interior: false, az: 140, el: 35,
    lit: [0.55, 0.62, 1.0], shade: [0.14, 0.16, 0.38], lift: [0.03, 0.04, 0.14], lambert: 0.35, sideK: 0.84, term: 0.2, sat: 1.12, bounce: [0, 0, 0],
    practical: 1.7, charTint: [0.82, 0.86, 1.1], charShade: 0.78,
    sky: { c: ["#5d5a9a", "#45498a", "#2f3878", "#212a62", "#141a45"], e: [0, 4, 10, 20, 45] },
    fog: "#33386e", fogNear: 40, fogFar: 260, bg: "#141a45",
    sunCol: "#b6c4ff", sunI: 1.4, hemiSky: "#4a55a0", hemiGround: "#141428", hemiI: 0.5, shadowSoft: 3,
    bloom: { threshold: 0.9, intensity: 1.0 },
    grade: G([0, 0.085, 0.235, 0.52, 0.79, 0.93, 1], [1.05, 1.12, 1.1], [0.03, 0.002], [-0.01, 0.01], [0.24, 0.36]),
    exposure: 1.0,
  },
  // flat explainer card (cream paper background, no fog, crisp): diagrams, scoreboards, maps
  card: {
    interior: true, az: 35, el: 50,
    lit: [1.35, 1.33, 1.28], shade: [0.72, 0.72, 0.84], lift: [0.02, 0.02, 0.04], lambert: 0.25, sideK: 0.92, term: 0.3, sat: 1.05, bounce: [0, 0, 0],
    practical: 0.5, charTint: [1, 1, 1], charShade: 0.94,
    sky: { c: ["#f4efe2", "#f4efe2", "#f4efe2", "#f4efe2", "#f4efe2"], e: [0, 3, 8, 16, 40] },
    fog: "#f4efe2", fogNear: 200, fogFar: 400, bg: "#f2ecdc",
    sunCol: "#ffffff", sunI: 2.0, hemiSky: "#ffffff", hemiGround: "#d8d0c0", hemiI: 0.8, shadowSoft: 4,
    bloom: { threshold: 1.1, intensity: 0.2 },
    grade: G([0, 0.1, 0.27, 0.56, 0.82, 0.95, 1], [1.0, 1.04, 1.0], [0.0, 0.0], [0.0, 0.0], [0.06, 0.5]),
    exposure: 1.0,
  },
};

export const lookOf = (name: string): Look => {
  const l = LOOKS[name];
  if (!l) throw new Error(`unknown look "${name}" (have: ${Object.keys(LOOKS).join(", ")})`);
  return l;
};
