// Heads-up display: lap and position plates, race clock, speedometer,
// item slot with roulette, drift/boost gauge, minimap with racer dots,
// next-turn arrow and centre-screen messages. Everything is sized to
// stay readable when the frame is shrunk to thumbnail width.

import {
  VIEW_W, VIEW_H, TOTAL_LAPS, MAX_SPEED, RACERS, ITEMS, ITEM_IDS,
  clamp, formatRaceTime, ordinal,
} from './config.js';
import { drawItemIcon } from './items.js';
import { lapFraction, outlinePoint } from './tracks.js';

function plate(ctx, x, y, w, h, radius = 16) {
  ctx.fillStyle = 'rgba(10,12,28,0.62)';
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.stroke();
}

function bigText(ctx, text, x, y, size, color = '#ffffff', align = 'left') {
  ctx.font = `900 ${size}px Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 9);
  ctx.strokeStyle = 'rgba(8,10,24,0.85)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function drawHud(ctx, state) {
  const player = state.player;
  // Lap and position, top-left.
  plate(ctx, 22, 20, 300, 96);
  bigText(ctx, `LAP ${player.lap}/${TOTAL_LAPS}`, 42, 52, 44, '#ffffff');
  bigText(ctx, `POS ${state.position}/8`, 42, 96, 36, '#ffd32a');

  // Track name and race clock, top-centre.
  plate(ctx, VIEW_W / 2 - 190, 20, 380, 62);
  bigText(ctx, state.built.track.name, VIEW_W / 2, 42, 25, '#ffffff', 'center');
  bigText(ctx, formatRaceTime(state.raceTime), VIEW_W / 2, 68, 24, '#a4e8ff', 'center');

  drawMinimap(ctx, state);
  drawItemSlot(ctx, state);
  drawSpeedometer(ctx, state);
  drawDriftGauge(ctx, state);
  drawTurnArrow(ctx, state);

  if (state.messageT > 0 && state.message) {
    const scale = 1 + Math.max(0, state.messageT - 1.6) * 0.5;
    bigText(ctx, state.message, VIEW_W / 2, VIEW_H * 0.3, Math.round(64 * scale), '#ffd32a', 'center');
  }
  if (state.muted) bigText(ctx, 'MUTED (M)', VIEW_W - 30, VIEW_H - 24, 20, '#dfe4ea', 'right');
}

function drawMinimap(ctx, state) {
  const w = 196;
  const h = 142;
  const x = VIEW_W - w - 22;
  const y = 20;
  plate(ctx, x, y, w, h);
  const track = state.built.track;
  const px = (t) => x + 18 + outlinePoint(track, t)[0] * (w - 36);
  const py = (t) => y + 16 + outlinePoint(track, t)[1] * (h - 32);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) {
    const t = i / 60;
    if (i === 0) ctx.moveTo(px(t), py(t)); else ctx.lineTo(px(t), py(t));
  }
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = track.accent;
  ctx.lineWidth = 3;
  ctx.stroke();
  // Start tick.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(px(0) - 3, py(0) - 8, 6, 16);
  // Rival dots, then the player ringed on top.
  for (const rival of state.rivals) {
    const t = lapFraction(state.built, rival.totalZ);
    ctx.fillStyle = RACERS[rival.racerIndex].body;
    ctx.beginPath();
    ctx.arc(px(t), py(t), 5.5, 0, Math.PI * 2);
    ctx.fill();
  }
  const pt = lapFraction(state.built, state.player.totalZ);
  ctx.fillStyle = '#ff4757';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(px(pt), py(pt), 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawItemSlot(ctx, state) {
  const x = 22;
  const y = VIEW_H - 150;
  const size = 128;
  plate(ctx, x, y, size + 118, size, 20);
  // Slot frame.
  const grad = ctx.createLinearGradient(x, y, x, y + size);
  grad.addColorStop(0, 'rgba(255,255,255,0.22)');
  grad.addColorStop(1, 'rgba(255,255,255,0.05)');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#ffd32a';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(x + 10, y + 10, size - 20, size - 20, 16);
  ctx.fill();
  ctx.stroke();

  if (state.rouletteT > 0) {
    const idx = Math.floor(state.time * 14) % ITEM_IDS.length;
    drawItemIcon(ctx, ITEM_IDS[idx], x + size / 2, y + size / 2, 40);
    bigText(ctx, 'ITEM?', x + size + 8, y + 46, 30, '#ffd32a');
    bigText(ctx, '抽奖中…', x + size + 8, y + 86, 24, '#ffffff');
  } else if (state.player.item) {
    const item = ITEMS[state.player.item];
    const bob = Math.sin(state.time * 4) * 4;
    drawItemIcon(ctx, item.id, x + size / 2, y + size / 2 + bob, 42);
    bigText(ctx, item.name, x + size + 8, y + 42, item.name.length > 11 ? 23 : 28, item.color);
    bigText(ctx, item.cn, x + size + 8, y + 78, 26, '#ffffff');
    bigText(ctx, 'E / CLICK', x + size + 8, y + 108, 19, '#a4e8ff');
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.font = '900 54px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', x + size / 2, y + size / 2 + 2);
    bigText(ctx, 'NO ITEM', x + size + 8, y + 46, 27, '#dfe4ea');
    bigText(ctx, '撞道具箱!', x + size + 8, y + 86, 24, '#ffffff');
  }
  // Active effect timers as little pills under the slot.
  const effects = [];
  if (state.player.shieldT > 0) effects.push(['SHIELD', state.player.shieldT / 8, '#48dbfb']);
  if (state.player.magnetT > 0) effects.push(['MAGNET', state.player.magnetT / 5, '#feca57']);
  if (state.player.boostT > 0) effects.push(['TURBO', clamp(state.player.boostT / 2.3, 0, 1), '#ff6b6b']);
  effects.forEach(([label, frac, color], i) => {
    const ey = y - 34 - i * 30;
    plate(ctx, x, ey, 170, 26, 13);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x + 4, ey + 4, 162 * clamp(frac, 0, 1), 18, 9);
    ctx.fill();
    bigText(ctx, label, x + 85, ey + 14, 16, '#14161c', 'center');
  });
}

function drawSpeedometer(ctx, state) {
  const kmh = Math.round(Math.abs(state.player.speed) / MAX_SPEED * 172);
  const x = VIEW_W - 262;
  const y = VIEW_H - 150;
  plate(ctx, x, y, 240, 128, 20);
  bigText(ctx, String(kmh), x + 128, y + 56, 76, state.player.boostT > 0 ? '#ff9f43' : '#ffffff', 'right');
  bigText(ctx, 'km/h', x + 218, y + 78, 26, '#a4e8ff', 'right');
  // Speed bar.
  const frac = clamp(Math.abs(state.player.speed) / (MAX_SPEED * 1.35), 0, 1);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.roundRect(x + 18, y + 100, 204, 13, 7);
  ctx.fill();
  const grad = ctx.createLinearGradient(x + 18, 0, x + 222, 0);
  grad.addColorStop(0, '#2ed573');
  grad.addColorStop(0.6, '#ffd32a');
  grad.addColorStop(1, '#ff4757');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(x + 18, y + 100, 204 * frac, 13, 7);
  ctx.fill();
}

function drawDriftGauge(ctx, state) {
  const player = state.player;
  if (!player.drifting && player.driftCharge <= 0 && player.boostT <= 0) return;
  if (state.rouletteT > 0 || state.shot === 'items') return;
  const w = 340;
  const x = VIEW_W / 2 - w / 2;
  const y = 94;
  plate(ctx, x, y, w, 42, 21);
  const charge = clamp(player.driftCharge / 1.15, 0, 1);
  const color = charge >= 1 ? '#ff9ff3' : charge >= 0.5 ? '#54a0ff' : '#7bed9f';
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.roundRect(x + 10, y + 10, w - 20, 22, 11);
  ctx.fill();
  ctx.fillStyle = player.boostT > 0 ? '#ff9f43' : color;
  ctx.beginPath();
  ctx.roundRect(x + 10, y + 10, (w - 20) * (player.boostT > 0 ? 1 : charge), 22, 11);
  ctx.fill();
  const label = player.boostT > 0 ? 'TURBO!' : charge >= 1 ? 'MINI-TURBO READY!' : 'DRIFT…';
  bigText(ctx, label, VIEW_W / 2, y + 22, 21, '#14161c', 'center');
}

function drawTurnArrow(ctx, state) {
  const ahead = state.curveAhead || 0;
  if (Math.abs(ahead) < 2.6 || state.mode !== 'race' || state.shot === 'cover') return;
  const dir = ahead > 0 ? 1 : -1;
  const x = VIEW_W / 2 + dir * 300;
  const y = 150;
  const pulse = 1 + 0.08 * Math.sin(state.time * 8);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir * pulse, pulse);
  ctx.fillStyle = 'rgba(255,211,42,0.92)';
  ctx.strokeStyle = 'rgba(8,10,24,0.85)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-34, -20);
  ctx.lineTo(8, -20);
  ctx.lineTo(8, -42);
  ctx.lineTo(48, 0);
  ctx.lineTo(8, 42);
  ctx.lineTo(8, 20);
  ctx.lineTo(-34, 20);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  bigText(ctx, Math.abs(ahead) > 4.4 ? 'HAIRPIN!' : 'BEND', x, y + 62, 22, '#ffd32a', 'center');
}

export { bigText, plate, ordinal };
