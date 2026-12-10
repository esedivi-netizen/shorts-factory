// One-word-at-a-time captions (the reference look): Montserrat 900, white fill, thick black stroke, pop-in scale,
// keywords / numbers in yellow. Each word shows from its start (LEAD frames early) until the next word starts,
// bridging short gaps (< 0.35 s) so the caption never flickers off between words.
import React from "react";
import type { Film } from "./engine/film";
import { LEAD } from "./engine/film";

const clean = (w: string) => w.replace(/^[^\p{L}\p{N}$£€%']+|[^\p{L}\p{N}%!?']+$/gu, "");
/** phrase chunks for "groups" captions: <= maxWords words, a chunk ends at sentence / clause punctuation or a pause */
const chunks = (film: Film) => {
  const W = film.words, max = film.captions?.maxWords ?? 3, out: number[][] = [];
  let cur: number[] = [];
  for (let i = 0; i < W.length; i++) {
    cur.push(i);
    const w = W[i].w, pause = i + 1 < W.length ? W[i + 1].s - W[i].e : 9;
    if (cur.length >= max || /[.!?,;:\u2026-]$/.test(w) || pause > 0.22) { out.push(cur); cur = []; }
  }
  if (cur.length) out.push(cur);
  return out;
};
const CH = new WeakMap<Film, number[][]>();

/** reference-style captions: 1-3 words in sentence case with punctuation, white with a dark stroke + soft shadow,
 *  lower third (y 0.68), a quick rise-in per chunk, keywords / numbers tinted */
const Groups: React.FC<{ film: Film; f: number; s: number }> = ({ film, f, s }) => {
  const c = film.captions ?? {}, fps = film.fps, W = film.words, t = (f + LEAD) / fps;
  let ch = CH.get(film); if (!ch) { ch = chunks(film); CH.set(film, ch); }
  let k = -1;
  for (let j = 0; j < ch.length; j++) { if (W[ch[j][0]].s <= t) k = j; else break; }
  if (k < 0) return null;
  const g = ch[k], last = W[g[g.length - 1]], nextS = k + 1 < ch.length ? W[ch[k + 1][0]].s : last.e + 0.6;
  const until = nextS - last.e < 0.35 ? nextS : last.e + 0.3;
  if (t >= until) return null;
  const hiList = (c.highlight ?? []).map((x) => x.toLowerCase());
  const age = f + LEAD - Math.round(W[g[0]].s * fps), u = Math.min(1, Math.max(0, age / 4));
  const size = (c.size ?? 74) * s;
  return (
    <div style={{ position: "absolute", left: 60 * s, right: 60 * s, top: `${(c.y ?? 0.68) * 100}%`, display: "flex", justifyContent: "center", pointerEvents: "none" }}>
      <div style={{ fontFamily: c.font ?? "Montserrat", fontWeight: 800, fontSize: size, lineHeight: 1.08, textAlign: "center", color: c.color ?? "#ffffff",
        WebkitTextStroke: `${(c.stroke ?? 9) * s}px #0b0b12`, paintOrder: "stroke fill", textShadow: `0 ${5 * s}px ${6 * s}px rgba(0,0,0,0.55)`,
        transform: `translateY(calc(-50% + ${(1 - u) * 14 * s}px)) scale(${0.94 + 0.06 * u})`, opacity: 0.35 + 0.65 * u }}>
        {g.map((i) => { const raw = W[i].w, bare = clean(raw).toLowerCase().replace(/[!?']/g, ""); const hi = /\d/.test(raw) || hiList.includes(bare);
          // words not spoken yet in this chunk are shown already (reference behaviour) - the chunk reads as one phrase
          return <span key={i} style={{ color: hi ? c.hi ?? "#ffd23a" : undefined }}>{raw}{" "}</span>; })}
      </div>
    </div>
  );
};

export const Captions: React.FC<{ film: Film; f: number; s: number }> = ({ film, f, s }) => {
  if (film.captions?.mode === "groups") return <Groups film={film} f={f} s={s} />;
  const c = film.captions ?? {}, fps = film.fps, W = film.words;
  const t = (f + LEAD) / fps;
  let i = -1;
  for (let k = 0; k < W.length; k++) { if (W[k].s <= t) i = k; else break; }
  if (i < 0) return null;
  const w = W[i], nextS = i + 1 < W.length ? W[i + 1].s : w.e + 0.6;
  const until = nextS - w.e < 0.35 ? nextS : w.e + 0.25;
  if (t >= until) return null;
  const word = clean(w.w);
  if (!word) return null;
  const hiList = (c.highlight ?? []).map((x) => x.toLowerCase());
  const isHi = /\d/.test(word) || hiList.includes(word.toLowerCase().replace(/[!?']/g, ""));
  const age = f + LEAD - Math.round(w.s * fps);
  const pop = age <= 0 ? 0.6 : age >= 4 ? 1 : [0.6, 1.12, 1.08, 1.03, 1][age];
  const size = (c.size ?? 104) * s;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: `${(c.y ?? 0.58) * 100}%`, display: "flex", justifyContent: "center", pointerEvents: "none" }}>
      <div style={{ fontFamily: c.font ?? "Montserrat", fontWeight: 900, fontSize: size, lineHeight: 1, color: isHi ? c.hi ?? "#ffd23a" : c.color ?? "#ffffff",
        WebkitTextStroke: `${(c.stroke ?? 15) * s}px #0b0b0f`, paintOrder: "stroke fill", textShadow: `0 ${7 * s}px ${4 * s}px rgba(0,0,0,0.45)`,
        transform: `translateY(-50%) scale(${pop})`, textTransform: c.upper === false ? "none" : "uppercase", letterSpacing: "0.01em", whiteSpace: "nowrap" }}>
        {word}
      </div>
    </div>
  );
};
