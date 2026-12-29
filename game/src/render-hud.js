// Scoreboard, shot call, aim preview and every panel around the sheet.
// Big type on purpose: the whole match state must read at a glance —
// title, score, end, hammer, whose stone, and what to press.

import { MATCH, SHEET, TEAMS, clamp, iceAt, laneDescription } from './config.js';
import { roundRect } from './render-sheet.js';
import { endLabel, liveScore, stonesLeftForTeam } from './rules.js';

export function drawTopBar(ctx, state) {
  ctx.fillStyle = '#0d1f2b';
  ctx.fillRect(0, 0, 1280, 62);
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(0, 60, 1280, 3);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('ARUS BEKU', 18, 26);
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#9fd8e8';
  ctx.fillText('FROZEN CURRENT CURLING', 20, 49);

  // Score, end and hammer — the three facts, huge, centre stage.
  ctx.textAlign = 'center';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillStyle = TEAMS[0].light;
  ctx.fillText(`YOU ${state.scores[0]}`, 500, 32);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('—', 640, 32);
  ctx.fillStyle = TEAMS[1].light;
  ctx.fillText(`${state.scores[1]} RIVER AI`, 792, 32);

  ctx.textAlign = 'right';
  ctx.font = 'bold 23px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(endLabel(state.end), 1262, 22);
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  const hammer = state.hammerTeam === 0 ? 'HAMMER: YOU 🔨' : 'HAMMER: RIVER AI 🔨';
  ctx.fillText(hammer, 1262, 48);
}

export function drawLeftPanel(ctx, state) {
  panel(ctx, 14, 82, 332, 700);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  heading(ctx, 'SCOREBOARD', 32, 104);
  drawScoreTable(ctx, state, 32, 120);
  heading(ctx, 'THIS END', 32, 244);
  drawEndStatus(ctx, state, 32, 264);
  heading(ctx, 'READ THE ICE', 32, 398);
  drawIceRead(ctx, state, 32, 420);
  heading(ctx, 'CONTROLS', 32, 584);
  drawControls(ctx, 32, 606);
}

function drawScoreTable(ctx, state, x, y) {
  const colW = 34;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fd8e8';
  ctx.fillText('END', x + 30, y + 10);
  for (let end = 1; end <= MATCH.ends; end += 1) {
    ctx.fillText(String(end), x + 74 + (end - 1) * colW, y + 10);
  }
  ctx.fillText('TOT', x + 74 + MATCH.ends * colW, y + 10);
  for (let team = 0; team < 2; team += 1) {
    const rowY = y + 42 + team * 40;
    ctx.fillStyle = team === 0 ? 'rgba(228,87,46,0.22)' : 'rgba(18,130,162,0.28)';
    roundRect(ctx, x, rowY - 17, 300, 34, 8);
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(team === 0 ? 'YOU' : 'AI', x + 10, rowY);
    if (state.hammerTeam === team) ctx.fillText('🔨', x + 46, rowY);
    ctx.textAlign = 'center';
    for (let end = 1; end <= MATCH.ends; end += 1) {
      const row = state.endScores[end - 1];
      const isCurrent = end === state.end && !row;
      ctx.fillStyle = isCurrent ? '#ffd23f' : '#ffffff';
      ctx.fillText(row ? String(row[team]) : isCurrent ? '•' : '–', x + 74 + (end - 1) * colW, rowY);
    }
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(String(state.scores[team]), x + 74 + MATCH.ends * colW, rowY);
  }
}

