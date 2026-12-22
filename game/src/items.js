// Items: the five roulette prizes, their HUD icons, the glowing crates
// floating on the track, and frost slicks dropped behind a kart. Effect
// timers live on each kart object; this module applies and draws them.

import { ITEMS } from './config.js';

// Apply a used item to a kart. Frost is dropped behind instead of timed.
export function applyItem(state, kart, itemId) {
  switch (itemId) {
    case 'chili':
      kart.boostT = Math.max(kart.boostT, 2.3);
      break;
    case 'shield':
      kart.shieldT = Math.max(kart.shieldT, 8);
      break;
    case 'magnet':
      kart.magnetT = Math.max(kart.magnetT, 5);
      break;
    case 'spring':
      kart.hopT = Math.max(kart.hopT, 0.85);
      break;
    case 'frost':
      state.slicks.push({
        z: kart.totalZ - 420,
        x: kart.x,
        owner: kart,
        life: 26,
        spin: Math.random() * Math.PI,
      });
      break;
    default:
      break;
  }
}

export function tickItemTimers(kart, dt) {
  kart.boostT = Math.max(0, kart.boostT - dt);
  kart.shieldT = Math.max(0, kart.shieldT - dt);
  kart.magnetT = Math.max(0, kart.magnetT - dt);
  kart.hopT = Math.max(0, kart.hopT - dt);
  kart.spinT = Math.max(0, kart.spinT - dt);
}

// Hop height 0..1 from the spring timer (parabola over the hop).
export function hopHeight(kart) {
  if (kart.hopT <= 0) return 0;
  const t = 1 - kart.hopT / 0.85;
  return Math.sin(Math.min(1, t) * Math.PI);
}

// --- icons ---------------------------------------------------------------

function drawChili(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.5);
  const grad = ctx.createLinearGradient(-s, 0, s, 0);
  grad.addColorStop(0, '#ff6b6b');
  grad.addColorStop(1, '#c0392b');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-s * 0.75, -s * 0.35);
  ctx.quadraticCurveTo(s * 0.55, -s * 0.75, s * 0.95, s * 0.55);
  ctx.quadraticCurveTo(s * 0.2, s * 0.15, -s * 0.55, s * 0.42);
  ctx.quadraticCurveTo(-s * 0.95, s * 0.05, -s * 0.75, -s * 0.35);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = s * 0.13;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-s * 0.45, -s * 0.18);
  ctx.quadraticCurveTo(s * 0.15, -s * 0.4, s * 0.55, s * 0.18);
  ctx.stroke();
  ctx.fillStyle = '#2ed573';
  ctx.beginPath();
  ctx.ellipse(-s * 0.72, -s * 0.45, s * 0.34, s * 0.18, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1e9e57';
  ctx.lineWidth = s * 0.14;
  ctx.beginPath();
  ctx.moveTo(-s * 0.78, -s * 0.5);
  ctx.quadraticCurveTo(-s * 1.05, -s * 0.95, -s * 0.62, -s * 1.02);
  ctx.stroke();
  ctx.restore();
}

function drawShieldIcon(ctx, x, y, s) {
  const grad = ctx.createRadialGradient(x - s * 0.35, y - s * 0.4, s * 0.15, x, y, s);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.4, 'rgba(164,232,255,0.75)');
  grad.addColorStop(1, 'rgba(72,160,251,0.85)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, s * 0.88, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#dff6ff';
  ctx.lineWidth = s * 0.1;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.ellipse(x - s * 0.34, y - s * 0.42, s * 0.24, s * 0.13, -0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + s * 0.34, y + s * 0.3, s * 0.11, 0, Math.PI * 2);
  ctx.fill();
}

