// Scene composition: sky, road, roadside props, item crates, slicks,
// rival karts, the start/finish arch, particles, the big player kart,
// speed lines — then the title, countdown, pause and results overlays.

import {
  VIEW_W, VIEW_H, DRAW_DISTANCE, ROAD_WIDTH, KART_WORLD_WIDTH,
  RACERS, ITEMS, ITEM_IDS, clamp, formatRaceTime, ordinal, seededRandom,
} from './config.js';
import { drawSky, renderRoad, screenPointFor, drawProp, PROP_WIDTHS } from './road.js';
import { drawKart } from './karts.js';
import { drawItemBox, drawSlick, drawItemIcon, hopHeight } from './items.js';
import { bigText, plate } from './hud.js';
import { TRACKS } from './tracks.js';

export function drawScene(ctx, state) {
  drawSky(ctx, state);
  renderRoad(ctx, state);
  const built = state.built;
  const track = built.track;

  // Far-to-near sprite pass: props per segment, then track objects and
  // rivals sorted into the same depth order by segment distance.
  const drawables = [];
  for (let n = DRAW_DISTANCE - 1; n >= 0; n--) {
    const seg = built.segments[(state.baseIndex + n) % built.segmentCount];
    if (!seg.visible || !seg.screen) continue;
    for (const sprite of seg.sprites) {
      const scale = seg.screen.scale1;
      const destW = (PROP_WIDTHS[sprite.type] || 800) * scale * (VIEW_W / 2);
      if (destW < 3) continue;
      const destX = seg.screen.x1 + scale * sprite.offset * ROAD_WIDTH * (VIEW_W / 2);
      if (destX < -destW * 1.6 || destX > VIEW_W + destW * 1.6) continue;
      drawables.push({
        rel: n, kind: 'prop', type: sprite.type,
        x: destX, y: seg.screen.y1, w: destW,
        dir: sprite.dir || (sprite.offset < 0 ? 1 : -1),
      });
    }
  }
  for (const box of built.boxes) {
    if (!box.active) continue;
    const p = screenPointFor(state, box.z, box.x);
    if (!p) continue;
    const w = 430 * p.scale * (VIEW_W / 2);
    if (w < 4) continue;
    drawables.push({ rel: p.rel, kind: 'box', x: p.x, y: p.y, w, phase: box.phase });
  }
  for (const slick of state.slicks) {
    const p = screenPointFor(state, slick.z, slick.x);
    if (!p) continue;
    const w = 620 * p.scale * (VIEW_W / 2);
    if (w < 4) continue;
    drawables.push({ rel: p.rel, kind: 'slick', x: p.x, y: p.y, w });
  }
  for (const rival of state.rivals) {
    // Lap-relative distance: a rival a lap down can still be just ahead
    // on screen, and one just behind must not wrap into view.
    const len = built.trackLength;
    const dz = ((rival.totalZ - state.player.totalZ) % len + len) % len;
    if (dz > DRAW_DISTANCE * 200) continue;
    const p = screenPointFor(state, rival.totalZ, rival.x);
    if (!p) continue;
    const w = KART_WORLD_WIDTH * p.scale * (VIEW_W / 2);
    if (w < 6) continue;
    drawables.push({ rel: p.rel, kind: 'rival', x: p.x, y: p.y, w, rival });
  }
  // Start/finish arch sits on segment zero.
  const archRel = (0 - state.baseIndex + built.segmentCount) % built.segmentCount;
  const archSeg = built.segments[0];
  if (archRel < DRAW_DISTANCE && archSeg.visible && archSeg.screen) {
    drawables.push({
      rel: archRel, kind: 'arch',
      x: archSeg.screen.x1, y: archSeg.screen.y1, w: archSeg.screen.w1,
    });
  }

  drawables.sort((a, b) => b.rel - a.rel);
  for (const d of drawables) {
    if (d.kind === 'prop') {
      drawProp(ctx, d.type, d.x, d.y, d.w, track, state.time, d.dir);
    } else if (d.kind === 'box') {
      drawItemBox(ctx, d.x, d.y, d.w, state.time, d.phase);
    } else if (d.kind === 'slick') {
      drawSlick(ctx, d.x, d.y, d.w, state.time);
    } else if (d.kind === 'arch') {
      drawArch(ctx, state, d.x, d.y, d.w);
    } else if (d.kind === 'rival') {
      const r = d.rival;
      drawKart(ctx, d.x, d.y, d.w, RACERS[r.racerIndex], {
        steer: r.steerVis, drift: r.drifting ? r.driftDir : 0,
        boosting: r.boostT > 0, shield: r.shieldT > 0,
        spinAngle: r.spinT > 0 ? (1.1 - r.spinT) * 9 : 0,
        hop: hopHeight(r), time: state.time, nameTag: d.w > 70,
      });
    }
  }

  drawParticles(ctx, state);
  if (state.mode !== 'title') drawPlayerKart(ctx, state);
  if (state.player.boostT > 0 || state.player.speed > 8800) drawSpeedLines(ctx, state);

  // Soft vignette to focus the chase view.
  const vig = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(5,5,20,0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawArch(ctx, state, x, y, roadHalfW) {
  const span = roadHalfW * 1.34;
  const height = roadHalfW * 1.02;
  if (span < 24) return;
  for (const side of [-1, 1]) {
    const px = x + side * span;
    const grad = ctx.createLinearGradient(px - roadHalfW * 0.09, 0, px + roadHalfW * 0.09, 0);
    grad.addColorStop(0, '#2f3542');
    grad.addColorStop(0.5, state.built.track.accent);
    grad.addColorStop(1, '#2f3542');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(px - roadHalfW * 0.085, y - height, roadHalfW * 0.17, height, roadHalfW * 0.04);
    ctx.fill();
    ctx.fillStyle = '#ffd32a';
    ctx.beginPath();
    ctx.arc(px, y - height - roadHalfW * 0.05, roadHalfW * 0.075, 0, Math.PI * 2);
    ctx.fill();
  }
  // Checkered banner.
  const bannerH = roadHalfW * 0.3;
  const bannerY = y - height - bannerH * 0.55;
  const cols = 14;
  const cellW = (span * 2) / cols;
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < 2; r++) {
      ctx.fillStyle = (c + r) % 2 === 0 ? '#14161c' : '#f8f9fb';
      ctx.fillRect(x - span + c * cellW, bannerY + r * bannerH * 0.5, cellW + 1, bannerH * 0.5 + 1);
    }
  }
  ctx.strokeStyle = state.built.track.accent;
  ctx.lineWidth = Math.max(2, roadHalfW * 0.03);
  ctx.strokeRect(x - span, bannerY, span * 2, bannerH);
  if (roadHalfW > 90 && roadHalfW < 240) {
    bigText(ctx, state.built.track.name, x, bannerY + bannerH / 2, Math.round(roadHalfW * 0.17), '#ffd32a', 'center');
  }
  // Bunting flags under the banner.
  const flagColors = ['#ff6b9d', '#feca57', '#48dbfb', '#7bed9f'];
  for (let i = 0; i < 12; i++) {
    const fx = x - span + (i + 0.5) * (span * 2 / 12);
    const fy = bannerY + bannerH + Math.sin((i / 11) * Math.PI) * roadHalfW * 0.05;
    ctx.fillStyle = flagColors[i % flagColors.length];
    ctx.beginPath();
    ctx.moveTo(fx - roadHalfW * 0.055, fy);
    ctx.lineTo(fx + roadHalfW * 0.055, fy);
    ctx.lineTo(fx, fy + roadHalfW * 0.13);
    ctx.closePath();
    ctx.fill();
  }
}

