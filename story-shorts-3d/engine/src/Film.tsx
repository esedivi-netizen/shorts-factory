// The film composition: reads public/film/film.json (+ words), renders every shot of the timeline through the
// world + post chain, with transitions (cut / whip / xfade / flash / dip / zoom), one-word captions, overlays
// (stamps, counters, titles, arrows), an optional brand handle and the final audio mix.
import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, Audio, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig, getInputProps } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useFrame, useThree } from "@react-three/fiber";
import type { Film, ShotSpan, Overlay } from "./engine/film";
import { shotSpans, spanAt, frameOf } from "./engine/film";
import { World } from "./engine/world";
import { Post } from "./engine/post";
import { Captions } from "./Captions";

export const FILM_PATH = "film/film.json";
export const loadFilm = async (): Promise<Film> => {
  const p = (getInputProps() as { film?: string }).film ?? FILM_PATH;
  const r = await fetch(staticFile(p));
  if (!r.ok) throw new Error(`cannot load ${p}`);
  return r.json();
};
const useFont = () => {
  const [ok, setOk] = useState(false);
  const [h] = useState(() => delayRender("font"));
  useEffect(() => {
    const f = new FontFace("Montserrat", `url(${staticFile("fonts/Montserrat-VF.ttf")})`, { weight: "100 900" });
    f.load().then((ff) => { document.fonts.add(ff); setOk(true); continueRender(h); });
  }, [h]);
  return ok;
};
const useFilm = () => {
  const [film, setFilm] = useState<Film | null>(null);
  const [h] = useState(() => delayRender("film"));
  useEffect(() => { loadFilm().then((f) => { setFilm(f); continueRender(h); }); }, [h]);
  return film;
};

type Whip = { in?: number; out?: number; dir: number; n: number };
const Inner: React.FC<{ film: Film; spans: ShotSpan[]; i: number; whip?: Whip; noInk?: boolean }> = ({ film, spans, i, whip, noInk }) => {
  const f = useCurrentFrame();
  const { gl, scene, camera, size } = useThree();
  const world = useMemo(() => new World(film, spans), [film, spans]);
  const post = useMemo(() => { gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; return new Post(gl, world.scene, camera as THREE.PerspectiveCamera, { ink: !noInk }); }, [gl, world, camera, noInk]);
  useEffect(() => { const v = new THREE.Vector2(); gl.getDrawingBufferSize(v); post.setSize(v.x, v.y); }, [post, size, gl]);
  useEffect(() => () => post.dispose(), [post]);
  useEffect(() => () => { world.dispose(); gl.dispose(); gl.forceContextLoss(); }, [world, gl]);
  void scene;
  useFrame(() => {
    const cam = camera as THREE.PerspectiveCamera;
    cam.aspect = film.width / film.height; cam.near = 0.08; cam.far = 2000;
    const c = world.update(i, f, cam, whip);
    const v = new THREE.Vector2(); gl.getDrawingBufferSize(v);
    const k = v.y / film.height;
    post.frame(spans[i].shot.look ?? world.rig(i).set.look, world.lookOf(i), c.focus, c.dof, [c.blur[0] * k, c.blur[1] * k]);
    post.render();
  }, 1);
  return null;
};

const ShotLayer: React.FC<{ film: Film; spans: ShotSpan[]; i: number; alpha?: number; whip?: Whip }> = ({ film, spans, i, alpha = 1, whip }) => {
  const dpr = (getInputProps() as { dpr?: number }).dpr;
  const { width, height } = useVideoConfig();
  return (
    <AbsoluteFill style={{ opacity: alpha }}>
      <ThreeCanvas width={width} height={height} {...(dpr ? { dpr } : {})} gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 38, near: 0.08, far: 2000 }}>
        <Inner film={film} spans={spans} i={i} whip={whip} noInk={(getInputProps() as { noInk?: boolean }).noInk} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};

const easeOut = (u: number) => 1 - (1 - Math.max(0, Math.min(1, u))) ** 3;

