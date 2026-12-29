// Painting the sheet from above: pebbled ice, the frozen-current lanes,
// house rings, lines, brush trail, sweepers and granite stones.

import { SHEET, TEAMS, clamp, laneDescription } from './config.js';
import { liveScore } from './rules.js';

export function drawBackdrop(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, 800);
  grad.addColorStop(0, '#10222e');
  grad.addColorStop(0.55, '#16303e');
  grad.addColorStop(1, '#0b1a23');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1280, 800);
  // Wooden rink boards with a painted stripe, top and bottom.
  ctx.fillStyle = '#5a3d24';
  ctx.fillRect(0, 62, 1280, 10);
  ctx.fillRect(0, 786, 1280, 14);
  ctx.fillStyle = '#c9973f';
  ctx.fillRect(0, 70, 1280, 3);
}

export function drawSheetIce(ctx, state) {
  const { left, right, top, bottom } = SHEET;
  const ice = ctx.createLinearGradient(left, top, right, bottom);
  ice.addColorStop(0, '#eef6f8');
  ice.addColorStop(0.5, '#dcecf1');
  ice.addColorStop(1, '#cfe2ea');
  ctx.fillStyle = ice;
  roundRect(ctx, left, top, right - left, bottom - top, 14);
  ctx.fill();
  ctx.strokeStyle = '#7fa6b5';
  ctx.lineWidth = 3;
  ctx.stroke();

  drawIceCurrents(ctx, state);
  drawPebble(ctx, state);
  drawSheetLines(ctx);
  drawHouse(ctx);
  drawHack(ctx, state);
}

function drawPebble(ctx, state) {
  // Deterministic pebble speckle: same ice every frame, no flicker.
  ctx.fillStyle = 'rgba(120,160,180,0.16)';
  let seed = 1234567;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  for (let i = 0; i < 520; i += 1) {
    const x = SHEET.left + 8 + rand() * (SHEET.right - SHEET.left - 16);
    const y = SHEET.top + 8 + rand() * (SHEET.bottom - SHEET.top - 16);
    ctx.fillRect(x, y, 2, 2);
  }
  void state;
}

export function drawIceCurrents(ctx, state) {
  for (const lane of state.lanes) {
    const colours = {
      fast: 'rgba(46,160,220,0.30)',
      heavy: 'rgba(240,240,248,0.72)',
      curl: 'rgba(130,90,220,0.24)',
    };
    ctx.fillStyle = colours[lane.kind];
    roundRect(ctx, lane.x, lane.y, lane.w, lane.h, 26);
    ctx.fill();
    ctx.strokeStyle =
      lane.kind === 'fast'
        ? 'rgba(20,110,180,0.55)'
        : lane.kind === 'heavy'
          ? 'rgba(150,170,190,0.8)'
          : 'rgba(110,70,200,0.5)';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
    drawCurrentArrows(ctx, lane, state.time);
    // Lane label plate — the judge and the player both read the ice.
    ctx.font = 'bold 15px system-ui, sans-serif';
    const label = `${lane.label}`;
    const w = ctx.measureText(label).width + 18;
    const lx = clamp(lane.x + lane.w / 2 - w / 2, SHEET.left + 4, SHEET.right - w - 4);
    // A lane reaching under the house wears its label at the bottom,
    // where the rings cannot cover it.
    const underHouse = lane.y < SHEET.houseY + 60 && lane.y + lane.h > SHEET.houseY + 90;
    const ly = underHouse ? lane.y + lane.h - 34 : lane.y + 8;
    ctx.fillStyle =
      lane.kind === 'fast' ? '#0d5f96' : lane.kind === 'heavy' ? '#5b7183' : '#5b3fa8';
    roundRect(ctx, lx, ly, w, 24, 7);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, lx + w / 2, ly + 13);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(16,44,60,0.85)';
    ctx.fillText(
      laneDescription(lane),
      lane.x + lane.w / 2,
      underHouse ? ly - 14 : ly + 40,
    );
  }
}