function drawMagnetStar(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#feca57';
  ctx.strokeStyle = '#e67e22';
  ctx.lineWidth = s * 0.09;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? s * 0.95 : s * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#2f3542';
  ctx.beginPath();
  ctx.arc(-s * 0.2, -s * 0.08, s * 0.09, 0, Math.PI * 2);
  ctx.arc(s * 0.2, -s * 0.08, s * 0.09, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2f3542';
  ctx.lineWidth = s * 0.09;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, s * 0.1, s * 0.24, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.restore();
}

function drawFrostIcon(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#a4e8ff';
  ctx.lineWidth = s * 0.16;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const ex = Math.cos(a) * s * 0.88;
    const ey = Math.sin(a) * s * 0.88;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    for (const t of [0.55, 0.8]) {
      const bx = Math.cos(a) * s * t;
      const by = Math.sin(a) * s * t;
      for (const dir of [-1, 1]) {
        const ba = a + dir * 0.7;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(ba) * s * 0.3, by + Math.sin(ba) * s * 0.3);
        ctx.stroke();
      }
    }
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSpringIcon(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#2ed573';
  ctx.lineWidth = s * 0.17;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  const coils = 4;
  for (let i = 0; i <= coils * 2; i++) {
    const px = (i % 2 === 0 ? -1 : 1) * s * 0.52;
    const py = s * 0.72 - (i / (coils * 2)) * s * 1.25;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.fillStyle = '#ff4757';
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.72, s * 0.72, s * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#57606f';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.82, s * 0.72, s * 0.17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawItemIcon(ctx, itemId, x, y, size) {
  switch (itemId) {
    case 'chili': drawChili(ctx, x, y, size); break;
    case 'shield': drawShieldIcon(ctx, x, y, size); break;
    case 'magnet': drawMagnetStar(ctx, x, y, size); break;
    case 'frost': drawFrostIcon(ctx, x, y, size); break;
    case 'spring': drawSpringIcon(ctx, x, y, size); break;
    default: break;
  }
}

// --- on-track objects ----------------------------------------------------

// Glowing item crate floating above the road, bobbing and spinning.
export function drawItemBox(ctx, x, y, w, time, phase) {
  const bob = Math.sin(time * 3.2 + phase) * w * 0.08;
  const cy = y - w * 0.62 + bob;
  const glow = ctx.createRadialGradient(x, cy, w * 0.1, x, cy, w * 1.05);
  glow.addColorStop(0, 'rgba(255,220,120,0.55)');
  glow.addColorStop(1, 'rgba(255,180,60,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, cy, w * 1.05, 0, Math.PI * 2);
  ctx.fill();
  // Shadow on the road.
  ctx.fillStyle = 'rgba(10,10,24,0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y, w * 0.42, w * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  const squash = 0.72 + 0.28 * Math.abs(Math.cos(time * 2.4 + phase));
  const bw = w * squash;
  const grad = ctx.createLinearGradient(x - bw / 2, cy - w / 2, x + bw / 2, cy + w / 2);
  grad.addColorStop(0, '#ffeaa7');
  grad.addColorStop(0.5, '#fdcb6e');
  grad.addColorStop(1, '#e17055');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#fff7dd';
  ctx.lineWidth = Math.max(1.5, w * 0.045);
  const r = w * 0.14;
  ctx.beginPath();
  ctx.roundRect(x - bw / 2, cy - w / 2, bw, w, r);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#d63031';
  ctx.font = `900 ${Math.round(w * 0.72)}px Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', x, cy + w * 0.03);
  // Sparkles.
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = 0; i < 3; i++) {
    const a = time * 2.6 + phase + (i * Math.PI * 2) / 3;
    const sx = x + Math.cos(a) * w * 0.72;
    const sy = cy + Math.sin(a) * w * 0.55;
    const ss = w * 0.07 * (0.7 + 0.5 * Math.sin(time * 7 + i * 2));
    ctx.beginPath();
    ctx.moveTo(sx, sy - ss * 1.8);
    ctx.lineTo(sx + ss * 0.5, sy - ss * 0.5);
    ctx.lineTo(sx + ss * 1.8, sy);
    ctx.lineTo(sx + ss * 0.5, sy + ss * 0.5);
    ctx.lineTo(sx, sy + ss * 1.8);
    ctx.lineTo(sx - ss * 0.5, sy + ss * 0.5);
    ctx.lineTo(sx - ss * 1.8, sy);
    ctx.lineTo(sx - ss * 0.5, sy - ss * 0.5);
    ctx.closePath();
    ctx.fill();
  }
}

// Frost slick puddle on the road surface.
export function drawSlick(ctx, x, y, w, time) {
  const grad = ctx.createRadialGradient(x, y, w * 0.08, x, y, w * 0.55);
  grad.addColorStop(0, 'rgba(220,248,255,0.95)');
  grad.addColorStop(0.65, 'rgba(140,220,255,0.85)');
  grad.addColorStop(1, 'rgba(90,180,240,0.25)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(x, y, w * 0.55, w * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = Math.max(1, w * 0.025);
  ctx.beginPath();
  ctx.ellipse(x, y, w * 0.42, w * 0.115, 0, Math.PI * 0.15, Math.PI * 0.8);
  ctx.stroke();
  drawFrostIcon(ctx, x, y - w * 0.03, w * 0.13 * (1 + 0.08 * Math.sin(time * 5)));
}

export function itemName(itemId) {
  return ITEMS[itemId] ? ITEMS[itemId].name : '';
}
