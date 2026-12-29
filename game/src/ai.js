// The AI skip: it does not roll dice and hope. It lays out candidate
// shots — draws, guards, freezes and take-outs — simulates every one on
// the real physics including the ice current, and plays the position
// that scores best. Difficulty is honest execution noise on top.

import { SHEET, clamp } from './config.js';
import { simulateShot } from './physics.js';
import { distanceToButton, isGuard, isInHouse, scoreEnd, shotStone } from './rules.js';

// How good is this position for `team`? Points now, shot stone, guards
// that protect it, and stones buried where a take-out cannot reach.
export function evaluatePosition(stones, team) {
  const result = scoreEnd(stones);
  let value = 0;
  if (result.scoringTeam === team) value += result.points * 46;
  if (result.scoringTeam !== null && result.scoringTeam !== team) {
    value -= result.points * 46;
  }
  const shot = shotStone(stones);
  if (shot) {
    const closeness = clamp(1 - distanceToButton(shot) / SHEET.houseRadius, 0, 1);
    value += (shot.team === team ? 1 : -1) * (10 + closeness * 22);
  }
  for (const stone of stones) {
    if (stone.removed) continue;
    const mine = stone.team === team;
    const sign = mine ? 1 : -1;
    if (isInHouse(stone)) {
      const closeness = clamp(1 - distanceToButton(stone) / 160, 0, 1);
      value += sign * (4 + closeness * 9);
      // Buried behind a guard is worth more than sitting open.
      const guarded = stones.some(
        (other) =>
          other.team === stone.team &&
          isGuard(other) &&
          Math.abs(other.x - stone.x) < 46 &&
          other.y > stone.y,
      );
      if (guarded) value += sign * 7;
    } else if (isGuard(stone)) {
      const centreBonus = clamp(1 - Math.abs(stone.x - SHEET.centreX) / 190, 0, 1);
      value += sign * (3 + centreBonus * 6);
    }
  }
  return value;
}

function drawCandidates(team, stones) {
  const spots = [
    { x: SHEET.houseX, y: SHEET.houseY, name: 'DRAW TO THE BUTTON' },
    { x: SHEET.houseX - 34, y: SHEET.houseY + 30, name: 'DRAW TO THE FOUR-FOOT' },
    { x: SHEET.houseX + 34, y: SHEET.houseY + 30, name: 'DRAW TO THE FOUR-FOOT' },
    { x: SHEET.houseX - 58, y: SHEET.houseY - 18, name: 'DRAW TO THE EIGHT-FOOT' },
    { x: SHEET.houseX + 58, y: SHEET.houseY - 18, name: 'DRAW TO THE EIGHT-FOOT' },
    { x: SHEET.houseX, y: SHEET.houseY + 74, name: 'DRAW TO THE TOP OF THE HOUSE' },
  ];
  return spots.map((spot) => ({
    kind: 'draw',
    name: spot.name,
    team,
    targetX: spot.x,
    targetY: spot.y,
    aimX: spot.x,
    aimY: spot.y,
    weight: 43,
    spin: spot.x < SHEET.houseX ? -0.55 : 0.55,
  }));
}

function guardCandidates(team) {
  return [-52, 0, 52].map((offset) => ({
    kind: 'guard',
    name: offset === 0 ? 'CENTRE GUARD' : 'CORNER GUARD',
    team,
    targetX: SHEET.houseX + offset,
    targetY: 372,
    aimX: SHEET.houseX + offset,
    aimY: 372,
    weight: 31,
    spin: offset < 0 ? -0.4 : 0.4,
  }));
}

function takeoutCandidates(team, stones) {
  const targets = stones
    .filter((stone) => !stone.removed && stone.team !== team && isInHouse(stone))
    .sort((a, b) => distanceToButton(a) - distanceToButton(b))
    .slice(0, 3);
  const shots = [];
  for (const target of targets) {
    for (const weight of [66, 76]) {
      shots.push({
        kind: 'takeout',
        name: weight > 70 ? 'PEEL TAKE-OUT' : 'HIT AND ROLL',
        team,
        targetX: target.x,
        targetY: target.y,
        aimX: target.x,
        aimY: target.y,
        weight,
        spin: target.x < SHEET.houseX ? -0.25 : 0.25,
      });
    }
    // Freeze: draw right up against the opponent's shot stone.
    shots.push({
      kind: 'freeze',
      name: 'FREEZE ON THE SHOT STONE',
      team,
      targetX: target.x,
      targetY: target.y + SHEET.stoneRadius * 2 + 2,
      aimX: target.x,
      aimY: target.y + SHEET.stoneRadius * 2 + 2,
      weight: 44,
      spin: 0.3,
    });
  }
  return shots;
}

export function candidateShots(team, stones, stonesThrown) {
  const shots = [
    ...drawCandidates(team, stones),
    ...guardCandidates(team),
    ...takeoutCandidates(team, stones),
  ];
  // Early stones build the end; late stones protect or remove.
  for (const shot of shots) {
    if (stonesThrown < 2 && shot.kind === 'guard') shot.bias = 7;
    else if (stonesThrown >= 8 && shot.kind === 'takeout') shot.bias = 6;
    else shot.bias = 0;
  }
  return shots;
}

// Search aim/weight/spin around each candidate's idea. Aiming straight at
// the target rarely lands there once curl and the current have their say,
// so the search — not a formula — finds the line that actually arrives.
export function refineShot(stones, lanes, candidate) {
  let best = null;
  for (const aimOffset of [-42, -21, 0, 21, 42]) {
    for (const weightOffset of [-6, 0, 6]) {
      for (const spin of [-0.75, 0, 0.75]) {
        const shot = {
          ...candidate,
          aimX: candidate.targetX + aimOffset,
          aimY: candidate.targetY,
          weight: clamp(candidate.weight + weightOffset, 8, 96),
          spin,
        };
        const sim = simulateShot(stones, lanes, shot);
        let value = evaluatePosition(sim.stones, candidate.team) + (candidate.bias || 0);
        // Landing near the called spot is part of playing the call.
        const miss = Math.hypot(sim.thrown.x - candidate.targetX, sim.thrown.y - candidate.targetY);
        value -= clamp(miss / 14, 0, 9);
        if (sim.thrown.removed) value -= 30;
        if (!best || value > best.value) best = { shot, value, sim };
      }
    }
  }
  return best;
}

export function chooseAiShot(state, random) {
  const team = state.turnTeam;
  const candidates = candidateShots(team, state.stones, state.stonesThrown);
  let best = null;
  for (const candidate of candidates) {
    const refined = refineShot(state.stones, state.lanes, candidate);
    if (!best || refined.value > best.value) best = refined;
  }
  const difficulty = state.difficulty;
  const noise = () => (random() + random() - 1) * difficulty.aimNoise;
  const shot = {
    ...best.shot,
    aimX: best.shot.aimX + noise(),
    weight: clamp(
      best.shot.weight + (random() + random() - 1) * difficulty.weightNoise * 0.55,
      8,
      96,
    ),
  };
  return { shot, call: best.shot.name, value: best.value };
}

// The same search, offered to the player as the skip's call (key T).
export function suggestPlayerShot(state) {
  const candidates = candidateShots(0, state.stones, state.stonesThrown);
  let best = null;
  for (const candidate of candidates) {
    const refined = refineShot(state.stones, state.lanes, candidate);
    if (!best || refined.value > best.value) best = refined;
  }
  return { shot: best.shot, call: best.shot.name };
}
