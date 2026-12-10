// 2D layer drawn over the 3D frame: one-word captions, top labels, arrows, stamps, magnifier ring, watermark.
// Sizes are fractions of the frame width so the look is identical at 720p and 1080p.
import { clamp, outBack, seg, smooth } from './lib.js';

const FONT = 'Montserrat';
export const LABEL_COLORS = {
  yellow: ['#fff27a', '#ffc21a'], orange: ['#ffcf6b', '#ff7b1c'], green: ['#b6ff7a', '#3fc93a'],
  blue: ['#9fe2ff', '#3a9bff'], red: ['#ff9b8a', '#ff3b2f'], white: ['#ffffff', '#e8e8e8'],
};

export class Overlay {
  constructor(canvas, W, H, { handle = '@yourhandle' } = {}) {
    this.c = canvas; this.g = canvas.getContext('2d'); this.W = W; this.H = H; this.handle = handle;
    canvas.width = W; canvas.height = H;
  }
  clear() { this.g.clearRect(0, 0, this.W, this.H); }
  text(str, x, y, size, { fill = '#fff', stroke = '#000', sw = 0.16, weight = 800, scale = 1, alpha = 1, grad = null, shadow = true } = {}) {
    const g = this.g; g.save(); g.globalAlpha = alpha; g.translate(x, y); g.scale(scale, scale);
    g.font = `${weight} ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    if (shadow) { g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = size * 0.12; g.shadowOffsetY = size * 0.06; }
    g.lineWidth = size * sw; g.strokeStyle = stroke; g.strokeText(str, 0, 0);
    g.shadowColor = 'transparent';
    if (grad) { const l = g.createLinearGradient(0, -size * 0.45, 0, size * 0.45); l.addColorStop(0, grad[0]); l.addColorStop(1, grad[1]); g.fillStyle = l; }
    else g.fillStyle = fill;
    g.fillText(str, 0, 0); g.restore();
  }
  // the one-word caption: Title Case, white with a black outline, pops in on every word
  caption(word, age, y = 0.6) {
    if (!word) return;
    const w = word.replace(/[^\w'°%+\-]/g, ''); if (!w) return;
    const s = w[0].toUpperCase() + w.slice(1);
    const pop = 1 + 0.18 * (1 - smooth(clamp(age / 0.09)));
    let size = this.W * 0.062;
    this.g.font = `800 ${size}px ${FONT}`;
    const tw = this.g.measureText(s).width; if (tw > this.W * 0.8) size *= this.W * 0.8 / tw;
    this.text(s, this.W / 2, this.H * y, size, { scale: pop, sw: 0.2 });
  }
  // Zack D-style phrase caption: white heavy rounded font, lower case as spoken, thin dark outline + soft shadow, no animation
  captionZ(txt, y = 0.78) {
    const g = this.g; let size = this.W * 0.068;
    g.save(); g.font = `900 ${size}px Nunito`; const tw = g.measureText(txt).width; if (tw > this.W * 0.86) size *= this.W * 0.86 / tw;
    g.font = `900 ${size}px Nunito`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
    const x = this.W / 2, yy = this.H * y;
    g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = size * 0.18; g.shadowOffsetY = size * 0.04;
    g.lineWidth = size * 0.07; g.strokeStyle = 'rgba(20,20,20,0.85)'; g.strokeText(txt, x, yy);
    g.shadowColor = 'transparent'; g.fillStyle = '#ffffff'; g.fillText(txt, x, yy); g.restore();
  }
  // the yellow (or coloured) upper-case label at the top of the frame for key terms and numbers
  label(txt, age, left, { color = 'yellow', y = 0.15, size = 0.068 } = {}) {
    const k = outBack(clamp(age / 0.22)), out = smooth(clamp(1 - left / 0.15));
    let px = this.W * size; this.g.font = `900 ${px}px ${FONT}`;
    const tw = this.g.measureText(txt).width; if (tw > this.W * 0.88) px *= this.W * 0.88 / tw;
    this.text(txt, this.W / 2, this.H * y, px, { weight: 900, grad: LABEL_COLORS[color] || LABEL_COLORS.yellow, stroke: '#1b1b1b', sw: 0.2, scale: k * (1 - out * 0.3), alpha: 1 - out });
  }
  arrow(x, y, ang, age, len = 0.11) {   // yellow arrow whose tip sits on (x, y) px, pointing along ang (radians)
    const g = this.g, L = this.W * len, bob = Math.sin(age * 9) * L * 0.08, k = outBack(clamp(age / 0.2));
    g.save(); g.translate(x, y); g.rotate(ang); g.translate(-bob, 0); g.scale(k, k);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(-L * 0.42, -L * 0.3); g.lineTo(-L * 0.42, -L * 0.11); g.lineTo(-L, -L * 0.11);
    g.lineTo(-L, L * 0.11); g.lineTo(-L * 0.42, L * 0.11); g.lineTo(-L * 0.42, L * 0.3); g.closePath();
    g.lineJoin = 'round'; g.lineWidth = L * 0.07; g.strokeStyle = '#2a1d00'; g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 8; g.stroke();
    const l = g.createLinearGradient(0, -L * 0.3, 0, L * 0.3); l.addColorStop(0, '#ffd84a'); l.addColorStop(1, '#f2a516');
    g.fillStyle = l; g.fill(); g.restore();
  }
  stamp(txt, age, { color = 'green', x = 0.5, y = 0.42 } = {}) {   // rubber-stamp slam: big -> settle, tilted, boxed
    const g = this.g, col = { green: '#27c24c', red: '#ff3b30', yellow: '#ffc21a' }[color] || color;
    const k = age < 0.12 ? 2.2 - 1.3 * (age / 0.12) : 0.9 + 0.1 * outBack(clamp((age - 0.12) / 0.2));
    const px = this.W * 0.1;
    g.save(); g.translate(this.W * x, this.H * y); g.rotate(-0.12); g.scale(k, k); g.globalAlpha = clamp(age / 0.06);
    g.font = `900 ${px}px ${FONT}`; const tw = g.measureText(txt).width, bw = tw + px * 0.7, bh = px * 1.35;
    g.lineWidth = px * 0.13; g.strokeStyle = '#0d0d0d'; g.lineJoin = 'round';
    g.strokeRect(-bw / 2, -bh / 2, bw, bh); g.strokeStyle = col; g.lineWidth = px * 0.07; g.strokeRect(-bw / 2, -bh / 2, bw, bh);
    g.restore();
    this.text(txt, this.W * x, this.H * y, px, { weight: 900, fill: col, stroke: '#0d0d0d', sw: 0.16, scale: k, alpha: clamp(age / 0.06) });
  }
  lens(x, y, r, age) {   // magnifier ring + handle drawn around the zoom view the 3D pass put there
    const g = this.g, k = outBack(clamp(age / 0.25));
    g.save(); g.translate(x, y); g.scale(k, k);
    g.save(); g.rotate(0.75); g.fillStyle = '#2a2a2a'; g.fillRect(r * 0.98, -r * 0.09, r * 0.9, r * 0.18); g.restore();
    g.beginPath(); g.arc(0, 0, r, 0, 7); g.lineWidth = r * 0.11; g.strokeStyle = '#333'; g.stroke();
    g.lineWidth = r * 0.04; g.strokeStyle = '#8a8a8a'; g.stroke();
    g.beginPath(); g.arc(-r * 0.3, -r * 0.3, r * 0.5, 3.6, 4.4); g.lineWidth = r * 0.06; g.strokeStyle = 'rgba(255,255,255,0.5)'; g.stroke();
    g.restore();
  }
  watermark() {
    this.text(this.handle, this.W * 0.86, this.H * 0.74, this.W * 0.026, { weight: 700, sw: 0.18, alpha: 0.85 });
  }
  vignette(strength = 0.28) {
    const g = this.g, r = g.createRadialGradient(this.W / 2, this.H / 2, this.H * 0.3, this.W / 2, this.H / 2, this.H * 0.75);
    r.addColorStop(0, 'rgba(0,0,0,0)'); r.addColorStop(1, `rgba(0,0,0,${strength})`);
    g.fillStyle = r; g.fillRect(0, 0, this.W, this.H);
  }
  flash(a, color = '255,255,255') { if (a <= 0) return; this.g.fillStyle = `rgba(${color},${a})`; this.g.fillRect(0, 0, this.W, this.H); }
}
