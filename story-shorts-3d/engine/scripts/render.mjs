// Render driver. Bundles once, then:
//   node scripts/render.mjs still  <frame>[,<frame>...] [--scale 0.5] [--out dir]   -> PNG stills of the Film
//   node scripts/render.mjs video  [--scale 1] [--out out.mp4] [--from a --to b] [--conc 3]
//   node scripts/render.mjs lint                                                       -> collision / framing check of every frame
//   node scripts/render.mjs comp   <CompositionId> [--frame n] [--scale s] [--out file.png]
// Uses the pre-installed headless Chromium with software WebGL (swangle), so it runs on GPU-less machines.
import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { bundle } from "@remotion/bundler";
import { renderStill, renderMedia, selectComposition } from "@remotion/renderer";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const args = process.argv.slice(2), mode = args[0];
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const CHROME = process.env.CHROME ?? ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell"].find((p) => fs.existsSync(p));
const chromiumOptions = { gl: "swangle", disableWebSecurity: false, ignoreCertificateErrors: false };
const inputProps = JSON.parse(opt("props", "{}"));
const t0 = Date.now();
const serveUrl = await bundle({ entryPoint: path.join(ROOT, "src/index.ts"), publicDir: path.join(ROOT, "public"), onProgress: () => {} });
console.log(`bundled in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
const common = { serveUrl, inputProps, browserExecutable: CHROME, chromiumOptions, timeoutInMilliseconds: 240000, logLevel: process.env.LOG ?? "warn" };

if (mode === "still" || mode === "comp") {
  const id = mode === "comp" ? args[1] : opt("comp", "Film");
  const comp = await selectComposition({ ...common, id });
  const frames = mode === "comp" ? [Number(opt("frame", 0))] : String(args[1] ?? "0").split(",").map(Number);
  const out = opt("out", path.join(ROOT, "out/stills"));
  fs.mkdirSync(mode === "comp" ? path.dirname(out) : out, { recursive: true });
  for (const f of frames) {
    const t = Date.now();
    const file = mode === "comp" ? out : path.join(out, `f${String(f).padStart(5, "0")}.png`);
    await renderStill({ ...common, composition: comp, frame: f, output: file, scale: Number(opt("scale", 0.5)) });
    console.log(`${file}  ${((Date.now() - t) / 1000).toFixed(1)}s`);
  }
} else if (mode === "lint") {
  // run every frame through the world and report collisions / framing errors; exit 1 when there are any
  const comp = await selectComposition({ ...common, id: "Lint" });
  const lines = [];
  await renderStill({ ...common, timeoutInMilliseconds: 900000, composition: comp, frame: 0, output: path.join(os.tmpdir(), "lint.png"), scale: 0.25,
    onBrowserLog: (l) => { if (/^LINT/.test(l.text)) { lines.push(l.text); console.log(l.text); } } });
  const bad = lines.filter((l) => l.startsWith("LINT ") || l.startsWith("LINT-ERROR"));
  console.log(bad.length ? `lint: ${bad.length} problem(s)` : "lint: clean");
  process.exit(bad.length ? 1 : 0);
} else if (mode === "video") {
  const comp = await selectComposition({ ...common, id: opt("comp", "Film") });
  const out = opt("out", path.join(ROOT, "out/film.mp4"));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const from = opt("from"), to = opt("to");
  let last = 0;
  await renderMedia({ ...common, composition: comp, codec: "h264", outputLocation: out, scale: Number(opt("scale", 1)), crf: Number(opt("crf", 17)),
    concurrency: Number(opt("conc", Math.max(1, Math.min(4, os.cpus().length - 1)))), x264Preset: "medium", pixelFormat: "yuv420p", audioCodec: "aac", audioBitrate: "256k",
    frameRange: from !== undefined ? [Number(from), Number(to ?? comp.durationInFrames - 1)] : undefined,
    onProgress: ({ renderedFrames, progress }) => { const n = Math.floor(progress * 20); if (n !== last) { last = n; console.log(`${(progress * 100).toFixed(0)}%  ${renderedFrames} frames  ${((Date.now() - t0) / 1000).toFixed(0)}s`); } } });
  console.log(`wrote ${out} in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
} else {
  console.log("usage: node scripts/render.mjs still <frames> | video | comp <id>");
}
