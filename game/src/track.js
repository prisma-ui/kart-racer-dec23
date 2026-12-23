// Coral Cove Karting — the circuit: a closed spline through hand-placed control
// points, sampled once into a centerline every other system measures against.
// Progress, racing line, kerbs, item rows and the minimap all read these samples.

export const TRACK_WIDTH = 176;          // full asphalt width in world units
export const HALF_WIDTH = TRACK_WIDTH / 2;

// Control points of the Coral Cove loop, clockwise from the start straight.
// The shape: a fast top straight, a downhill sweeper, an S-chicane (with a dirt
// cut across it), a long bottom straight and a tight hairpin back to the grid.
const CONTROL_POINTS = [
  [-880, -520], [-320, -660], [280, -620], [760, -470], [1040, -140],
  [920, 220], [540, 150], [560, 500], [860, 700], [380, 860],
  [-180, 800], [-620, 940], [-980, 680], [-820, 280], [-1060, -60],
  [-1010, -360],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Deterministic PRNG so decorations and shot scenes are identical every load.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildTrack() {
  const pts = CONTROL_POINTS;
  const samples = [];
  const perSegment = 36;
  for (let i = 0; i < pts.length; i++) {
    const p0 = pts[(i - 1 + pts.length) % pts.length];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % pts.length];
    const p3 = pts[(i + 2) % pts.length];
    for (let j = 0; j < perSegment; j++) {
      const [x, y] = catmullRom(p0, p1, p2, p3, j / perSegment);
      samples.push({ x, y, tx: 0, ty: 0, nx: 0, ny: 0, curve: 0, dist: 0 });
    }
  }
  const n = samples.length;
  let length = 0;
  for (let i = 0; i < n; i++) {
    const a = samples[i], b = samples[(i + 1) % n], prev = samples[(i - 1 + n) % n];
    const dx = b.x - prev.x, dy = b.y - prev.y;
    const m = Math.hypot(dx, dy) || 1;
    a.tx = dx / m; a.ty = dy / m;
    a.nx = -a.ty; a.ny = a.tx;
    a.dist = length;
    length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  // Curvature: heading change over a short window, smoothed; the AI brakes by it
  // and the racing-line offset leans into it.
  for (let i = 0; i < n; i++) {
    const a = samples[(i - 6 + n) % n], b = samples[(i + 6) % n];
    let d = Math.atan2(b.ty, b.tx) - Math.atan2(a.ty, a.tx);
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    samples[i].curve = d;
  }

  const nearestIndex = (x, y) => {
    let best = 0, bestD = Infinity;
    for (let i = 0; i < n; i++) {
      const d = (samples[i].x - x) ** 2 + (samples[i].y - y) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  };

  // The dirt cut across the chicane: from the sweeper exit to the bottom straight.
  const cutA = nearestIndex(905, 250), cutB = nearestIndex(845, 685);
  const shortcut = {
    ax: samples[cutA].x, ay: samples[cutA].y,
    bx: samples[cutB].x, by: samples[cutB].y,
    fromIndex: cutA, toIndex: cutB, halfWidth: 62,
  };

  // Item-box rows and boost pads, placed by centerline index so they always sit
  // squarely on the asphalt whatever the spline does.
  const itemRows = [0.10, 0.34, 0.58, 0.83].map((f) => Math.floor(f * n));
  const boostPads = [0.22, 0.47, 0.71, 0.94].map((f) => Math.floor(f * n));

  // Scenery: palms, pines, rocks and tents scattered off the asphalt, seeded.
  const rand = mulberry32(20261223);
  const scenery = [];
  let guard = 0;
  while (scenery.length < 240 && guard++ < 4000) {
    const x = -1500 + rand() * 3000, y = -1150 + rand() * 2400;
    const i = nearestIndex(x, y);
    const d = Math.hypot(samples[i].x - x, samples[i].y - y);
    if (d < HALF_WIDTH + 55) continue;
    if (distanceToSegment(x, y, shortcut) < shortcut.halfWidth + 40) continue;
    const kind = rand();
    scenery.push({
      x, y, seed: rand(),
      kind: kind < 0.42 ? 'palm' : kind < 0.72 ? 'pine' : kind < 0.88 ? 'rock' : 'bush',
      scale: 0.75 + rand() * 0.7,
    });
  }

  return { samples, length, shortcut, itemRows, boostPads, scenery, nearestIndex };
}

export function distanceToSegment(x, y, seg) {
  const dx = seg.bx - seg.ax, dy = seg.by - seg.ay;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((x - seg.ax) * dx + (y - seg.ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(x - (seg.ax + dx * t), y - (seg.ay + dy * t));
}

// Where a kart sits relative to the circuit: nearest sample within a window
// around its last known index (so progress never teleports across the infield),
// plus signed lateral offset. The dirt cut reports interpolated progress.
export function locateOnTrack(track, kart) {
  const { samples, shortcut } = track;
  const n = samples.length;
  const cutDist = distanceToSegment(kart.x, kart.y, shortcut);
  if (cutDist < shortcut.halfWidth) {
    const dx = shortcut.bx - shortcut.ax, dy = shortcut.by - shortcut.ay;
    const t = Math.max(0, Math.min(1, ((kart.x - shortcut.ax) * dx + (kart.y - shortcut.ay) * dy) / (dx * dx + dy * dy)));
    const span = (shortcut.toIndex - shortcut.fromIndex + n) % n;
    const cutIndex = (shortcut.fromIndex + span * t) % n;
    // Continuity guard: the cut passes near the chicane's asphalt, so a kart
    // on the normal route can be inside the corridor with a wildly different
    // interpolated index. Only accept the cut when it continues from where
    // the kart already was — a real shortcut entry always does.
    let jump = cutIndex - (kart.trackIndex ?? 0);
    if (jump < -n / 2) jump += n;
    if (jump > n / 2) jump -= n;
    if (Math.abs(jump) <= 42) {
      return { index: cutIndex, lateral: cutDist, surface: 'dirt', onCut: true };
    }
  }
  let best = kart.trackIndex ?? 0, bestD = Infinity;
  for (let off = -14; off <= 46; off++) {
    const i = ((Math.floor(kart.trackIndex ?? 0) + off) % n + n) % n;
    const s = samples[i];
    const d = (s.x - kart.x) ** 2 + (s.y - kart.y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  const s = samples[best];
  const lateral = (kart.x - s.x) * s.nx + (kart.y - s.y) * s.ny;
  const surface = Math.abs(lateral) <= HALF_WIDTH ? 'asphalt' : 'grass';
  return { index: best, lateral, surface, onCut: false };
}

export function sampleAt(track, index, lateralOffset = 0) {
  const n = track.samples.length;
  const i = ((Math.floor(index) % n) + n) % n;
  const s = track.samples[i];
  return { x: s.x + s.nx * lateralOffset, y: s.y + s.ny * lateralOffset, tx: s.tx, ty: s.ty, curve: s.curve };
}