function drawEndStatus(ctx, state, x, y) {
  const live = liveScore(state.stones);
  ctx.textAlign = 'left';
  ctx.font = 'bold 19px system-ui, sans-serif';
  if (live.team === null) {
    ctx.fillStyle = '#ffffff';
    ctx.fillText('House is blank — first counter wins the end.', x, y + 12, 300);
  } else {
    ctx.fillStyle = live.team === 0 ? TEAMS[0].light : TEAMS[1].light;
    const who = live.team === 0 ? 'YOU are counting' : 'RIVER AI is counting';
    ctx.fillText(`${who}: ${live.points} stone${live.points === 1 ? '' : 's'}`, x, y + 12);
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillStyle = '#cfe8f0';
    ctx.fillText('Gold dashes mark the counting stones.', x, y + 38);
  }
  // Stones remaining as little granite dots.
  for (let team = 0; team < 2; team += 1) {
    const rowY = y + 62 + team * 28;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(team === 0 ? 'Your stones' : 'AI stones', x, rowY);
    const left = stonesLeftForTeam(team, state.stonesThrown, state.hammerTeam);
    for (let i = 0; i < MATCH.stonesPerTeam; i += 1) {
      ctx.beginPath();
      ctx.arc(x + 132 + i * 27, rowY, 10, 0, Math.PI * 2);
      ctx.fillStyle = i < left ? TEAMS[team].colour : 'rgba(255,255,255,0.16)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
}

function drawIceRead(ctx, state, x, y) {
  ctx.textAlign = 'left';
  let rowY = y;
  for (const lane of state.lanes) {
    ctx.fillStyle =
      lane.kind === 'fast' ? '#2ea0dc' : lane.kind === 'heavy' ? '#e8eef4' : '#9a7fe0';
    roundRect(ctx, x, rowY - 10, 18, 18, 4);
    ctx.fill();
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(lane.label, x + 28, rowY);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = '#cfe8f0';
    ctx.fillText(laneDescription(lane), x + 28, rowY + 18);
    rowY += 40;
  }
  ctx.font = 'italic 13px system-ui, sans-serif';
  ctx.fillStyle = '#9fd8e8';
  ctx.fillText('The current shifts every end.', x, rowY + 4);
}

function drawControls(ctx, x, y) {
  const rows = [
    ['MOUSE', 'aim the broom'],
    ['CLICK / SPACE', 'deliver, then hold to sweep'],
    ['W / S or ↑ ↓', 'weight (how hard)'],
    ['Q / E', 'curl left / curl right'],
    ['1 · 2 · 3', 'guard · draw · take-out'],
    ['T', "skip's call: auto-aim best shot"],
    ['F', 'AI difficulty'],
    ['P pause · M mute · R restart', ''],
  ];
  ctx.textAlign = 'left';
  rows.forEach(([key, what], i) => {
    const rowY = y + i * 20;
    ctx.font = 'bold 13.5px system-ui, sans-serif';
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(key, x, rowY);
    ctx.font = '13.5px system-ui, sans-serif';
    ctx.fillStyle = '#e8f4f8';
    if (what) ctx.fillText(`— ${what}`, x + ctx.measureText(key).width + 8, rowY);
  });
}

export function drawRightPanel(ctx, state) {
  panel(ctx, 934, 82, 332, 700);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  heading(ctx, 'THE CALL', 952, 104);
  // Call banner
  ctx.fillStyle =
    state.turnTeam === 0 ? 'rgba(228,87,46,0.30)' : 'rgba(18,130,162,0.34)';
  roundRect(ctx, 952, 120, 296, 86, 12);
  ctx.fill();
  ctx.strokeStyle = state.turnTeam === 0 ? TEAMS[0].colour : TEAMS[1].colour;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  wrapText(ctx, state.callText, 966, 140, 268, 24, 2);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9b8';
  const turn =
    state.phase === 'match-over'
      ? 'Match decided'
      : state.phase === 'end-banner'
        ? 'End complete'
        : state.turnTeam === 0
          ? '▶ YOUR STONE'
          : '▶ RIVER AI STONE';
  ctx.fillText(turn, 966, 192);

  heading(ctx, 'SHOT SET-UP', 952, 230);
  drawShotSetup(ctx, state, 952, 252);
  heading(ctx, 'SWEEP CREW', 952, 466);
  drawSweepMeter(ctx, state, 952, 488);
  heading(ctx, 'SKIP SAYS', 952, 624);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#e8f4f8';
  wrapText(ctx, state.message, 966, 650, 268, 22, 4);
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillStyle = '#9fd8e8';
  ctx.fillText(`AI: ${state.difficulty.name} (F)`, 966, 752);
}

function drawShotSetup(ctx, state, x, y) {
  const aim = state.aim;
  meter(ctx, x, y, 'WEIGHT', aim.weight / 100, '#ffd23f', `${Math.round(aim.weight)}`);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#cfe8f0';
  ctx.fillText('guard ≈30 · draw ≈43 · take-out ≈72', x, y + 50);
  // Curl dial
  const dialY = y + 92;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('CURL', x, dialY - 26);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, x, dialY - 12, 296, 24, 12);
  ctx.fill();
  ctx.fillStyle = '#9fd8e8';
  ctx.fillRect(x + 146, dialY - 12, 4, 24);
  const knobX = x + 148 + aim.spin * 128;
  ctx.beginPath();
  ctx.arc(knobX, dialY, 15, 0, Math.PI * 2);
  ctx.fillStyle = '#e4572e';
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText('⟲ LEFT', x + 44, dialY + 32);
  ctx.fillText('STRAIGHT', x + 148, dialY + 32);
  ctx.fillText('RIGHT ⟳', x + 252, dialY + 32);
  ctx.textAlign = 'left';
  const ice = iceAt(aim.x, aim.y, state.lanes);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9b8';
  ctx.fillText(
    ice.lane ? `Aim sits on ${ice.lane.label.toLowerCase()}.` : 'Aim sits on plain ice.',
    x,
    dialY + 58,
  );
  ctx.fillStyle = '#cfe8f0';
  ctx.font = '13.5px system-ui, sans-serif';
  ctx.fillText('Dotted line = predicted curl, first half.', x, dialY + 80);
  ctx.fillText('The current decides the rest. Sweep!', x, dialY + 98);
}

function drawSweepMeter(ctx, state, x, y) {
  meter(ctx, x, y, 'SWEEP POWER', state.sweepPower, '#7fe0a8', '');
  meter(ctx, x, y + 44, 'CREW ENERGY', state.sweepEnergy, '#2ea0dc', '');
  ctx.font = '13.5px system-ui, sans-serif';
  ctx.fillStyle = '#cfe8f0';
  ctx.fillText('Hold SPACE / mouse + wiggle to sweep.', x, y + 96);
  ctx.fillText('Sweeping: −22% drag, curl straightens.', x, y + 116);
}

function meter(ctx, x, y, label, fraction, colour, valueText) {
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y);
  if (valueText) {
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(valueText, x + 296, y);
    ctx.textAlign = 'left';
  }
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, x, y + 12, 296, 20, 10);
  ctx.fill();
  ctx.fillStyle = colour;
  const w = clamp(fraction, 0, 1) * 296;
  if (w > 8) {
    roundRect(ctx, x, y + 12, w, 20, 10);
    ctx.fill();
  }
}