function drawCurrentArrows(ctx, lane, time) {
  ctx.strokeStyle =
    lane.kind === 'heavy' ? 'rgba(90,115,135,0.55)' : 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  const drift = lane.curlBias > 0 ? 14 : lane.curlBias < 0 ? -14 : 0;
  const rows = Math.max(2, Math.floor(lane.h / 62));
  for (let r = 0; r < rows; r += 1) {
    const y = lane.y + 58 + r * 58 + ((time * 14) % 10);
    if (y > lane.y + lane.h - 18) continue;
    for (let c = 0; c < 3; c += 1) {
      const x = lane.x + 34 + c * ((lane.w - 68) / 2);
      ctx.beginPath();
      ctx.moveTo(x, y + 14);
      ctx.quadraticCurveTo(x + drift * 0.4, y, x + drift, y - 16);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + drift - 6, y - 8);
      ctx.lineTo(x + drift, y - 18);
      ctx.lineTo(x + drift + 7, y - 7);
      ctx.stroke();
    }
  }
}

function drawSheetLines(ctx) {
  ctx.lineWidth = 3;
  // Centre line
  ctx.strokeStyle = 'rgba(30,90,130,0.35)';
  ctx.beginPath();
  ctx.moveTo(SHEET.centreX, SHEET.top + 6);
  ctx.lineTo(SHEET.centreX, SHEET.bottom - 6);
  ctx.stroke();
  // Tee and back lines
  ctx.strokeStyle = 'rgba(200,60,40,0.65)';
  line(ctx, SHEET.left + 8, SHEET.teeY, SHEET.right - 8, SHEET.teeY);
  line(ctx, SHEET.left + 8, SHEET.backLineY, SHEET.right - 8, SHEET.backLineY);
  // Hog line — thick and unmissable
  ctx.strokeStyle = '#d23c2a';
  ctx.lineWidth = 9;
  line(ctx, SHEET.left + 6, SHEET.hogLineY, SHEET.right - 6, SHEET.hogLineY);
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillStyle = '#b02a1a';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('HOG LINE', SHEET.left + 12, SHEET.hogLineY - 16);
  ctx.fillStyle = 'rgba(140,40,30,0.9)';
  ctx.fillText('BACK LINE', SHEET.left + 12, SHEET.backLineY + 16);
  ctx.textAlign = 'right';
  ctx.fillText('TEE LINE', SHEET.right - 12, SHEET.teeY - 14);
}