export const FilmComp: React.FC = () => {
  const f = useCurrentFrame();
  const { width } = useVideoConfig();
  const font = useFont();
  const film = useFilm();
  const spans = useMemo(() => (film ? shotSpans(film) : []), [film]);
  if (!film || !font) return null;
  const cur = spanAt(spans, f), next = spans[cur.i + 1];
  // ---- transitions
  let layers: { i: number; alpha: number; whip?: Whip }[] = [{ i: cur.i, alpha: 1 }];
  let flash = 0, dip = 0, zoom = 1;
  const tin = cur.shot.in, rel = f - cur.a;
  if (tin?.type === "whip") { const n = tin.frames ?? 6; if (rel < n) layers = [{ i: cur.i, alpha: 1, whip: { in: rel, dir: tin.dir === "left" ? -1 : 1, n } }]; }
  if (next?.shot.in?.type === "whip") { const n = next.shot.in.frames ?? 6, left = next.a - f; if (left <= n) layers = [{ i: cur.i, alpha: 1, whip: { out: n - left + 1, dir: next.shot.in.dir === "left" ? -1 : 1, n } }]; }
  const xf = (s?: ShotSpan) => (s?.shot.in?.type === "xfade" ? s.shot.in.frames ?? 10 : 0);
  if (next && xf(next) && f >= next.a - xf(next) / 2) layers = [{ i: cur.i, alpha: 1 }, { i: next.i, alpha: (f - (next.a - xf(next) / 2) + 1) / (xf(next) + 1) }];
  if (xf(cur) && rel < xf(cur) / 2 && cur.i > 0) layers = [{ i: cur.i - 1, alpha: 1 }, { i: cur.i, alpha: (rel + xf(cur) / 2 + 1) / (xf(cur) + 1) }];
  if (tin?.type === "flash" && rel < 5) flash = [1, 0.8, 0.5, 0.25, 0.1][rel];
  if (tin?.type === "dip") { const n = tin.frames ?? 8; if (rel < n) dip = 1 - rel / n; }
  if (next?.shot.in?.type === "dip") { const n = next.shot.in.frames ?? 8, left = next.a - f; if (left <= n) dip = 1 - left / n; }
  if (tin?.type === "zoom") { const n = tin.frames ?? 8; if (rel < n) zoom = 1 + 0.3 * (1 - easeOut(rel / n)); }
  // foreground-body wipe (reference): a blurred out-of-focus body crosses close to the lens; the cut hides behind it
  let wipe: { u: number; color: string; dir: number } | null = null;
  const wn = (sp?: ShotSpan) => (sp?.shot.in?.type === "wipe" ? sp.shot.in.frames ?? 10 : 0);
  if (wn(cur) && rel < wn(cur) / 2) wipe = { u: 0.5 + rel / wn(cur), color: tin!.color ?? "#c8102e", dir: tin!.dir === "left" ? -1 : 1 };
  if (next && wn(next) && f >= next.a - wn(next) / 2) wipe = { u: 0.5 - (next.a - f) / wn(next), color: next.shot.in!.color ?? "#c8102e", dir: next.shot.in!.dir === "left" ? -1 : 1 };
  const s = width / 1080;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <AbsoluteFill style={{ transform: `scale(${zoom})`, filter: zoom > 1.01 ? `blur(${(zoom - 1) * 14 * s}px)` : undefined }}>
        {layers.map((l, k) => <ShotLayer key={k === 0 ? "base" : "over"} film={film} spans={spans} i={l.i} alpha={l.alpha} whip={l.whip} />)}
      </AbsoluteFill>
      {wipe && <Wipe {...wipe} s={s} />}
      <Finish grain={film.finish?.grain ?? 0} vignette={film.finish?.vignette ?? 0} f={f} />
      {flash > 0 && <AbsoluteFill style={{ background: "#fff", opacity: flash }} />}
      {dip > 0 && <AbsoluteFill style={{ background: "#000", opacity: dip }} />}
      <Overlays film={film} spans={spans} f={f} s={s} />
      {film.captions?.on !== false && <Captions film={film} f={f} s={s} />}
      {film.brand?.handle && <div style={{ position: "absolute", right: 34 * s, bottom: 250 * s, fontFamily: "Montserrat", fontWeight: 800, fontSize: 30 * s, letterSpacing: 1.5 * s, color: "rgba(255,255,255,0.78)", ...stroke(4 * s, "rgba(0,0,0,0.45)") }}>{film.brand.handle}</div>}
      {film.audio && <Audio src={staticFile(film.audio)} />}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- foreground wipe + film finish
const Wipe: React.FC<{ u: number; color: string; dir: number; s: number }> = ({ u, color, dir, s }) => {
  // the body enters from one side, fully covers the frame at u = 0.5 (the cut), exits the other side
  const x = (dir > 0 ? -1.25 + 2.5 * u : 1.25 - 2.5 * u) * 100;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div style={{ position: "absolute", top: "-20%", height: "140%", width: "135%", left: `${x - 17.5}%`, borderRadius: "48%", background: `radial-gradient(ellipse at 50% 45%, ${color} 0%, ${color} 55%, rgba(0,0,0,0.85) 100%)`, filter: `blur(${26 * s}px)` }} />
      <div style={{ position: "absolute", top: "8%", height: "34%", width: "60%", left: `${x + 2}%`, borderRadius: "50%", background: "#1b1a22", opacity: 0.55, filter: `blur(${34 * s}px)` }} />
    </AbsoluteFill>
  );
};
/** light film grain (a per-frame noise tile, deterministic) and a soft vignette, like the reference finish */
const GRAIN: string[] = [];
const grainTile = (k: number) => {
  if (GRAIN[k]) return GRAIN[k];
  const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d")!; const im = g.createImageData(256, 256);
  let r = (k + 1) * 2654435761 >>> 0;
  for (let i = 0; i < im.data.length; i += 4) { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; const v = r >>> 24; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); GRAIN[k] = c.toDataURL(); return GRAIN[k];
};
const Finish: React.FC<{ grain: number; vignette: number; f: number }> = ({ grain, vignette, f }) => (
  <>
    {vignette > 0 && <AbsoluteFill style={{ pointerEvents: "none", background: `radial-gradient(ellipse 75% 62% at 50% 48%, rgba(0,0,0,0) 55%, rgba(8,6,20,${vignette}) 100%)` }} />}
    {grain > 0 && <AbsoluteFill style={{ pointerEvents: "none", backgroundImage: `url(${grainTile(f % 6)})`, backgroundSize: "256px 256px", mixBlendMode: "overlay", opacity: grain }} />}
  </>
);

