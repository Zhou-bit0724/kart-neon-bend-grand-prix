// Neon Bend Grand Prix — shared constants, racer roster and item catalogue.
// Everything visual in this game is drawn in code; there are no image or
// font assets, so these tables are the single source of truth for colour
// and naming across the renderer, the HUD and the screenshot staging.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const SEGMENT_LENGTH = 200;      // world units per road segment
export const RUMBLE_LENGTH = 3;         // segments per rumble-strip stripe
export const ROAD_WIDTH = 2000;         // half-width of the road in world units
export const CAMERA_HEIGHT = 1050;
export const CAMERA_DEPTH = 0.84;
export const PLAYER_Z = CAMERA_HEIGHT * CAMERA_DEPTH;
export const DRAW_DISTANCE = 170;       // segments drawn ahead of the camera
export const FOG_DENSITY = 5;

export const MAX_SPEED = 9200;          // world units per second
export const ACCEL = 4600;
export const BRAKING = -9800;
export const DECEL = -1300;
export const OFFROAD_LIMIT = 2900;
export const OFFROAD_DECEL = -5200;
export const REVERSE_LIMIT = -1800;
export const BOOST_SPEED = 12400;
export const TOTAL_LAPS = 3;
export const KART_WORLD_WIDTH = 780;    // rival kart width in world units

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const overlap = (x1, w1, x2, w2, pct = 1) => {
  const half1 = (w1 * pct) / 2;
  const half2 = (w2 * pct) / 2;
  return x1 - half1 < x2 + half2 && x1 + half1 > x2 - half2;
};
// Deterministic pseudo-random from an integer seed, so screenshot staging
// and roadside decoration look identical on every load.
export function seededRandom(seed) {
  let s = (seed * 2654435761) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
export function formatRaceTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) seconds = 0;
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}
export function ordinal(n) {
  return ['1ST', '2ND', '3RD', '4TH', '5TH', '6TH', '7TH', '8TH'][n - 1] || `${n}TH`;
}

// The eight racers. The player is always the coral kart with the teal
// helmet; rivals each own a distinct body colour, helmet and number so
// they stay readable at a glance in the chase view and on the minimap.
export const RACERS = [
  { name: 'YOU',     cn: '你',     body: '#ff4757', dark: '#c0392b', accent: '#ffd32a', helmet: '#12cbc4', number: 7 },
  { name: 'MOMO',    cn: '桃桃',   body: '#ff9ff3', dark: '#c56cf0', accent: '#ffffff', helmet: '#f368e0', number: 3 },
  { name: 'BOLT',    cn: '闪电',   body: '#feca57', dark: '#e67e22', accent: '#2f3542', helmet: '#ff9f43', number: 9 },
  { name: 'JADE',    cn: '翡翠',   body: '#1dd1a1', dark: '#10ac84', accent: '#ffffff', helmet: '#00d2d3', number: 5 },
  { name: 'VIOLET',  cn: '紫罗兰', body: '#5f27cd', dark: '#341f97', accent: '#ff9ff3', helmet: '#a55eea', number: 8 },
  { name: 'SKY',     cn: '天空',   body: '#54a0ff', dark: '#2e86de', accent: '#ffffff', helmet: '#48dbfb', number: 2 },
  { name: 'PEPPER',  cn: '辣椒',   body: '#ee5253', dark: '#b71540', accent: '#feca57', helmet: '#ff6b6b', number: 6 },
  { name: 'MINT',    cn: '薄荷',   body: '#7bed9f', dark: '#2ed573', accent: '#3742fa', helmet: '#eccc68', number: 4 },
];

// Item catalogue. `weight` is the base roulette weight; `comeback` scales
// how strongly trailing racers are favoured when the roulette stops.
export const ITEMS = {
  chili:  { id: 'chili',  name: 'CHILI TURBO',  cn: '辣椒涡轮', color: '#ff3838', weight: 30, comeback: 1.6 },
  shield: { id: 'shield', name: 'BUBBLE SHIELD', cn: '泡泡护盾', color: '#48dbfb', weight: 24, comeback: 0.8 },
  magnet: { id: 'magnet', name: 'MAGNET STAR',  cn: '磁力星尘', color: '#feca57', weight: 20, comeback: 1.9 },
  frost:  { id: 'frost',  name: 'FROST SLICK',  cn: '冰霜滑块', color: '#a4e8ff', weight: 16, comeback: 0.5 },
  spring: { id: 'spring', name: 'SPRING HOP',   cn: '弹簧跳',   color: '#7bed9f', weight: 18, comeback: 1.1 },
};
export const ITEM_IDS = Object.keys(ITEMS);

// Pick a roulette result. position is 1..8 (1 = leading); racers further
// back draw stronger comeback items more often.
export function rollItem(position, rand = Math.random) {
  const backness = clamp((position - 1) / 7, 0, 1);
  let total = 0;
  const weights = ITEM_IDS.map((id) => {
    const item = ITEMS[id];
    const w = item.weight * (1 + backness * item.comeback);
    total += w;
    return w;
  });
  let roll = rand() * total;
  for (let i = 0; i < ITEM_IDS.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return ITEM_IDS[i];
  }
  return ITEM_IDS[ITEM_IDS.length - 1];
}
