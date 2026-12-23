// All drawing: the coastal circuit, karts, effects, HUD and screens.
// The camera trails the player and pulls back as speed builds.

import { HALF_WIDTH } from './track.js';
import { ITEM_INFO } from './items.js';
import { TOTAL_LAPS, formatTime, ordinal } from './race.js';
import { kartSpeed } from './karts.js';

const FONT = '"Arial Black", "Segoe UI", system-ui, sans-serif';
const BODY_FONT = '"Segoe UI", system-ui, sans-serif';

function ribbon(ctx, samples, width, style, dash = null, offset = 0, dashPhase = 0) {
  ctx.beginPath();
  for (let i = 0; i <= samples.length; i++) {
    const s = samples[i % samples.length];
    const x = s.x + s.nx * offset, y = s.y + s.ny * offset;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.setLineDash(dash ?? []);
  ctx.lineDashOffset = dashPhase;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;
}

function drawScenery(ctx, item, time) {
  const { x, y, scale: s, seed } = item;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  if (item.kind === 'palm') {
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(6, 8); ctx.lineTo(16, 2); ctx.stroke();
    ctx.strokeStyle = '#8a5a33';
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(6, -26, 14, -44); ctx.stroke();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + seed * 3 + Math.sin(time * 0.8 + seed * 9) * 0.04;
      ctx.strokeStyle = i % 2 ? '#1e9e5a' : '#27b463';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(14, -44);
      ctx.quadraticCurveTo(14 + Math.cos(a) * 30, -44 + Math.sin(a) * 22 - 12, 14 + Math.cos(a) * 52, -44 + Math.sin(a) * 34 + 10);
      ctx.stroke();
    }
    ctx.fillStyle = '#6d4423';
    ctx.beginPath(); ctx.arc(10, -40, 6, 0, 7); ctx.arc(19, -38, 5, 0, 7); ctx.fill();
  } else if (item.kind === 'pine') {
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath(); ctx.ellipse(8, 8, 30, 13, 0, 0, 7); ctx.fill();
    for (const [r, dy, c] of [[34, 0, '#14663f'], [26, -22, '#1a7d4c'], [17, -42, '#21965c']]) {
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(0, dy, r, 0, 7); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath(); ctx.arc(-9, -48, 8, 0, 7); ctx.fill();
  } else if (item.kind === 'rock') {
    ctx.fillStyle = '#8d99ae';
    ctx.beginPath();
    ctx.moveTo(-24, 12); ctx.lineTo(-14, -14); ctx.lineTo(6, -22); ctx.lineTo(24, -4); ctx.lineTo(18, 14);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a9b6c9';
    ctx.beginPath(); ctx.moveTo(-14, -14); ctx.lineTo(6, -22); ctx.lineTo(10, -2); ctx.lineTo(-6, 2); ctx.closePath(); ctx.fill();
  } else {
    ctx.fillStyle = '#2f9e57';
    for (const [dx, dy, r] of [[-14, 4, 16], [8, -4, 20], [20, 8, 13]]) {
      ctx.beginPath(); ctx.arc(dx, dy, r, 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#ff8fab';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.arc(-14 + seed * 40 + i * 9, -8 + (i % 2) * 12, 3.4, 0, 7); ctx.fill();
    }
  }
  ctx.restore();
}

function drawLandmarks(ctx, time) {
  // Lighthouse on the infield hill.
  ctx.save();
  ctx.translate(-260, -60);
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.beginPath(); ctx.ellipse(14, 62, 52, 16, 0, 0, 7); ctx.fill();
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? '#e63946' : '#f8f9fa';
    const w = 30 - i * 3;
    ctx.fillRect(-w / 2, 56 - (i + 1) * 30, w, 30);
  }
  ctx.fillStyle = '#22303f';
  ctx.fillRect(-15, -80, 30, 18);
  ctx.fillStyle = '#ffd60a';
  ctx.beginPath(); ctx.arc(0, -71, 8, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,214,10,0.16)';
  ctx.beginPath();
  ctx.moveTo(0, -71);
  ctx.lineTo(Math.cos(time * 0.5) * 340, -71 + Math.sin(time * 0.5) * 120 - 46);
  ctx.lineTo(Math.cos(time * 0.5) * 340, -71 + Math.sin(time * 0.5) * 120 + 46);
  ctx.closePath(); ctx.fill();
  ctx.restore();

  // Grandstand along the start straight.
  ctx.save();
  ctx.translate(-560, -830);
  ctx.fillStyle = '#5b6b7f';
  ctx.fillRect(-260, -30, 520, 96);
  const crowd = ['#ff6b81', '#feca57', '#48dbfb', '#1dd1a1', '#f8f9fa', '#ff9f43'];
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 44; i++) {
      ctx.fillStyle = crowd[(i * 7 + row * 3) % crowd.length];
      const bounce = Math.sin(time * 3 + i * 1.3 + row) * 2.4;
      ctx.beginPath(); ctx.arc(-248 + i * 11.5, -12 + row * 20 + bounce, 4.6, 0, 7); ctx.fill();
    }
  }
  ctx.fillStyle = '#22303f';
  ctx.fillRect(-272, -62, 544, 22);
  ctx.fillStyle = '#ffd60a';
  ctx.font = `bold 17px ${BODY_FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('C O R A L   C O V E   K A R T   C L U B', 0, -46);
  ctx.restore();

  // Pit tents near the hairpin.
  for (const [tx, ty, c] of [[-1180, 430, '#e63946'], [-1150, 540, '#457b9d'], [-1210, 650, '#2a9d8f']]) {
    ctx.save();
    ctx.translate(tx, ty);
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.fillRect(-52, 26, 116, 14);
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.moveTo(-58, 28); ctx.lineTo(0, -34); ctx.lineTo(58, 28); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.moveTo(-19, 28); ctx.lineTo(0, -34); ctx.lineTo(19, 28); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

function drawWorld(ctx, race, time) {
  const { track } = race;
  const samples = track.samples;

  // Ground: mown grass with a sandy apron around the circuit.
  const grad = ctx.createLinearGradient(0, -1200, 0, 1300);
  grad.addColorStop(0, '#3fae5f');
  grad.addColorStop(0.55, '#359653');
  grad.addColorStop(1, '#2c8a4b');
  ctx.fillStyle = grad;
  ctx.fillRect(-1900, -1500, 3800, 3100);
  ctx.save();
  ctx.globalAlpha = 0.07;
  ctx.fillStyle = '#ffffff';
  for (let i = -8; i < 9; i++) if (i % 2 === 0) ctx.fillRect(i * 240, -1500, 240, 3100);
  ctx.restore();

  // The cove itself, bottom-right, with a foam edge.
  ctx.fillStyle = '#f4e3b2';
  ctx.beginPath(); ctx.ellipse(1420, 1180, 760, 520, -0.4, 0, 7); ctx.fill();
  ctx.fillStyle = '#1b9aaa';
  ctx.beginPath(); ctx.ellipse(1500, 1240, 720, 490, -0.4, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.ellipse(1500, 1240, 700, 470, -0.4, 0.4, 2.6); ctx.stroke();

  // Infield pond.
  ctx.fillStyle = '#f4e3b2';
  ctx.beginPath(); ctx.ellipse(60, 300, 250, 150, 0.25, 0, 7); ctx.fill();
  ctx.fillStyle = '#22b8cf';
  ctx.beginPath(); ctx.ellipse(60, 300, 228, 132, 0.25, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(30, 275, 130, 62, 0.25, 3.4, 5.6); ctx.stroke();

  // Dirt shortcut across the chicane.
  const cut = track.shortcut;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#c9a15f';
  ctx.lineWidth = cut.halfWidth * 2 + 26;
  ctx.beginPath(); ctx.moveTo(cut.ax, cut.ay); ctx.lineTo(cut.bx, cut.by); ctx.stroke();
  ctx.strokeStyle = '#b98d4e';
  ctx.lineWidth = cut.halfWidth * 2;
  ctx.beginPath(); ctx.moveTo(cut.ax, cut.ay); ctx.lineTo(cut.bx, cut.by); ctx.stroke();
  ctx.strokeStyle = 'rgba(90,62,30,0.35)';
  ctx.lineWidth = 9;
  ctx.setLineDash([26, 34]);
  for (const off of [-30, 30]) {
    const dx = cut.bx - cut.ax, dy = cut.by - cut.ay;
    const m = Math.hypot(dx, dy);
    ctx.beginPath();
    ctx.moveTo(cut.ax - (dy / m) * off, cut.ay + (dx / m) * off);
    ctx.lineTo(cut.bx - (dy / m) * off, cut.by + (dx / m) * off);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Asphalt: sand apron, kerbs, tarmac, edge lines, centre dashes.
  ribbon(ctx, samples, HALF_WIDTH * 2 + 56, '#e8d29a');
  ribbon(ctx, samples, HALF_WIDTH * 2 + 18, '#f8f9fa', [44, 44]);
  ribbon(ctx, samples, HALF_WIDTH * 2 + 18, '#e63946', [44, 44], 0, 44);
  ribbon(ctx, samples, HALF_WIDTH * 2, '#3d4451');
  ribbon(ctx, samples, HALF_WIDTH * 2 - 14, '#454e5e');
  ribbon(ctx, samples, 7, 'rgba(255,255,255,0.9)', null, HALF_WIDTH - 12);
  ribbon(ctx, samples, 7, 'rgba(255,255,255,0.9)', null, -HALF_WIDTH + 12);
  ribbon(ctx, samples, 6, 'rgba(255,209,102,0.75)', [30, 42]);

  // Start/finish checker band.
  const s0 = samples[0];
  ctx.save();
  ctx.translate(s0.x, s0.y);
  ctx.rotate(Math.atan2(s0.ty, s0.tx));
  const cell = 22;
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = (i + row) % 2 ? '#14181f' : '#f8f9fa';
      ctx.fillRect(row * cell - cell, -HALF_WIDTH + i * (HALF_WIDTH * 2 / 8), cell, HALF_WIDTH * 2 / 8);
    }
  }
  ctx.restore();

  // Boost pads: glowing chevrons.
  for (const pad of race.boostPads) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.angle);
    const pulse = 0.72 + Math.sin(time * 6) * 0.28;
    ctx.fillStyle = `rgba(255,159,67,${0.30 * pulse})`;
    ctx.fillRect(-52, -58, 104, 116);
    ctx.fillStyle = `rgba(255,196,66,${pulse})`;
    for (const dx of [-34, 0, 34]) {
      ctx.beginPath();
      ctx.moveTo(dx - 16, -42); ctx.lineTo(dx + 18, 0); ctx.lineTo(dx - 16, 42);
      ctx.lineTo(dx - 30, 42); ctx.lineTo(dx + 2, 0); ctx.lineTo(dx - 30, -42);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  drawLandmarks(ctx, time);
  for (const item of track.scenery) drawScenery(ctx, item, time);

  // Item boxes: spinning gift cubes.
  for (const box of race.itemBoxes) {
    if (!box.active) continue;
    const bob = Math.sin(time * 3 + box.bobPhase) * 5;
    ctx.save();
    ctx.translate(box.x, box.y + bob);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(0, 24 - bob, 20, 7, 0, 0, 7); ctx.fill();
    ctx.rotate(Math.sin(time * 2.2 + box.bobPhase) * 0.35);
    const g = ctx.createLinearGradient(-20, -20, 20, 20);
    g.addColorStop(0, '#ffe66d');
    g.addColorStop(0.55, '#ffb703');
    g.addColorStop(1, '#fb8500');
    ctx.fillStyle = g;
    ctx.strokeStyle = '#fff3d6';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(-20, -20, 40, 40, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7a3b00';
    ctx.font = `26px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 2);
    ctx.restore();
  }

  // Banana peels and shells.
  for (const peel of race.peels) {
    ctx.save();
    ctx.translate(peel.x, peel.y);
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath(); ctx.ellipse(2, 6, 17, 6, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#f6c90e';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    for (const a of [-0.9, -0.3, 0.35, 0.95]) {
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.quadraticCurveTo(Math.sin(a) * 14, -12, Math.sin(a) * 22, -4 + Math.abs(a) * 10);
      ctx.stroke();
    }
    ctx.restore();
  }
  for (const shell of race.projectiles) {
    ctx.save();
    ctx.translate(shell.x, shell.y);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(3, 9, 16, 6, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#10ac84';
    ctx.beginPath(); ctx.arc(0, 0, 16, 0, 7); ctx.fill();
    ctx.fillStyle = '#f8f9fa';
    ctx.beginPath(); ctx.arc(0, 0, 16, -0.5, 0.9); ctx.lineTo(0, 0); ctx.fill();
    ctx.strokeStyle = '#065a60';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 16, 0, 7); ctx.stroke();
    ctx.restore();
  }
}