// ---------------------------------------------------------------- overlays (motion graphics on top of the picture)
const Overlays: React.FC<{ film: Film; spans: ShotSpan[]; f: number; s: number }> = ({ film, spans, f, s }) => {
  const items: { o: Overlay; a: number; b: number }[] = [];
  for (const sp of spans) for (const o of sp.shot.overlays ?? []) { const a = frameOf(film, o.at); const b = o.until !== undefined ? frameOf(film, o.until) : sp.b; if (f >= a && f < b) items.push({ o, a, b }); }
  return <>{items.map(({ o, a, b }, k) => <OverlayItem key={k} o={o} t={f - a} left={b - f} s={s} fps={film.fps} />)}</>;
};
const stroke = (w: number, c = "#111") => ({ WebkitTextStroke: `${w}px ${c}`, paintOrder: "stroke fill" as const });
const OverlayItem: React.FC<{ o: Overlay; t: number; left: number; s: number; fps: number }> = ({ o, t, left, s, fps }) => {
  const x = (o.x ?? 0.5) * 100, y = (o.y ?? 0.3) * 100, out = Math.min(1, left / 4), col = o.color ?? "#ffffff";
  const base: React.CSSProperties = { position: "absolute", left: `${x}%`, top: `${y}%`, fontFamily: "Montserrat", fontWeight: 900, color: col, whiteSpace: "pre", textAlign: "center", lineHeight: 1.0, opacity: out };
  if (o.type === "stamp") { const u = Math.min(1, t / 5), sc = 2.2 - 1.2 * easeOut(u), sh = t < 7 ? (t % 2 ? -1 : 1) * (7 - t) * 1.5 * s : 0;
    return <div style={{ ...base, fontSize: (o.size ?? 120) * s, transform: `translate(-50%,-50%) translate(${sh}px,${-sh}px) rotate(${o.rot ?? -6}deg) scale(${sc})`, ...stroke(14 * s), textShadow: `0 ${8 * s}px 0 rgba(0,0,0,0.35)` }}>{o.text}</div>; }
  if (o.type === "title") { const u = easeOut(t / 8);
    return <div style={{ ...base, fontSize: (o.size ?? 64) * s, transform: `translate(-50%,-50%) translateY(${(1 - u) * 40 * s}px)`, opacity: u * out, background: o.color ? undefined : "rgba(20,18,30,0.82)", padding: `${16 * s}px ${30 * s}px`, borderRadius: 18 * s, color: "#fff" }}>{o.text}</div>; }
  if (o.type === "counter") { const u = Math.min(1, t / (fps * 1.2)), v = (o.from ?? 0) + ((o.to ?? 100) - (o.from ?? 0)) * easeOut(u);
    return <div style={{ ...base, fontSize: (o.size ?? 140) * s, transform: `translate(-50%,-50%) scale(${t < 4 ? 0.7 + 0.3 * (t / 4) : 1})`, ...stroke(14 * s) }}>{(o.text ?? "{v}").replace("{v}", Math.round(v).toLocaleString("en-US"))}</div>; }
  if (o.type === "tvscore") return <TvScore o={o} t={t} left={left} s={s} fps={fps} />;
  if (o.type === "scorebar") return <ScoreBar o={o} t={t} left={left} s={s} fps={fps} />;
  if (o.type === "hud") return <Hud o={o} t={t} left={left} s={s} fps={fps} />;
  if (o.type === "rewind") { const k = Math.floor(t / 4) % 2; return <div style={{ position: "absolute", left: 60 * s, top: 150 * s, fontFamily: "Montserrat", fontWeight: 900, fontSize: 74 * s, color: "#fff", opacity: k ? 1 : 0.75, textShadow: `0 0 ${12 * s}px rgba(0,0,0,0.6)`, ...stroke(8 * s) }}>◀◀ {o.text ?? "REWIND"}</div>; }
  if (o.type === "subscribe") return <SubPill o={o} t={t} left={left} s={s} fps={fps} />;
  if (o.type === "arrow") { const bob = Math.sin((t / fps) * Math.PI * 4) * 12 * s;
    return <div style={{ ...base, fontSize: (o.size ?? 110) * s, transform: `translate(-50%,-100%) translateY(${bob}px) rotate(${o.rot ?? 0}deg)`, color: o.color ?? "#ffd23a", ...stroke(12 * s) }}>{o.text ?? "⬇"}</div>; }
  if (o.type === "label" || o.type === "map_pin") { const u = easeOut(t / 6);
    return <div style={{ ...base, fontSize: (o.size ?? 44) * s, transform: `translate(-50%,-50%) scale(${0.6 + 0.4 * u})`, background: o.color ?? "#ffd23a", color: "#16131f", padding: `${10 * s}px ${22 * s}px`, borderRadius: 14 * s, border: `${5 * s}px solid #16131f` }}>{o.type === "map_pin" ? "📍 " : ""}{o.text}</div>; }
  return null;
};

