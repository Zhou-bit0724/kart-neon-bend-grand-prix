// Neon Bend Grand Prix — game state, race simulation and the main loop.
// Eight karts, three laps, drift-charged mini-turbos, roulette items and
// mild rubber-banding keep every race close to the final bend.

import {
  VIEW_W, VIEW_H, MAX_SPEED, ACCEL, BRAKING, DECEL, OFFROAD_LIMIT,
  OFFROAD_DECEL, REVERSE_LIMIT, BOOST_SPEED, TOTAL_LAPS, RACERS,
  ITEMS, clamp, rollItem,
} from './config.js';
import { TRACKS, buildTrack, segmentAt } from './tracks.js';
import { Input } from './input.js';
import { GameAudio } from './audio.js';
import { applyItem, tickItemTimers, hopHeight } from './items.js';
import { drawHud } from './hud.js';
import {
  drawScene, drawTitle, drawCountdown, drawPause, drawFinish,
  drawCoverTitle, drawItemShowcase, playerKartScreen,
} from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const input = new Input(canvas);
const audio = new GameAudio();

function makeKart(racerIndex, isPlayer) {
  return {
    racerIndex,
    isPlayer,
    totalZ: 0,
    x: 0,
    speed: 0,
    lap: 1,
    steerVis: 0,
    drifting: false,
    driftDir: 0,
    driftCharge: 0,
    boostT: 0,
    shieldT: 0,
    magnetT: 0,
    hopT: 0,
    spinT: 0,
    item: null,
    skill: isPlayer ? 1 : 0.855 + racerIndex * 0.016,
    phase: racerIndex * 1.37,
    itemTimer: 5 + racerIndex * 1.6,
    bumpCooldown: 0,
    finished: false,
  };
}

const state = {
  mode: 'title',
  paused: false,
  muted: false,
  time: 0,
  raceTime: 0,
  countdownT: 0,
  lastCountdownBeep: 9,
  trackIndex: 0,
  built: buildTrack(0),
  player: makeKart(0, true),
  rivals: RACERS.slice(1).map((_, i) => makeKart(i + 1, false)),
  slicks: [],
  particles: [],
  confetti: [],
  position: 8,
  finalPosition: 0,
  results: null,
  message: '',
  messageT: 0,
  rouletteT: 0,
  rouletteTickT: 0,
  skyOffset: 0,
  cameraPosition: 0,
  baseIndex: 0,
  playerSegment: null,
  curveAhead: 0,
  demoZ: 0,
  shot: null,

  startRace(trackIndex) {
    this.trackIndex = trackIndex;
    this.built = buildTrack(trackIndex);
    this.player = makeKart(0, true);
    this.rivals = RACERS.slice(1).map((_, i) => makeKart(i + 1, false));
    // Starting grid: player at the back, rivals in staggered pairs ahead.
    this.player.totalZ = -2600;
    this.player.x = 0;
    const grid = [
      [-520, -0.42], [-520, 0.42], [-1100, 0.42], [-1100, -0.42],
      [-1680, -0.42], [-1680, 0.42], [-2260, 0],
    ];
    // Fastest rivals start nearest the line; order shuffled by skill.
    const order = [...this.rivals].sort((a, b) => b.skill - a.skill);
    order.forEach((rival, i) => {
      rival.totalZ = this.player.totalZ + (2600 + grid[i][0]);
      rival.x = grid[i][1];
    });
    this.slicks = [];
    this.particles = [];
    this.confetti = [];
    this.results = null;
    this.finalPosition = 0;
    this.raceTime = 0;
    this.countdownT = 3.55;
    this.lastCountdownBeep = 9;
    this.rouletteT = 0;
    this.message = '';
    this.messageT = 0;
    this.paused = false;
    this.mode = 'countdown';
    this.refreshDerived();
  },

  // Lap, ranking and camera values derived from raw progress.
  refreshDerived() {
    const len = this.built.trackLength;
    const all = [this.player, ...this.rivals];
    for (const kart of all) {
      kart.lap = clamp(Math.floor(Math.max(0, kart.totalZ) / len) + 1, 1, TOTAL_LAPS);
    }
    const ranked = [...all].sort((a, b) => b.totalZ - a.totalZ);
    this.position = ranked.indexOf(this.player) + 1;
    this.cameraPosition = ((this.player.totalZ % len) + len) % len;
    const aheadSeg = segmentAt(this.built, this.player.totalZ + 2600);
    this.curveAhead = aheadSeg.curve;
  },

  showMessage(text, seconds = 1.7) {
    this.message = text;
    this.messageT = seconds;
  },
};

