// Kart handling and the rival drivers. Physics is a velocity-vector model:
// the kart has a heading it steers, and a velocity that grip pulls toward the
// heading. Drifting loosens that pull, so the kart slides sideways while the
// nose points into the corner — and a held drift charges a boost.

import { HALF_WIDTH, sampleAt } from './track.js';

export const RACERS = [
  { name: 'You', color: '#ff4757', accent: '#ffd32a', helmet: '#ffffff' },
  { name: 'Mira', color: '#2ed573', accent: '#0f5132', helmet: '#ffeaa7' },
  { name: 'Toro', color: '#1e90ff', accent: '#0a3d62', helmet: '#dfe6e9' },
  { name: 'Pippa', color: '#eccc68', accent: '#b33939', helmet: '#ff6b81' },
  { name: 'Kaz', color: '#a55eea', accent: '#341f97', helmet: '#f1f2f6' },
  { name: 'Lulo', color: '#ff7f50', accent: '#7a2e0e', helmet: '#2f3542' },
  { name: 'Nix', color: '#00d2d3', accent: '#065a60', helmet: '#ffffff' },
  { name: 'Bram', color: '#57606f', accent: '#ffa502', helmet: '#ffa502' },
];

export function makeKart(id, isPlayer) {
  return {
    id, isPlayer,
    name: RACERS[id].name, color: RACERS[id].color,
    accent: RACERS[id].accent, helmet: RACERS[id].helmet,
    x: 0, y: 0, vx: 0, vy: 0, heading: 0, steerVis: 0,
    trackIndex: 0, lap: 1, progress: 0, surface: 'asphalt', lateral: 0,
    drifting: false, driftDir: 0, driftCharge: 0, boostTime: 0,
    spinTime: 0, starTime: 0, shield: false,
    item: null, roulette: 0, itemDelay: 0,
    finished: false, finishTime: 0, wrongWay: 0,
    skill: 0.94 + (id % 5) * 0.016,       // rivals differ a little in pace
    lineOffset: (id - 3.5) * 9,           // each rival favours its own line
    wobblePhase: id * 1.7,
  };
}

const BASE_TOP_SPEED = 448;
const BOOST_TOP_SPEED = 648;

export function kartSpeed(kart) {
  return Math.hypot(kart.vx, kart.vy);
}

// One physics step. input: {throttle -1..1, steer -1..1, drift bool}
export function stepKart(kart, input, dt, paceFactor = 1) {
  const spinning = kart.spinTime > 0;
  if (spinning) kart.spinTime -= dt;
  if (kart.boostTime > 0) kart.boostTime -= dt;
  if (kart.starTime > 0) kart.starTime -= dt;

  const fx = Math.cos(kart.heading), fy = Math.sin(kart.heading);
  let fSpeed = kart.vx * fx + kart.vy * fy;
  let lSpeed = -kart.vx * fy + kart.vy * fx;
  const speed = Math.abs(fSpeed);

  // Steering bites harder as speed builds, then eases off at full chat.
  const steerAuthority = Math.min(1, speed / 130) * (1 - Math.min(0.32, speed / 2400));
  const wantDrift = input.drift && !spinning && speed > 210 && Math.abs(input.steer) > 0.25;
  if (wantDrift && !kart.drifting) {
    kart.drifting = true;
    kart.driftDir = Math.sign(input.steer);
    kart.driftCharge = 0;
  }
  if (kart.drifting) {
    if (!input.drift || speed < 150 || spinning) {
      // Releasing a charged drift fires the mini-turbo.
      if (kart.driftCharge > 0.55) kart.boostTime = Math.max(kart.boostTime, 0.45 + kart.driftCharge * 0.55);
      kart.drifting = false;
      kart.driftCharge = 0;
    } else {
      kart.driftCharge = Math.min(1.6, kart.driftCharge + dt * (0.55 + Math.abs(input.steer) * 0.5));
      kart.heading += kart.driftDir * 1.85 * dt * steerAuthority;
      kart.heading += input.steer * 0.85 * dt * steerAuthority;
    }
  }
  if (!kart.drifting && !spinning) {
    const dir = fSpeed < -4 ? -1 : 1;
    kart.heading += input.steer * 2.35 * dt * steerAuthority * dir;
  }
  if (spinning) kart.heading += 9.5 * dt;

  // Re-decompose velocity after the heading change.
  const nfx = Math.cos(kart.heading), nfy = Math.sin(kart.heading);
  fSpeed = kart.vx * nfx + kart.vy * nfy;
  lSpeed = -kart.vx * nfy + kart.vy * nfx;

  const boosting = kart.boostTime > 0 || kart.starTime > 0;
  let top = (boosting ? BOOST_TOP_SPEED : BASE_TOP_SPEED) * paceFactor;
  if (kart.surface === 'grass') top *= boosting ? 0.72 : 0.46;
  if (kart.surface === 'dirt') top *= 0.82;

  if (!spinning) {
    if (input.throttle > 0) {
      const accel = boosting ? 560 : 330;
      fSpeed += accel * input.throttle * dt * Math.max(0, 1 - fSpeed / (top * 1.12));
    } else if (input.throttle < 0) {
      fSpeed += (fSpeed > 30 ? -620 : -260) * dt;
      fSpeed = Math.max(fSpeed, -150);
    }
  }
  // Drag toward the surface's top speed; coasting rolls to a stop slowly.
  const drag = kart.surface === 'grass' ? 1.15 : 0.22;
  fSpeed -= fSpeed * drag * dt * (input.throttle > 0 ? 0.35 : 1);
  if (fSpeed > top) fSpeed -= (fSpeed - top) * Math.min(1, 2.6 * dt);

  // Grip: lateral velocity bleeds away fast normally, slowly in a drift.
  const grip = kart.drifting ? 2.1 : 9.5;
  lSpeed -= lSpeed * Math.min(1, grip * dt);

  kart.vx = nfx * fSpeed - nfy * lSpeed;
  kart.vy = nfy * fSpeed + nfx * lSpeed;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.steerVis += ((input.steer || 0) - kart.steerVis) * Math.min(1, 12 * dt);
}

