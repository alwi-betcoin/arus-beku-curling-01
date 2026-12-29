// ARUS BEKU — Frozen Current Curling: boot, game loop and turn flow.
// Aim, deliver, sweep, watch the current bend the stone, score the end.

import { SHOT_PRESETS, clamp } from './config.js';
import {
  anyStoneMoving,
  resolveStoneCollisions,
  simulateShot,
  stepStone,
  stoneSpeed,
} from './physics.js';
import {
  addBrushTrailPoint,
  advanceAfterBanner,
  ageBrushTrail,
  createMatch,
  cycleDifficulty,
  deliverStone,
  settleShot,
} from './state.js';
import { chooseAiShot, suggestPlayerShot } from './ai.js';
import { clearFrameInput, consumePressed, createInput } from './input.js';
import {
  drawBackdrop,
  drawBrushTrail,
  drawSheetIce,
  drawStones,
  drawSweepers,
} from './render-sheet.js';
import {
  drawAimPreview,
  drawBanner,
  drawLeftPanel,
  drawPausedAndHelp,
  drawRightPanel,
  drawTopBar,
} from './render-hud.js';
import { applyShotPose } from './shots.js';
import {
  ensureAudio,
  playClack,
  playRelease,
  playScoreChime,
  setMuted,
  stopSlideSound,
  updateSlideSound,
} from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const state = createMatch();

const params = new URLSearchParams(window.location.search);
const shotPose = Number(params.get('shot') || 0);
if (shotPose >= 1 && shotPose <= 4) applyShotPose(state, shotPose);

// A tiny seeded random for AI execution noise, so a match can be replayed.
let randomSeed = Number(params.get('seed') || 20261229) % 2147483647;
function gameRandom() {
  randomSeed = (randomSeed * 48271) % 2147483647;
  return randomSeed / 2147483647;
}

let aimPath = null;
let aimPathKey = '';
let lastTimestamp = performance.now();

function refreshAimPreview() {
  if (state.phase !== 'aim' || state.turnTeam !== 0) {
    aimPath = null;
    return;
  }
  const key = [
    Math.round(state.aim.x),
    Math.round(state.aim.y),
    Math.round(state.aim.weight * 2),
    Math.round(state.aim.spin * 20),
    state.stonesThrown,
    state.end,
  ].join(':');
  if (key === aimPathKey) return;
  aimPathKey = key;
  const sim = simulateShot(state.stones, state.lanes, {
    team: 0,
    aimX: state.aim.x,
    aimY: state.aim.y,
    weight: state.aim.weight,
    spin: state.aim.spin,
  });
  aimPath = sim.path;
}

function playerDeliver() {
  const stone = deliverStone(state, {
    team: 0,
    aimX: state.aim.x,
    aimY: state.aim.y,
    weight: state.aim.weight,
    spin: state.aim.spin,
  });
  state.callText = `${state.shotName} AWAY — SWEEP IT HOME`;
  state.message = 'Hold SPACE or mouse and wiggle to sweep. Sweeping straightens the curl.';
  playRelease();
  return stone;
}

function aiDeliver() {
  const { shot, call } = chooseAiShot(state, gameRandom);
  state.aim = { x: shot.aimX, y: shot.aimY, weight: shot.weight, spin: shot.spin };
  state.callText = `RIVER AI: ${call}`;
  state.message = `Skip Bima-Bot calls ${call.toLowerCase()} at weight ${Math.round(shot.weight)}.`;
  deliverStone(state, shot);
  playRelease();
}

function applySkipCall() {
  const { shot, call } = suggestPlayerShot(state);
  state.aim = { x: shot.aimX, y: shot.aimY, weight: shot.weight, spin: shot.spin };
  input.mouseX = shot.aimX;
  input.mouseY = shot.aimY;
  state.shotName = shot.kind.toUpperCase();
  state.callText = `SKIP'S CALL: ${call}`;
  state.message = 'Simulated draws, guards, freezes and take-outs. Adjust, then deliver.';
  aimPathKey = '';
}

function handleKeys() {
  if (consumePressed(input, 'p')) state.paused = !state.paused;
  if (consumePressed(input, 'm')) {
    state.muted = !state.muted;
    setMuted(state.muted);
  }
  if (consumePressed(input, 'h')) state.showHelp = !state.showHelp;
  if (consumePressed(input, 'r')) {
    const difficultyIndex = state.difficultyIndex;
    Object.assign(state, createMatch());
    state.difficultyIndex = difficultyIndex;
    state.difficulty = state.difficulty; // keep object, index restored below
    cycleDifficultyBack(difficultyIndex);
    aimPathKey = '';
  }
  if (consumePressed(input, 'f')) {
    const difficulty = cycleDifficulty(state);
    state.message = `River AI now plays ${difficulty.name}.`;
  }
  if (state.phase !== 'aim' || state.turnTeam !== 0 || state.paused) return;
  for (const preset of SHOT_PRESETS) {
    if (consumePressed(input, preset.key)) {
      state.shotName = preset.name;
      state.aim.weight = preset.weight;
      state.callText = `${preset.name} — ${preset.blurb.toUpperCase()}`;
      aimPathKey = '';
    }
  }
  if (consumePressed(input, 't')) applySkipCall();
  if (consumePressed(input, 'weight-up')) state.aim.weight = clamp(state.aim.weight + 2, 5, 98);
  if (consumePressed(input, 'weight-down')) state.aim.weight = clamp(state.aim.weight - 2, 5, 98);
}

function cycleDifficultyBack(index) {
  while (state.difficultyIndex !== index) cycleDifficulty(state);
}

