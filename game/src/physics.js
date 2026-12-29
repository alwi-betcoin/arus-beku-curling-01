// Stone physics: sliding friction, curl, the frozen current, sweeping
// and elastic stone-on-stone collisions. Pure maths, no DOM, so the same
// code runs the live game, the aim preview, the AI search and Node tests.

import { SHEET, clamp, iceAt, weightToSpeed } from './config.js';

export const BASE_FRICTION = 66; // px/s^2 on plain ice
export const STOP_SPEED = 4.5; // px/s — below this a stone is at rest
export const RESTITUTION = 0.93; // granite on granite keeps most energy
export const SWEEP_FRICTION_FACTOR = 0.78; // sweeping cuts drag by 22%
export const SWEEP_CURL_FACTOR = 0.18; // ...and holds the line straighter

export function makeStone(team, x, y) {
  return {
    team,
    x,
    y,
    vx: 0,
    vy: 0,
    spin: 0, // -1 in-turn .. +1 out-turn, set at release
    angle: 0, // handle rotation, purely for drawing
    moving: false,
    removed: false,
    touchedStone: false,
    crossedHog: false,
    id: 0,
  };
}

export function releaseStone(stone, aimX, aimY, weight, spin) {
  const dx = aimX - stone.x;
  const dy = aimY - stone.y;
  const length = Math.max(1, Math.hypot(dx, dy));
  const speed = weightToSpeed(clamp(weight, 0, 100));
  stone.vx = (dx / length) * speed;
  stone.vy = (dy / length) * speed;
  stone.spin = clamp(spin, -1, 1);
  stone.moving = true;
  stone.touchedStone = false;
  stone.crossedHog = stone.y < SHEET.hogLineY;
  return stone;
}

export function stoneSpeed(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

// One physics step for one stone. sweepPower is 0..1 (0 = nobody sweeping).
// Returns events worth a sound or a call-out: 'hog', 'back', 'side'.
export function stepStone(stone, dt, lanes, sweepPower) {
  const events = [];
  if (!stone.moving || stone.removed) return events;
  const speed = stoneSpeed(stone);
  if (speed <= STOP_SPEED) {
    stone.vx = 0;
    stone.vy = 0;
    stone.moving = false;
    return events;
  }
  const ice = iceAt(stone.x, stone.y, lanes);
  const sweeping = clamp(sweepPower, 0, 1);
  const frictionFactor = 1 - sweeping * (1 - SWEEP_FRICTION_FACTOR);
  const deceleration = BASE_FRICTION * ice.friction * frictionFactor;

  // Curl grows as the stone slows: a real stone bends late, not early.
  const slowFactor = clamp(1.25 - speed / 300, 0.12, 1);
  const curlFactor = 1 - sweeping * (1 - SWEEP_CURL_FACTOR);
  const curlAccel = (stone.spin * 17 + ice.curlBias) * slowFactor * curlFactor;
  // Curl acts across the direction of travel.
  const px = -stone.vy / speed;
  const py = stone.vx / speed;
  stone.vx += px * curlAccel * dt;
  stone.vy += py * curlAccel * dt;

  const newSpeed = Math.max(0, speed - deceleration * dt);
  if (newSpeed <= STOP_SPEED) {
    stone.vx = 0;
    stone.vy = 0;
    stone.moving = false;
    return events;
  }
  const scale = newSpeed / speed;
  stone.vx *= scale;
  stone.vy *= scale;
  stone.x += stone.vx * dt;
  stone.y += stone.vy * dt;
  stone.angle += stone.spin * dt * 0.9;

  if (!stone.crossedHog && stone.y < SHEET.hogLineY) {
    stone.crossedHog = true;
    events.push('hog');
  }
  if (stone.y + SHEET.stoneRadius < SHEET.backLineY) events.push('back');
  if (
    stone.x - SHEET.stoneRadius < SHEET.left ||
    stone.x + SHEET.stoneRadius > SHEET.right
  ) {
    events.push('side');
  }
  return events;
}

// Equal-mass elastic collisions with a whisper of spin transfer.
// Returns the hardest impact speed this step (for the clack sound).
export function resolveStoneCollisions(stones) {
  let hardest = 0;
  for (let i = 0; i < stones.length; i += 1) {
    const a = stones[i];
    if (a.removed) continue;
    for (let j = i + 1; j < stones.length; j += 1) {
      const b = stones[j];
      if (b.removed) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const minDist = SHEET.stoneRadius * 2;
      const distSq = dx * dx + dy * dy;
      if (distSq >= minDist * minDist || distSq === 0) continue;
      const dist = Math.sqrt(distSq);
      const nx = dx / dist;
      const ny = dy / dist;
      // Separate the overlap first so stones never fuse together.
      const overlap = (minDist - dist) / 2;
      a.x -= nx * overlap;
      a.y -= ny * overlap;
      b.x += nx * overlap;
      b.y += ny * overlap;
      const relative = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (relative <= 0) continue;
      const impulse = ((1 + RESTITUTION) / 2) * relative;
      a.vx -= impulse * nx;
      a.vy -= impulse * ny;
      b.vx += impulse * nx;
      b.vy += impulse * ny;
      a.moving = stoneSpeed(a) > STOP_SPEED;
      b.moving = stoneSpeed(b) > STOP_SPEED;
      a.touchedStone = true;
      b.touchedStone = true;
      // A glancing hit hands a little of the turn to the struck stone.
      b.spin = clamp(b.spin + a.spin * 0.18, -1, 1);
      hardest = Math.max(hardest, relative);
    }
  }
  return hardest;
}

export function anyStoneMoving(stones) {
  return stones.some((stone) => !stone.removed && stone.moving);
}

export function cloneStones(stones) {
  return stones.map((stone) => ({ ...stone }));
}

// Run a whole shot in fast-forward on cloned stones. The aim preview, the
// AI candidate search and the headless tests all share this one truth.
export function simulateShot(stones, lanes, shot, options = {}) {
  const sim = cloneStones(stones);
  const thrown = makeStone(shot.team, SHEET.centreX, SHEET.releaseY);
  thrown.id = 999;
  releaseStone(thrown, shot.aimX, shot.aimY, shot.weight, shot.spin);
  sim.push(thrown);
  const path = [{ x: thrown.x, y: thrown.y }];
  const sweepPower = options.sweepPower ?? 0;
  const dt = 1 / 120;
  let impact = 0;
  for (let step = 0; step < 120 * 14; step += 1) {
    for (const stone of sim) {
      const sweep = stone === thrown ? sweepPower : 0;
      stepStone(stone, dt, lanes, sweep);
    }
    impact = Math.max(impact, resolveStoneCollisions(sim));
    if (step % 6 === 0) path.push({ x: thrown.x, y: thrown.y });
    if (!anyStoneMoving(sim)) break;
  }
  path.push({ x: thrown.x, y: thrown.y });
  return { stones: sim, thrown, path, impact };
}
