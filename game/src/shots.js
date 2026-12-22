// Deterministic screenshot staging. Loading the game with ?shot=cover,
// ?shot=grid, ?shot=items or ?shot=finish freezes a composed race moment
// (big drifting kart on a bend, the starting grid, an item showcase, the
// finish arch) so captures are identical on every run. Normal play never
// touches this module's staging.

import { seededRandom } from './config.js';

function placeBoxRow(state, z) {
  const xs = [-0.55, 0, 0.55];
  xs.forEach((x, i) => {
    const box = state.built.boxes[i];
    box.z = z;
    box.x = x;
    box.active = true;
    box.phase = i * 1.7;
  });
}

function seedDriftSparks(state) {
  const rand = seededRandom(2026);
  const colors = ['#54a0ff', '#ff9ff3', '#ffffff', '#ffd32a'];
  for (let i = 0; i < 46; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    state.particles.push({
      x: 640 + side * (120 + rand() * 130),
      y: 668 - rand() * 46,
      vx: side * (60 + rand() * 160),
      vy: -(30 + rand() * 120),
      life: 0.4 + rand() * 0.5,
      maxLife: 0.9,
      size: 2.5 + rand() * 4,
      color: colors[i % colors.length],
      smoke: false,
    });
  }
  for (let i = 0; i < 14; i++) {
    state.particles.push({
      x: 640 + (rand() - 0.5) * 330,
      y: 684 - rand() * 30,
      vx: (rand() - 0.5) * 60,
      vy: -20 - rand() * 40,
      life: 0.7,
      maxLife: 1,
      size: 9 + rand() * 13,
      color: '#e8ecf4',
      smoke: true,
    });
  }
}

function seedConfetti(state) {
  const rand = seededRandom(777);
  const colors = ['#ff6b9d', '#ffd32a', '#48dbfb', '#7bed9f', '#ff9ff3', '#54a0ff'];
  for (let i = 0; i < 170; i++) {
    state.confetti.push({
      x: rand() * 1280,
      y: rand() * 560,
      vx: (rand() - 0.5) * 60,
      vy: 90 + rand() * 150,
      rot: rand() * Math.PI,
      vr: (rand() - 0.5) * 7,
      w: 7 + rand() * 8,
      h: 4 + rand() * 6,
      color: colors[i % colors.length],
    });
  }
}

// Rivals that look ahead on screen but are a lap behind in race progress,
// so the HUD position stays honest while the frame stays busy.
function stageRivals(state, aheadTotalZ, visualAhead) {
  state.rivals.forEach((rival, i) => {
    if (i === 0) {
      rival.totalZ = aheadTotalZ;
      rival.x = -0.32;
    } else if (i <= visualAhead.length) {
      const [dz, x] = visualAhead[i - 1];
      rival.totalZ = state.player.totalZ - state.built.trackLength + dz;
      rival.x = x;
    } else {
      rival.totalZ = state.player.totalZ - 900 * (i - visualAhead.length);
      rival.x = (i % 2 === 0 ? -0.45 : 0.45);
    }
    rival.speed = 8600;
    rival.steerVis = 0.3;
  });
}

export function stageShot(state, shot) {
  state.shot = shot;
  state.time = 12.34;

  if (shot === 'cover') {
    state.startRace(0);
    state.mode = 'race';
    const lapZ = 430 * 200; // the strong right-hander by the ferris wheel
    state.player.totalZ = state.built.trackLength + lapZ;
    state.player.x = 0.28;
    state.player.speed = 11800;
    state.player.boostT = 1.7;
    state.player.drifting = true;
    state.player.driftDir = 1;
    state.player.driftCharge = 1.02;
    state.player.steerVis = 0.85;
    state.player.item = 'chili';
    state.raceTime = 74.32;
    stageRivals(state, state.player.totalZ + 3300,
      [[880, 0.8], [1480, -0.02], [2150, 0.74], [2900, 0.12]]);
    placeBoxRow(state, lapZ + 2450);
    seedDriftSparks(state);
  } else if (shot === 'grid') {
    state.startRace(0);
    state.mode = 'countdown';
    state.countdownT = 0.42; // frozen on GO!
    state.raceTime = 0;
  } else if (shot === 'items') {
    state.startRace(1);
    state.mode = 'race';
    const lapZ = Math.floor(state.built.segmentCount * 0.3) * 200;
    state.player.totalZ = state.built.trackLength + lapZ;
    state.player.x = -0.08;
    state.player.speed = 11200;
    state.player.boostT = 1.5;
    state.player.shieldT = 6.2;
    state.player.steerVis = -0.25;
    state.player.item = 'chili';
    state.raceTime = 96.48;
    stageRivals(state, state.player.totalZ + 2700,
      [[760, 0.58], [1320, -0.6], [1980, 0.24]]);
    state.rivals[1].shieldT = 5;
    state.rivals[2].boostT = 1.2;
    placeBoxRow(state, lapZ + 2350);
    state.slicks.push(
      { z: state.player.totalZ + 1750, x: 0.45, owner: state.rivals[0], life: 20, age: 3 },
      { z: state.player.totalZ + 2650, x: -0.42, owner: state.rivals[0], life: 20, age: 3 },
    );
    seedDriftSparks(state);
  } else if (shot === 'finish') {
    state.startRace(0);
    state.mode = 'finish';
    state.player.totalZ = state.built.trackLength * 3 - 1550;
    state.player.x = 0.05;
    state.player.speed = 10400;
    state.player.boostT = 1.1;
    state.player.steerVis = 0.1;
    state.raceTime = 168.24;
    state.finalPosition = 1;
    stageRivals(state, state.player.totalZ - state.built.trackLength + 2600,
      [[820, -0.55], [1520, 0.5], [2250, -0.15]]);
    state.results = [
      { racerIndex: 0, isPlayer: true, time: 168.24 },
      { racerIndex: 2, isPlayer: false, time: 170.91 },
      { racerIndex: 4, isPlayer: false, time: 172.47 },
      { racerIndex: 1, isPlayer: false, time: 174.03 },
      { racerIndex: 6, isPlayer: false, time: 175.88 },
      { racerIndex: 3, isPlayer: false, time: 177.31 },
      { racerIndex: 5, isPlayer: false, time: 179.64 },
      { racerIndex: 7, isPlayer: false, time: 182.15 },
    ];
    seedConfetti(state);
  }
  state.refreshDerived();
}
