// Kart drawing: one detailed rear-view kart painter used for the big
// player kart in the foreground and for every rival at perspective scale.
// Body, spoiler, driver, helmet, wheels, exhaust flames, drift sparks,
// shield bubble and name plate are all vector shapes drawn in code.

import { clamp } from './config.js';

function roundedRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255);
  const g = clamp(((n >> 8) & 0xff) + amt, 0, 255);
  const b = clamp((n & 0xff) + amt, 0, 255);
  return `rgb(${r},${g},${b})`;
}

// Exhaust flame cone, flickering with the race clock.
function drawFlame(ctx, x, y, size, time, seed) {
  const flick = 0.82 + 0.3 * Math.sin(time * 42 + seed * 7);
  const len = size * 1.9 * flick;
  const grad = ctx.createLinearGradient(x, y, x, y + len);
  grad.addColorStop(0, 'rgba(255,255,230,0.95)');
  grad.addColorStop(0.25, 'rgba(255,209,42,0.95)');
  grad.addColorStop(0.6, 'rgba(255,107,53,0.85)');
  grad.addColorStop(1, 'rgba(255,56,56,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x - size * 0.42, y);
  ctx.quadraticCurveTo(x - size * 0.2, y + len * 0.6, x, y + len);
  ctx.quadraticCurveTo(x + size * 0.2, y + len * 0.6, x + size * 0.42, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(84,224,255,0.8)';
  ctx.beginPath();
  ctx.ellipse(x, y + size * 0.28, size * 0.2, size * 0.42 * flick, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawWheel(ctx, x, y, w, h, accent) {
  ctx.fillStyle = '#16181d';
  roundedRect(ctx, x - w / 2, y - h / 2, w, h, w * 0.32);
  ctx.fill();
  ctx.fillStyle = '#262a33';
  roundedRect(ctx, x - w * 0.36, y - h * 0.42, w * 0.72, h * 0.84, w * 0.24);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = Math.max(1, w * 0.07);
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(x - w * 0.3, y + i * h * 0.26);
    ctx.lineTo(x + w * 0.3, y + i * h * 0.26);
    ctx.stroke();
  }
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(x, y, w * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f1f2f6';
  ctx.beginPath();
  ctx.arc(x, y, w * 0.07, 0, Math.PI * 2);
  ctx.fill();
}

// Draw a kart centred at (x, y) where y is the ground contact line and w
// is the full kart width in pixels. opts carries racer colours plus the
// live pose: steer lean, drift angle, boost flames, shield, spin, hop.
export function drawKart(ctx, x, y, w, racer, opts = {}) {
  const {
    steer = 0, drift = 0, boosting = false, shield = false,
    spinAngle = 0, hop = 0, time = 0, nameTag = false, alpha = 1,
  } = opts;
  const h = w * 0.72;
  const lift = hop * w * 0.34;
  ctx.save();
  ctx.globalAlpha = alpha;

  // Ground shadow (stays on the road while the kart hops).
  ctx.fillStyle = 'rgba(10,10,24,0.42)';
  ctx.beginPath();
  ctx.ellipse(x, y + w * 0.015, w * (0.52 - hop * 0.12), w * 0.085, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(x, y - lift);
  if (spinAngle) ctx.rotate(spinAngle);
  ctx.rotate(steer * 0.04 + drift * 0.1);
  ctx.translate(-x, -(y - lift));
  const baseY = y - lift;

  // Rear wheels — big and chunky, they sell the chase view.
  drawWheel(ctx, x - w * 0.42, baseY - h * 0.17, w * 0.21, h * 0.36, racer.accent);
  drawWheel(ctx, x + w * 0.42, baseY - h * 0.17, w * 0.21, h * 0.36, racer.accent);
  // Front wheels peeking out ahead of the side pods.
  drawWheel(ctx, x - w * 0.36, baseY - h * 0.3, w * 0.13, h * 0.22, racer.accent);
  drawWheel(ctx, x + w * 0.36, baseY - h * 0.3, w * 0.13, h * 0.22, racer.accent);

  // Chassis floor and side pods.
  ctx.fillStyle = shade(racer.body, -46);
  roundedRect(ctx, x - w * 0.4, baseY - h * 0.24, w * 0.8, h * 0.17, w * 0.05);
  ctx.fill();
  for (const side of [-1, 1]) {
    const podGrad = ctx.createLinearGradient(x + side * w * 0.44, 0, x + side * w * 0.18, 0);
    podGrad.addColorStop(0, racer.dark);
    podGrad.addColorStop(1, racer.body);
    ctx.fillStyle = podGrad;
    roundedRect(ctx, x + side * w * 0.31 - w * 0.13, baseY - h * 0.42, w * 0.26, h * 0.24, w * 0.07);
    ctx.fill();
    ctx.fillStyle = racer.accent;
    roundedRect(ctx, x + side * w * 0.31 - w * 0.13, baseY - h * 0.42, w * 0.26, h * 0.055, w * 0.03);
    ctx.fill();
  }

  // Seat back and engine cover.
  const bodyGrad = ctx.createLinearGradient(x, baseY - h * 0.62, x, baseY - h * 0.12);
  bodyGrad.addColorStop(0, shade(racer.body, 34));
  bodyGrad.addColorStop(0.55, racer.body);
  bodyGrad.addColorStop(1, racer.dark);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.24, baseY - h * 0.1);
  ctx.lineTo(x - w * 0.2, baseY - h * 0.55);
  ctx.quadraticCurveTo(x, baseY - h * 0.66, x + w * 0.2, baseY - h * 0.55);
  ctx.lineTo(x + w * 0.24, baseY - h * 0.1);
  ctx.closePath();
  ctx.fill();
  // Racing stripe down the engine cover.
  ctx.fillStyle = racer.accent;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.055, baseY - h * 0.12);
  ctx.lineTo(x - w * 0.04, baseY - h * 0.6);
  ctx.lineTo(x + w * 0.04, baseY - h * 0.6);
  ctx.lineTo(x + w * 0.055, baseY - h * 0.12);
  ctx.closePath();
  ctx.fill();

  // Exhaust pipes.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#57606f';
    roundedRect(ctx, x + side * w * 0.17 - w * 0.045, baseY - h * 0.2, w * 0.09, h * 0.13, w * 0.03);
    ctx.fill();
    ctx.fillStyle = '#1e272e';
    ctx.beginPath();
    ctx.ellipse(x + side * w * 0.17, baseY - h * 0.075, w * 0.038, h * 0.028, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Boost flames licking out of the exhausts, over the chassis.
  if (boosting) {
    drawFlame(ctx, x - w * 0.19, baseY - h * 0.09, w * 0.17, time, 1);
    drawFlame(ctx, x + w * 0.19, baseY - h * 0.09, w * 0.17, time, 2);
  }

  // Number plate.
  if (w > 56) {
    ctx.fillStyle = '#f8f9fb';
    roundedRect(ctx, x - w * 0.085, baseY - h * 0.34, w * 0.17, h * 0.17, w * 0.03);
    ctx.fill();
    ctx.fillStyle = '#1e272e';
    ctx.font = `900 ${Math.round(w * 0.13)}px Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(racer.number), x, baseY - h * 0.25);
  }

  // Driver: suit torso, arms reaching to the wheel, helmet with stripe.
  const lean = steer * w * 0.035;
  ctx.fillStyle = shade(racer.body, -18);
  ctx.beginPath();
  ctx.moveTo(x - w * 0.15 + lean, baseY - h * 0.42);
  ctx.quadraticCurveTo(x - w * 0.16 + lean, baseY - h * 0.74, x + lean, baseY - h * 0.76);
  ctx.quadraticCurveTo(x + w * 0.16 + lean, baseY - h * 0.74, x + w * 0.15 + lean, baseY - h * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = racer.accent;
  roundedRect(ctx, x - w * 0.15 + lean, baseY - h * 0.52, w * 0.3, h * 0.045, w * 0.02);
  ctx.fill();
  // Arms.
  ctx.strokeStyle = shade(racer.body, -30);
  ctx.lineWidth = Math.max(2, w * 0.055);
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + side * w * 0.13 + lean, baseY - h * 0.68);
    ctx.quadraticCurveTo(
      x + side * w * 0.24 + lean, baseY - h * 0.62,
      x + side * w * 0.17 + lean, baseY - h * 0.52);
    ctx.stroke();
  }
  // Steering wheel.
  ctx.strokeStyle = '#1e272e';
  ctx.lineWidth = Math.max(2, w * 0.035);
  ctx.beginPath();
  ctx.ellipse(x + lean, baseY - h * 0.55, w * 0.16, h * 0.075, steer * 0.35, 0, Math.PI * 2);
  ctx.stroke();

  // Helmet.
  const helmetR = w * 0.145;
  const helmetY = baseY - h * 0.88;
  const helmetGrad = ctx.createRadialGradient(
    x + lean - helmetR * 0.4, helmetY - helmetR * 0.5, helmetR * 0.2,
    x + lean, helmetY, helmetR * 1.25);
  helmetGrad.addColorStop(0, shade(racer.helmet, 55));
  helmetGrad.addColorStop(1, racer.helmet);
  ctx.fillStyle = helmetGrad;
  ctx.beginPath();
  ctx.arc(x + lean, helmetY, helmetR, 0, Math.PI * 2);
  ctx.fill();
  // Helmet stripe and rear vent.
  ctx.save();
  ctx.beginPath();
  ctx.arc(x + lean, helmetY, helmetR, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = racer.accent;
  ctx.fillRect(x + lean - helmetR * 0.24, helmetY - helmetR, helmetR * 0.48, helmetR * 2);
  ctx.fillStyle = 'rgba(20,24,34,0.85)';
  roundedRect(ctx, x + lean - helmetR * 0.55, helmetY + helmetR * 0.28, helmetR * 1.1, helmetR * 0.34, helmetR * 0.16);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = Math.max(1, w * 0.012);
  ctx.beginPath();
  ctx.arc(x + lean, helmetY, helmetR * 0.98, Math.PI * 1.05, Math.PI * 1.55);
  ctx.stroke();

  // Rear spoiler on twin struts — the silhouette that reads at distance.
  ctx.fillStyle = '#2f3542';
  for (const side of [-1, 1]) {
    ctx.fillRect(x + side * w * 0.2 - w * 0.018, baseY - h * 0.52, w * 0.036, h * 0.2);
  }
  const wingGrad = ctx.createLinearGradient(x - w * 0.46, 0, x + w * 0.46, 0);
  wingGrad.addColorStop(0, racer.dark);
  wingGrad.addColorStop(0.5, shade(racer.body, 22));
  wingGrad.addColorStop(1, racer.dark);
  ctx.fillStyle = wingGrad;
  roundedRect(ctx, x - w * 0.47, baseY - h * 0.6, w * 0.94, h * 0.085, w * 0.04);
  ctx.fill();
  ctx.fillStyle = racer.accent;
  roundedRect(ctx, x - w * 0.47, baseY - h * 0.6, w * 0.94, h * 0.03, w * 0.015);
  ctx.fill();
  for (const side of [-1, 1]) {
    ctx.fillStyle = racer.dark;
    roundedRect(ctx, x + side * w * 0.47 - w * 0.02, baseY - h * 0.68, w * 0.04, h * 0.16, w * 0.015);
    ctx.fill();
  }

  // Bubble shield.
  if (shield) {
    const pulse = 0.16 + 0.05 * Math.sin(time * 6);
    ctx.fillStyle = `rgba(72,219,251,${pulse})`;
    ctx.strokeStyle = 'rgba(164,232,255,0.9)';
    ctx.lineWidth = Math.max(2, w * 0.016);
    ctx.beginPath();
    ctx.ellipse(x, baseY - h * 0.48, w * 0.58, h * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(x, baseY - h * 0.48, w * 0.52, h * 0.55, 0, Math.PI * 1.15, Math.PI * 1.6);
    ctx.stroke();
  }

  ctx.restore();

  // Rival name plate above the kart.
  if (nameTag && w > 44) {
    ctx.save();
    ctx.font = `800 ${Math.max(11, Math.round(w * 0.13))}px Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label = racer.name;
    const tw = ctx.measureText(label).width + 14;
    const ty = y - lift - w * 0.86;
    ctx.fillStyle = 'rgba(12,14,28,0.72)';
    roundedRect(ctx, x - tw / 2, ty - 11, tw, 22, 11);
    ctx.fill();
    ctx.fillStyle = racer.body;
    ctx.beginPath();
    ctx.arc(x - tw / 2 + 11, ty, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, x + 5, ty + 1);
    ctx.restore();
  }
}
