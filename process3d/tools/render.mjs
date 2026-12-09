// Headless renderer for process3d episodes (software WebGL, no GPU needed).
//   node process3d/tools/render.mjs still <ep> <t1,t2,...> [--h 960] [--out dir]
//   node process3d/tools/render.mjs video <ep> [--h 1920] [--workers 3] [--from s] [--to s] [--out file.mp4]
// video mode renders frame ranges in parallel browsers, encodes each to H.264, joins them and muxes
// episodes/<ep>/mix.wav (falls back to voice.wav).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [mode, ep, third] = process.argv.slice(2);
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const H = +arg('h', mode === 'still' ? 960 : 1920), W = Math.round(H * 9 / 16 / 2) * 2;

const MIME = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.ttf': 'font/ttf', '.wav': 'audio/wav' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise(r => server.listen(0, r));
const PORT = server.address().port;

async function openPage() {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.on('pageerror', e => console.error('PAGE ERROR', e.message));
  page.on('console', m => { if (m.type() === 'error') console.error('console:', m.text()); });
  await page.goto(`http://localhost:${PORT}/engine/index.html?ep=${ep}&w=${W}&h=${H}&t=0`);
  await page.waitForFunction('window.READY === true', null, { timeout: 180000 });
  return { browser, page };
}
const shot = async (page, t) => { await page.evaluate(t => window.renderAt(t), t); return page.screenshot({ type: 'jpeg', quality: 93 }); };

if (mode === 'cues') {   // export the episode's sound plan for tools/mix.py
  const { browser, page } = await openPage();
  const cues = await page.evaluate(() => ({ duration: window.FILM.duration, sfx: window.FILM.sfx, music: window.FILM.music }));
  fs.writeFileSync(path.join(ROOT, 'episodes', ep, 'cues.json'), JSON.stringify(cues, null, 0));
  console.log(`cues.json: ${cues.sfx.length} sfx, ${cues.duration}s`); await browser.close();
} else if (mode === 'still') {
  const out = path.resolve(arg('out', path.join(ROOT, 'out/stills'))); fs.mkdirSync(out, { recursive: true });
  const { browser, page } = await openPage();
  for (const t of third.split(',').map(Number)) {
    const t0 = Date.now(); fs.writeFileSync(path.join(out, `t${t.toFixed(2).padStart(6, '0')}.jpg`), await shot(page, t));
    console.log(`t=${t} ${Date.now() - t0} ms`);
  }
  await browser.close();
} else if (mode === 'video') {
  const out = path.resolve(arg('out', path.join(ROOT, `out/${ep}.mp4`))); fs.mkdirSync(path.dirname(out), { recursive: true });
  const probe = await openPage(); const dur = await probe.page.evaluate('window.FILM.duration'); await probe.browser.close();
  const fps = 30, f0 = Math.round(+arg('from', 0) * fps), f1 = Math.round(+arg('to', dur) * fps), N = +arg('workers', 3);
  const per = Math.ceil((f1 - f0) / N), tmp = path.join(path.dirname(out), `.parts-${ep}`); fs.mkdirSync(tmp, { recursive: true });
  const started = Date.now(); let done = 0;
  const work = async (w) => {
    const a = f0 + w * per, b = Math.min(f1, a + per); if (a >= b) return null;
    const part = path.join(tmp, `p${w}.mp4`);
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', part], { stdio: ['pipe', 'inherit', 'inherit'] });
    const { browser, page } = await openPage();
    for (let f = a; f < b; f++) {
      const buf = await shot(page, f / fps);
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
      if (++done % 30 === 0) { const s = (Date.now() - started) / 1000; console.log(`${done}/${f1 - f0} frames, ${(s / done).toFixed(2)} s/frame, eta ${((f1 - f0 - done) * s / done / 60).toFixed(1)} min`); }
    }
    await browser.close(); ff.stdin.end(); await new Promise(r => ff.on('close', r));
    return part;
  };
  const parts = (await Promise.all([...Array(N).keys()].map(work))).filter(Boolean);
  fs.writeFileSync(path.join(tmp, 'list.txt'), parts.map(p => `file '${p}'`).join('\n'));
  const audio = ['mix.wav', 'voice.wav'].map(f => path.join(ROOT, 'episodes', ep, f)).find(f => fs.existsSync(f));
  const aargs = audio ? ['-ss', String(f0 / fps), '-i', audio, '-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '192k', '-shortest'] : [];
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'list.txt'), ...aargs, '-c:v', 'copy', '-movflags', '+faststart', out]);
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`wrote ${out} in ${((Date.now() - started) / 60000).toFixed(1)} min`);
}
server.close();