function updateAim(dt) {
  if (state.phase !== 'aim' || state.turnTeam !== 0) return;
  state.aim.x = input.mouseX;
  state.aim.y = input.mouseY;
  const weightRate = 26 * dt;
  if (input.keys.has('w') || input.keys.has('arrowup')) {
    state.aim.weight = clamp(state.aim.weight + weightRate, 5, 98);
  }
  if (input.keys.has('s') || input.keys.has('arrowdown')) {
    state.aim.weight = clamp(state.aim.weight - weightRate, 5, 98);
  }
  if (input.keys.has('q') || input.keys.has('arrowleft')) {
    state.aim.spin = clamp(state.aim.spin - dt * 1.6, -1, 1);
  }
  if (input.keys.has('e') || input.keys.has('arrowright')) {
    state.aim.spin = clamp(state.aim.spin + dt * 1.6, -1, 1);
  }
  const wantDeliver = consumePressed(input, 'deliver') || consumePressed(input, 'space');
  if (wantDeliver && !state.paused && !state.showHelp) {
    ensureAudio(state.muted);
    playerDeliver();
  }
}

function updateSweep(dt) {
  const stone = state.activeStone;
  if (state.phase !== 'sliding' || !stone) {
    state.sweepPower = Math.max(0, state.sweepPower - dt * 3);
    return;
  }
  let want = 0;
  if (stone.team === 0) {
    const holding = input.spaceDown || input.mouseDown;
    if (holding && state.sweepEnergy > 0.02) {
      want = clamp(0.45 + input.wiggle / 260, 0.45, 1);
    }
  } else {
    // The AI crew sweeps when its stone runs light or drifts off line.
    const speed = stoneSpeed(stone);
    const drifting = Math.abs(stone.x - state.aim.x) > 26;
    if ((speed < 150 || drifting) && state.sweepEnergy > 0.02) {
      want = state.difficulty.sweepSkill;
    }
  }
  state.sweepPower += (want - state.sweepPower) * Math.min(1, dt * 9);
  if (state.sweepPower > 0.15) {
    state.sweepEnergy = clamp(state.sweepEnergy - dt * 0.16 * state.sweepPower, 0, 1);
    addBrushTrailPoint(state, stone.x, stone.y + 14, stone.team);
  } else {
    state.sweepEnergy = clamp(state.sweepEnergy + dt * 0.1, 0, 1);
  }
}

function updateSliding(dt) {
  if (state.phase !== 'sliding') return;
  const steps = Math.max(1, Math.round(dt / (1 / 240)));
  const subDt = dt / steps;
  for (let i = 0; i < steps; i += 1) {
    for (const stone of state.stones) {
      const sweep = stone === state.activeStone ? state.sweepPower : 0;
      stepStone(stone, subDt, state.lanes, sweep);
    }
    const impact = resolveStoneCollisions(state.stones);
    if (impact > 26) {
      const active = state.activeStone;
      state.impactFlash = {
        x: active ? active.x : 640,
        y: active ? active.y : 208,
        life: 1,
        power: impact,
      };
      playClack(impact);
    }
  }
  const speed = state.activeStone ? stoneSpeed(state.activeStone) : 0;
  updateSlideSound(speed, state.sweepPower);
  if (!anyStoneMoving(state.stones)) {
    stopSlideSound();
    const outcome = settleShot(state);
    aimPathKey = '';
    if (outcome.endFinished) {
      const result = outcome.result;
      playScoreChime(result.scoringTeam === 0);
    }
  }
}

function update(dt) {
  if (state.frozen) return;
  state.time += dt;
  if (input.interacted) ensureAudio(state.muted);
  handleKeys();
  if (state.paused || state.showHelp) {
    clearFrameInput(input);
    return;
  }
  ageBrushTrail(state, dt);
  if (state.impactFlash) {
    state.impactFlash.life -= dt * 1.6;
    if (state.impactFlash.life <= 0) state.impactFlash = null;
  }
  if (state.phase === 'aim') updateAim(dt);
  if (state.phase === 'ai-think') {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0) aiDeliver();
  }
  updateSweep(dt);
  updateSliding(dt);
  if (state.phase === 'end-banner') {
    state.bannerTimer -= dt;
    if (state.bannerTimer <= 0 || consumePressed(input, 'space')) {
      advanceAfterBanner(state);
      aimPathKey = '';
    }
  }
  if (state.phase === 'match-over' && consumePressed(input, 'space')) {
    Object.assign(state, createMatch());
    aimPathKey = '';
  }
  refreshAimPreview();
  clearFrameInput(input);
}

function render() {
  drawBackdrop(ctx, state);
  drawSheetIce(ctx, state);
  drawBrushTrail(ctx, state);
  refreshAimPreview();
  drawAimPreview(ctx, state, aimPath);
  drawStones(ctx, state);
  drawSweepers(ctx, state);
  drawTopBar(ctx, state);
  drawLeftPanel(ctx, state);
  drawRightPanel(ctx, state);
  drawBanner(ctx, state);
  drawPausedAndHelp(ctx, state);
}

function frame(timestamp) {
  const dt = clamp((timestamp - lastTimestamp) / 1000, 0, 0.05);
  lastTimestamp = timestamp;
  update(dt);
  render();
  requestAnimationFrame(frame);
}

canvas.focus();
render();
requestAnimationFrame(frame);

// Exposed for headless play-tests: the same state the player sees.
window.__arusBeku = { state, playerDeliver, aiDeliver, applySkipCall };
