// Pseudo-3D road renderer: segmented projection with curves and hills,
// themed sky, ground strips, rumble strips, lane paint, boost pads and
// the neon boost lane, plus every roadside prop drawn as vector shapes.

import {
  VIEW_W, VIEW_H, SEGMENT_LENGTH, RUMBLE_LENGTH, ROAD_WIDTH,
  CAMERA_HEIGHT, CAMERA_DEPTH, PLAYER_Z, DRAW_DISTANCE, FOG_DENSITY,
  clamp, lerp, seededRandom,
} from './config.js';
import { segmentAt, lapFraction } from './tracks.js';

export const PROP_WIDTHS = {
  palm: 820, lamp: 420, sign: 620, umbrella: 720, stand: 1950,
  bamboo: 660, lantern: 520, gate: 2100, pine: 920, snowman: 560,
  rock: 840, chevron: 720, flag: 460,
};

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

function fogAlpha(ratio) {
  return 1 - Math.exp(-FOG_DENSITY * ratio * ratio);
}

function hexToRgba(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 0xff},${n & 0xff},${alpha})`;
}

// Project every visible segment and paint ground, shoulders and asphalt
// from near to far. Screen coordinates are stored on each segment so the
// sprite pass (props, boxes, karts) can place things afterwards.
export function renderRoad(ctx, state) {
  const built = state.built;
  const track = built.track;
  const position = state.cameraPosition;
  const base = segmentAt(built, position);
  const basePercent = (((position % SEGMENT_LENGTH) + SEGMENT_LENGTH) % SEGMENT_LENGTH) / SEGMENT_LENGTH;
  const playerSeg = segmentAt(built, position + PLAYER_Z);
  const playerPercent = ((((position + PLAYER_Z) % SEGMENT_LENGTH) + SEGMENT_LENGTH) % SEGMENT_LENGTH) / SEGMENT_LENGTH;
  const playerY = lerp(playerSeg.y1, playerSeg.y2, playerPercent);
  state.baseIndex = base.index;
  state.playerSegment = playerSeg;

  let maxY = VIEW_H;
  let xAcc = 0;
  let dxAcc = -(base.curve * basePercent);

  for (let n = 0; n < DRAW_DISTANCE; n++) {
    const seg = built.segments[(base.index + n) % built.segmentCount];
    const looped = seg.index < base.index;
    const loopOffset = looped ? built.trackLength : 0;
    seg.fog = fogAlpha(n / DRAW_DISTANCE);
    seg.clip = maxY;

    const project = (worldY, worldZ, xOff) => {
      const dz = worldZ + loopOffset - (position - PLAYER_Z);
      const scale = CAMERA_DEPTH / Math.max(1, dz);
      return {
        scale,
        dz,
        x: VIEW_W / 2 + scale * (xOff - state.player.x * ROAD_WIDTH) * (VIEW_W / 2),
        y: VIEW_H / 2 - scale * (worldY - (CAMERA_HEIGHT + playerY)) * (VIEW_H / 2),
        w: scale * ROAD_WIDTH * (VIEW_W / 2),
      };
    };
    const p1 = project(seg.y1, seg.z1, xAcc);
    const p2 = project(seg.y2, seg.z2, xAcc + dxAcc);
    seg.screen = { x1: p1.x, y1: p1.y, w1: p1.w, scale1: p1.scale, x2: p2.x, y2: p2.y, w2: p2.w, scale2: p2.scale };
    xAcc += dxAcc;
    dxAcc += seg.curve;

    seg.visible = p1.dz > CAMERA_DEPTH && p2.y < p1.y && p2.y < maxY;
    if (!seg.visible) continue;

    const stripe = Math.floor(seg.index / RUMBLE_LENGTH) % 2 === 0;
    // Ground strip across the whole screen.
    ctx.fillStyle = stripe ? track.ground[0] : track.ground[1];
    ctx.fillRect(0, p2.y, VIEW_W, p1.y - p2.y + 1);
    // Sandy / snowy shoulder.
    polygon(ctx,
      p1.x - p1.w * 1.32, p1.y, p1.x + p1.w * 1.32, p1.y,
      p2.x + p2.w * 1.32, p2.y, p2.x - p2.w * 1.32, p2.y,
      track.sand);
    // Rumble strips.
    const rumble = stripe ? track.rumble[0] : track.rumble[1];
    polygon(ctx,
      p1.x - p1.w * 1.14, p1.y, p1.x + p1.w * 1.14, p1.y,
      p2.x + p2.w * 1.14, p2.y, p2.x - p2.w * 1.14, p2.y,
      rumble);
    // Asphalt.
    polygon(ctx,
      p1.x - p1.w, p1.y, p1.x + p1.w, p1.y,
      p2.x + p2.w, p2.y, p2.x - p2.w, p2.y,
      stripe ? track.road[0] : track.road[1]);

    // Neon boost lane on the outside line.
    if (seg.boostLane) {
      const laneC1 = p1.x + p1.w * 0.7;
      const laneC2 = p2.x + p2.w * 0.7;
      const glow = 0.55 + 0.3 * Math.sin(state.time * 8 - seg.index * 0.7);
      polygon(ctx,
        laneC1 - p1.w * 0.2, p1.y, laneC1 + p1.w * 0.2, p1.y,
        laneC2 + p2.w * 0.2, p2.y, laneC2 - p2.w * 0.2, p2.y,
        `rgba(0,240,255,${glow})`);
      if (seg.index % 4 === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.beginPath();
        ctx.moveTo(laneC1 - p1.w * 0.12, p1.y);
        ctx.lineTo(laneC1, p2.y);
        ctx.lineTo(laneC1 + p1.w * 0.12, p1.y);
        ctx.lineTo(laneC1, (p1.y + p2.y) / 2);
        ctx.closePath();
        ctx.fill();
      }
    }
    // Boost pad chevrons.
    if (seg.boostPad) {
      const pulse = 0.6 + 0.35 * Math.sin(state.time * 10 - seg.index);
      for (const off of [-0.45, 0.45]) {
        const c1 = p1.x + p1.w * off;
        const c2 = p2.x + p2.w * off;
        polygon(ctx,
          c1 - p1.w * 0.26, p1.y, c1 + p1.w * 0.26, p1.y,
          c2 + p2.w * 0.26, p2.y, c2 - p2.w * 0.26, p2.y,
          `rgba(255,170,0,${pulse})`);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.beginPath();
      ctx.moveTo(p1.x - p1.w * 0.16, p1.y);
      ctx.lineTo(p1.x, p2.y);
      ctx.lineTo(p1.x + p1.w * 0.16, p1.y);
      ctx.lineTo(p1.x, (p1.y + p2.y) / 2);
      ctx.closePath();
      ctx.fill();
    }
    // Lane markings.
    if (stripe) {
      for (const off of [-0.34, 0.34]) {
        const lw1 = p1.w * 0.022;
        const lw2 = p2.w * 0.022;
        polygon(ctx,
          p1.x + p1.w * off - lw1, p1.y, p1.x + p1.w * off + lw1, p1.y,
          p2.x + p2.w * off + lw2, p2.y, p2.x + p2.w * off - lw2, p2.y,
          track.lane);
      }
    }
    // Checkered start/finish line.
    if (seg.index === 0 || seg.index === 1) {
      const cols = 8;
      for (let c = 0; c < cols; c++) {
        const t0 = -1 + (c / cols) * 2;
        const t1 = -1 + ((c + 1) / cols) * 2;
        const dark = (c + seg.index) % 2 === 0;
        polygon(ctx,
          p1.x + p1.w * t0, p1.y, p1.x + p1.w * t1, p1.y,
          p2.x + p2.w * t1, p2.y, p2.x + p2.w * t0, p2.y,
          dark ? '#14161c' : '#f8f9fb');
      }
    }
    // Distance fog.
    if (seg.fog > 0.02) {
      ctx.fillStyle = hexToRgba(track.fog, seg.fog * 0.82);
      ctx.fillRect(0, p2.y, VIEW_W, p1.y - p2.y + 1);
    }
    maxY = p1.y;
  }
}

// Screen placement for anything sitting on the road at world z and lateral
// offset x (in road half-widths). Null when outside the drawn window.
export function screenPointFor(state, z, x) {
  const built = state.built;
  const seg = segmentAt(built, z);
  const rel = (seg.index - state.baseIndex + built.segmentCount) % built.segmentCount;
  if (rel >= DRAW_DISTANCE || !seg.screen || !seg.visible) return null;
  const percent = ((((z % SEGMENT_LENGTH) + SEGMENT_LENGTH) % SEGMENT_LENGTH)) / SEGMENT_LENGTH;
  const s = seg.screen;
  const scale = lerp(s.scale1, s.scale2, percent);
  return {
    x: lerp(s.x1, s.x2, percent) + scale * x * ROAD_WIDTH * (VIEW_W / 2),
    y: lerp(s.y1, s.y2, percent),
    scale,
    fog: seg.fog,
    rel,
  };
}

// --- sky -----------------------------------------------------------------

function drawMountainLayer(ctx, baseY, amp, color, offset, seed) {
  const rand = seededRandom(seed);
  const peaks = [];
  for (let i = 0; i <= 14; i++) peaks.push(0.35 + rand() * 0.65);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, baseY);
  const shift = ((offset % 160) + 160) % 160;
  for (let i = -1; i <= 14; i++) {
    const px = i * (VIEW_W / 12) - shift;
    const py = baseY - peaks[(i + 14) % 14] * amp;
    ctx.lineTo(px + VIEW_W / 24, py);
    ctx.lineTo(px + VIEW_W / 12, baseY - amp * 0.22);
  }
  ctx.lineTo(VIEW_W, baseY);
  ctx.closePath();
  ctx.fill();
}

export function drawSky(ctx, state) {
  const track = state.built.track;
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H * 0.62);
  grad.addColorStop(0, track.sky[0]);
  grad.addColorStop(0.45, track.sky[1]);
  grad.addColorStop(0.78, track.sky[2]);
  grad.addColorStop(1, track.sky[3]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  const horizon = VIEW_H * 0.52;
  const sunX = VIEW_W * 0.72 - state.skyOffset * 0.35;
  const sunY = VIEW_H * track.sunY;
  // Stars for the dusk and night venues.
  if (track.id !== 'bay') {
    const rand = seededRandom(42);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 110; i++) {
      const sx = (rand() * VIEW_W - state.skyOffset * 0.15 % VIEW_W + VIEW_W) % VIEW_W;
      const sy = rand() * VIEW_H * 0.42;
      const r = rand() * 1.6 + 0.4;
      ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(state.time * 1.5 + i));
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // Aurora ribbons over Snowpeak.
  if (track.id === 'snow') {
    for (let band = 0; band < 3; band++) {
      ctx.fillStyle = `rgba(${60 + band * 30},255,${190 - band * 40},${0.13 - band * 0.03})`;
      ctx.beginPath();
      ctx.moveTo(0, 70 + band * 34);
      for (let px = 0; px <= VIEW_W; px += 40) {
        ctx.lineTo(px, 70 + band * 34 + Math.sin(px * 0.008 + state.time * 0.6 + band) * 26);
      }
      for (let px = VIEW_W; px >= 0; px -= 40) {
        ctx.lineTo(px, 130 + band * 34 + Math.sin(px * 0.008 + state.time * 0.6 + band) * 26);
      }
      ctx.closePath();
      ctx.fill();
    }
  }
  // Sun / moon with halo.
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  halo.addColorStop(0, hexToRgba(track.sun, 0.85));
  halo.addColorStop(0.35, hexToRgba(track.sun, 0.28));
  halo.addColorStop(1, hexToRgba(track.sun, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 190, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = track.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, track.id === 'snow' ? 40 : 54, 0, Math.PI * 2);
  ctx.fill();
  if (track.id === 'snow') {
    ctx.fillStyle = 'rgba(190,205,230,0.55)';
    for (const [cx, cy, r] of [[-14, -8, 9], [12, 12, 7], [16, -16, 5]]) {
      ctx.beginPath();
      ctx.arc(sunX + cx, sunY + cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawMountainLayer(ctx, horizon + 6, 150, track.far, state.skyOffset * 0.6, 7);
  if (track.id === 'bay') drawFerrisWheel(ctx, VIEW_W * 0.16 - state.skyOffset * 0.45, horizon, state.time);
  if (track.id === 'bamboo') drawLanternStrings(ctx, state);
  drawMountainLayer(ctx, horizon + 26, 92, track.near, state.skyOffset, 13);

  // Sea glitter for the bay, below the far shore line.
  if (track.id === 'bay') {
    ctx.fillStyle = 'rgba(255,150,120,0.20)';
    ctx.fillRect(0, horizon - 4, VIEW_W, 26);
    ctx.strokeStyle = 'rgba(255,220,170,0.5)';
    ctx.lineWidth = 2;
    const rand = seededRandom(99);
    for (let i = 0; i < 26; i++) {
      const gx = (rand() * VIEW_W + state.time * 12 * (i % 3 + 1)) % VIEW_W;
      const gy = horizon + rand() * 20;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + 18 + rand() * 26, gy);
      ctx.stroke();
    }
  }
}

function drawFerrisWheel(ctx, cx, horizon, time) {
  const r = 118;
  const cy = horizon - r - 26;
  ctx.strokeStyle = 'rgba(30,16,60,0.9)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(cx - 52, horizon + 8);
  ctx.lineTo(cx, cy);
  ctx.lineTo(cx + 52, horizon + 8);
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.66, 0, Math.PI * 2);
  ctx.stroke();
  const cabinColors = ['#ff6b9d', '#feca57', '#48dbfb', '#7bed9f', '#ff9ff3', '#54a0ff'];
  for (let i = 0; i < 12; i++) {
    const a = time * 0.12 + (i * Math.PI) / 6;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    ctx.strokeStyle = 'rgba(30,16,60,0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(px, py);
    ctx.stroke();
    ctx.fillStyle = cabinColors[i % cabinColors.length];
    ctx.beginPath();
    ctx.roundRect(px - 13, py - 4, 26, 22, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(px - 8, py + 1, 16, 8);
  }
  ctx.fillStyle = '#ffd32a';
  ctx.beginPath();
  ctx.arc(cx, cy, 11, 0, Math.PI * 2);
  ctx.fill();
}

function drawLanternStrings(ctx, state) {
  for (let row = 0; row < 2; row++) {
    const yBase = 96 + row * 74;
    const sag = 44 + row * 12;
    ctx.strokeStyle = 'rgba(20,12,8,0.8)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let px = -40; px <= VIEW_W + 40; px += 32) {
      const t = px / VIEW_W;
      const py = yBase + Math.sin(t * Math.PI) * sag;
      if (px === -40) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    const colors = ['#ff6b6b', '#ffb142', '#ff9ff3', '#feca57'];
    for (let i = 0; i < 15; i++) {
      const t = i / 14;
      const px = t * VIEW_W - (state.skyOffset * (0.3 + row * 0.2) % 90);
      const py = yBase + Math.sin(t * Math.PI) * sag;
      const sway = Math.sin(state.time * 1.8 + i * 1.3) * 3;
      ctx.strokeStyle = 'rgba(20,12,8,0.8)';
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + sway, py + 12);
      ctx.stroke();
      const glow = ctx.createRadialGradient(px + sway, py + 26, 2, px + sway, py + 26, 30);
      glow.addColorStop(0, 'rgba(255,200,110,0.75)');
      glow.addColorStop(1, 'rgba(255,160,60,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(px + sway, py + 26, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = colors[(i + row) % colors.length];
      ctx.beginPath();
      ctx.ellipse(px + sway, py + 26, 13, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(120,40,20,0.8)';
      ctx.fillRect(px + sway - 6, py + 9, 12, 4);
      ctx.fillRect(px + sway - 6, py + 39, 12, 4);
    }
  }
}

// --- roadside props --------------------------------------------------------
// Each prop is drawn with its base at (x, y) and a nominal width w.

export function drawProp(ctx, type, x, y, w, track, time, dir = 1) {
  switch (type) {
    case 'palm': drawPalm(ctx, x, y, w, dir); break;
    case 'lamp': drawLamp(ctx, x, y, w, track, dir); break;
    case 'sign': drawSign(ctx, x, y, w, track); break;
    case 'umbrella': drawUmbrella(ctx, x, y, w); break;
    case 'stand': drawGrandstand(ctx, x, y, w, track); break;
    case 'bamboo': drawBamboo(ctx, x, y, w); break;
    case 'lantern': drawLanternPost(ctx, x, y, w, time); break;
    case 'gate': drawGate(ctx, x, y, w); break;
    case 'pine': drawPine(ctx, x, y, w); break;
    case 'snowman': drawSnowman(ctx, x, y, w); break;
    case 'rock': drawRock(ctx, x, y, w); break;
    case 'chevron': drawChevron(ctx, x, y, w, dir); break;
    case 'flag': drawFlag(ctx, x, y, w, track, time); break;
    default: break;
  }
}

function drawPalm(ctx, x, y, w, dir) {
  const h = w * 1.55;
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = Math.max(2, w * 0.07);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + dir * w * 0.08, y - h * 0.6, x + dir * w * 0.3, y - h);
  ctx.stroke();
  const tx = x + dir * w * 0.3;
  const ty = y - h;
  ctx.strokeStyle = '#1e9e57';
  ctx.lineWidth = Math.max(2, w * 0.05);
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (0.08 + i * 0.14);
    const ex = tx + Math.cos(a) * w * 0.62 * (i < 3.5 ? -1 : 1) * (i === 3 ? 0.2 : 1);
    const ey = ty - Math.sin(a) * w * 0.34 + w * 0.22;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo(tx + (ex - tx) * 0.55, ty - w * 0.3, ex, ey);
    ctx.stroke();
  }
  ctx.fillStyle = '#8a5a2b';
  for (const [ox, oy] of [[-0.07, 0.05], [0.07, 0.07], [0, 0.11]]) {
    ctx.beginPath();
    ctx.arc(tx + ox * w, ty + oy * w, w * 0.065, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLamp(ctx, x, y, w, track, dir) {
  const h = w * 3.1;
  ctx.strokeStyle = '#2f3542';
  ctx.lineWidth = Math.max(2, w * 0.09);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - h);
  ctx.quadraticCurveTo(x, y - h - w * 0.3, x + dir * w * 0.75, y - h - w * 0.32);
  ctx.stroke();
  const lx = x + dir * w * 0.78;
  const ly = y - h - w * 0.3;
  const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, w * 1.15);
  glow.addColorStop(0, 'rgba(255,236,180,0.85)');
  glow.addColorStop(1, 'rgba(255,220,150,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(lx, ly, w * 1.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = track.accent;
  ctx.beginPath();
  ctx.roundRect(lx - w * 0.3, ly - w * 0.16, w * 0.6, w * 0.3, w * 0.12);
  ctx.fill();
  ctx.fillStyle = '#fff6d8';
  ctx.beginPath();
  ctx.ellipse(lx, ly + w * 0.05, w * 0.2, w * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawSign(ctx, x, y, w, track) {
  const h = w * 1.15;
  ctx.fillStyle = '#57606f';
  ctx.fillRect(x - w * 0.045, y - h, w * 0.09, h);
  ctx.fillStyle = track.accent;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(2, w * 0.04);
  ctx.beginPath();
  ctx.roundRect(x - w * 0.5, y - h - w * 0.52, w, w * 0.55, w * 0.1);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.round(w * 0.3)}px Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GO!', x, y - h - w * 0.24);
}

function drawUmbrella(ctx, x, y, w) {
  const h = w * 1.05;
  ctx.strokeStyle = '#8a5a2b';
  ctx.lineWidth = Math.max(2, w * 0.05);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w * 0.08, y - h);
  ctx.stroke();
  const colors = ['#ff6b9d', '#ffffff', '#48dbfb', '#ffffff'];
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = colors[i];
    ctx.beginPath();
    ctx.moveTo(x + w * 0.08, y - h - w * 0.14);
    const a0 = Math.PI + (i * Math.PI) / 4;
    const a1 = Math.PI + ((i + 1) * Math.PI) / 4;
    ctx.arc(x + w * 0.08, y - h, w * 0.58, a0, a1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#feca57';
  ctx.beginPath();
  ctx.roundRect(x - w * 0.42, y - w * 0.06, w * 0.84, w * 0.09, w * 0.04);
  ctx.fill();
}

function drawGrandstand(ctx, x, y, w, track) {
  const h = w * 0.52;
  ctx.fillStyle = '#3d4457';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.5, y);
  ctx.lineTo(x - w * 0.42, y - h);
  ctx.lineTo(x + w * 0.42, y - h);
  ctx.lineTo(x + w * 0.5, y);
  ctx.closePath();
  ctx.fill();
  // Crowd rows of coloured dots.
  const rand = seededRandom(Math.floor(x + y) % 997 + 31);
  const crowd = ['#ff6b9d', '#feca57', '#48dbfb', '#7bed9f', '#ffffff', '#ff9ff3'];
  for (let row = 0; row < 5; row++) {
    const ry = y - h * (0.18 + row * 0.15);
    const inset = w * (0.46 - row * 0.018);
    for (let cx = x - inset; cx < x + inset; cx += w * 0.045) {
      ctx.fillStyle = crowd[Math.floor(rand() * crowd.length)];
      ctx.beginPath();
      ctx.arc(cx, ry, Math.max(1.2, w * 0.016), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Roof and banner.
  ctx.fillStyle = track.accent;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.54, y - h);
  ctx.lineTo(x, y - h - w * 0.14);
  ctx.lineTo(x + w * 0.54, y - h);
  ctx.lineTo(x + w * 0.46, y - h + w * 0.045);
  ctx.lineTo(x - w * 0.46, y - h + w * 0.045);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.round(w * 0.085)}px Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('NEON BEND', x, y - h * 0.06);
}

function drawBamboo(ctx, x, y, w) {
  const rand = seededRandom(Math.floor(x * 3 + y) % 991 + 7);
  for (let stalk = -2; stalk <= 2; stalk++) {
    const sx = x + stalk * w * 0.17;
    const h = w * (1.7 + rand() * 0.9);
    const lean = (rand() - 0.5) * w * 0.24;
    ctx.strokeStyle = stalk % 2 === 0 ? '#2f9e44' : '#37b24d';
    ctx.lineWidth = Math.max(2, w * 0.075);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, y);
    ctx.quadraticCurveTo(sx + lean * 0.4, y - h * 0.55, sx + lean, y - h);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(20,80,40,0.7)';
    ctx.lineWidth = Math.max(1, w * 0.03);
    for (let node = 1; node < 6; node++) {
      const ny = y - (h * node) / 6;
      const nx = sx + lean * (node / 6) * 0.8;
      ctx.beginPath();
      ctx.moveTo(nx - w * 0.05, ny);
      ctx.lineTo(nx + w * 0.05, ny);
      ctx.stroke();
    }
    // Leaf sprays.
    ctx.strokeStyle = '#51cf66';
    ctx.lineWidth = Math.max(1.5, w * 0.035);
    for (let leaf = 0; leaf < 5; leaf++) {
      const ly = y - h * (0.55 + leaf * 0.11);
      const lx = sx + lean * (0.55 + leaf * 0.11);
      const dir = leaf % 2 === 0 ? -1 : 1;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.quadraticCurveTo(lx + dir * w * 0.3, ly - w * 0.16, lx + dir * w * 0.48, ly + w * 0.02);
      ctx.stroke();
    }
  }
}

function drawLanternPost(ctx, x, y, w, time) {
  const h = w * 2.3;
  ctx.strokeStyle = '#4a3220';
  ctx.lineWidth = Math.max(2, w * 0.1);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - h);
  ctx.moveTo(x - w * 0.42, y - h);
  ctx.lineTo(x + w * 0.42, y - h);
  ctx.stroke();
  for (const side of [-1, 1]) {
    const lx = x + side * w * 0.36;
    const sway = Math.sin(time * 2.2 + x * 0.05 + side) * w * 0.04;
    const ly = y - h + w * 0.42;
    ctx.strokeStyle = '#4a3220';
    ctx.lineWidth = Math.max(1, w * 0.035);
    ctx.beginPath();
    ctx.moveTo(lx, y - h);
    ctx.lineTo(lx + sway, ly - w * 0.3);
    ctx.stroke();
    const glow = ctx.createRadialGradient(lx + sway, ly, 2, lx + sway, ly, w * 0.85);
    glow.addColorStop(0, 'rgba(255,205,120,0.8)');
    glow.addColorStop(1, 'rgba(255,160,60,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lx + sway, ly, w * 0.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = side < 0 ? '#ff6b6b' : '#ffb142';
    ctx.beginPath();
    ctx.ellipse(lx + sway, ly, w * 0.3, w * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(140,50,20,0.55)';
    ctx.lineWidth = Math.max(1, w * 0.025);
    for (const t of [-0.5, 0, 0.5]) {
      ctx.beginPath();
      ctx.ellipse(lx + sway, ly, Math.abs(t) * w * 0.3 + w * 0.06, w * 0.38, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#7a3b16';
    ctx.fillRect(lx + sway - w * 0.14, ly - w * 0.44, w * 0.28, w * 0.09);
    ctx.fillRect(lx + sway - w * 0.14, ly + w * 0.35, w * 0.28, w * 0.09);
  }
}

function drawGate(ctx, x, y, w) {
  const h = w * 0.78;
  ctx.fillStyle = '#c0392b';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.roundRect(x + side * w * 0.34 - w * 0.045, y - h, w * 0.09, h, w * 0.03);
    ctx.fill();
  }
  ctx.fillStyle = '#e84118';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.52, y - h - w * 0.1);
  ctx.quadraticCurveTo(x, y - h - w * 0.2, x + w * 0.52, y - h - w * 0.1);
  ctx.lineTo(x + w * 0.48, y - h + w * 0.02);
  ctx.quadraticCurveTo(x, y - h - w * 0.07, x - w * 0.48, y - h + w * 0.02);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(x - w * 0.42, y - h * 0.82, w * 0.84, w * 0.07);
  ctx.fillStyle = '#ffd32a';
  ctx.beginPath();
  ctx.arc(x, y - h * 0.68, w * 0.075, 0, Math.PI * 2);
  ctx.fill();
}

function drawPine(ctx, x, y, w) {
  const h = w * 1.7;
  ctx.fillStyle = '#5a4030';
  ctx.fillRect(x - w * 0.045, y - h * 0.22, w * 0.09, h * 0.22);
  const tiers = 4;
  for (let i = 0; i < tiers; i++) {
    const tw = w * (0.62 - i * 0.13);
    const ty = y - h * (0.18 + i * 0.2);
    ctx.fillStyle = i % 2 === 0 ? '#14532d' : '#166534';
    ctx.beginPath();
    ctx.moveTo(x - tw, ty);
    ctx.lineTo(x, ty - h * 0.34);
    ctx.lineTo(x + tw, ty);
    ctx.quadraticCurveTo(x, ty + h * 0.05, x - tw, ty);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(240,248,255,0.92)';
    ctx.beginPath();
    ctx.moveTo(x - tw * 0.55, ty - h * 0.13);
    ctx.lineTo(x, ty - h * 0.34);
    ctx.lineTo(x + tw * 0.55, ty - h * 0.13);
    ctx.quadraticCurveTo(x, ty - h * 0.05, x - tw * 0.55, ty - h * 0.13);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#ffd32a';
  ctx.beginPath();
  ctx.arc(x, y - h * 1.02, Math.max(2, w * 0.045), 0, Math.PI * 2);
  ctx.fill();
}

function drawSnowman(ctx, x, y, w) {
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(160,190,220,0.8)';
  ctx.lineWidth = Math.max(1, w * 0.02);
  for (const [cy, r] of [[-0.28, 0.34], [-0.78, 0.26], [-1.16, 0.19]]) {
    ctx.beginPath();
    ctx.arc(x, y + cy * w, r * w, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = '#1e272e';
  for (const [ox, oy] of [[-0.06, -1.2], [0.06, -1.2], [0, -0.82], [0, -0.66]]) {
    ctx.beginPath();
    ctx.arc(x + ox * w, y + oy * w, w * 0.028, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#e67e22';
  ctx.beginPath();
  ctx.moveTo(x, y - w * 1.13);
  ctx.lineTo(x + w * 0.3, y - w * 1.08);
  ctx.lineTo(x, y - w * 1.05);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = Math.max(2, w * 0.04);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.22, y - w * 0.85);
  ctx.lineTo(x - w * 0.52, y - w * 1.1);
  ctx.moveTo(x + w * 0.22, y - w * 0.85);
  ctx.lineTo(x + w * 0.52, y - w * 1.02);
  ctx.stroke();
  ctx.fillStyle = '#ff4757';
  ctx.beginPath();
  ctx.roundRect(x - w * 0.2, y - w * 1.02, w * 0.4, w * 0.11, w * 0.05);
  ctx.fill();
  ctx.fillRect(x + w * 0.08, y - w * 0.95, w * 0.11, w * 0.3);
}

function drawRock(ctx, x, y, w) {
  ctx.fillStyle = '#6b7a90';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.5, y);
  ctx.lineTo(x - w * 0.34, y - w * 0.5);
  ctx.lineTo(x - w * 0.05, y - w * 0.72);
  ctx.lineTo(x + w * 0.3, y - w * 0.55);
  ctx.lineTo(x + w * 0.5, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8595ad';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.34, y - w * 0.5);
  ctx.lineTo(x - w * 0.05, y - w * 0.72);
  ctx.lineTo(x + w * 0.08, y - w * 0.3);
  ctx.lineTo(x - w * 0.16, y - w * 0.18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(240,248,255,0.95)';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.2, y - w * 0.6);
  ctx.lineTo(x - w * 0.05, y - w * 0.72);
  ctx.lineTo(x + w * 0.16, y - w * 0.62);
  ctx.quadraticCurveTo(x, y - w * 0.52, x - w * 0.2, y - w * 0.6);
  ctx.closePath();
  ctx.fill();
}

function drawChevron(ctx, x, y, w, dir) {
  ctx.fillStyle = '#2f3542';
  ctx.fillRect(x - w * 0.04, y - w * 0.72, w * 0.08, w * 0.72);
  ctx.fillStyle = '#ffd32a';
  ctx.strokeStyle = '#1e272e';
  ctx.lineWidth = Math.max(2, w * 0.035);
  ctx.beginPath();
  ctx.roundRect(x - w * 0.5, y - w * 1.32, w, w * 0.62, w * 0.09);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#1e272e';
  ctx.lineWidth = w * 0.13;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const off of [-0.24, 0.08]) {
    ctx.beginPath();
    ctx.moveTo(x + (off - dir * 0.14) * w, y - w * 1.18);
    ctx.lineTo(x + (off + dir * 0.14) * w, y - w * 1.01);
    ctx.lineTo(x + (off - dir * 0.14) * w, y - w * 0.84);
    ctx.stroke();
  }
}

function drawFlag(ctx, x, y, w, track, time) {
  const h = w * 2.5;
  ctx.strokeStyle = '#dfe4ea';
  ctx.lineWidth = Math.max(2, w * 0.06);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - h);
  ctx.stroke();
  const wave = Math.sin(time * 6 + x * 0.04) * w * 0.09;
  ctx.fillStyle = track.accent;
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.quadraticCurveTo(x + w * 0.42, y - h + wave, x + w * 0.82, y - h + w * 0.12 + wave);
  ctx.quadraticCurveTo(x + w * 0.42, y - h + w * 0.3, x, y - h + w * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + w * 0.3, y - h + w * 0.2 + wave * 0.5, w * 0.1, 0, Math.PI * 2);
  ctx.fill();
}

export { clamp, lapFraction };