export function drawAimPreview(ctx, state, path) {
  if (state.phase !== 'aim' || state.turnTeam !== 0 || !path) return;
  // Predicted line, first 60% only — the rest is reading and sweeping.
  const shown = Math.max(2, Math.floor(path.length * 0.62));
  ctx.strokeStyle = 'rgba(230,140,0,0.98)';
  ctx.lineWidth = 7;
  ctx.setLineDash([0.1, 17]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(path[0].x, path[0].y);
  for (let i = 1; i < shown; i += 1) ctx.lineTo(path[i].x, path[i].y);
  ctx.stroke();
  ctx.setLineDash([]);
  // Broom target where the skip stands
  const aim = state.aim;
  ctx.strokeStyle = '#e4572e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(aim.x, aim.y, 20, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(aim.x - 28, aim.y);
  ctx.lineTo(aim.x + 28, aim.y);
  ctx.moveTo(aim.x, aim.y - 28);
  ctx.lineTo(aim.x, aim.y + 28);
  ctx.stroke();
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#8f2d12';
  ctx.textAlign = 'center';
  ctx.fillText('BROOM', aim.x, aim.y - 38);
}

export function drawBanner(ctx, state) {
  if (state.phase !== 'end-banner' && state.phase !== 'match-over') return;
  ctx.fillStyle = 'rgba(9,26,36,0.82)';
  roundRect(ctx, 430, 452, 420, 168, 18);
  ctx.fill();
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (state.phase === 'match-over') {
    const won = state.winner === 0;
    ctx.font = 'bold 42px system-ui, sans-serif';
    ctx.fillStyle = won ? '#7fe0a8' : '#ff9d8a';
    ctx.fillText(won ? '🏆 YOU WIN!' : 'RIVER AI WINS', 640, 498);
    ctx.font = 'bold 27px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`Final score ${state.scores[0]} — ${state.scores[1]}`, 640, 544);
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillStyle = '#cfe8f0';
    ctx.fillText('Press R for a rematch on fresh ice.', 640, 584);
  } else {
    const result = state.lastEndResult;
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillStyle = '#ffd23f';
    const title = result.blank
      ? 'BLANK END'
      : result.scoringTeam === 0
        ? `YOU SCORE ${result.points}`
        : `RIVER AI SCORES ${result.points}`;
    ctx.fillText(title, 640, 500);
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`Match ${state.scores[0]} — ${state.scores[1]}`, 640, 544);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = '#cfe8f0';
    ctx.fillText(state.message, 640, 584, 396);
  }
}

