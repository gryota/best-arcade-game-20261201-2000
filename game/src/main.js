// Glowfish Reef — entry point. Runs the fixed-step loop, owns the screens
// (title / play / pause / game over), and stages the ?shot= scenes the
// screenshots are taken from. A staged shot renders its frozen frame, so a
// screenshot is always the same picture for the same seed.
import { BEST_KEY, FIELD, STEP } from './config.js';
import { createWorld, EVENT_OVER } from './world.js';
import { render, SCREEN_OVER, SCREEN_PAUSE, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createInput, dashWanted, keySteer, wasPressed } from './input.js';
import { stageShot } from './shots.js';
import { isMuted, toggleMute, unlockAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 7);

function fitCanvas() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  canvas.style.width = `${Math.floor(FIELD.width * scale)}px`;
  canvas.style.height = `${Math.floor(FIELD.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const world = createWorld(seed);
const input = createInput(canvas);

let best = 0;
try {
  best = Number(window.localStorage.getItem(BEST_KEY) || 0) || 0;
} catch {
  best = 0;
}
world.state.best = best;

let screen = SCREEN_TITLE;
let paused = false;
let lastMouseMove = 0;
let frozen = false;

canvas.addEventListener('pointermove', () => {
  lastMouseMove = performance.now();
});

function saveBest() {
  const score = Math.max(world.state.score, best);
  if (score !== best) {
    best = score;
    try {
      window.localStorage.setItem(BEST_KEY, String(best));
    } catch {
      // Private mode: the best score just lives for this visit.
    }
  }
  world.state.best = best;
}

function setStatus() {
  const s = world.state;
  statusEl.textContent =
    screen === SCREEN_OVER
      ? `Game over. Final score ${s.score}. Depth ${s.depth}. Press R to play again.`
      : screen === SCREEN_TITLE
        ? 'Glowfish Reef. Press Enter to dive in.'
        : `Score ${s.score}, ${s.lives} lives, depth ${s.depth}.`;
}

function startGame() {
  unlockAudio();
  world.start();
  world.state.best = best;
  screen = SCREEN_PLAY;
  paused = false;
  setStatus();
}

if (shotName) {
  // Screenshot mode: stage the scene once and hold the frame still.
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  world.state.best = Math.max(best, staged.best);
  frozen = true;
  setStatus();
  render(ctx, world.state, screen, world.state.time);
} else {
  setStatus();
}

let last = performance.now();
let accumulator = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (frozen) {
    render(ctx, world.state, screen, world.state.time);
    return;
  }

  // Global keys.
  if (wasPressed(input, 'KeyM')) toggleMute();
  if (screen === SCREEN_TITLE && (wasPressed(input, 'Enter') || wasPressed(input, 'Pointer'))) {
    startGame();
  } else if (screen === SCREEN_OVER && (wasPressed(input, 'KeyR') || wasPressed(input, 'Enter') || wasPressed(input, 'Pointer'))) {
    startGame();
  } else if (screen === SCREEN_PLAY && wasPressed(input, 'KeyP')) {
    paused = !paused;
    screen = paused ? SCREEN_PAUSE : SCREEN_PLAY;
    setStatus();
  } else if (screen === SCREEN_PAUSE && wasPressed(input, 'KeyP')) {
    paused = false;
    screen = SCREEN_PLAY;
    setStatus();
  }
  input.pressed.clear();

  if (screen === SCREEN_PLAY && !paused) {
    accumulator += dt;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      let steer = keySteer(input);
      if (steer.x === 0 && steer.y === 0 && input.mouseX !== null && now - lastMouseMove < 2500) {
        // Mouse steering: swim toward the pointer.
        const dx = input.mouseX - world.state.player.x;
        const dy = input.mouseY - world.state.player.y;
        const len = Math.hypot(dx, dy);
        if (len > 12) steer = { x: dx / len, y: dy / len };
      }
      const events = world.step(STEP, steer, dashWanted(input));
      if (events & EVENT_OVER) {
        saveBest();
        screen = SCREEN_OVER;
        setStatus();
        break;
      }
    }
    // Announce the score every few seconds for screen readers.
    if (Math.floor(world.state.time * 2) !== Math.floor((world.state.time - dt) * 2)) setStatus();
  }

  render(ctx, world.state, screen, world.state.time);
  void isMuted;
}

requestAnimationFrame(frame);