// A rival driver: aim at a point up the racing line, brake for curvature,
// drift the tight corners, and rubber-band gently toward the player's pace.
export function aiInput(kart, track, race, dt) {
  const speed = kartSpeed(kart);
  const lookAhead = 26 + speed * 0.085;
  const wobble = Math.sin(race.time * 0.35 + kart.wobblePhase) * 16;
  const target = sampleAt(track, kart.trackIndex + lookAhead, kart.lineOffset + wobble);
  const dx = target.x - kart.x, dy = target.y - kart.y;
  let angleDiff = Math.atan2(dy, dx) - kart.heading;
  while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
  while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, angleDiff * 2.4));

  // Brake by the sharpest curvature in the next stretch of samples.
  let worstCurve = 0;
  for (let off = 8; off < 70; off += 8) {
    const c = Math.abs(sampleAt(track, kart.trackIndex + off).curve);
    if (c > worstCurve) worstCurve = c;
  }
  const cornerSpeed = 470 - Math.min(265, worstCurve * 330);
  const throttle = speed > cornerSpeed + 26 ? -0.55 : 1;
  const drift = worstCurve > 0.62 && speed > 265 && Math.abs(steer) > 0.3;

  // Rubber-banding: a rival far behind gets a small pace gift, a runaway
  // leader is reined in — comebacks stay possible without feeling rigged.
  const gap = race.playerProgress - kart.progress;
  const rubber = Math.max(-0.045, Math.min(0.075, gap / 26000));
  const pace = kart.skill + rubber;

  // Item use: hold briefly, then fire. Shells wait for a target ahead.
  let useItem = false;
  if (kart.item && kart.roulette <= 0) {
    kart.itemDelay -= dt;
    if (kart.itemDelay <= 0) useItem = true;
  }
  return { throttle, steer, drift, useItem, pace };
}

// The skilled-autopilot used by the balance test: same eyes as a rival, but
// sharper line, later braking, and it drifts every real corner.
export function autopilotInput(kart, track, race) {
  const speed = kartSpeed(kart);
  const lookAhead = 30 + speed * 0.095;
  const ahead = sampleAt(track, kart.trackIndex + lookAhead * 1.6);
  const apexLean = Math.max(-HALF_WIDTH * 0.55, Math.min(HALF_WIDTH * 0.55, -ahead.curve * 130));
  const target = sampleAt(track, kart.trackIndex + lookAhead, apexLean);
  let angleDiff = Math.atan2(target.y - kart.y, target.x - kart.x) - kart.heading;
  while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
  while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
  let worstCurve = 0;
  for (let off = 8; off < 78; off += 8) {
    worstCurve = Math.max(worstCurve, Math.abs(sampleAt(track, kart.trackIndex + off).curve));
  }
  const cornerSpeed = 500 - Math.min(250, worstCurve * 300);
  return {
    throttle: speed > cornerSpeed + 40 ? -0.4 : 1,
    steer: Math.max(-1, Math.min(1, angleDiff * 2.7)),
    drift: worstCurve > 0.55 && speed > 250,
    useItem: Boolean(kart.item) && kart.roulette <= 0,
    pace: 1.0,
  };
}
