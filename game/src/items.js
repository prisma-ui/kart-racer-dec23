// Item boxes and the five pickups. What you draw depends on where you run:
// the leader gets defence, the back of the pack gets comebacks.

import { sampleAt } from './track.js';

export const ITEM_INFO = {
  boost: { label: 'Turbo', glyph: '»', color: '#ff9f43' },
  star: { label: 'Star', glyph: '★', color: '#feca57' },
  shell: { label: 'Shell', glyph: '●', color: '#1dd1a1' },
  peel: { label: 'Peel', glyph: '◐', color: '#f6e58d' },
  shield: { label: 'Shield', glyph: '⬡', color: '#54a0ff' },
};

export function makeItemBoxes(track) {
  const boxes = [];
  for (const rowIndex of track.itemRows) {
    for (const lateral of [-52, 0, 52]) {
      const p = sampleAt(track, rowIndex, lateral);
      boxes.push({ x: p.x, y: p.y, active: true, respawn: 0, bobPhase: boxes.length * 0.9 });
    }
  }
  return boxes;
}

export function makeBoostPads(track) {
  return track.boostPads.map((index) => {
    const p = sampleAt(track, index, 0);
    return { x: p.x, y: p.y, angle: Math.atan2(p.ty, p.tx) };
  });
}

// Weighted draw by race position (1 = leading). Deterministic via race RNG.
export function drawItem(position, fieldSize, rand) {
  const backness = fieldSize <= 1 ? 0 : (position - 1) / (fieldSize - 1);
  const table = [
    ['peel', 0.34 - backness * 0.22],
    ['shield', 0.26 - backness * 0.10],
    ['shell', 0.20 + backness * 0.06],
    ['boost', 0.16 + backness * 0.16],
    ['star', 0.04 + backness * 0.10],
  ];
  let roll = rand();
  for (const [item, weight] of table) {
    roll -= weight;
    if (roll <= 0) return item;
  }
  return 'boost';
}

// Fire the held item. Returns an event string for sound/HUD, or null.
export function useItem(race, kart) {
  if (!kart.item || kart.roulette > 0 || kart.spinTime > 0) return null;
  const item = kart.item;
  kart.item = null;
  const fx = Math.cos(kart.heading), fy = Math.sin(kart.heading);
  if (item === 'boost') {
    kart.boostTime = Math.max(kart.boostTime, 1.5);
  } else if (item === 'star') {
    kart.starTime = 5.2;
    kart.boostTime = Math.max(kart.boostTime, 5.2);
  } else if (item === 'shield') {
    kart.shield = true;
  } else if (item === 'shell') {
    race.projectiles.push({
      x: kart.x + fx * 34, y: kart.y + fy * 34,
      vx: fx * 720 + kart.vx * 0.35, vy: fy * 720 + kart.vy * 0.35,
      owner: kart.id, life: 4.5,
    });
  } else if (item === 'peel') {
    race.peels.push({ x: kart.x - fx * 36, y: kart.y - fy * 36, owner: kart.id, armTime: 0.8 });
  }
  return item;
}

// A hit spins a kart exactly once — unless a shield eats it or a star shrugs
// it off. Returns what happened so the caller can play the right sound.
export function hitKart(kart, source) {
  if (kart.starTime > 0 || kart.spinTime > 0 || kart.finished) return 'shrugged';
  if (kart.shield) {
    kart.shield = false;
    return 'shielded';
  }
  kart.spinTime = 1.15;
  kart.vx *= 0.32;
  kart.vy *= 0.32;
  kart.drifting = false;
  kart.driftCharge = 0;
  kart.lastHitBy = source;
  return 'spun';
}

export function stepItems(race, dt) {
  const events = [];
  for (const box of race.itemBoxes) {
    if (!box.active) {
      box.respawn -= dt;
      if (box.respawn <= 0) box.active = true;
      continue;
    }
    for (const kart of race.karts) {
      if (kart.item || kart.roulette > 0 || kart.finished) continue;
      if (Math.hypot(kart.x - box.x, kart.y - box.y) < 34) {
        box.active = false;
        box.respawn = 6;
        kart.roulette = 0.85;
        kart.itemDelay = 1.2 + race.rand() * 2.6;
        events.push({ type: 'pickup', kart: kart.id });
        break;
      }
    }
  }
  for (const kart of race.karts) {
    if (kart.roulette > 0) {
      kart.roulette -= dt;
      if (kart.roulette <= 0) {
        kart.item = drawItem(kart.position ?? 4, race.karts.length, race.rand);
        events.push({ type: 'itemReady', kart: kart.id, item: kart.item });
      }
    }
  }
  for (const pad of race.boostPads) {
    for (const kart of race.karts) {
      if (Math.hypot(kart.x - pad.x, kart.y - pad.y) < 46) {
        if (kart.boostTime < 0.7) events.push({ type: 'pad', kart: kart.id });
        kart.boostTime = Math.max(kart.boostTime, 1.0);
      }
    }
  }
  race.projectiles = race.projectiles.filter((shell) => {
    shell.x += shell.vx * dt;
    shell.y += shell.vy * dt;
    shell.life -= dt;
    if (shell.life <= 0) return false;
    for (const kart of race.karts) {
      if (kart.id === shell.owner || kart.finished) continue;
      if (Math.hypot(kart.x - shell.x, kart.y - shell.y) < 30) {
        events.push({ type: 'hit', kart: kart.id, result: hitKart(kart, 'shell') });
        return false;
      }
    }
    return true;
  });
  race.peels = race.peels.filter((peel) => {
    if (peel.armTime > 0) peel.armTime -= dt;
    for (const kart of race.karts) {
      if (kart.finished || (kart.id === peel.owner && peel.armTime > 0)) continue;
      if (Math.hypot(kart.x - peel.x, kart.y - peel.y) < 27) {
        events.push({ type: 'hit', kart: kart.id, result: hitKart(kart, 'peel') });
        return false;
      }
    }
    return true;
  });
  return events;
}
