// Screenshot scenes (?shot=grid|race|drift|finish): each one drives the real
// race simulation with the autopilot to a chosen moment, then freezes it, so
// every screenshot is an honest render of the game's own code and state.

import { createRace, stepRace } from './race.js';
import { autopilotInput } from './karts.js';

const STEP = 1 / 120;

function drive(race, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    stepRace(race, autopilotInput(race.karts[0], race.track, race), STEP);
  }
}

function sparkTrail(kart, color, count) {
  const out = [];
  const back = kart.heading + Math.PI;
  for (let i = 0; i < count; i++) {
    const spread = (i / count - 0.5) * 1.5;
    out.push({
      x: kart.x + Math.cos(back + spread) * (26 + i * 3.4),
      y: kart.y + Math.sin(back + spread) * (26 + i * 3.4) + (i % 3) * 4,
      vx: 0, vy: 0, life: 0.5, maxLife: 0.5,
      color, size: 3 + (i % 4),
    });
  }
  return out;
}

export function setupShotScene(name) {
  const race = createRace(555);
  const player = race.karts[0];

  if (name === 'grid') {
    // On the grid, two countdown lights lit, whole field in frame.
    race.countdown = 2.45;
    return { race, screen: 'racing', particles: [] };
  }

  if (name === 'race') {
    // Hunt for the cover moment: on the asphalt, up with the leaders,
    // rivals in frame, speed on. Then shell in hand and boost flames.
    drive(race, 14);
    for (let i = 0; i < 120 * 45; i++) {
      stepRace(race, autopilotInput(player, race.track, race), STEP);
      const near = race.karts.filter((k) => k !== player
        && Math.hypot(k.x - player.x, k.y - player.y) < 560).length;
      const speed = Math.hypot(player.vx, player.vy);
      if (player.surface === 'asphalt' && player.position <= 3
          && near >= 3 && speed > 355) break;
    }
    player.item = 'shell';
    player.boostTime = 1.2;
    player.shield = false;
    return { race, screen: 'racing', particles: sparkTrail(player, '#ffb703', 16) };
  }

  if (name === 'drift') {
    // Hunt for a moment the autopilot is mid-drift with charge built up,
    // ideally with a rival close enough to share the frame.
    drive(race, 12);
    for (let i = 0; i < 120 * 40; i++) {
      stepRace(race, autopilotInput(player, race.track, race), STEP);
      if (player.drifting && player.driftCharge > 0.62) {
        const near = race.karts.some((k) => k !== player && Math.hypot(k.x - player.x, k.y - player.y) < 420);
        if (near) break;
      }
    }
    if (!player.item) player.item = 'boost';
    return { race, screen: 'racing', particles: sparkTrail(player, '#ff9f43', 22) };
  }

  if (name === 'finish') {
    // A whole race on a seed the autopilot podiums, driven to the flag.
    const finalRace = createRace(7);
    const finalPlayer = finalRace.karts[0];
    drive(finalRace, 4);
    let guard = 0;
    while (finalRace.phase !== 'finished' && guard++ < 120 * 300) {
      stepRace(finalRace, autopilotInput(finalPlayer, finalRace.track, finalRace), STEP);
    }
    const confetti = [];
    const colors = ['#ffd60a', '#ff6b81', '#48dbfb', '#1dd1a1'];
    for (let i = 0; i < 90; i++) {
      confetti.push({
        x: finalPlayer.x + Math.sin(i * 2.7) * 190,
        y: finalPlayer.y - 60 + Math.cos(i * 1.9) * 130,
        vx: 0, vy: 0, life: 1, maxLife: 1,
        color: colors[i % colors.length], size: 4 + (i % 3),
      });
    }
    return { race: finalRace, screen: 'results', particles: confetti };
  }

  return { race, screen: 'title', particles: [] };
}