export function playerKartScreen(state) {
  const boostZoom = state.player.boostT > 0 ? 1.06 : 1;
  return {
    x: VIEW_W / 2 + state.player.steerVis * 26 + (state.player.drifting ? state.player.driftDir * 34 : 0),
    y: VIEW_H - 44 + Math.sin(state.time * 22) * (state.player.speed > 500 ? 2.2 : 0.6),
    w: 392 * boostZoom,
  };
}

function drawPlayerKart(ctx, state) {
  const p = state.player;
  const spot = playerKartScreen(state);
  // Magnet star-dust trail.
  if (p.magnetT > 0) {
    const rand = seededRandom(Math.floor(state.time * 12));
    ctx.fillStyle = 'rgba(254,202,87,0.9)';
    for (let i = 0; i < 16; i++) {
      const a = rand() * Math.PI * 2;
      const r = 120 + rand() * 130;
      const sx = spot.x + Math.cos(a) * r;
      const sy = spot.y - 130 + Math.sin(a) * r * 0.55;
      ctx.beginPath();
      ctx.arc(sx, sy, 2.5 + rand() * 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  drawKart(ctx, spot.x, spot.y, spot.w, RACERS[0], {
    steer: p.steerVis,
    drift: p.drifting ? p.driftDir : 0,
    boosting: p.boostT > 0,
    shield: p.shieldT > 0,
    spinAngle: p.spinT > 0 ? (1.1 - p.spinT) * 9 : 0,
    hop: hopHeight(p),
    time: state.time,
  });
}

function drawParticles(ctx, state) {
  for (const pt of state.particles) {
    const alpha = clamp(pt.life / pt.maxLife, 0, 1);
    ctx.globalAlpha = alpha * (pt.smoke ? 0.4 : 0.95);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size * (pt.smoke ? 2 - alpha : 1), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSpeedLines(ctx, state) {
  const rand = seededRandom(Math.floor(state.time * 18) + 5);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineCap = 'round';
  for (let i = 0; i < 40; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const y = rand() * VIEW_H;
    const len = 110 + rand() * 190;
    const x = side < 0 ? rand() * 260 : VIEW_W - rand() * 260;
    ctx.lineWidth = 3 + rand() * 4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + side * len, y + (y - VIEW_H / 2) * 0.12);
    ctx.stroke();
  }
}

// --- overlays --------------------------------------------------------------

export function drawCoverTitle(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, 300);
  grad.addColorStop(0, 'rgba(10,6,36,0.78)');
  grad.addColorStop(1, 'rgba(10,6,36,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, 300);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 78px Arial, sans-serif';
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#1b0f3d';
  ctx.strokeText('NEON BEND GRAND PRIX', VIEW_W / 2, 182);
  const titleGrad = ctx.createLinearGradient(0, 140, 0, 228);
  titleGrad.addColorStop(0, '#fff6d8');
  titleGrad.addColorStop(0.55, '#ffd32a');
  titleGrad.addColorStop(1, '#ff6b9d');
  ctx.fillStyle = titleGrad;
  ctx.fillText('NEON BEND GRAND PRIX', VIEW_W / 2, 182);
  bigText(ctx, '霓 虹 弯 道 大 奖 赛', VIEW_W / 2, 238, 30, '#a4e8ff', 'center');
}

export function drawItemShowcase(ctx, state) {
  const w = 760;
  const x = VIEW_W / 2 - w / 2;
  const y = 104;
  plate(ctx, x, y, w, 118, 20);
  bigText(ctx, 'ITEM ROULETTE', VIEW_W / 2, y + 24, 24, '#ffd32a', 'center');
  ITEM_IDS.forEach((id, i) => {
    const cx = x + 86 + i * 148;
    const chosen = state.player.item === id;
    if (chosen) {
      ctx.fillStyle = 'rgba(255,211,42,0.28)';
      ctx.strokeStyle = '#ffd32a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(cx - 62, y + 38, 124, 72, 14);
      ctx.fill();
      ctx.stroke();
    }
    drawItemIcon(ctx, id, cx, y + 66, 27);
    bigText(ctx, ITEMS[id].cn, cx, y + 100, 19, chosen ? '#ffd32a' : '#ffffff', 'center');
  });
}

export function drawTitle(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, 'rgba(8,6,32,0.55)');
  grad.addColorStop(0.55, 'rgba(8,6,32,0.18)');
  grad.addColorStop(1, 'rgba(8,6,32,0.62)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 96px Arial, sans-serif';
  ctx.lineWidth = 15;
  ctx.strokeStyle = '#1b0f3d';
  ctx.strokeText('NEON BEND', VIEW_W / 2, 104);
  ctx.strokeText('GRAND PRIX', VIEW_W / 2, 198);
  const titleGrad = ctx.createLinearGradient(0, 55, 0, 245);
  titleGrad.addColorStop(0, '#fff6d8');
  titleGrad.addColorStop(0.55, '#ffd32a');
  titleGrad.addColorStop(1, '#ff6b9d');
  ctx.fillStyle = titleGrad;
  ctx.fillText('NEON BEND', VIEW_W / 2, 104);
  ctx.fillText('GRAND PRIX', VIEW_W / 2, 198);
  bigText(ctx, '霓 虹 弯 道 大 奖 赛 · 8 辆卡丁车 · 3 圈决胜', VIEW_W / 2, 262, 29, '#a4e8ff', 'center');

  // Track cards.
  const cardW = 356;
  const cardH = 148;
  const startX = VIEW_W / 2 - (cardW * 3 + 36) / 2;
  const cardY = 316;
  TRACKS.forEach((track, i) => {
    const x = startX + i * (cardW + 18);
    const selected = state.trackIndex === i;
    ctx.fillStyle = selected ? 'rgba(20,16,54,0.92)' : 'rgba(10,12,28,0.72)';
    ctx.strokeStyle = selected ? '#ffd32a' : 'rgba(255,255,255,0.4)';
    ctx.lineWidth = selected ? 4.5 : 2;
    ctx.beginPath();
    ctx.roundRect(x, cardY, cardW, cardH, 20);
    ctx.fill();
    ctx.stroke();
    // Mini sky swatch.
    const swatch = ctx.createLinearGradient(x, cardY + 14, x, cardY + 66);
    swatch.addColorStop(0, track.sky[1]);
    swatch.addColorStop(1, track.sky[3]);
    ctx.fillStyle = swatch;
    ctx.beginPath();
    ctx.roundRect(x + 16, cardY + 14, cardW - 32, 50, 12);
    ctx.fill();
    ctx.fillStyle = track.sun;
    ctx.beginPath();
    ctx.arc(x + cardW - 62, cardY + 39, 15, 0, Math.PI * 2);
    ctx.fill();
    bigText(ctx, `${i + 1}`, x + 40, cardY + 40, 36, '#ffffff', 'center');
    bigText(ctx, track.cn, x + cardW / 2, cardY + 92, 32, selected ? '#ffd32a' : '#ffffff', 'center');
    bigText(ctx, track.name, x + cardW / 2, cardY + 122, 19, '#a4e8ff', 'center');
    if (selected) bigText(ctx, '▼ SELECTED', x + cardW / 2, cardY - 22, 21, '#ffd32a', 'center');
  });

  const blink = Math.sin(state.time * 4) > -0.25;
  if (blink) bigText(ctx, 'PRESS ENTER TO RACE', VIEW_W / 2, 540, 42, '#ffffff', 'center');
  bigText(ctx, 'W/↑ 油门 · A D 转向 · SHIFT 漂移蓄力 · E 道具 · 鼠标移动转向,按住加速,点击放道具',
    VIEW_W / 2, 596, 24, '#dfe4ea', 'center');
  bigText(ctx, '1 / 2 / 3 选择赛道 · P 暂停 · R 重开 · M 静音', VIEW_W / 2, 634, 22, '#a4e8ff', 'center');
}

export function drawCountdown(ctx, state) {
  const t = state.countdownT;
  const label = t > 0.55 ? String(Math.ceil(t - 0.55)) : 'GO!';
  const frac = t > 0.55 ? (t - 0.55) % 1 : 1 - t / 0.55;
  const scale = 1.35 - frac * 0.35;
  ctx.save();
  ctx.translate(VIEW_W / 2, VIEW_H * 0.36);
  ctx.scale(scale, scale);
  bigText(ctx, label, 0, 0, label === 'GO!' ? 150 : 170, label === 'GO!' ? '#2ed573' : '#ffd32a', 'center');
  ctx.restore();
    bigText(ctx, 'W / 按住鼠标 = 油门 · SHIFT+转向 = 漂移', VIEW_W / 2, VIEW_H - 190, 25, '#ffffff', 'center');
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(6,8,24,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  bigText(ctx, 'PAUSED', VIEW_W / 2, VIEW_H / 2 - 40, 84, '#ffffff', 'center');
  bigText(ctx, 'P 继续 · R 重开本局 · M 静音', VIEW_W / 2, VIEW_H / 2 + 36, 28, '#a4e8ff', 'center');
}

export function drawFinish(ctx, state) {
  // Confetti rain.
  for (const c of state.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    ctx.restore();
  }
  const place = state.finalPosition || state.position;
  bigText(ctx, 'FINISH!', VIEW_W / 2, 134, 92, '#ffd32a', 'center');
  bigText(ctx, `${ordinal(place)} PLACE`, VIEW_W / 2, 204, 56,
    place === 1 ? '#2ed573' : '#ffffff', 'center');

  // Results table.
  const w = 520;
  const x = VIEW_W / 2 - w / 2;
  const y = 242;
  plate(ctx, x, y, w, 318, 22);
  bigText(ctx, 'RESULTS 成绩', VIEW_W / 2, y + 34, 30, '#ffd32a', 'center');
  (state.results || []).forEach((row, i) => {
    const ry = y + 72 + i * 30;
    if (row.isPlayer) {
      ctx.fillStyle = 'rgba(255,211,42,0.24)';
      ctx.beginPath();
      ctx.roundRect(x + 14, ry - 15, w - 28, 30, 10);
      ctx.fill();
    }
    bigText(ctx, `${i + 1}.`, x + 44, ry, 25, '#ffffff', 'center');
    ctx.fillStyle = RACERS[row.racerIndex].body;
    ctx.beginPath();
    ctx.arc(x + 86, ry, 10, 0, Math.PI * 2);
    ctx.fill();
    bigText(ctx, row.isPlayer ? 'YOU 你' : `${RACERS[row.racerIndex].name} ${RACERS[row.racerIndex].cn}`,
      x + 108, ry, 25, row.isPlayer ? '#ffd32a' : '#ffffff');
    bigText(ctx, formatRaceTime(row.time), x + w - 36, ry, 25, '#a4e8ff', 'right');
  });
  bigText(ctx, 'ENTER 下一条赛道 · R 再来一局 · 1/2/3 选赛道', VIEW_W / 2, y + 348, 26, '#ffffff', 'center');
}
