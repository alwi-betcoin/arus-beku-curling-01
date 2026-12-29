// Keyboard and mouse: aim with the pointer, weight and curl on keys,
// deliver on click/space, sweep by holding and wiggling like real brush
// work. Input only records intent; main.js decides what it means.

import { SHEET, VIEW, clamp } from './config.js';

export function createInput(canvas) {
  const input = {
    mouseX: SHEET.houseX,
    mouseY: SHEET.houseY,
    mouseDown: false,
    spaceDown: false,
    keys: new Set(),
    pressed: new Set(), // consumed once per frame by main
    wiggle: 0, // recent mouse travel, feeds sweep power
    lastMouseX: SHEET.houseX,
    lastMouseY: SHEET.houseY,
    interacted: false,
  };

  function toGameCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
      y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
    };
  }

  canvas.addEventListener('pointermove', (event) => {
    const point = toGameCoords(event);
    input.wiggle += Math.hypot(point.x - input.lastMouseX, point.y - input.lastMouseY);
    input.lastMouseX = point.x;
    input.lastMouseY = point.y;
    input.mouseX = clamp(point.x, SHEET.left + 20, SHEET.right - 20);
    input.mouseY = clamp(point.y, SHEET.top + 24, SHEET.hogLineY + 90);
  });

  canvas.addEventListener('pointerdown', (event) => {
    input.interacted = true;
    input.mouseDown = true;
    input.pressed.add('deliver');
    const point = toGameCoords(event);
    input.mouseX = clamp(point.x, SHEET.left + 20, SHEET.right - 20);
    input.mouseY = clamp(point.y, SHEET.top + 24, SHEET.hogLineY + 90);
    canvas.focus();
  });

  window.addEventListener('pointerup', () => {
    input.mouseDown = false;
  });

  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    input.pressed.add(event.deltaY < 0 ? 'weight-up' : 'weight-down');
  }, { passive: false });

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
      event.preventDefault();
    }
    input.interacted = true;
    if (!event.repeat) input.pressed.add(key === ' ' ? 'space' : key);
    input.keys.add(key);
    if (key === ' ') input.spaceDown = true;
  });

  window.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    input.keys.delete(key);
    if (key === ' ') input.spaceDown = false;
  });

  return input;
}

export function consumePressed(input, name) {
  if (!input.pressed.has(name)) return false;
  input.pressed.delete(name);
  return true;
}

export function clearFrameInput(input) {
  input.pressed.clear();
  input.wiggle *= 0.55;
}
