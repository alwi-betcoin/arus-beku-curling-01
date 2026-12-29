// Screenshot poses (?shot=1..4): fixed mid-match moments rendered by the
// same code that plays the game. Every frame shows the sheet from above,
// the house, both teams, a brush trail, end, hammer and score.

import { SHEET, iceLanesForEnd } from './config.js';
import { makeStone } from './physics.js';
import { addBrushTrailPoint } from './state.js';

let poseId = 5000;

function placedStone(state, team, x, y, angle = 0.4) {
  const stone = makeStone(team, x, y);
  stone.id = poseId;
  poseId += 1;
  stone.angle = angle;
  stone.crossedHog = true;
  state.stones.push(stone);
  return stone;
}

function layBrushTrail(state, fromX, fromY, toX, toY, team) {
  const steps = 26;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const bend = Math.sin(t * Math.PI) * 22;
    addBrushTrailPoint(
      state,
      fromX + (toX - fromX) * t + bend * 0.4,
      fromY + (toY - fromY) * t,
      team,
    );
    state.brushTrail[state.brushTrail.length - 1].life = 0.45 + t * 0.55;
  }
}

function commonPose(state, end, scores, endScores, hammerTeam) {
  state.end = end;
  state.scores = scores;
  state.endScores = endScores;
  state.hammerTeam = hammerTeam;
  state.lanes = iceLanesForEnd(end);
  state.stones = [];
  state.brushTrail = [];
  state.frozen = true;
  state.time = 12.4;
  state.sweepEnergy = 0.78;
}

// Cover: end 4, your draw sweeping hard toward the button, house full.
export function poseCoverSweep(state) {
  commonPose(state, 4, [5, 4], [[2, 0], [0, 3], [3, 1]], 0);
  state.phase = 'sliding';
  state.turnTeam = 0;
  state.stonesThrown = 9;
  state.throwCount = [5, 5];
  placedStone(state, 1, 612, 190, 0.8); // teal shot stone near button
  placedStone(state, 0, 668, 232, -0.5);
  placedStone(state, 1, 574, 248, 1.2);
  placedStone(state, 0, 702, 168, 0.2);
  placedStone(state, 1, 640, 118, -0.9);
  placedStone(state, 0, 556, 332, 0.6); // your guard
  placedStone(state, 1, 724, 356, -0.3); // teal guard
  const active = placedStone(state, 0, 626, 376, 0.9);
  active.moving = true;
  active.vx = -6;
  active.vy = -118;
  active.spin = -0.55;
  state.activeStone = active;
  state.sweepPower = 0.92;
  layBrushTrail(state, 660, 640, 630, 388, 0);
  state.callText = 'DRAW TO THE BUTTON — SWEEP!';
  state.message = 'Sweeping bends the line: drag −22%, curl holds straight for the button.';
  state.aim = { x: 640, y: 208, weight: 43, spin: -0.55 };
  return state;
}

// Aiming around a guard: predicted curl, weight and spin on show.
export function poseAimAroundGuard(state) {
  commonPose(state, 2, [2, 0], [[2, 0]], 1);
  state.phase = 'aim';
  state.turnTeam = 0;
  state.stonesThrown = 5;
  state.throwCount = [3, 3];
  placedStone(state, 1, 634, 196, 0.7);
  placedStone(state, 0, 686, 240, -0.4);
  placedStone(state, 1, 638, 352, 1.1); // centre guard to curl around
  placedStone(state, 0, 576, 262, 0.3);
  placedStone(state, 1, 716, 150, -0.8);
  layBrushTrail(state, 600, 620, 640, 380, 1);
  state.sweepPower = 0;
  state.callText = 'CURL AROUND THE GUARD';
  state.message = 'Out-turn curls right, late. The fast current will carry it — ease the weight.';
  state.aim = { x: 558, y: 232, weight: 41, spin: 0.8 };
  return state;
}

// Take-out impact: granite meets granite in a crowded house.
export function poseTakeoutImpact(state) {
  commonPose(state, 5, [5, 7], [[2, 0], [0, 3], [3, 1], [0, 3]], 1);
  state.phase = 'sliding';
  state.turnTeam = 0;
  state.stonesThrown = 10;
  state.throwCount = [6, 5];
  placedStone(state, 1, 664, 214, 0.5); // struck stone rolling away
  placedStone(state, 0, 630, 238, -0.7); // your shooter, just hit
  placedStone(state, 1, 590, 176, 1.0);
  placedStone(state, 0, 706, 262, 0.1);
  placedStone(state, 1, 548, 300, -0.2);
  placedStone(state, 0, 640, 392, 0.9);
  const active = state.stones[1];
  active.moving = true;
  active.vx = 26;
  active.vy = -38;
  state.activeStone = active;
  state.sweepPower = 0.05;
  state.impactFlash = { x: 648, y: 222, life: 0.92, power: 210 };
  layBrushTrail(state, 636, 650, 632, 260, 0);
  state.callText = 'TAKE-OUT! HIT AND ROLL';
  state.message = 'Weight 72, nose hit. Their shot stone is leaving — yours rolls to the four-foot.';
  state.aim = { x: 640, y: 208, weight: 72, spin: 0.25 };
  return state;
}

// Final end, last stones in: counting stones ringed in gold.
export function poseFinalEndCount(state) {
  commonPose(state, 6, [10, 6], [[2, 0], [0, 3], [3, 1], [0, 3], [3, 0], [2, 0]], 0);
  state.phase = 'end-banner';
  state.turnTeam = 0;
  state.stonesThrown = 12;
  state.throwCount = [6, 6];
  placedStone(state, 0, 628, 196, 0.6);
  placedStone(state, 0, 664, 228, -0.5);
  placedStone(state, 1, 588, 236, 1.1);
  placedStone(state, 1, 700, 182, -0.9);
  placedStone(state, 0, 610, 300, 0.2);
  placedStone(state, 1, 668, 330, 0.8);
  placedStone(state, 0, 560, 150, -0.3);
  layBrushTrail(state, 648, 630, 634, 230, 0);
  state.sweepPower = 0;
  state.lastEndResult = { scoringTeam: 0, points: 2, counting: [], blank: false };
  state.callText = 'FINAL END — COUNT THEM UP';
  state.message = 'You score 2 with hammer. Gold dashes mark the counting stones.';
  state.aim = { x: 640, y: 208, weight: 43, spin: 0.4 };
  return state;
}

export function applyShotPose(state, shotNumber) {
  if (shotNumber === 1) return poseCoverSweep(state);
  if (shotNumber === 2) return poseAimAroundGuard(state);
  if (shotNumber === 3) return poseTakeoutImpact(state);
  if (shotNumber === 4) return poseFinalEndCount(state);
  return state;
}

export { SHEET };
