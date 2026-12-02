// The screenshot scenes behind ?shot=cover|play|action|neardeath. Each one
// plays the real rules forward from a fresh world for a fixed number of
// steps, steered by a simple autopilot (swim at the nearest plankton, keep
// clear of eels and urchins, dash when an eel closes in), so the frame is
// what a short game really looks like and the same seed always gives the
// same frame.
import { EEL, FIELD, PLAYER, STEP, URCHIN } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = 1 / 30;
const START_SECONDS = 4;

/** Seconds until swimming in `dir` runs the fish into an eel or urchin. */
function timeToHit(state, dir, horizon) {
  const p = state.player;
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    const x = p.x + dir.x * PLAYER.maxSpeed * t;
    const y = p.y + dir.y * PLAYER.maxSpeed * t;
    for (const e of state.eels) {
      const ex = e.x + e.vx * t;
      const ey = e.y + e.vy * t;
      if (Math.hypot(ex - x, ey - y) < e.r + PLAYER.radius + 14) return t;
    }
    for (const u of state.urchins) {
      if (Math.hypot(u.x - x, u.y - y) < u.r + PLAYER.radius + 10) return t;
    }
  }
  return Infinity;
}

/** Steer at the nearest prey, unless a hazard is near — then swim away. */
export function autopilot(state, horizon) {
  const p = state.player;
  let fx = 0;
  let fy = 0;
  // Flee every hazard inside 260px, harder the closer it is.
  const fleeFrom = (hx, hy, radius) => {
    const dx = p.x - hx;
    const dy = p.y - hy;
    const d = Math.hypot(dx, dy) || 1;
    if (d < radius) {
      const w = ((radius - d) / radius) * 3.2;
      fx += (dx / d) * w;
      fy += (dy / d) * w;
    }
  };
  let dangerD = Infinity;
  for (const e of state.eels) {
    fleeFrom(e.x, e.y, 260);
    dangerD = Math.min(dangerD, Math.hypot(e.x - p.x, e.y - p.y));
  }
  for (const u of state.urchins) {
    fleeFrom(u.x, u.y, 200);
    dangerD = Math.min(dangerD, Math.hypot(u.x - p.x, u.y - p.y));
  }
  // Seek the nearest prey, but only when nothing is close.
  let prey = null;
  let bestD = Infinity;
  for (const q of state.prey) {
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    if (d < bestD) { bestD = d; prey = q; }
  }
  if (prey && dangerD > 150) {
    fx += (prey.x - p.x) / bestD;
    fy += (prey.y - p.y) / bestD;
  }
  // Stay off the walls: a gentle push back inside.
  if (p.x < 120) fx += (120 - p.x) / 120;
  if (p.x > FIELD.width - 120) fx -= (p.x - (FIELD.width - 120)) / 120;
  if (p.y < 190) fy += (190 - p.y) / 190;
  if (p.y > FIELD.height - 120) fy -= (p.y - (FIELD.height - 120)) / 120;
  const len = Math.hypot(fx, fy);
  let dir = len > 0.01 ? { x: fx / len, y: fy / len } : { x: 0, y: 0 };
  // Of the candidate headings, keep the one that stays safe longest.
  const candidates = [dir, { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];
  let best = dir;
  let bestTime = timeToHit(state, dir, horizon);
  for (const c of candidates) {
    const t = timeToHit(state, c, horizon);
    if (t > bestTime) { bestTime = t; best = c; }
  }
  const dash = dangerD < 110;
  return { steer: best, dash };
}

function runFor(world, seconds, pilot, horizon) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const move = pilot(world.state, horizon);
    if (world.step(STEP, move.steer, move.dash) & EVENT_OVER) break;
  }
}

function seedWorld(world, seconds, horizon) {
  world.start();
  runFor(world, seconds, autopilot, horizon);
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best score to show. cover = game over (the first screenshot by name):
 * the HUD stays visible over it — score at the top, empty hearts, the depth
 * reached, and GAME OVER with the final score in the middle.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'cover') {
    world.start();
    // The hurried pilot: it looks only a moment ahead, so it eats well for
    // a while, then the reef catches it once the depths speed up — a real
    // game over with a real final score, around depth 2-3.
    const steps = Math.floor(240 / STEP);
    for (let i = 0; i < steps; i += 1) {
      const move = autopilot(world.state, 0.25);
      if (world.step(STEP, move.steer, move.dash) & EVENT_OVER) break;
    }
    if (!world.state.over) {
      // Force the ending the honest way: keep swimming into the eels.
      for (let i = 0; i < Math.floor(120 / STEP) && !world.state.over; i += 1) {
        const e = world.state.eels[0];
        const p = world.state.player;
        const dx = (e ? e.x : FIELD.width / 2) - p.x;
        const dy = (e ? e.y : FIELD.height / 2) - p.y;
        const len = Math.hypot(dx, dy) || 1;
        if (world.step(STEP, { x: dx / len, y: dy / len }, false) & EVENT_OVER) break;
      }
    }
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  if (name === 'play') {
    seedWorld(world, 26, 0.7);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'action') {
    seedWorld(world, 58, 0.7);
    // Stage the frenzy moment: full combo, a fresh power bubble beside the fish.
    const s = world.state;
    s.frenzy = 7.5;
    s.combo = 21;
    s.multiplier = 8;
    s.comboTimer = 2.8;
    s.player.shield = true;
    s.bubbles.push({ kind: 'frenzy', x: s.player.x + 120, y: s.player.y - 60, r: 17, vy: 30, phase: 0 });
    return { screen: SCREEN_PLAY, best: s.score };
  }
  if (name === 'neardeath') {
    seedWorld(world, 34, 0.7);
    const s = world.state;
    s.lives = 1;
    s.player.invuln = 0.6;
    s.player.flash = 0.3;
    // Frame the near miss in the open water: the fish centre-right, a
    // hunter eel closing in on its tail.
    s.player.x = 700;
    s.player.y = 420;
    s.player.vx = -120;
    s.player.vy = -40;
    s.player.angle = Math.PI;
    if (s.eels.length > 0) {
      const e = s.eels[0];
      e.x = s.player.x + 110;
      e.y = s.player.y + 55;
      e.vx = -60;
      e.vy = -20;
      e.angle = Math.PI;
    }
    s.combo = 9;
    s.multiplier = 4;
    s.comboTimer = 2.2;
    return { screen: SCREEN_PLAY, best: s.score };
  }
  // Any other name: the title screen after a few seconds of ambient drift.
  for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { x: 0, y: 0 }, false);
  return { screen: SCREEN_TITLE, best: 0 };
}
