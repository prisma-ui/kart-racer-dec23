// Coral Cove Karting — entry point: input (keyboard + mouse), the fixed-step
// game loop, particles, sound hooks and the title / race / results flow.
// Screenshot scenes live in shots.js and are reached with ?shot=<name>.

import { createRace, stepRace } from './race.js';
import { autopilotInput, kartSpeed } from './karts.js';
import { renderRace, drawTitle, drawResults, drawPause } from './render.js';
import { createAudio } from './audio.js';
import { setupShotScene } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');
const audio = createAudio();

const view = { w: 1280, h: 800 };
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  view.w = window.innerWidth;
  view.h = window.innerHeight;
  canvas.width = Math.round(view.w * dpr);
  canvas.height = Math.round(view.h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

const keys = new Set();
const mouse = { down: false, x: 0, y: 0 };
let screen = 'title';            // title -> racing -> results (pause overlays racing)
let paused = false;
let race = createRace(7);
let particles = [];
let confettiDone = false;
let lastCountdownBeep = 4;

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
if (shotName) {
  const scene = setupShotScene(shotName);
  race = scene.race;
  screen = scene.screen;
  particles = scene.particles;
}

function playerInput() {
  const left = keys.has('arrowleft') || keys.has('a');
  const right = keys.has('arrowright') || keys.has('d');
  const up = keys.has('arrowup') || keys.has('w');
  const down = keys.has('arrowdown') || keys.has('s');
  let steer = (right ? 1 : 0) - (left ? 1 : 0);
  let throttle = up ? 1 : down ? -1 : 0;
  if (mouse.down && screen === 'racing') {
    // Hold the mouse and the kart steers toward the pointer, throttle on.
    const player = race.karts[0];
    const zoom = view.h / (980 + Math.min(360, kartSpeed(player) * 0.55));
    const dx = (mouse.x - view.w / 2) / zoom;
    const dy = (mouse.y - view.h / 2) / zoom;
    let diff = Math.atan2(dy, dx) - player.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    steer = Math.max(-1, Math.min(1, diff * 2.2));
    throttle = 1;
  }
  return {
    throttle,
    steer,
    drift: keys.has('shift'),
    useItem: keys.has(' ') || keys.has('x'),
  };
}

function spawnParticles(x, y, color, count, speed, life, size) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 26,
      life: life * (0.6 + Math.random() * 0.7), maxLife: life,
      color, size: size * (0.6 + Math.random() * 0.8),
    });
  }
}

function handleEvents(events) {
  for (const ev of events) {
    const kart = race.karts[ev.kart];
    if (ev.type === 'go') { audio.beep(true); statusLine.textContent = 'Go! Race started.'; }
    if (ev.type === 'pickup' && kart?.isPlayer) audio.pickup();
    if (ev.type === 'itemReady' && kart?.isPlayer) {
      audio.itemReady();
      statusLine.textContent = `Item ready: ${ev.item}. Press space to use it.`;
    }
    if (ev.type === 'useItem') {
      if (ev.item === 'boost' || ev.item === 'star') audio.boost();
      if (ev.item === 'shell') audio.shell();
      if (kart?.isPlayer) spawnParticles(kart.x, kart.y, '#ffd60a', 14, 130, 0.5, 4);
    }
    if (ev.type === 'pad' && kart?.isPlayer) audio.pad();
    if (ev.type === 'hit' && kart) {
      spawnParticles(kart.x, kart.y, ev.result === 'shielded' ? '#54a0ff' : '#ffe66d', 18, 190, 0.6, 4.5);
      if (kart.isPlayer) {
        if (ev.result === 'spun') { audio.hit(); statusLine.textContent = 'You spun out!'; }
        if (ev.result === 'shielded') audio.shieldPop();
      }
    }
    if (ev.type === 'lap') { audio.lap(ev.lap === 3); statusLine.textContent = `Lap ${ev.lap} of 3.`; }
    if (ev.type === 'finish' && kart?.isPlayer) {
      audio.fanfare();
      screen = 'results';
      statusLine.textContent = `Finished ${kart.position} of ${race.karts.length}.`;
    }
  }
}

function startRace() {
  race = createRace((Math.random() * 1e9) | 0);
  particles = [];
  confettiDone = false;
  paused = false;
  lastCountdownBeep = 4;
  screen = 'racing';
  audio.unlock();
  statusLine.textContent = 'Race starting. Three laps, eight karts.';
}

window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
  keys.add(key);
  audio.unlock();
  if (key === 'm') statusLine.textContent = audio.toggleMute() ? 'Sound off.' : 'Sound on.';
  if (screen === 'title' && (key === 'enter' || key === ' ')) startRace();
  else if (screen === 'results' && key === 'enter') startRace();
  else if (screen === 'racing' && (key === 'p' || key === 'escape')) paused = !paused;
  if (key === 'r' && screen !== 'title') startRace();
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('pointerdown', (e) => {
  audio.unlock();
  mouse.down = true;
  mouse.x = e.clientX; mouse.y = e.clientY;
  if (screen === 'title' || screen === 'results') startRace();
});
window.addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
window.addEventListener('pointerup', () => { mouse.down = false; });

let last = performance.now();
let accumulator = 0;
const STEP = 1 / 120;

function frame(now) {
  if (!shotName) requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const time = now / 1000;

  if (!shotName && screen === 'racing' && !paused) {
    accumulator += dt;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      const events = stepRace(race, playerInput(), STEP);
      handleEvents(events);
      const player = race.karts[0];
      if (player.drifting && Math.random() < 0.75) {
        const back = player.heading + Math.PI;
        spawnParticles(
          player.x + Math.cos(back) * 22, player.y + Math.sin(back) * 22,
          player.driftCharge > 0.55 ? '#ff9f43' : '#48dbfb', 2, 90, 0.4, 3.6,
        );
      }
      if (player.boostTime > 0 && Math.random() < 0.6) {
        spawnParticles(player.x, player.y, 'rgba(255,170,60,0.9)', 1, 40, 0.35, 5);
      }
      if (race.phase === 'countdown') {
        const beep = Math.ceil(race.countdown - 0.6);
        if (beep < lastCountdownBeep && beep >= 1) { audio.beep(false); lastCountdownBeep = beep; }
      }
    }
    const player = race.karts[0];
    audio.engine(Math.min(1, kartSpeed(player) / 620), player.drifting);
  } else {
    audio.silence();
  }

  if (screen === 'results' && !confettiDone && !shotName) {
    confettiDone = true;
    const player = race.karts[0];
    for (const color of ['#ffd60a', '#ff6b81', '#48dbfb', '#1dd1a1']) {
      spawnParticles(player.x, player.y - 30, color, 26, 320, 1.3, 5);
    }
  }

  particles = particles.filter((p) => {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 130 * dt;
    return p.life > 0;
  });

  if (screen === 'title') drawTitle(ctx, race, view, time);
  else if (screen === 'results') drawResults(ctx, race, view, time);
  else {
    renderRace(ctx, race, view, particles, time);
    if (paused) drawPause(ctx, view);
  }
  // Screenshot scenes are frozen moments: one frame, then stop, so a
  // headless browser can capture them without chasing the animation loop.
  if (shotName) document.title = `shot-ready:${shotName}`;
}
if (shotName) {
  frame(performance.now());
} else {
  requestAnimationFrame(frame);
}

// Exposed for the balance test harness in Node-like tooling and curious devs.
window.__coralCove = { createRace, stepRace, autopilotInput, get race() { return race; } };
