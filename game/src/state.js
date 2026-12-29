// Match state: ends, hammer, turn order, the brush trail and every
// phase change from first delivery to the final handshake.

import { DIFFICULTIES, MATCH, SHEET, iceLanesForEnd } from './config.js';
import { makeStone, releaseStone } from './physics.js';
import {
  hammerAfterEnd,
  matchWinner,
  protectedGuardIds,
  scoreEnd,
  stoneFate,
  teamToThrow,
} from './rules.js';

let nextStoneId = 1;

export function createMatch() {
  const state = {
    phase: 'aim', // aim | sliding | ai-think | end-banner | match-over
    end: 1,
    hammerTeam: 1, // River AI starts with hammer; you throw first
    turnTeam: 0,
    stonesThrown: 0,
    stones: [],
    lanes: iceLanesForEnd(1),
    scores: [0, 0],
    endScores: [], // per end: [you, ai] points
    aim: { x: SHEET.houseX, y: SHEET.houseY, weight: 43, spin: 0.55 },
    shotName: 'DRAW',
    callText: 'DRAW TO THE BUTTON',
    message: 'Your stone. Read the current, then deliver.',
    messageTimer: 0,
    activeStone: null,
    sweepPower: 0,
    sweepEnergy: 1,
    brushTrail: [], // {x, y, life, team}
    impactFlash: null, // {x, y, life, power}
    lastEndResult: null,
    winner: null,
    difficultyIndex: 1,
    difficulty: DIFFICULTIES[1],
    paused: false,
    muted: false,
    showHelp: false,
    time: 0,
    aiTimer: 0,
    bannerTimer: 0,
    frozen: false, // screenshot poses hold one honest frame
    throwCount: [0, 0],
  };
  state.turnTeam = teamToThrow(state.hammerTeam, 0);
  return state;
}

export function startEnd(state, endNumber) {
  state.end = endNumber;
  state.stones = [];
  state.stonesThrown = 0;
  state.throwCount = [0, 0];
  state.lanes = iceLanesForEnd(endNumber);
  state.activeStone = null;
  state.brushTrail = [];
  state.impactFlash = null;
  state.turnTeam = teamToThrow(state.hammerTeam, 0);
  state.phase = state.turnTeam === 0 ? 'aim' : 'ai-think';
  state.aiTimer = 1.1;
  state.aim = { x: SHEET.houseX, y: SHEET.houseY, weight: 43, spin: 0.55 };
  state.shotName = 'DRAW';
  state.callText = state.turnTeam === 0 ? 'DRAW TO THE BUTTON' : 'RIVER AI TO THROW';
  state.message =
    state.hammerTeam === 0
      ? 'You hold the hammer — last stone is yours.'
      : 'River AI holds the hammer. Build the end early.';
  return state;
}

export function deliverStone(state, shot) {
  const stone = makeStone(shot.team, SHEET.centreX, SHEET.releaseY);
  stone.id = nextStoneId;
  nextStoneId += 1;
  // Snapshot protected guards before the shot so the free-guard rule can
  // restore one that gets removed too early.
  state.protectedBefore = protectedGuardIds(state.stones, state.stonesThrown, shot.team);
  state.positionsBefore = new Map(
    state.stones.map((s) => [s.id, { x: s.x, y: s.y, removed: s.removed }]),
  );
  releaseStone(stone, shot.aimX, shot.aimY, shot.weight, shot.spin);
  state.stones.push(stone);
  state.activeStone = stone;
  state.throwCount[shot.team] += 1;
  state.phase = 'sliding';
  state.sweepPower = 0;
  return stone;
}

// Everything has stopped: apply hog/back/side fates, the free-guard rule,
// then either hand over the turn or score the end.
export function settleShot(state) {
  const notes = [];
  for (const stone of state.stones) {
    if (stone.removed) continue;
    const fate = stoneFate(stone);
    if (fate !== 'keep') {
      stone.removed = true;
      if (stone === state.activeStone) {
        if (fate === 'hog') notes.push('Hogged — never crossed the hog line. Stone removed.');
        if (fate === 'back') notes.push('Through the house and out the back. Stone removed.');
        if (fate === 'side') notes.push('Off the side of the sheet. Stone removed.');
      }
    }
  }
  // Free-guard zone: a protected guard removed early comes back, and the
  // delivered stone is taken off instead — the real penalty, simplified.
  if (state.protectedBefore) {
    for (const id of state.protectedBefore) {
      const guard = state.stones.find((s) => s.id === id);
      const before = state.positionsBefore.get(id);
      if (guard && guard.removed && before && !before.removed) {
        guard.removed = false;
        guard.x = before.x;
        guard.y = before.y;
        guard.vx = 0;
        guard.vy = 0;
        if (state.activeStone) state.activeStone.removed = true;
        notes.push('Free-guard zone! Guard restored, delivered stone removed.');
      }
    }
  }
  state.activeStone = null;
  state.stonesThrown += 1;
  const totalStones = MATCH.stonesPerTeam * 2;
  if (state.stonesThrown >= totalStones) {
    return finishEnd(state, notes);
  }
  state.turnTeam = teamToThrow(state.hammerTeam, state.stonesThrown);
  if (state.turnTeam === 0) {
    state.phase = 'aim';
    state.callText = 'YOUR CALL — AIM, THEN DELIVER';
    if (!notes.length) notes.push('Your stone. Sweep with SPACE or hold mouse.');
  } else {
    state.phase = 'ai-think';
    state.aiTimer = 1.15;
    state.callText = 'RIVER AI IS READING THE ICE…';
    if (!notes.length) notes.push('River AI to throw.');
  }
  state.message = notes.join(' ');
  state.messageTimer = 4;
  return { endFinished: false, notes };
}

export function finishEnd(state, notes = []) {
  const result = scoreEnd(state.stones);
  state.lastEndResult = result;
  const row = [0, 0];
  if (result.scoringTeam !== null) {
    row[result.scoringTeam] = result.points;
    state.scores[result.scoringTeam] += result.points;
  }
  state.endScores.push(row);
  const endsPlayed = state.endScores.length;
  state.winner = matchWinner(state.scores, endsPlayed);
  state.hammerTeam = hammerAfterEnd(state.hammerTeam, result);
  state.phase = state.winner !== null ? 'match-over' : 'end-banner';
  state.bannerTimer = 4.2;
  if (result.blank) {
    state.message = 'Blank end — no score, hammer stays put.';
  } else if (result.scoringTeam === 0) {
    state.message = `You score ${result.points}! Hammer passes to River AI.`;
  } else {
    state.message = `River AI scores ${result.points}. Hammer is yours next end.`;
  }
  if (notes.length) state.message = `${notes.join(' ')} ${state.message}`;
  return { endFinished: true, result, notes };
}

export function advanceAfterBanner(state) {
  if (state.winner !== null) {
    state.phase = 'match-over';
    return state;
  }
  return startEnd(state, state.end + 1);
}

export function addBrushTrailPoint(state, x, y, team) {
  state.brushTrail.push({ x, y, life: 1, team });
  if (state.brushTrail.length > 260) state.brushTrail.splice(0, 40);
}

export function ageBrushTrail(state, dt) {
  for (const point of state.brushTrail) point.life -= dt * 0.16;
  state.brushTrail = state.brushTrail.filter((point) => point.life > 0);
}

export function cycleDifficulty(state) {
  state.difficultyIndex = (state.difficultyIndex + 1) % DIFFICULTIES.length;
  state.difficulty = DIFFICULTIES[state.difficultyIndex];
  return state.difficulty;
}
