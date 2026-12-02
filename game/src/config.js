// Glowfish Reef — every tuning number and colour in one place. The playfield
// is a fixed 1280x720 logical area; the renderer scales it to the window, so
// no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 22,
  accel: 2600,
  maxSpeed: 340,
  drag: 0.86,
  dashSpeed: 780,
  dashTime: 0.16,
  dashCooldown: 1.6,
  invulnerable: 2.0,
};

export const LIVES = 3;

/** One depth (wave) lasts this long before the reef drops deeper. */
export const DEPTH = { seconds: 22, max: 9, quotaPerDepth: 14 };

export const PREY = {
  planktonPoints: 5,
  pearlPoints: 25,
  maxPlankton: 26,
  maxPearl: 4,
  planktonInterval: 0.45,
  pearlInterval: 4.5,
};

export const EEL = {
  baseCount: 1,
  perDepth: 1,
  maxCount: 6,
  speed: 95,
  speedPerDepth: 16,
  radius: 20,
  spawnInterval: 6.0,
};

export const URCHIN = {
  baseCount: 3,
  perDepth: 1,
  maxCount: 10,
  radius: 18,
  drift: 24,
};

export const BUBBLE = {
  interval: 9.0,
  kinds: ['shield', 'frenzy', 'slowmo'],
  frenzySeconds: 8,
  slowmoSeconds: 6,
};

export const COMBO = { window: 3.0, maxMult: 8 };

export const PALETTE = {
  deep: '#04101f',
  waterTop: '#0a2a4a',
  waterBottom: '#03101f',
  ray: 'rgba(90, 200, 255, 0.07)',
  sand: '#0d2b3d',
  coralA: '#ff5d8f',
  coralB: '#ff9f43',
  coralC: '#7b61ff',
  player: '#ffd94d',
  playerGlow: '#ffef9e',
  plankton: '#7df9c8',
  pearl: '#e8f6ff',
  eel: '#ff4d6d',
  urchin: '#b388ff',
  bubble: '#aee9ff',
  panel: 'rgba(4, 18, 34, 0.72)',
  text: '#eef7ff',
  muted: '#8fb8d8',
  danger: '#ff5d5d',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'glowfish-reef.best';