// ---------------------------------------------------------------- TV score bug (broadcast style: jagged team boxes,
// big digits either side of a round emblem, running clock in a purple tab). Generic emblem - no league marks.
const lum = (h: string) => { const n = parseInt(h.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
// like + subscribe pill (pops in, a finger taps LIKE then SUBSCRIBE, which turns grey "SUBSCRIBED"), never spoken
const SubPill: React.FC<{ o: Overlay; t: number; left: number; s: number; fps: number }> = ({ o, t, left, s, fps }) => {
  const u = easeOut(Math.min(1, t / 7)), out = Math.min(1, left / 6), liked = t > fps * 0.7, subbed = t > fps * 1.3;
  const tap = (at: number) => { const d = (t - at * fps) / 4; return d > 0 && d < 1 ? 1 - 0.12 * Math.sin(d * Math.PI) : 1; };
  const fx = !liked ? 0.36 : 0.7, fy = 0.72, fingerOn = t > fps * 0.35 && t < fps * 1.9;
  const W = 640 * s, H = 170 * s;
  return <div style={{ position: "absolute", left: "50%", top: `${(o.y ?? 0.14) * 100}%`, width: W, height: H, transform: `translate(-50%,-50%) scale(${(0.5 + 0.5 * u) * (o.size ?? 1)})`, opacity: u * out,
    background: "rgba(14,14,20,0.88)", borderRadius: 34 * s, fontFamily: "Montserrat", fontWeight: 900, color: "#fff", boxShadow: `0 ${10 * s}px ${30 * s}px rgba(0,0,0,0.45)` }}>
    <div style={{ position: "absolute", top: 18 * s, width: "100%", textAlign: "center", fontSize: 30 * s }}>{o.text ?? "LIKE AND SUBSCRIBE FOR MORE"}</div>
    <div style={{ position: "absolute", left: 40 * s, top: 74 * s, width: 210 * s, height: 72 * s, borderRadius: 36 * s, background: liked ? "#ffffff" : "#e9e9ee", color: "#111", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 32 * s, transform: `scale(${tap(0.7)})` }}>{<svg width={34 * s} height={34 * s} viewBox="0 0 24 24" style={{ marginRight: 10 * s }}><path fill="#111" d="M2 10h4v12H2zM22 11c0-1.1-.9-2-2-2h-6.3l1-4.6c.1-.6-.2-1.3-.7-1.6L13 2 7 8.6V20c0 1.1.9 2 2 2h9c.8 0 1.5-.5 1.8-1.2l2.2-6.6V11z"/></svg>}{liked ? "LIKED" : "LIKE"}</div>
    <div style={{ position: "absolute", right: 40 * s, top: 74 * s, width: 320 * s, height: 72 * s, borderRadius: 36 * s, background: subbed ? "#4a4a55" : "#e5202a", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 32 * s, transform: `scale(${tap(1.3)})` }}>{subbed ? "SUBSCRIBED ✓" : "SUBSCRIBE"}</div>
    {fingerOn && <div style={{ position: "absolute", left: `${fx * 100}%`, top: `${fy * 100}%`, width: 46 * s, height: 46 * s, borderRadius: "50%", background: "rgba(255,255,255,0.55)", border: `${5 * s}px solid #fff`, transform: "translate(-50%,-50%)" }} />}
  </div>;
};

// ---------------------------------------------------------------- broadcast score bar (style of the user's template:
// icon tile, light clock box, navy-to-blue bar with codes + digits, team colour end caps). Original ball icon, no marks.
// o.scores [[frame,h,a]] are frames relative to the overlay start; o.clocks [[frame,"02:00"]]; o.events [[frame,"MBAPPÉ 2'"]]
const ScoreBar: React.FC<{ o: Overlay; t: number; left: number; s: number; fps: number }> = ({ o, t, left, s }) => {
  const open = o.run ? 1 : Math.min(1, t / 8), e = 1 - Math.pow(1 - open, 3), out = o.run && !o.from ? 1 : Math.min(1, left / 6);
  let hs = 0, as = 0, flipT = 1e9, flipSide = 0;
  for (const [ft, h, a] of o.scores ?? [[0, 0, 0]]) if (t >= ft) { if (h !== hs) { flipSide = -1; flipT = t - ft; } else if (a !== as) { flipSide = 1; flipT = t - ft; } hs = h; as = a; }
  let clock = o.clock ?? "00:00"; for (const [ft, c] of o.clocks ?? []) if (t >= ft) clock = c;
  let ev = "", evT = 1e9; for (const [ft, x] of o.events ?? []) if (t >= ft) { ev = x; evT = t - ft; }
  const pop = (side: number) => side === flipSide && flipT < 12 ? 1 + 0.45 * Math.sin((flipT / 12) * Math.PI) : 1;
  const flash = (side: number) => side === flipSide && flipT < 10 ? 1 - flipT / 10 : 0;
  const hc = o.hc ?? "#d6303a", ac = o.ac ?? "#ffffff", W = 1000, H = 80;
  const evOn = evT < 60, evU = evOn ? Math.min(1, evT / 6) * Math.min(1, (60 - evT) / 6) : 0;
  return <div style={{ position: "absolute", left: "50%", top: `${(o.y ?? 0.085) * 100}%`, width: W * s, height: H * s, transform: `translate(-50%,0) scaleX(${0.6 + 0.4 * e})`, opacity: out * e, fontFamily: "Montserrat", filter: `drop-shadow(0 ${5 * s}px ${8 * s}px rgba(0,0,0,0.5))` }}>
    <div style={{ position: "absolute", left: 0, top: 0, width: 80 * s, height: H * s, background: "linear-gradient(135deg,#2a52ff,#1a2fd0)", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <svg width={56 * s} height={56 * s} viewBox="-30 -30 60 60"><circle r={26} fill="#fff" stroke="#14106a" strokeWidth={3} /><polygon points="0,-9 8.6,-2.8 5.3,7.3 -5.3,7.3 -8.6,-2.8" fill="#14106a" />{[0, 72, 144, 216, 288].map(a => { const r = (a - 90) * Math.PI / 180; return <line key={a} x1={Math.cos(r) * 9} y1={Math.sin(r) * 9} x2={Math.cos(r) * 22} y2={Math.sin(r) * 22} stroke="#14106a" strokeWidth={3} />; })}</svg></div>
    <div style={{ position: "absolute", left: 80 * s, top: 0, width: 220 * s, height: H * s, background: "#edf0f7", color: "#1b1f5e", fontSize: 54 * s, fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center", letterSpacing: 2 * s }}>{clock}</div>
    <div style={{ position: "absolute", left: 312 * s, top: 0, width: 14 * s, height: H * s, background: hc }} />
    <div style={{ position: "absolute", left: 326 * s, top: 0, width: 660 * s, height: H * s, background: "linear-gradient(90deg,#120c6e,#1d14a6 55%,#1a12a0)", color: "#fff", fontSize: 50 * s, fontWeight: 600 }}>
      <div style={{ position: "absolute", left: 26 * s, top: 0, height: "100%", display: "flex", alignItems: "center", letterSpacing: 4 * s }}>{o.home ?? "HOM"}</div>
      <div style={{ position: "absolute", right: 26 * s, top: 0, height: "100%", display: "flex", alignItems: "center", letterSpacing: 4 * s }}>{o.away ?? "AWY"}</div>
      {([[-1, hs, 285], [1, as, 375]] as [number, number, number][]).map(([side, v, x]) => <div key={side} style={{ position: "absolute", left: x * s, top: 0, width: 0, height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ transform: `scale(${pop(side)})`, color: flash(side) > 0 ? "#ffe36a" : "#fff", textShadow: flash(side) > 0 ? `0 0 ${24 * s}px rgba(255,230,120,${flash(side)})` : "none" }}>{v}</div></div>)}
      <div style={{ position: "absolute", left: 329 * s, top: 18 * s, width: 3 * s, height: 44 * s, background: "rgba(255,255,255,0.35)" }} />
      <div style={{ position: "absolute", left: 218 * s, top: 0, height: "100%", display: "flex", alignItems: "center", color: "rgba(255,255,255,0.3)", fontSize: 40 * s }}>)</div>
      <div style={{ position: "absolute", left: 430 * s, top: 0, height: "100%", display: "flex", alignItems: "center", color: "rgba(255,255,255,0.3)", fontSize: 40 * s }}>(</div>
    </div>
    <div style={{ position: "absolute", left: 986 * s, top: 0, width: 14 * s, height: H * s, background: ac }} />
    {evOn && <div style={{ position: "absolute", left: 326 * s, top: H * s, width: 660 * s, height: 62 * s, overflow: "hidden" }}>
      <div style={{ transform: `translateY(${(1 - evU) * -62 * s}px)`, height: 62 * s, background: "#ffffff", color: "#120c6e", fontSize: 38 * s, fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center", letterSpacing: 2 * s }}>⚽ {ev}</div></div>}
  </div>;
};
// ---------------------------------------------------------------- the machine's "sensor feed" HUD (full-frame: red
// scanlines + tint, header, corner text lines, a blinking dot). Put it over a shot to make it the machine's camera.
const Hud: React.FC<{ o: Overlay; t: number; left: number; s: number; fps: number }> = ({ o, t, s }) => {
  const blink = Math.floor(t / 8) % 2 === 0, red = o.color ?? "#ff3b30";
  return <div style={{ position: "absolute", inset: 0, fontFamily: "Montserrat", fontWeight: 800, color: red, pointerEvents: "none" }}>
    <div style={{ position: "absolute", inset: 0, background: "rgba(255,80,40,0.10)", mixBlendMode: "multiply" }} />
    <div style={{ position: "absolute", inset: 0, backgroundImage: `repeating-linear-gradient(0deg, rgba(0,0,0,0.13) 0px, rgba(0,0,0,0.13) ${2 * s}px, transparent ${2 * s}px, transparent ${6 * s}px)` }} />
    <div style={{ position: "absolute", left: 50 * s, top: 300 * s, fontSize: 40 * s, letterSpacing: 2 * s }}>{o.text ?? "LX-0 // SENSOR FEED"}</div>
    {blink && <div style={{ position: "absolute", right: 70 * s, top: 306 * s, width: 26 * s, height: 26 * s, borderRadius: "50%", background: red }} />}
    {[[50, 300], [1030, 300], [50, 1500], [1030, 1500]].map(([x, y], i) => <div key={i} style={{ position: "absolute", left: (x - (i % 2 ? 60 : 0)) * s, top: (y - (i > 1 ? 60 : -60)) * s, width: 60 * s, height: 60 * s, borderLeft: i % 2 ? "none" : `${5 * s}px solid ${red}`, borderRight: i % 2 ? `${5 * s}px solid ${red}` : "none", borderTop: i > 1 ? "none" : `${5 * s}px solid ${red}`, borderBottom: i > 1 ? `${5 * s}px solid ${red}` : "none" }} />)}
    <div style={{ position: "absolute", left: 50 * s, top: 1350 * s, fontSize: 36 * s, lineHeight: 1.3 }}>{(o.lines ?? []).map((l, i) => <div key={i}>{l}</div>)}</div>
  </div>;
};
const TvScore: React.FC<{ o: Overlay; t: number; left: number; s: number; fps: number }> = ({ o, t, left, s, fps }) => {
  const P = "#38003c", hc = o.hc ?? "#c8102e", ac = o.ac ?? "#1b2a4a", hc2 = o.hc2 ?? "#ffffff", ac2 = o.ac2 ?? "#f2c230";
  const open = Math.min(1, t / 9), e = 1 - Math.pow(1 - open, 3), out = Math.min(1, left / 6);
  // score at this moment + flip animation (digit squashes, flashes, springs back)
  let hs = 0, as = 0, flipT = 1e9, flipSide = 0;
  for (const [ft, h, a] of o.scores ?? [[0, 0, 0]]) if (t >= ft) { if (h !== hs) { flipSide = -1; flipT = t - ft; } else if (a !== as) { flipSide = 1; flipT = t - ft; } hs = h; as = a; }
  const flipK = (side: number) => side === flipSide && flipT < 14 ? flipT : -1;
  const digitT = (side: number) => { const k = flipK(side); if (k < 0) return "scale(1,1)"; const u = k / 14; return `scale(${1 + 0.25 * Math.sin(u * Math.PI)},${Math.abs(Math.cos(u * Math.PI * 1.5)) * (1 - u) + u})`; };
  let clock = o.clock ?? "00:00";
  if (o.run) { const [m, sec] = clock.split(":").map(Number); const tot = m * 60 + sec + Math.floor(t / fps); clock = `${String(Math.floor(tot / 60)).padStart(2, "0")}:${String(tot % 60).padStart(2, "0")}`; }
  const txt = (c: string) => lum(c) > 0.6 ? "#1b1530" : "#ffffff";
  const zig = (x: number, d: number) => `${x},20 ${x + d * 26},44 ${x + 4 * d},68 ${x + d * 30},92 ${x + d * 8},116 ${x + d * 24},132`;
  const W = 960, H = 220;
  return <div style={{ position: "absolute", left: "50%", top: `${(o.y ?? 0.12) * 100}%`, width: W * s * (o.size ?? 1), height: H * s * (o.size ?? 1), transform: `translate(-50%,0) scale(${0.85 + 0.15 * e})`, opacity: out * Math.min(1, open * 2), filter: `drop-shadow(0 ${6 * s}px ${8 * s}px rgba(0,0,0,0.45))` }}>
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" style={{ overflow: "visible" }}>
      <g style={{ transform: `translateX(${(1 - e) * 120}px)`, transformOrigin: "center" }}>
        <polygon points={`20,20 ${zig(352, 1).split(" ").join(" ")} 20,132`} fill={hc} stroke="#ffffff" strokeWidth={5} />
        <polyline points={zig(338, 1)} fill="none" stroke={hc2} strokeWidth={9} strokeLinejoin="miter" opacity={0.95} />
        <text x={180} y={100} textAnchor="middle" fontFamily="Montserrat" fontWeight={900} fontSize={74} fill={txt(hc)} letterSpacing={2}>{o.home ?? "HOM"}</text>
      </g>
      <g style={{ transform: `translateX(${-(1 - e) * 120}px)`, transformOrigin: "center" }}>
        <polygon points={`940,20 ${zig(608, -1)} 940,132`} fill={ac} stroke="#ffffff" strokeWidth={5} />
        <polyline points={zig(622, -1)} fill="none" stroke={ac2} strokeWidth={9} opacity={0.95} />
        <text x={780} y={100} textAnchor="middle" fontFamily="Montserrat" fontWeight={900} fontSize={74} fill={txt(ac)} letterSpacing={2}>{o.away ?? "AWY"}</text>
      </g>
      {[[412, hs, -1], [548, as, 1]].map(([x, v, side]) => <g key={side} style={{ transform: `translate(${x}px,78px) ${digitT(side)}`, transformBox: "fill-box" }}>
        <text x={0} y={42} textAnchor="middle" fontFamily="Montserrat" fontWeight={900} fontSize={136} fill="#ffffff" stroke="#14101c" strokeWidth={10} paintOrder="stroke">{v}</text>
        {flipK(side) >= 0 && flipK(side) < 8 && <circle cx={0} cy={0} r={70} fill="#ffffff" opacity={0.5 * (1 - flipK(side) / 8)} />}</g>)}
      <circle cx={480} cy={76} r={50} fill={P} stroke="#ffffff" strokeWidth={5} />
      <circle cx={480} cy={76} r={30} fill="#ffffff" stroke="#14101c" strokeWidth={4} />
      <polygon points="480,64 491,72 487,85 473,85 469,72" fill="#14101c" />
      {[0, 72, 144, 216, 288].map(a => { const r = (a - 90) * Math.PI / 180; return <line key={a} x1={480 + Math.cos(r) * 14} y1={76 + Math.sin(r) * 14} x2={480 + Math.cos(r) * 28} y2={76 + Math.sin(r) * 28} stroke="#14101c" strokeWidth={4} />; })}
      <rect x={378} y={140} width={204} height={62} rx={16} fill={P} stroke="#ffffff" strokeWidth={4} />
      <text x={480} y={185} textAnchor="middle" fontFamily="Montserrat" fontWeight={800} fontSize={46} fill="#ffffff" letterSpacing={1}>{clock}</text>
    </svg></div>;
};