function emitParticles(x, y, count, colors, spread, smoke = false) {
  for (let i = 0; i < count; i++) {
    if (state.particles.length > 300) return;
    state.particles.push({
      x: x + (Math.random() - 0.5) * spread,
      y: y + (Math.random() - 0.5) * 14,
      vx: (Math.random() - 0.5) * 260,
      vy: -(Math.random() * 150),
      life: 0.35 + Math.random() * 0.45,
      maxLife: 0.8,
      size: smoke ? 8 + Math.random() * 12 : 2 + Math.random() * 3.5,
      color: colors[Math.floor(Math.random() * colors.length)],
      smoke,
    });
  }
}

function updateParticles(dt) {
  for (const pt of state.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += (pt.smoke ? -60 : 420) * dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
}

function spawnConfetti() {
  const colors = ['#ff6b9d', '#ffd32a', '#48dbfb', '#7bed9f', '#ff9ff3', '#54a0ff'];
  for (let i = 0; i < 170; i++) {
    state.confetti.push({
      x: Math.random() * VIEW_W,
      y: -30 - Math.random() * 420,
      vx: (Math.random() - 0.5) * 70,
      vy: 110 + Math.random() * 170,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 8,
      w: 7 + Math.random() * 8,
      h: 4 + Math.random() * 6,
      color: colors[i % colors.length],
    });
  }
}

function updateConfetti(dt) {
  for (const c of state.confetti) {
    c.x += c.vx * dt + Math.sin(state.time * 3 + c.rot) * 24 * dt;
    c.y += c.vy * dt;
    c.rot += c.vr * dt;
    if (c.y > VIEW_H + 24) c.y = -24;
  }
}

// --- player driving --------------------------------------------------------

function updatePlayer(dt) {
  const p = state.player;
  const seg = segmentAt(state.built, p.totalZ + 882);
  const speedRatio = clamp(p.speed / MAX_SPEED, 0, 1.35);
  const steer = p.spinT > 0 ? 0 : input.steerAxis();
  p.steerVis += (steer - p.steerVis) * Math.min(1, dt * 10);

  const offRoad = Math.abs(p.x) > 1 && hopHeight(p) <= 0;
  const topSpeed = p.boostT > 0 ? BOOST_SPEED : MAX_SPEED + (p.magnetT > 0 ? 650 : 0);

  if (p.spinT > 0) {
    p.speed += BRAKING * 0.55 * dt;
    if (p.speed < 900) p.speed = Math.max(0, p.speed);
  } else if (input.accelerating()) {
    p.speed += ACCEL * dt * (p.speed > MAX_SPEED ? 0.45 : 1);
  } else if (input.braking()) {
    p.speed += (p.speed > 60 ? BRAKING : ACCEL * 0.55) * dt;
  } else {
    p.speed += DECEL * dt;
  }
  if (offRoad && p.speed > OFFROAD_LIMIT) p.speed += OFFROAD_DECEL * dt;
  p.speed = clamp(p.speed, REVERSE_LIMIT, topSpeed);
  if (p.boostT > 0 && p.speed < BOOST_SPEED * 0.92) {
    p.speed += ACCEL * 1.5 * dt;
  }

  // Steering, with centrifugal push flinging the kart wide on bends.
  const dx = dt * 2.15 * clamp(Math.abs(p.speed) / MAX_SPEED, 0, 1.15);
  const steerPower = p.drifting ? 1.3 : 1;
  if (p.speed !== 0) {
    p.x += steer * dx * steerPower * Math.sign(p.speed || 1);
    p.x -= dx * speedRatio * seg.curve * 0.3;
  }
  // Magnet star pulls the kart toward the nearest crate ahead.
  if (p.magnetT > 0) {
    const len = state.built.trackLength;
    let best = null;
    let bestDz = Infinity;
    for (const box of state.built.boxes) {
      if (!box.active) continue;
      const dz = ((box.z - p.totalZ) % len + len) % len;
      if (dz < bestDz) { bestDz = dz; best = box; }
    }
    if (best && bestDz < 7000) p.x += clamp(best.x - p.x, -1, 1) * dt * 1.5;
  }
  p.x = clamp(p.x, -2.45, 2.45);

  // Drift: hold Shift/Space while steering to charge, release for turbo.
  const wantDrift = input.drifting() && steer !== 0 && p.speed > MAX_SPEED * 0.42 && p.spinT <= 0;
  if (wantDrift && !p.drifting) {
    p.drifting = true;
    p.driftDir = Math.sign(steer);
    p.driftCharge = 0;
  }
  if (p.drifting) {
    if (p.speed < MAX_SPEED * 0.3 || p.spinT > 0) {
      p.drifting = false;
      p.driftCharge = 0;
    } else if (!input.drifting()) {
      if (p.driftCharge >= 0.55) {
        p.boostT = Math.max(p.boostT, p.driftCharge >= 1.05 ? 1.55 : 0.9);
        state.showMessage(p.driftCharge >= 1.05 ? 'SUPER MINI-TURBO!' : 'MINI-TURBO!', 1.1);
        audio.boostWhoosh();
      }
      p.drifting = false;
      p.driftCharge = 0;
    } else {
      p.driftCharge = Math.min(1.3, p.driftCharge + dt);
      const spot = playerKartScreen(state);
      const tier = p.driftCharge >= 1.05
        ? ['#ff9ff3', '#ffffff'] : p.driftCharge >= 0.55
          ? ['#54a0ff', '#a4e8ff'] : ['#7bed9f', '#ffffff'];
      emitParticles(spot.x - 150, spot.y - 26, 2, tier, 60);
      emitParticles(spot.x + 150, spot.y - 26, 2, tier, 60);
      emitParticles(spot.x, spot.y - 12, 1, ['#e8ecf4'], 260, true);
    }
  }

  const prevLap = p.lap;
  p.totalZ += p.speed * dt;
  tickItemTimers(p, dt);
  p.bumpCooldown = Math.max(0, p.bumpCooldown - dt);

  // Boost pads and the neon boost lane.
  if (seg.boostPad && Math.abs(p.x) < 0.88 && p.speed > 0) {
    if (p.boostT < 0.72) audio.boostWhoosh();
    p.boostT = Math.max(p.boostT, 0.75);
  }
  if (seg.boostLane && p.x > 0.42 && p.x < 0.98 && p.speed > 0) {
    p.boostT = Math.max(p.boostT, 0.5);
  }
  if (offRoad && p.speed > 1600) {
    const spot = playerKartScreen(state);
    emitParticles(spot.x, spot.y - 16, 2, ['#c9b18c', '#a98f66'], 300, true);
  }

  state.refreshDerived();
  if (p.lap > prevLap && p.totalZ < state.built.trackLength * TOTAL_LAPS) {
    state.showMessage(p.lap === TOTAL_LAPS ? 'FINAL LAP!' : `LAP ${p.lap}`, 1.8);
    audio.lapJingle();
  }
  if (p.totalZ >= state.built.trackLength * TOTAL_LAPS && state.mode === 'race') {
    finishRace();
  }
}

// --- rivals ----------------------------------------------------------------

function updateRival(rival, dt) {
  const seg = segmentAt(state.built, rival.totalZ + 1400);
  const diff = rival.totalZ - state.player.totalZ;
  // Mild rubber-banding: leaders ease off a touch, trailers press on.
  const rubber = clamp(1 - diff / 90000, 0.93, 1.09);
  let target = MAX_SPEED * rival.skill * rubber;
  target *= 1 - clamp(Math.abs(seg.curve) * 0.028, 0, 0.2);
  if (rival.boostT > 0) target = BOOST_SPEED * 0.96;
  if (rival.spinT > 0) target = 700;
  if (Math.abs(rival.x) > 1) target = Math.min(target, OFFROAD_LIMIT + 500);
  const rate = rival.speed < target ? ACCEL * 0.82 : BRAKING * 0.6;
  rival.speed = clamp(rival.speed + rate * dt, 0, BOOST_SPEED);
  if (Math.abs(rival.speed - target) < ACCEL * dt) rival.speed = target;

  // Racing line: apex inside the bend, plus a personal wobble.
  let targetX = clamp(-seg.curve * 0.085, -0.55, 0.55)
    + Math.sin(state.time * 0.55 + rival.phase) * 0.17;
  // Steer around frost slicks when they spot them.
  for (const slick of state.slicks) {
    const dz = slick.z - rival.totalZ;
    if (dz > 0 && dz < 850 && Math.abs(slick.x - rival.x) < 0.45) {
      targetX = slick.x + (rival.x <= slick.x ? -0.72 : 0.72);
    }
  }
  const steer = clamp((targetX - rival.x) * 1.6, -1, 1);
  rival.steerVis += (steer - rival.steerVis) * Math.min(1, dt * 6);
  rival.drifting = Math.abs(seg.curve) > 3.6 && rival.speed > MAX_SPEED * 0.55;
  rival.driftDir = Math.sign(seg.curve);
  rival.x += steer * dt * 1.35 * clamp(rival.speed / MAX_SPEED, 0, 1.1);
  rival.x -= dt * 0.62 * clamp(rival.speed / MAX_SPEED, 0, 1.1) * seg.curve * 0.3;
  rival.x = clamp(rival.x, -1.5, 1.5);

  rival.totalZ += rival.speed * dt;
  tickItemTimers(rival, dt);

  // Rivals draw and use items on a loose timer, favouring trailers.
  rival.itemTimer -= dt;
  if (rival.itemTimer <= 0 && state.mode === 'race') {
    if (!rival.item) {
      const rank = [state.player, ...state.rivals]
        .sort((a, b) => b.totalZ - a.totalZ).indexOf(rival) + 1;
      rival.item = rollItem(rank);
      rival.itemTimer = 0.8 + Math.random() * 2.2;
    } else {
      applyItem(state, rival, rival.item);
      rival.item = null;
      rival.itemTimer = 6.5 + Math.random() * 6;
    }
  }
  // Boost pads help rivals too.
  const here = segmentAt(state.built, rival.totalZ);
  if (here.boostPad && Math.abs(rival.x) < 0.88) {
    rival.boostT = Math.max(rival.boostT, 0.7);
  }
}

// --- interactions ------------------------------------------------------------

function checkCollisions(dt) {
  const p = state.player;
  for (const rival of state.rivals) {
    const dz = rival.totalZ - p.totalZ;
    const dx = p.x - rival.x;
    if (Math.abs(dz) < 310 && Math.abs(dx) < 0.46 && hopHeight(p) < 0.4) {
      const push = (dx === 0 ? 1 : Math.sign(dx));
      p.x += push * dt * 2.4;
      rival.x -= push * dt * 0.9;
      if (p.shieldT <= 0 && p.speed > rival.speed) {
        p.speed = Math.max(rival.speed * 0.94, p.speed - 2600 * dt * 8);
      }
      if (p.bumpCooldown <= 0) {
        p.bumpCooldown = 0.45;
        audio.bumpThud();
        const spot = playerKartScreen(state);
        emitParticles(spot.x + push * 170, spot.y - 90, 7, ['#ffd32a', '#ffffff'], 70);
      }
    }
  }
}

function checkSlicks() {
  const all = [state.player, ...state.rivals];
  for (const slick of state.slicks) {
    if ((slick.age || 0) < 1.6 && slick.owner) continue;
    for (const kart of all) {
      if (kart.spinT > 0 || kart.shieldT > 0 || hopHeight(kart) > 0.25) continue;
      if (Math.abs(kart.totalZ - slick.z) < 210 && Math.abs(kart.x - slick.x) < 0.44) {
        kart.spinT = 1.1; // one full spin, then the slick is spent
        kart.speed *= 0.42;
        kart.drifting = false;
        kart.driftCharge = 0;
        slick.life = 0;
        if (kart.isPlayer) {
          state.showMessage('FROST SPIN!', 1.2);
          audio.spinWobble();
        }
        break;
      }
    }
  }
}

function checkItemBoxes(dt) {
  const p = state.player;
  const len = state.built.trackLength;
  for (const box of state.built.boxes) {
    if (!box.active) {
      box.respawnT -= dt;
      if (box.respawnT <= 0) box.active = true;
      continue;
    }
    let dz = ((box.z - p.totalZ) % len + len) % len;
    if (dz > len / 2) dz -= len;
    const reach = p.magnetT > 0 ? 0.62 : 0.44;
    if (Math.abs(dz) < 280 && Math.abs(p.x - box.x) < reach
        && !p.item && state.rouletteT <= 0 && p.spinT <= 0) {
      box.active = false;
      box.respawnT = 7;
      state.rouletteT = 0.95;
      state.rouletteTickT = 0;
      audio.pickupChime();
    }
  }
  if (state.rouletteT > 0) {
    state.rouletteT -= dt;
    state.rouletteTickT -= dt;
    if (state.rouletteTickT <= 0) {
      state.rouletteTickT = 0.09;
      audio.rouletteTick();
    }
    if (state.rouletteT <= 0 && !p.item) {
      p.item = rollItem(state.position);
      state.showMessage(`${ITEMS[p.item].name}!`, 1.3);
      audio.pickupChime();
    }
  }
}

function usePlayerItem() {
  const p = state.player;
  if (!p.item || state.rouletteT > 0 || state.mode !== 'race') return;
  const item = p.item;
  p.item = null;
  applyItem(state, p, item);
  state.showMessage(`${ITEMS[item].cn}!`, 1.1);
  if (item === 'chili') audio.boostWhoosh();
  else if (item === 'shield') audio.shieldPop();
  else if (item === 'spring') audio.springBoing();
  else if (item === 'magnet') audio.pickupChime();
  else audio.bumpThud();
}

function finishRace() {
  const len = state.built.trackLength;
  const goal = len * TOTAL_LAPS;
  const all = [state.player, ...state.rivals];
  state.results = [...all]
    .sort((a, b) => b.totalZ - a.totalZ)
    .map((kart) => {
      const remaining = goal - kart.totalZ;
      const pace = Math.max(3200, kart.speed || MAX_SPEED * 0.8);
      return {
        racerIndex: kart.racerIndex,
        isPlayer: kart.isPlayer,
        time: state.raceTime + remaining / pace,
      };
    });
  state.finalPosition = state.results.findIndex((r) => r.isPlayer) + 1;
  state.mode = 'finish';
  spawnConfetti();
  audio.fanfare();
}

// --- mode updates ------------------------------------------------------------

function updateTitle(dt) {
  state.demoZ += dt * 5400;
  state.player.totalZ = state.demoZ;
  state.player.x = Math.sin(state.time * 0.45) * 0.38;
  state.player.speed = 5400;
  state.rivals.forEach((rival, i) => {
    rival.totalZ = state.demoZ + 650 + i * 430;
    rival.x = Math.sin(state.time * 0.6 + rival.phase) * 0.55;
    rival.steerVis = Math.cos(state.time * 0.6 + rival.phase) * 0.5;
  });
  state.refreshDerived();
  state.skyOffset += dt * 6;

  for (let i = 0; i < 3; i++) {
    if (input.tapped(`Digit${i + 1}`) && state.trackIndex !== i) {
      state.trackIndex = i;
      state.built = buildTrack(i);
      state.demoZ = 0;
      audio.ensureStarted();
      audio.rouletteTick();
    }
  }
  if (input.tapped('Enter', 'Space') || input.clicked) {
    audio.ensureStarted();
    state.startRace(state.trackIndex);
  }
}

function updateCountdown(dt) {
  state.countdownT -= dt;
  const beep = Math.ceil(state.countdownT - 0.55);
  if (beep !== state.lastCountdownBeep && beep >= 0 && beep <= 3) {
    state.lastCountdownBeep = beep;
    audio.countdownBeep(beep === 0);
  }
  state.player.steerVis = input.steerAxis() * 0.7;
  if (state.countdownT <= 0) {
    state.mode = 'race';
    state.showMessage('GO!', 0.9);
  }
  state.refreshDerived();
}

function updateRace(dt) {
  state.raceTime += dt;
  updatePlayer(dt);
  for (const rival of state.rivals) updateRival(rival, dt);
  checkCollisions(dt);
  checkSlicks();
  checkItemBoxes(dt);
  for (const slick of state.slicks) {
    slick.life -= dt;
    slick.age = (slick.age || 0) + dt;
  }
  state.slicks = state.slicks.filter((s) => s.life > 0);
  state.refreshDerived();
  const seg = segmentAt(state.built, state.player.totalZ);
  state.skyOffset += seg.curve * clamp(state.player.speed / MAX_SPEED, 0, 1.2) * dt * 16;
  if (input.tapped('KeyE', 'ControlLeft', 'ControlRight') || input.clicked) {
    usePlayerItem();
  }
}

function updateFinish(dt) {
  updateConfetti(dt);
  // Karts coast past the line behind the results panel.
  state.player.speed = Math.max(2600, state.player.speed - 900 * dt);
  state.player.totalZ += state.player.speed * dt;
  state.player.x += Math.sin(state.time * 0.8) * dt * 0.22;
  for (const rival of state.rivals) updateRival(rival, dt);
  state.refreshDerived();
  if (input.tapped('Enter')) {
    state.startRace((state.trackIndex + 1) % TRACKS.length);
  } else if (input.tapped('KeyR')) {
    state.startRace(state.trackIndex);
  } else {
    for (let i = 0; i < 3; i++) {
      if (input.tapped(`Digit${i + 1}`)) state.startRace(i);
    }
  }
}

function handleGlobalKeys() {
  if (input.tapped('KeyM')) {
    audio.ensureStarted();
    state.muted = audio.toggleMute();
  }
  if (state.mode === 'race' || state.mode === 'countdown') {
    if (input.tapped('KeyP')) state.paused = !state.paused;
    if (input.tapped('KeyR') && !state.paused) state.startRace(state.trackIndex);
  } else if (state.paused && input.tapped('KeyP')) {
    state.paused = false;
  }
  if (input.anyInteraction) audio.ensureStarted();
}

function update(dt) {
  state.time += dt;
  handleGlobalKeys();
  if (state.messageT > 0) state.messageT -= dt;
  if (!state.paused) {
    if (state.mode === 'title') updateTitle(dt);
    else if (state.mode === 'countdown') updateCountdown(dt);
    else if (state.mode === 'race') updateRace(dt);
    else if (state.mode === 'finish') updateFinish(dt);
    updateParticles(dt);
  }
  audio.updateEngine(
    clamp(state.player.speed / MAX_SPEED, 0, 1.3),
    state.player.drifting,
    state.player.boostT > 0,
    state.mode === 'race' && !state.paused,
  );
  input.endFrame();
}

function draw() {
  drawScene(ctx, state);
  if (state.mode === 'title') {
    drawTitle(ctx, state);
  } else {
    drawHud(ctx, state);
    if (state.shot === 'cover') drawCoverTitle(ctx, state);
    if (state.shot === 'items' || state.rouletteT > 0) drawItemShowcase(ctx, state);
    if (state.mode === 'countdown') drawCountdown(ctx, state);
    if (state.mode === 'finish') drawFinish(ctx, state);
    if (state.paused) drawPause(ctx);
  }
}

// Screenshot staging freezes one composed moment; normal play runs live.
const shotParam = new URLSearchParams(window.location.search).get('shot');
if (shotParam && ['cover', 'grid', 'items', 'finish'].includes(shotParam)) {
  stageShot(state, shotParam);
  const renderFrozen = () => {
    draw();
    requestAnimationFrame(renderFrozen);
  };
  requestAnimationFrame(renderFrozen);
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    const steps = Math.max(1, Math.ceil(dt / 0.02));
    for (let s = 0; s < steps; s++) update(dt / steps);
    draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// Small inspection hook for automated play tests.
window.__neon = {
  state,
  snapshot: () => ({
    mode: state.mode,
    track: state.trackIndex,
    lap: state.player.lap,
    position: state.position,
    speed: Math.round(state.player.speed),
    item: state.player.item,
    raceTime: Math.round(state.raceTime * 100) / 100,
  }),
};
