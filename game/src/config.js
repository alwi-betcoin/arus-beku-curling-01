// ARUS BEKU — Frozen Current Curling
// Sheet geometry, teams and the shifting ice-current presets.
// One clear job: every number the rest of the game agrees on lives here.

export const VIEW = { width: 1280, height: 800 };

export const SHEET = {
  left: 365,
  right: 915,
  top: 74,
  bottom: 786,
  centreX: 640,
  houseX: 640,
  houseY: 208,
  houseRadius: 118,
  ringRadii: [118, 86, 54, 22],
  teeY: 208,
  backLineY: 90,
  hogLineY: 468,
  hackY: 728,
  releaseY: 688,
  stoneRadius: 17,
};

export const MATCH = {
  ends: 6,
  stonesPerTeam: 6,
  // Stones thrown in total before guards may be removed (free-guard zone).
  freeGuardUntil: 4,
};

export const TEAMS = [
  {
    id: 'you',
    name: 'YOU',
    skip: 'Skip Laras',
    colour: '#e4572e',
    dark: '#8f2d12',
    light: '#ffb59d',
    handle: '#fff3ec',
  },
  {
    id: 'ai',
    name: 'RIVER AI',
    skip: 'Skip Bima-Bot',
    colour: '#1282a2',
    dark: '#0a4d63',
    light: '#9fe3f2',
    handle: '#eafcff',
  },
];

export const DIFFICULTIES = [
  { id: 'rookie', name: 'ROOKIE', aimNoise: 13, weightNoise: 16, sweepSkill: 0.35 },
  { id: 'club', name: 'CLUB', aimNoise: 7, weightNoise: 9, sweepSkill: 0.65 },
  { id: 'champion', name: 'CHAMPION', aimNoise: 3.2, weightNoise: 4.5, sweepSkill: 0.9 },
];

// The frozen current: three visible lanes of ice that change every end.
// friction multiplies the base deceleration; curlBias bends a sliding
// stone sideways (positive = toward the right of the sheet).
// kind is only for painting and labelling the lane honestly.
const LANE_SETS = [
  [
    { x: 392, y: 300, w: 150, h: 250, friction: 0.76, curlBias: 5.5, kind: 'fast', label: 'FAST CURRENT' },
    { x: 720, y: 250, w: 168, h: 230, friction: 1.28, curlBias: -2.0, kind: 'heavy', label: 'HEAVY FROST' },
    { x: 545, y: 520, w: 190, h: 150, friction: 0.9, curlBias: -6.5, kind: 'curl', label: 'CURL LANE' },
  ],
  [
    { x: 700, y: 330, w: 185, h: 240, friction: 0.74, curlBias: -6.0, kind: 'fast', label: 'FAST CURRENT' },
    { x: 390, y: 240, w: 165, h: 215, friction: 1.3, curlBias: 2.5, kind: 'heavy', label: 'HEAVY FROST' },
    { x: 500, y: 545, w: 230, h: 130, friction: 0.92, curlBias: 7.0, kind: 'curl', label: 'CURL LANE' },
  ],
  [
    { x: 520, y: 285, w: 240, h: 190, friction: 0.78, curlBias: 4.0, kind: 'fast', label: 'FAST CURRENT' },
    { x: 385, y: 500, w: 180, h: 190, friction: 1.26, curlBias: -3.0, kind: 'heavy', label: 'HEAVY FROST' },
    { x: 725, y: 505, w: 160, h: 185, friction: 0.9, curlBias: -7.5, kind: 'curl', label: 'CURL LANE' },
  ],
  [
    { x: 385, y: 360, w: 175, h: 260, friction: 1.32, curlBias: 3.5, kind: 'heavy', label: 'HEAVY FROST' },
    { x: 735, y: 300, w: 155, h: 275, friction: 0.75, curlBias: -5.0, kind: 'fast', label: 'FAST CURRENT' },
    { x: 530, y: 585, w: 220, h: 130, friction: 0.88, curlBias: 6.0, kind: 'curl', label: 'CURL LANE' },
  ],
  [
    { x: 555, y: 380, w: 210, h: 270, friction: 0.73, curlBias: -4.5, kind: 'fast', label: 'FAST CURRENT' },
    { x: 700, y: 130, w: 190, h: 180, friction: 1.27, curlBias: 2.0, kind: 'heavy', label: 'HEAVY FROST' },
    { x: 390, y: 170, w: 170, h: 210, friction: 0.9, curlBias: 7.5, kind: 'curl', label: 'CURL LANE' },
  ],
  [
    { x: 420, y: 250, w: 210, h: 220, friction: 0.77, curlBias: -6.5, kind: 'fast', label: 'FAST CURRENT' },
    { x: 660, y: 470, w: 225, h: 210, friction: 1.3, curlBias: -2.5, kind: 'heavy', label: 'HEAVY FROST' },
    { x: 545, y: 560, w: 190, h: 125, friction: 0.9, curlBias: 6.5, kind: 'curl', label: 'CURL LANE' },
  ],
];

export function iceLanesForEnd(endNumber) {
  const index = Math.abs(endNumber - 1) % LANE_SETS.length;
  return LANE_SETS[index].map((lane) => ({ ...lane }));
}

// Smooth ice lookup: lane edges feather over 26 px so a stone crossing a
// boundary feels the current take hold instead of hitting a wall of maths.
export function iceAt(x, y, lanes) {
  let friction = 1;
  let curlBias = 0;
  let strongest = null;
  let strongestWeight = 0;
  for (const lane of lanes) {
    const dx = Math.max(lane.x - x, 0, x - (lane.x + lane.w));
    const dy = Math.max(lane.y - y, 0, y - (lane.y + lane.h));
    const outside = Math.hypot(dx, dy);
    const weight = outside === 0 ? 1 : Math.max(0, 1 - outside / 26);
    if (weight <= 0) continue;
    friction += (lane.friction - 1) * weight;
    curlBias += lane.curlBias * weight;
    if (weight > strongestWeight) {
      strongestWeight = weight;
      strongest = lane;
    }
  }
  return { friction, curlBias, lane: strongest, laneWeight: strongestWeight };
}

export function laneDescription(lane) {
  if (!lane) return 'plain pebbled ice';
  if (lane.kind === 'fast') return 'runs long — take weight off';
  if (lane.kind === 'heavy') return 'grabs the stone — add weight';
  return lane.curlBias > 0 ? 'bends stones right' : 'bends stones left';
}

export const SHOT_PRESETS = [
  { key: '1', id: 'guard', name: 'GUARD', weight: 30, blurb: 'stop in front of the house' },
  { key: '2', id: 'draw', name: 'DRAW', weight: 43, blurb: 'slide into the rings' },
  { key: '3', id: 'takeout', name: 'TAKE-OUT', weight: 72, blurb: 'hit and remove a stone' },
];

export function weightToSpeed(weight) {
  // Weight 0..100 -> release speed in px/s. Tuned by simulation: a draw
  // at weight 43 stops around the button, a guard at 30 in front of the
  // house, and a take-out at 72 arrives still travelling hard.
  return 132 + weight * 2.5;
}

export function speedToWeight(speed) {
  return (speed - 132) / 2.5;
}

export function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
