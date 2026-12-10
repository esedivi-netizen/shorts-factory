// The film contract: public/film/film.json (written by the agent, read by the renderer AND by audio/mix.py).
// Everything is anchored to the voice-over's words (public/film/words.json): an anchor is a word index (number),
// { "w": index, "o": frames } (offset), or { "t": seconds }. Reactions and cuts land LEAD frames before their word.
import type { CharSpec, Expr, Pose, Item, Fx } from "./character";
import type { BallDef } from "./ball";

export type Word = { w: string; s: number; e: number };
export type Anchor = number | { w: number; o?: number } | { t: number };
export type Size = "ECU" | "CU" | "MCU" | "MS" | "MLS" | "FS" | "WS" | "EWS";

export type CamKey = {
  at?: Anchor;                // when this key starts (default: shot start)
  subject?: string | [number, number, number]; // actor id, "mark:<name>", "prop:<index>" or a world point
  size?: Size | number;       // shot size, or the vertical coverage in metres at the subject
  az?: number;                // degrees around the subject: 0 = camera on the set's front (+z), +90 = from screen right
  el?: number;                // degrees: 0 eye level, + looking down (high angle), - looking up (low angle), 85 top-down
  fov?: number;               // vertical field of view (default 38)
  roll?: number;              // dutch angle (deg)
  frame?: number;             // where the subject's focus point sits vertically (0 top .. 1 bottom), default by size
  shift?: number;             // lateral placement of the subject (-0.5 .. 0.5 of the frame width)
  pos?: [number, number, number]; look?: [number, number, number]; // explicit override (both)
  dur?: number;               // glide length in frames (default: auto 18-40 from the move distance)
  ease?: "glide" | "snap" | "linear" | "out";
  cut?: boolean;              // hard cut to this framing instead of a glide
  orbit?: number;             // keep orbiting around the subject: degrees per second during the hold
  rise?: number;              // crane: metres per second during the hold
  track?: boolean;            // re-aim at a moving subject every frame (follow shots)
};
export type Act = {
  at: Anchor;
  pose?: Pose; expr?: Expr; item?: Item; itemText?: string; fx?: Fx; look?: number; pointDir?: number;
  move?: { to: string | [number, number]; dur?: number; gait?: "walk" | "run" | "dribble" | "jockey"; face?: number };
  hop?: boolean; turn?: number; hide?: boolean; show?: boolean;
  dive?: { dir: number; dur?: number; dist?: number; height?: number }; // keeper dive along world x (dir -1 / +1): flies, rolls flat, lands lying
  kick?: { dur?: number };    // a strike: the kick pose animates over dur frames (default 10) from this act's frame
  sfx?: string;               // sound event at this act (audio/sfx.py name)
};
export type ActorDef = {
  id: string;                 // key into film.cast
  at: string | [number, number] | [number, number, number]; // mark name or [x, z] / [x, y, z]
  face?: number; pose?: Pose; expr?: Expr; look?: number; item?: Item; itemText?: string; fx?: Fx; pointDir?: number;
  talk?: boolean | [Anchor, Anchor][]; // mouth flaps on the shot's words (true) or on ranges
  scale?: number; hidden?: boolean;
  do?: Act[];
};
export type PropDef = { prop: string; at: [number, number, number]; rot?: number; opts?: Record<string, unknown>; scale?: number };
export type Transition = { type: "cut" | "whip" | "xfade" | "flash" | "dip" | "zoom" | "wipe"; color?: string; frames?: number; dir?: "left" | "right" | "up" | "down" };
export type Overlay = { type: "stamp" | "subscribe" | "title" | "counter" | "arrow" | "label" | "map_pin" | "tvscore" | "scorebar" | "hud" | "rewind"; home?: string; away?: string; hc?: string; ac?: string; hc2?: string; ac2?: string; scores?: [number, number, number][]; clock?: string; clocks?: [number, string][]; events?: [number, string][]; lines?: string[]; run?: boolean; at: Anchor; until?: Anchor; text?: string; from?: number; to?: number; x?: number; y?: number; color?: string; size?: number; rot?: number; sfx?: string };
export type Shot = {
  id?: string; start: Anchor;
  set: string; setOpts?: Record<string, unknown>; look?: string;
  props?: PropDef[]; actors?: ActorDef[];
  cam: CamKey[];
  creep?: number;             // push-in per frame during holds (fraction of the distance), default 0.0022
  punch?: Anchor[];           // extra push (0.6 %/f for ~35 f) on these words
  kick?: { at: Anchor; g?: number }[]; // impact shakes (sign flips each frame, decays over 7 f)
  dof?: number | "auto";      // blur disc at infinity in px @1080 (0 = sharp); auto by shot size
  focus?: string | [number, number, number];
  in?: Transition;
  overlays?: Overlay[];
  timeScale?: number;         // story time speed inside the shot (clock hands, walks): 1 = real time
  ball?: BallDef;             // a match ball (ball.ts); camera subject "ball" follows it
};
export type CaptionStyle = { on?: boolean; y?: number; size?: number; color?: string; hi?: string; highlight?: string[]; stroke?: number; font?: string; upper?: boolean; maxWords?: number; mode?: "word" | "groups" };
export type Film = {
  title?: string; fps: number; width: number; height: number;
  words: Word[]; tail?: number;  // seconds after the last word
  cast: Record<string, CharSpec>;
  shots: Shot[];
  captions?: CaptionStyle;
  brand?: { handle?: string; corner?: "tl" | "tr" | "bl" | "br" };
  finish?: { grain?: number; vignette?: number }; // film finish over the picture (reference: light grain + vignette)
  audio?: string;               // public/ path of the final mix (muxed by the renderer when present)
};

export const LEAD = 2; // frames: picture changes land this far ahead of their word

export const frameOf = (film: Film, a: Anchor | undefined, fallback = 0): number => {
  if (a === undefined) return fallback;
  if (typeof a === "number") { const w = film.words[Math.max(0, Math.min(film.words.length - 1, a))]; return Math.max(0, Math.round(w.s * film.fps) - LEAD); }
  if ("t" in a) return Math.round(a.t * film.fps);
  const w = film.words[Math.max(0, Math.min(film.words.length - 1, a.w))];
  return Math.max(0, Math.round(w.s * film.fps) - LEAD + (a.o ?? 0));
};
export const totalFrames = (film: Film) => {
  const last = film.words.length ? film.words[film.words.length - 1].e : 5;
  return Math.ceil((last + (film.tail ?? 0.8)) * film.fps);
};
export type ShotSpan = { i: number; a: number; b: number; shot: Shot };
export const shotSpans = (film: Film): ShotSpan[] => {
  const T = totalFrames(film);
  const starts = film.shots.map((s, i) => (i === 0 ? 0 : frameOf(film, s.start)));
  return film.shots.map((shot, i) => ({ i, a: starts[i], b: i + 1 < starts.length ? starts[i + 1] : T, shot }));
};
export const spanAt = (spans: ShotSpan[], f: number) => spans.find((s) => f >= s.a && f < s.b) ?? spans[spans.length - 1];