export function drawKart(ctx, kart, time) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  // Soft shadow, offset like late-afternoon sun.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(7, 12, 30, 17, kart.heading, 0, 7); ctx.fill();
  ctx.rotate(kart.heading);

  const boosting = kart.boostTime > 0;
  if (boosting) {
    const flame = 26 + Math.sin(time * 40 + kart.id) * 9;
    const g = ctx.createLinearGradient(-24, 0, -24 - flame - 22, 0);
    g.addColorStop(0, 'rgba(255,240,180,0.95)');
    g.addColorStop(0.45, 'rgba(255,140,40,0.85)');
    g.addColorStop(1, 'rgba(255,60,20,0)');
    ctx.fillStyle = g;
    for (const dy of [-9, 9]) {
      ctx.beginPath();
      ctx.moveTo(-24, dy - 6);
      ctx.lineTo(-24 - flame - 20, dy);
      ctx.lineTo(-24, dy + 6);
      ctx.closePath(); ctx.fill();
    }
  }

  // Wheels (front pair steers).
  ctx.fillStyle = '#14181f';
  for (const [wx, wy, front] of [[17, -19, 1], [17, 19, 1], [-17, -20, 0], [-17, 20, 0]]) {
    ctx.save();
    ctx.translate(wx, wy);
    if (front) ctx.rotate(kart.steerVis * 0.42);
    ctx.beginPath(); ctx.roundRect(-10, -6, 20, 12, 5); ctx.fill();
    ctx.fillStyle = '#57606f';
    ctx.beginPath(); ctx.arc(0, 0, 3.6, 0, 7); ctx.fill();
    ctx.fillStyle = '#14181f';
    ctx.restore();
  }

  // Body: nose cone, floor pan, side pods, rear wing.
  ctx.fillStyle = kart.color;
  ctx.beginPath();
  ctx.moveTo(34, 0);
  ctx.quadraticCurveTo(30, -13, 12, -15);
  ctx.lineTo(-16, -17);
  ctx.quadraticCurveTo(-26, -16, -26, -8);
  ctx.lineTo(-26, 8);
  ctx.quadraticCurveTo(-26, 16, -16, 17);
  ctx.lineTo(12, 15);
  ctx.quadraticCurveTo(30, 13, 34, 0);
  ctx.fill();
  // Accent stripes only — the body colour stays the kart's identity.
  ctx.fillStyle = kart.accent;
  ctx.beginPath(); ctx.roundRect(-6, -20, 22, 6, 3); ctx.fill();
  ctx.beginPath(); ctx.roundRect(-6, 14, 22, 6, 3); ctx.fill();
  ctx.fillStyle = kart.color;
  ctx.beginPath(); ctx.roundRect(-32, -22, 9, 44, 3); ctx.fill();
  ctx.fillStyle = kart.accent;
  ctx.beginPath(); ctx.roundRect(-32, -7, 9, 14, 3); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.beginPath(); ctx.arc(24, 0, 8.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#14181f';
  ctx.font = `bold 11px ${BODY_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(kart.id + 1), 24, 0.5);

  // Driver: suit, arms to the wheel, helmet with visor.
  ctx.fillStyle = kart.accent;
  ctx.beginPath(); ctx.ellipse(-4, 0, 13, 11, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = kart.accent;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(2, -8); ctx.lineTo(13, -6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(2, 8); ctx.lineTo(13, 6); ctx.stroke();
  ctx.strokeStyle = '#14181f';
  ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.arc(14, 0, 6.5, 0, 7); ctx.stroke();
  ctx.fillStyle = kart.helmet;
  ctx.beginPath(); ctx.arc(-3, 0, 10.5, 0, 7); ctx.fill();
  ctx.fillStyle = kart.color;
  ctx.beginPath(); ctx.arc(-3, 0, 10.5, -0.65, 0.65); ctx.lineTo(-3, 0); ctx.fill();
  ctx.fillStyle = '#1c2733';
  ctx.beginPath(); ctx.ellipse(4.5, 0, 4.6, 7.4, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.ellipse(5.6, -2.6, 1.7, 3.2, 0.4, 0, 7); ctx.fill();

  if (kart.shield) {
    ctx.strokeStyle = 'rgba(84,160,255,0.85)';
    ctx.fillStyle = 'rgba(84,160,255,0.14)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 40 + Math.sin(time * 5) * 2.5, 0, 7); ctx.fill(); ctx.stroke();
  }
  if (kart.starTime > 0) {
    ctx.fillStyle = '#ffe66d';
    for (let i = 0; i < 5; i++) {
      const a = time * 6 + (i / 5) * Math.PI * 2;
      const sx = Math.cos(a) * 38, sy = Math.sin(a) * 38;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(a);
      ctx.beginPath();
      for (let p = 0; p < 10; p++) {
        const r = p % 2 ? 3.4 : 8;
        const pa = (p / 10) * Math.PI * 2;
        if (p === 0) ctx.moveTo(Math.cos(pa) * r, Math.sin(pa) * r);
        else ctx.lineTo(Math.cos(pa) * r, Math.sin(pa) * r);
      }
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();

  if (kart.isPlayer) {
    // A bouncing marker so the player never loses their kart in a pack.
    const bobY = kart.y - 52 + Math.sin(time * 4.5) * 4;
    ctx.fillStyle = '#ffd60a';
    ctx.strokeStyle = '#7a5200';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(kart.x - 11, bobY);
    ctx.lineTo(kart.x + 11, bobY);
    ctx.lineTo(kart.x, bobY + 15);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}

function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = 'rgba(13,20,32,0.72)';
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
}

function drawMinimap(ctx, race, x, y, w, h) {
  panel(ctx, x, y, w, h);
  const samples = race.track.samples;
  const sx = (wx) => x + ((wx + 1250) / 2500) * w;
  const sy = (wy) => y + ((wy + 850) / 2000) * h;
  ctx.beginPath();
  samples.forEach((s, i) => { if (i === 0) ctx.moveTo(sx(s.x), sy(s.y)); else ctx.lineTo(sx(s.x), sy(s.y)); });
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,209,102,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sx(race.track.shortcut.ax), sy(race.track.shortcut.ay));
  ctx.lineTo(sx(race.track.shortcut.bx), sy(race.track.shortcut.by));
  ctx.stroke();
  for (const kart of race.karts) {
    ctx.fillStyle = kart.color;
    ctx.strokeStyle = kart.isPlayer ? '#ffffff' : 'rgba(0,0,0,0.5)';
    ctx.lineWidth = kart.isPlayer ? 2.4 : 1.2;
    ctx.beginPath(); ctx.arc(sx(kart.x), sy(kart.y), kart.isPlayer ? 6 : 4.6, 0, 7); ctx.fill(); ctx.stroke();
  }
}

export function drawHud(ctx, race, view, time) {
  const player = race.karts[0];
  const W = view.w, H = view.h;

  // Lap + clock, top-left.
  panel(ctx, 18, 16, 252, 86);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd60a';
  ctx.font = `34px ${FONT}`;
  ctx.fillText(`LAP ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 36, 58);
  ctx.fillStyle = '#e8eef6';
  ctx.font = `bold 21px ${BODY_FONT}`;
  ctx.fillText(formatTime(race.time), 37, 88);

  // Position + live standings, top-right.
  panel(ctx, W - 238, 16, 220, 86);
  ctx.textAlign = 'center';
  ctx.fillStyle = player.position === 1 ? '#ffd60a' : '#ffffff';
  ctx.font = `46px ${FONT}`;
  ctx.fillText(ordinal(player.position), W - 128, 72);
  ctx.fillStyle = '#aebfd4';
  ctx.font = `bold 15px ${BODY_FONT}`;
  ctx.fillText(`of ${race.karts.length} karts`, W - 128, 93);

  panel(ctx, W - 238, 112, 220, 8 * 27 + 16);
  ctx.textAlign = 'left';
  race.standings.forEach((kart, i) => {
    const y = 112 + 12 + i * 27;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,214,10,0.20)';
      ctx.beginPath(); ctx.roundRect(W - 230, y - 3, 204, 25, 6); ctx.fill();
    }
    ctx.fillStyle = kart.color;
    ctx.beginPath(); ctx.roundRect(W - 222, y + 2, 16, 16, 4); ctx.fill();
    ctx.fillStyle = '#e8eef6';
    ctx.font = `${kart.isPlayer ? 'bold ' : ''}17px ${BODY_FONT}`;
    ctx.fillText(`${i + 1}. ${kart.name}`, W - 198, y + 16);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#8fa5bd';
    ctx.font = `15px ${BODY_FONT}`;
    ctx.fillText(kart.finished ? formatTime(kart.finishTime) : `L${Math.min(kart.lap, TOTAL_LAPS)}`, W - 34, y + 16);
    ctx.textAlign = 'left';
  });

  // Item slot, bottom-left.
  panel(ctx, 18, H - 118, 196, 100);
  ctx.textAlign = 'center';
  if (player.roulette > 0) {
    const glyphs = ['»', '★', '●', '◐', '⬡'];
    ctx.fillStyle = '#ffe66d';
    ctx.font = `52px ${FONT}`;
    ctx.fillText(glyphs[Math.floor(time * 14) % glyphs.length], 78, H - 48);
    ctx.fillStyle = '#aebfd4';
    ctx.font = `bold 15px ${BODY_FONT}`;
    ctx.fillText('rolling…', 150, H - 58);
  } else if (player.item) {
    const info = ITEM_INFO[player.item];
    ctx.fillStyle = info.color;
    ctx.font = `54px ${FONT}`;
    ctx.fillText(info.glyph, 78, H - 46);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 19px ${BODY_FONT}`;
    ctx.fillText(info.label, 152, H - 66);
    ctx.fillStyle = '#aebfd4';
    ctx.font = `bold 14px ${BODY_FONT}`;
    ctx.fillText('SPACE / X', 152, H - 42);
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 7]);
    ctx.beginPath(); ctx.roundRect(48, H - 96, 60, 60, 10); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#8fa5bd';
    ctx.font = `bold 15px ${BODY_FONT}`;
    ctx.fillText('grab a ?', 152, H - 66);
    ctx.fillText('box!', 152, H - 44);
  }

  // Speed + drift charge, bottom-right, minimap above them.
  drawMinimap(ctx, race, W - 262, H - 318, 244, 196);
  panel(ctx, W - 262, H - 110, 244, 92);
  const kmh = Math.round(kartSpeed(player) * 0.32);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = `40px ${FONT}`;
  ctx.fillText(String(kmh), W - 96, H - 68);
  ctx.fillStyle = '#aebfd4';
  ctx.font = `bold 16px ${BODY_FONT}`;
  ctx.fillText('km/h', W - 38, H - 68);
  // Drift meter fills blue, then orange at full charge.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(W - 244, H - 38, 208, 13, 6); ctx.fill();
  const charge = Math.min(1, player.driftCharge / 1.1);
  if (charge > 0) {
    ctx.fillStyle = charge >= 0.55 ? '#ff9f43' : '#48dbfb';
    ctx.beginPath(); ctx.roundRect(W - 244, H - 38, 208 * charge, 13, 6); ctx.fill();
  }
  ctx.fillStyle = '#8fa5bd';
  ctx.font = `bold 12px ${BODY_FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(player.drifting ? 'DRIFT — release for turbo!' : 'hold SHIFT in corners to drift', W - 244, H - 46);

  // Centre messages: countdown, lap calls, wrong way.
  ctx.textAlign = 'center';
  if (race.phase === 'countdown') {
    const step = Math.ceil(race.countdown - 0.6);
    for (let i = 0; i < 3; i++) {
      const lit = race.countdown < 3.6 - i * 1.0;
      ctx.fillStyle = lit ? '#e63946' : 'rgba(20,24,31,0.75)';
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(W / 2 - 74 + i * 74, 128, 30, 0, 7); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = `64px ${FONT}`;
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 8;
    const label = step >= 1 ? String(step) : 'GO!';
    ctx.strokeText(label, W / 2, 252);
    ctx.fillText(label, W / 2, 252);
  } else if (race.time < 0.9 && race.phase === 'racing') {
    ctx.fillStyle = '#2ed573';
    ctx.font = `84px ${FONT}`;
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 10;
    ctx.strokeText('GO!', W / 2, 240);
    ctx.fillText('GO!', W / 2, 240);
  }
  if (race.messageTime > 0 && race.message) {
    ctx.fillStyle = '#ffd60a';
    ctx.font = `56px ${FONT}`;
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 9;
    ctx.strokeText(race.message, W / 2, 190);
    ctx.fillText(race.message, W / 2, 190);
  }
  if (player.wrongWay > 0.7 && race.phase === 'racing') {
    ctx.fillStyle = '#ff4757';
    ctx.font = `40px ${FONT}`;
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 7;
    ctx.strokeText('WRONG WAY!', W / 2, 300);
    ctx.fillText('WRONG WAY!', W / 2, 300);
  }
  if (player.spinTime > 0.25) {
    ctx.fillStyle = '#ffffff';
    ctx.font = `30px ${FONT}`;
    ctx.fillText('SPUN OUT!', W / 2, H - 150);
  }
}

export function renderRace(ctx, race, view, particles, time) {
  const player = race.karts[0];
  const speed = kartSpeed(player);
  const zoom = view.h / (980 + Math.min(360, speed * 0.55));
  const lookX = player.x + Math.cos(player.heading) * Math.min(190, speed * 0.34);
  const lookY = player.y + Math.sin(player.heading) * Math.min(190, speed * 0.34);
  ctx.save();
  ctx.translate(view.w / 2, view.h / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-lookX, -lookY);
  drawWorld(ctx, race, time);
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const sorted = [...race.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKart(ctx, kart, time);
  ctx.restore();
  drawHud(ctx, race, view, time);
}

export function drawTitle(ctx, race, view, time) {
  // The grid sits behind the title, camera wide on the start straight.
  const s0 = race.track.samples[0];
  ctx.save();
  const zoom = view.h / 1150;
  ctx.translate(view.w / 2, view.h / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-(s0.x - 60), -(s0.y + 30));
  drawWorld(ctx, race, time);
  for (const kart of race.karts) drawKart(ctx, kart, time);
  ctx.restore();

  ctx.fillStyle = 'rgba(10,18,30,0.34)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center';
  ctx.font = `92px ${FONT}`;
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 14;
  ctx.strokeText('CORAL COVE', view.w / 2, 150);
  ctx.fillStyle = '#ffd60a';
  ctx.fillText('CORAL COVE', view.w / 2, 150);
  ctx.font = `54px ${FONT}`;
  ctx.strokeText('KARTING', view.w / 2, 216);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('KARTING', view.w / 2, 216);
  ctx.font = `bold 22px ${BODY_FONT}`;
  ctx.fillStyle = '#dff3ff';
  ctx.fillText('8 karts · 3 laps · drift-boosts, item boxes and one very muddy shortcut', view.w / 2, 262);

  panel(ctx, view.w / 2 - 330, view.h - 268, 660, 196);
  ctx.fillStyle = '#e8eef6';
  ctx.font = `bold 21px ${BODY_FONT}`;
  const lines = [
    'Drive:  WASD or arrow keys      Drift:  hold SHIFT through corners, release for turbo',
    'Item:  SPACE or X      Pause:  P      Restart:  R      Sound:  M',
    'Mouse:  hold and steer toward the pointer.  Blue chevrons are boost pads.',
    'Grab ? boxes — trailing karts draw stronger items. First across the line wins!',
  ];
  lines.forEach((line, i) => ctx.fillText(line, view.w / 2, view.h - 214 + i * 36));

  const pulse = 1 + Math.sin(time * 4) * 0.035;
  ctx.save();
  ctx.translate(view.w / 2, view.h - 118);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#e63946';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(-190, -34, 380, 68, 34); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `30px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.fillText('START RACE ▸', 0, 2);
  ctx.restore();
  ctx.textBaseline = 'alphabetic';
}

export function drawResults(ctx, race, view, time) {
  renderRace(ctx, race, view, [], time);
  ctx.fillStyle = 'rgba(10,18,30,0.55)';
  ctx.fillRect(0, 0, view.w, view.h);
  const player = race.karts[0];
  ctx.textAlign = 'center';
  ctx.font = `72px ${FONT}`;
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 12;
  const headline = player.position === 1 ? '🏆 YOU WIN!' : `FINISHED ${ordinal(player.position).toUpperCase()}`;
  ctx.strokeText(headline, view.w / 2, 138);
  ctx.fillStyle = player.position === 1 ? '#ffd60a' : '#ffffff';
  ctx.fillText(headline, view.w / 2, 138);

  panel(ctx, view.w / 2 - 320, 176, 640, 8 * 52 + 30);
  race.standings.forEach((kart, i) => {
    const y = 196 + i * 52;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,214,10,0.22)';
      ctx.beginPath(); ctx.roundRect(view.w / 2 - 306, y - 6, 612, 46, 10); ctx.fill();
    }
    ctx.fillStyle = kart.color;
    ctx.beginPath(); ctx.roundRect(view.w / 2 - 292, y + 2, 30, 30, 7); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 15px ${BODY_FONT}`;
    ctx.fillText(String(kart.id + 1), view.w / 2 - 277, y + 23);
    ctx.textAlign = 'left';
    ctx.font = `${kart.isPlayer ? 'bold ' : ''}26px ${BODY_FONT}`;
    ctx.fillStyle = '#e8eef6';
    ctx.fillText(`${i + 1}.  ${kart.name}${i === 0 ? '  👑' : ''}`, view.w / 2 - 244, y + 26);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#aebfd4';
    ctx.font = `bold 22px ${BODY_FONT}`;
    ctx.fillText(kart.finished ? formatTime(kart.finishTime) : `lap ${Math.min(kart.lap, TOTAL_LAPS)}`, view.w / 2 + 292, y + 26);
    ctx.textAlign = 'center';
  });
  ctx.fillStyle = '#dff3ff';
  ctx.font = `bold 22px ${BODY_FONT}`;
  ctx.fillText('Press ENTER or click to race again', view.w / 2, 176 + 8 * 52 + 84);
}

export function drawPause(ctx, view) {
  ctx.fillStyle = 'rgba(10,18,30,0.55)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `64px ${FONT}`;
  ctx.fillText('PAUSED', view.w / 2, view.h / 2 - 30);
  ctx.font = `bold 22px ${BODY_FONT}`;
  ctx.fillStyle = '#dff3ff';
  ctx.fillText('P or ESC to resume · R to restart · M for sound', view.w / 2, view.h / 2 + 26);
}