function drawHouse(ctx) {
  const rings = [
    { r: 118, fill: '#2e6fb7' },
    { r: 86, fill: '#f4f8fa' },
    { r: 54, fill: '#d23c2a' },
    { r: 22, fill: '#f4f8fa' },
  ];
  for (const ring of rings) {
    ctx.beginPath();
    ctx.arc(SHEET.houseX, SHEET.houseY, ring.r, 0, Math.PI * 2);
    ctx.fillStyle = ring.fill;
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,50,80,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // The button
  ctx.beginPath();
  ctx.arc(SHEET.houseX, SHEET.houseY, 7, 0, Math.PI * 2);
  ctx.fillStyle = '#173a5e';
  ctx.fill();
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText('12-FOOT', SHEET.houseX, SHEET.houseY - 104);
  ctx.fillStyle = '#173a5e';
  ctx.fillText('BUTTON', SHEET.houseX, SHEET.houseY + 42);
}

function drawHack(ctx, state) {
  ctx.fillStyle = '#33424e';
  roundRect(ctx, SHEET.centreX - 34, SHEET.hackY, 68, 16, 5);
  ctx.fill();
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(20,50,70,0.8)';
  ctx.textAlign = 'center';
  ctx.fillText('HACK', SHEET.centreX, SHEET.hackY + 34);
  if (state.phase === 'aim' && state.turnTeam === 0) {
    drawStone(ctx, { x: SHEET.centreX, y: SHEET.releaseY, team: 0, angle: 0 }, false, 1);
  }
}

export function drawBrushTrail(ctx, state) {
  for (const point of state.brushTrail) {
    const alpha = clamp(point.life, 0, 1) * 0.2;
    ctx.fillStyle =
      point.team === 0 ? `rgba(255,170,60,${alpha})` : `rgba(70,190,235,${alpha})`;
    ctx.beginPath();
    ctx.ellipse(point.x, point.y, 21, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawStones(ctx, state) {
  const live = liveScore(state.stones);
  const sorted = [...state.stones].sort((a, b) => a.y - b.y);
  for (const stone of sorted) {
    if (stone.removed) continue;
    const counting = live.countingIds.has(stone.id);
    drawStone(ctx, stone, counting, 1);
  }
  if (state.impactFlash) {
    const flash = state.impactFlash;
    ctx.strokeStyle = `rgba(255,220,90,${clamp(flash.life, 0, 1)})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(flash.x, flash.y, 24 + (1 - flash.life) * 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillStyle = `rgba(255,240,180,${clamp(flash.life, 0, 1)})`;
    ctx.textAlign = 'center';
    ctx.fillText('CLACK!', flash.x, flash.y - 44);
  }
}

export function drawStone(ctx, stone, counting, alpha) {
  const team = TEAMS[stone.team];
  const r = SHEET.stoneRadius;
  ctx.save();
  ctx.globalAlpha = alpha;
  // Shadow
  ctx.fillStyle = 'rgba(20,50,70,0.30)';
  ctx.beginPath();
  ctx.ellipse(stone.x + 3, stone.y + 5, r, r * 0.82, 0, 0, Math.PI * 2);
  ctx.fill();
  if (counting) {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 4;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, r + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Granite body
  const body = ctx.createRadialGradient(
    stone.x - 6,
    stone.y - 7,
    3,
    stone.x,
    stone.y,
    r,
  );
  body.addColorStop(0, '#aeb9c2');
  body.addColorStop(0.65, '#77828d');
  body.addColorStop(1, '#4c565f');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#39424b';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Team band
  ctx.fillStyle = team.colour;
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, r - 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5d6872';
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, r - 9, 0, Math.PI * 2);
  ctx.fill();
  // Handle, rotated by the stone's turn
  ctx.translate(stone.x, stone.y);
  ctx.rotate(stone.angle || 0);
  ctx.fillStyle = team.dark;
  roundRect(ctx, -11, -4, 22, 8, 4);
  ctx.fill();
  ctx.fillStyle = team.handle;
  roundRect(ctx, -9, -3, 18, 3.4, 2);
  ctx.fill();
  ctx.restore();
}

// Two sweepers with brooms, working either side of the moving stone.
export function drawSweepers(ctx, state) {
  const stone = state.activeStone;
  if (!stone || state.phase !== 'sliding') return;
  const team = TEAMS[stone.team];
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed < 12) return;
  const dirX = stone.vx / speed;
  const dirY = stone.vy / speed;
  const sideX = -dirY;
  const sideY = dirX;
  const working = state.sweepPower > 0.12;
  for (const side of [-1, 1]) {
    const bx = stone.x + sideX * side * 44 - dirX * 8;
    const by = stone.y + sideY * side * 44 - dirY * 8;
    const wiggle = working ? Math.sin(state.time * 26 + side) * 9 : 0;
    const brushX = stone.x + sideX * side * 24 + dirX * (16 + wiggle);
    const brushY = stone.y + sideY * side * 24 + dirY * (16 + wiggle);
    // Broom
    ctx.strokeStyle = '#7a5326';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    line(ctx, bx, by, brushX, brushY);
    ctx.fillStyle = working ? '#ffd23f' : '#c9973f';
    ctx.save();
    ctx.translate(brushX, brushY);
    ctx.rotate(Math.atan2(dirY, dirX));
    roundRect(ctx, -5, -13, 10, 26, 3);
    ctx.fill();
    ctx.restore();
    // Sweeper: jacket disc, head, team stripe
    ctx.fillStyle = team.colour;
    ctx.beginPath();
    ctx.arc(bx, by, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.dark;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f2c79b';
    ctx.beginPath();
    ctx.arc(bx, by, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = team.dark;
    ctx.beginPath();
    ctx.arc(bx, by - 2, 6.5, Math.PI, Math.PI * 2);
    ctx.fill();
  }
  if (working) {
    ctx.font = 'bold 17px system-ui, sans-serif';
    const label = 'SWEEPING — drag −22%, line holds';
    const w = ctx.measureText(label).width + 22;
    const lx = clamp(stone.x - w / 2, SHEET.left + 6, SHEET.right - w - 6);
    ctx.fillStyle = 'rgba(90,55,0,0.88)';
    roundRect(ctx, lx, stone.y + 38, w, 28, 8);
    ctx.fill();
    ctx.fillStyle = '#ffe9b8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, lx + w / 2, stone.y + 53);
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}
