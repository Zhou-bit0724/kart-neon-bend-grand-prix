// The three circuits. Each track is a loop of road segments with a curve
// and a height, roadside props chosen per theme, boost pads, one neon
// boost-lane section, and item-box rows. Palettes drive the sky, ground,
// road and fog colours so the three venues feel like different places.

import { SEGMENT_LENGTH, seededRandom } from './config.js';

export const TRACKS = [
  {
    id: 'bay',
    name: 'NEON BAY',
    cn: '霓虹海湾',
    tagline: 'Sunset coast · palm bends · ferris wheel',
    sky: ['#2b1055', '#7597de', '#ff9a8b', '#ffd194'],
    sun: '#fff3b0',
    sunY: 0.34,
    far: '#5b2a86',
    near: '#3d1d63',
    ground: ['#1d7a6f', '#16685e'],
    sand: '#f4d58d',
    road: ['#4a4e69', '#454a63'],
    rumble: ['#ff4757', '#f1f2f6'],
    lane: '#ffeaa7',
    fog: '#c86b98',
    props: ['palm', 'lamp', 'sign', 'umbrella', 'palm', 'stand'],
    accent: '#ff6b9d',
    outline: [[0.18, 0.78], [0.08, 0.45], [0.28, 0.16], [0.62, 0.1], [0.9, 0.3],
              [0.84, 0.62], [0.58, 0.88], [0.34, 0.86]],
  },
  {
    id: 'bamboo',
    name: 'BAMBOO LANTERN FESTIVAL',
    cn: '竹林灯会',
    tagline: 'Dusk bamboo · lantern gates · fireflies',
    sky: ['#0f2027', '#203a43', '#7a4a2b', '#e8a04c'],
    sun: '#ffd9a0',
    sunY: 0.3,
    far: '#173f35',
    near: '#0e2f27',
    ground: ['#14532d', '#0f4425'],
    sand: '#8a6d3b',
    road: ['#5d5348', '#574e43'],
    rumble: ['#e84118', '#f5f6fa'],
    lane: '#ffd32a',
    fog: '#5c4a33',
    props: ['bamboo', 'lantern', 'gate', 'bamboo', 'lantern', 'stand'],
    accent: '#ffb142',
    outline: [[0.3, 0.88], [0.1, 0.62], [0.22, 0.3], [0.5, 0.12], [0.82, 0.22],
              [0.92, 0.52], [0.7, 0.8], [0.48, 0.72]],
  },
  {
    id: 'snow',
    name: 'SNOWPEAK STAR NIGHT',
    cn: '雪山星夜',
    tagline: 'Moonlit pines · frozen straights · aurora',
    sky: ['#050914', '#0b1e3a', '#173a5e', '#2e6f8e'],
    sun: '#f4f6ff',
    sunY: 0.2,
    far: '#274b73',
    near: '#16283f',
    ground: ['#dfe9f5', '#cddcf0'],
    sand: '#ffffff',
    road: ['#3b4a63', '#36455e'],
    rumble: ['#00a8ff', '#f5f6fa'],
    lane: '#a4e8ff',
    fog: '#7fa6c9',
    props: ['pine', 'snowman', 'lamp', 'pine', 'rock', 'stand'],
    accent: '#54e0ff',
    outline: [[0.16, 0.6], [0.3, 0.18], [0.58, 0.3], [0.86, 0.14], [0.9, 0.55],
              [0.62, 0.86], [0.34, 0.78], [0.2, 0.86]],
  },
];

// Road shape recipes: [enter, hold, leave, curve, hill] pieces. Positive
// curve bends right. Each circuit mixes a hairpin, sweepers, a climb and
// a downhill run so drifting and the boost lane both matter.
const SHAPES = [
  // Neon Bay — flowing coastal sweepers, one tight hairpin by the wheel.
  [[25, 25, 25, 0, 0], [30, 30, 30, 2.2, 12], [25, 25, 25, 0, -8],
   [28, 28, 28, -3.4, 18], [22, 22, 22, 0, 26], [26, 26, 26, 4.6, -14],
   [30, 30, 30, -2.0, -20], [24, 24, 24, 0, 6], [26, 26, 26, 3.2, 16],
   [28, 28, 28, -4.8, -10], [30, 30, 30, 0, -16], [24, 24, 24, 2.6, 4]],
  // Bamboo Lantern Festival — tighter, hillier, lantern S-bends.
  [[22, 22, 22, 0, 6], [24, 24, 24, -3.8, 20], [20, 20, 20, 3.8, -6],
   [26, 26, 26, 0, 30], [22, 22, 22, 5.2, -18], [28, 28, 28, -2.4, -24],
   [20, 20, 20, 0, 10], [24, 24, 24, -5.4, 14], [26, 26, 26, 2.8, 22],
   [22, 22, 22, 0, -30], [25, 25, 25, 4.2, -8], [24, 24, 24, -3.0, 2]],
  // Snowpeak Star Night — long fast straights, icy sweeping bends.
  [[34, 34, 34, 0, 0], [30, 30, 30, 2.8, 24], [26, 26, 26, 0, 34],
   [30, 30, 30, -4.4, -12], [34, 34, 34, 0, -28], [26, 26, 26, 5.6, 8],
   [30, 30, 30, -2.6, 18], [24, 24, 24, 0, -20], [28, 28, 28, 3.6, -6],
   [30, 30, 30, -5.0, 12], [32, 32, 32, 0, -14], [26, 26, 26, 2.2, 0]],
];

