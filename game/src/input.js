// Keyboard + mouse input. Movement keys and the pointer both steer the fish;
// Space (or Shift) dashes, Enter starts, P pauses, M mutes, R restarts.
export function createInput(canvas) {
  const keys = new Set();
  const input = {
    keys,
    mouseX: null,
    mouseY: null,
    mouseDown: false,
    /** Edge-triggered actions, consumed by the main loop each frame. */
    pressed: new Set(),
  };

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) {
      keys.add(event.code);
      input.pressed.add(event.code);
    }
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    keys.clear();
  });

  function trackPointer(event) {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (event.clientX - rect.left) * (canvas.width / rect.width);
    input.mouseY = (event.clientY - rect.top) * (canvas.height / rect.height);
  }
  canvas.addEventListener('pointermove', trackPointer);
  canvas.addEventListener('pointerdown', (event) => {
    trackPointer(event);
    input.mouseDown = true;
    input.pressed.add('Pointer');
  });
  window.addEventListener('pointerup', () => {
    input.mouseDown = false;
  });
  return input;
}

/** -1/0/1 steering from the held movement keys. */
export function keySteer(input) {
  let x = 0;
  let y = 0;
  if (input.keys.has('ArrowLeft') || input.keys.has('KeyA')) x -= 1;
  if (input.keys.has('ArrowRight') || input.keys.has('KeyD')) x += 1;
  if (input.keys.has('ArrowUp') || input.keys.has('KeyW')) y -= 1;
  if (input.keys.has('ArrowDown') || input.keys.has('KeyS')) y += 1;
  return { x, y };
}

export function dashWanted(input) {
  return input.keys.has('Space') || input.keys.has('ShiftLeft') || input.keys.has('ShiftRight');
}

/** True once for a key pressed since the last frame, then cleared by main. */
export function wasPressed(input, code) {
  return input.pressed.has(code);
}
