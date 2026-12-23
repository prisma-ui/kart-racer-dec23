// Race orchestration: grid, countdown, laps, positions, collisions, finish.
// Pure logic with no DOM, so the balance test can run whole races in Node.

import { buildTrack, locateOnTrack, mulberry32, sampleAt } from './track.js';
import { aiInput, makeKart, stepKart } from './karts.js';
import { makeBoostPads, makeItemBoxes, stepItems, useItem, hitKart } from './items.js';

export const TOTAL_LAPS = 3;
export const FIELD_SIZE = 8;

export function createRace(seed = 7) {
  const track = buildTrack();
  const race = {
    track,
    rand: mulberry32(seed),
    seed,
    karts: [],
    itemBoxes: makeItemBoxes(track),
    boostPads: makeBoostPads(track),
    projectiles: [],
    peels: [],
    phase: 'countdown',           // countdown -> racing -> finished
    countdown: 3.6,
    time: 0,
    playerProgress: 0,
    events: [],
    message: '',
    messageTime: 0,
  };
  // Grid: two columns behind the start line, player in the last slot so the
  // whole field is there to chase. Start line is sample 0.
  const n = track.samples.length;
  for (let i = 0; i < FIELD_SIZE; i++) {
    const kart = makeKart(i, i === 0);
    const row = Math.floor((FIELD_SIZE - 1 - i) / 2);
    const col = (FIELD_SIZE - 1 - i) % 2;
    const index = n - 14 - row * 13;
    const p = sampleAt(track, index, col === 0 ? -38 : 38);
    kart.x = p.x; kart.y = p.y;
    kart.heading = Math.atan2(p.ty, p.tx);
    kart.trackIndex = index;
    kart.progress = index - n - col * 0.5;   // outside slot starts a nose behind
    kart.position = i + 1;
    race.karts.push(kart);
  }
  updatePositions(race);
  return race;
}

export function updatePositions(race) {
  const order = [...race.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  order.forEach((kart, i) => { kart.position = i + 1; });
  race.standings = order;
  return order;
}

function collideKarts(race) {
  const karts = race.karts;
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d === 0 || d > 34) continue;
      const push = (34 - d) / 2;
      const ux = dx / d, uy = dy / d;
      a.x -= ux * push; a.y -= uy * push;
      b.x += ux * push; b.y += uy * push;
      // A starred kart bulldozes: the other kart spins, the star rolls on.
      if (a.starTime > 0 && b.starTime <= 0) race.events.push({ type: 'hit', kart: b.id, result: hitKart(b, 'star') });
      else if (b.starTime > 0 && a.starTime <= 0) race.events.push({ type: 'hit', kart: a.id, result: hitKart(a, 'star') });
      const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
      if (rel < 0) {
        const impulse = -rel * 0.42;
        a.vx -= ux * impulse; a.vy -= uy * impulse;
        b.vx += ux * impulse; b.vy += uy * impulse;
      }
    }
  }
}

// Advance the race. playerInput drives kart 0; rivals drive themselves.
// Returns the events that happened this step (pickups, hits, lap calls).
export function stepRace(race, playerInput, dt) {
  race.events = [];
  if (race.phase === 'countdown') {
    race.countdown -= dt;
    if (race.countdown <= 0) {
      race.phase = 'racing';
      race.events.push({ type: 'go' });
    }
    return race.events;
  }
  race.time += dt;
  const n = race.track.samples.length;
  race.playerProgress = race.karts[0].progress;

  for (const kart of race.karts) {
    let input, pace = 1;
    if (kart.finished) {
      input = aiInput(kart, race.track, race, dt);   // victory lap cruise
      pace = 0.8;
    } else if (kart.isPlayer) {
      input = playerInput;
      pace = playerInput.pace ?? 1;
    } else {
      input = aiInput(kart, race.track, race, dt);
      pace = input.pace;
    }
    if (input.useItem) {
      const fired = useItem(race, kart);
      if (fired) race.events.push({ type: 'useItem', kart: kart.id, item: fired });
    }
    stepKart(kart, input, dt, pace);

    const before = kart.trackIndex;
    const located = locateOnTrack(race.track, kart);
    kart.trackIndex = located.index;
    kart.lateral = located.lateral;
    kart.surface = located.surface;
    // Unwrap progress across the start line; a jump of more than half the
    // circuit is the wrap, anything smaller is real movement.
    let delta = located.index - before;
    if (delta < -n / 2) delta += n;
    if (delta > n / 2) delta -= n;
    kart.progress += delta;
    kart.wrongWay = delta < -0.02 ? kart.wrongWay + dt : 0;

    const lapNow = Math.floor(kart.progress / n) + 1;
    if (lapNow > kart.lap && !kart.finished) {
      kart.lap = lapNow;
      if (kart.lap > TOTAL_LAPS) {
        kart.finished = true;
        kart.finishTime = race.time;
        race.events.push({ type: 'finish', kart: kart.id });
        if (kart.isPlayer) {
          race.phase = 'finished';
          race.message = '';
        }
      } else if (kart.isPlayer) {
        race.message = kart.lap === TOTAL_LAPS ? 'FINAL LAP!' : `LAP ${kart.lap}`;
        race.messageTime = 2.2;
        race.events.push({ type: 'lap', kart: kart.id, lap: kart.lap });
      }
    }
  }

  collideKarts(race);
  race.events.push(...stepItems(race, dt));
  updatePositions(race);
  if (race.messageTime > 0) race.messageTime -= dt;
  return race.events;
}

export function formatTime(seconds) {
  if (!isFinite(seconds)) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export function ordinal(place) {
  return ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][place - 1] ?? `${place}th`;
}