function lastY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].y2;
}

function addSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    y1: lastY(segments),
    y2: y,
    z1: n * SEGMENT_LENGTH,
    z2: (n + 1) * SEGMENT_LENGTH,
    sprites: [],
    boostPad: false,
    boostLane: false,
    screen: null,
    fog: 0,
    clip: 0,
  });
}

function addRoad(segments, enter, hold, leave, curve, hill) {
  const startY = lastY(segments);
  const endY = startY + hill * SEGMENT_LENGTH;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) {
    addSegment(segments, curve * (n / enter),
      startY + (endY - startY) * (n / total));
  }
  for (let n = 0; n < hold; n++) {
    addSegment(segments, curve,
      startY + (endY - startY) * ((enter + n) / total));
  }
  for (let n = 0; n < leave; n++) {
    addSegment(segments, curve * (1 - n / leave),
      startY + (endY - startY) * ((enter + hold + n) / total));
  }
}

// Build one circuit: segments, item-box rows, boost features and props.
// Returns everything the race state needs; pure data, no rendering here.
export function buildTrack(trackIndex) {
  const track = TRACKS[trackIndex];
  const segments = [];
  for (const [enter, hold, leave, curve, hill] of SHAPES[trackIndex]) {
    addRoad(segments, enter, hold, leave, curve, hill);
  }
  // Close the loop smoothly back to height zero over the start straight.
  const drift = lastY(segments);
  const tail = Math.min(60, segments.length);
  for (let i = 0; i < tail; i++) {
    const seg = segments[segments.length - tail + i];
    const t = (i + 1) / tail;
    seg.y2 -= drift * t;
    if (i + 1 < tail) segments[segments.length - tail + i + 1].y1 = seg.y2;
  }
  segments[segments.length - 1].y2 = 0;
  segments[0].y1 = 0;

  const rand = seededRandom(1234 + trackIndex * 777);
  const total = segments.length;

  // Roadside props: dense near the road so speed reads well, grandstands
  // and gates placed deliberately, everything else seeded per segment.
  for (let i = 0; i < total; i++) {
    const seg = segments[i];
    if (i % 6 === 0) {
      seg.sprites.push({ type: track.props[Math.floor(rand() * track.props.length)], offset: -(1.7 + rand() * 1.6) });
    }
    if (i % 6 === 3) {
      seg.sprites.push({ type: track.props[Math.floor(rand() * track.props.length)], offset: 1.7 + rand() * 1.6 });
    }
    if (i % 9 === 0) seg.sprites.push({ type: 'lamp', offset: -1.35 });
    if (i % 9 === 5) seg.sprites.push({ type: 'lamp', offset: 1.35 });
    if (i % 70 === 20) seg.sprites.push({ type: 'stand', offset: -4.3 });
    if (i % 70 === 47) seg.sprites.push({ type: 'stand', offset: 4.3 });
    if (Math.abs(seg.curve) > 3.4 && i % 8 === 0) {
      seg.sprites.push({ type: 'chevron', offset: seg.curve > 0 ? -1.45 : 1.45, dir: seg.curve > 0 ? 1 : -1 });
    }
  }
  // Start/finish dressing.
  for (let i = 2; i < 16; i += 2) {
    segments[i].sprites.push({ type: 'flag', offset: -1.5 });
    segments[i].sprites.push({ type: 'flag', offset: 1.5 });
  }

  // Boost pads in pairs on straights, plus one long neon boost lane on
  // the outside of a sweeper — the shortcut-feeling fast line.
  const padRows = [0.16, 0.42, 0.68, 0.9];
  for (const frac of padRows) {
    const at = Math.floor(total * frac);
    for (let k = 0; k < 4; k++) segments[(at + k) % total].boostPad = true;
  }
  const laneStart = Math.floor(total * 0.55);
  for (let k = 0; k < 42; k++) segments[(laneStart + k) % total].boostLane = true;

  // Item-box rows: three glowing crates across the road, eight rows a lap.
  const boxes = [];
  for (let row = 0; row < 8; row++) {
    const segIndex = Math.floor(total * (0.07 + row * 0.12)) % total;
    for (const x of [-0.55, 0, 0.55]) {
      boxes.push({
        z: segIndex * SEGMENT_LENGTH + SEGMENT_LENGTH / 2,
        segIndex,
        x,
        active: true,
        respawnT: 0,
        phase: rand() * Math.PI * 2,
      });
    }
  }

  return {
    track,
    trackIndex,
    segments,
    boxes,
    trackLength: total * SEGMENT_LENGTH,
    segmentCount: total,
  };
}

export function segmentAt(built, z) {
  const n = built.segmentCount;
  const idx = Math.floor(z / SEGMENT_LENGTH) % n;
  return built.segments[(idx + n) % n];
}

// Fraction-of-lap (0..1) for a world z, used by the minimap dots.
export function lapFraction(built, z) {
  const len = built.trackLength;
  return (((z % len) + len) % len) / len;
}

// Point along the stylised closed minimap outline at fraction t.
export function outlinePoint(track, t) {
  const pts = track.outline;
  const scaled = (((t % 1) + 1) % 1) * pts.length;
  const i = Math.floor(scaled);
  const f = scaled - i;
  const a = pts[i % pts.length];
  const b = pts[(i + 1) % pts.length];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}