export function drawPausedAndHelp(ctx, state) {
  if (state.paused) {
    ctx.fillStyle = 'rgba(9,26,36,0.72)';
    ctx.fillRect(0, 0, 1280, 800);
    ctx.font = 'bold 48px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', 640, 380);
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillText('Press P to keep curling.', 640, 428);
  }
  if (state.showHelp) {
    ctx.fillStyle = 'rgba(9,26,36,0.92)';
    roundRect(ctx, 300, 130, 680, 540, 18);
    ctx.fill();
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillStyle = '#ffd23f';
    ctx.fillText('HOW TO CURL', 340, 176);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    const lines = [
      'Six ends, six stones each. Closest stone to the',
      'button scores; every stone beating the opponent\'s',
      'best adds a point. Hammer = last stone of the end.',
      '',
      'Aim the broom with the mouse, set WEIGHT with W/S,',
      'set CURL with Q/E, deliver with CLICK or SPACE.',
      'While your stone slides, hold SPACE and wiggle the',
      'mouse to SWEEP: less drag, straighter line, and a',
      'warm brush trail on the ice.',
      '',
      'The frozen current shifts each end — fast lanes run',
      'long, heavy frost grabs, curl lanes bend your stone.',
      'Guards are protected early (free-guard zone).',
      'Press T and your skip calls the best shot found by',
      'simulating draws, guards, freezes and take-outs.',
      '',
      'Press H to close.',
    ];
    lines.forEach((lineText, i) => ctx.fillText(lineText, 340, 222 + i * 27));
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(13,34,46,0.94)';
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(159,216,232,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function heading(ctx, text, x, y) {
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23f';
  ctx.textAlign = 'left';
  ctx.fillText(text, x, y);
  ctx.fillStyle = 'rgba(255,210,63,0.4)';
  ctx.fillRect(x, y + 13, 52, 3);
}

export function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = String(text).split(' ');
  const lines = [];
  let current = '';
  for (const word of words) {
    const trial = current ? `${current} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = trial;
    }
  }
  if (current) lines.push(current);
  lines.slice(0, maxLines).forEach((lineText, i) => {
    ctx.fillText(lineText, x, y + i * lineHeight);
  });
  return lines.length;
}
