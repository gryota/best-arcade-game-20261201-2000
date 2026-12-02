// Glowfish Reef — all drawing on one canvas. The HUD is always drawn first:
// score big at the top centre, lives (hearts) at the top left, the depth
// (wave) number at the top right — so every screen, including game over,
// shows the whole arcade state at a glance.
import { FIELD, PALETTE } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_PAUSE = 'pause';

const TAU = Math.PI * 2;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function heart(ctx, x, y, size, filled, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 16, size / 16);
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.bezierCurveTo(-9, -3, -5, -11, 0, -5);
  ctx.bezierCurveTo(5, -11, 9, -3, 0, 5);
  ctx.closePath();
  if (filled) {
    ctx.fillStyle = color;
    ctx.fill();
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;
    ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(255, 93, 93, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

function drawBackground(ctx, state, time) {
  const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  g.addColorStop(0, PALETTE.waterTop);
  g.addColorStop(0.55, '#062033');
  g.addColorStop(1, PALETTE.waterBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  // God rays swaying slowly.
  ctx.save();
  ctx.fillStyle = PALETTE.ray;
  for (let i = 0; i < 5; i += 1) {
    const x = 180 + i * 240 + Math.sin(time * 0.12 + i * 1.7) * 46;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 90, 0);
    ctx.lineTo(x + 190, FIELD.height);
    ctx.lineTo(x + 40, FIELD.height);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Ambient motes.
  for (const m of state.ambient) {
    ctx.globalAlpha = 0.25 + 0.2 * Math.sin(m.phase * 2);
    ctx.fillStyle = '#bfe9ff';
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.size, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Sandy floor with coral silhouettes.
  ctx.fillStyle = PALETTE.sand;
  ctx.beginPath();
  ctx.moveTo(0, FIELD.height);
  ctx.lineTo(0, FIELD.height - 26);
  for (let x = 0; x <= FIELD.width; x += 80) {
    ctx.quadraticCurveTo(x + 40, FIELD.height - 44 - ((x / 80) % 2) * 10, x + 80, FIELD.height - 26);
  }
  ctx.lineTo(FIELD.width, FIELD.height);
  ctx.closePath();
  ctx.fill();

  const corals = [
    { x: 90, h: 52, c: PALETTE.coralA },
    { x: 150, h: 34, c: PALETTE.coralB },
    { x: 1130, h: 58, c: PALETTE.coralC },
    { x: 1200, h: 38, c: PALETTE.coralA },
    { x: 640, h: 30, c: PALETTE.coralB },
  ];
  for (const c of corals) {
    ctx.fillStyle = c.c;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(c.x - 14, FIELD.height - 24);
    ctx.quadraticCurveTo(c.x - 10, FIELD.height - 24 - c.h, c.x, FIELD.height - 24 - c.h - 8);
    ctx.quadraticCurveTo(c.x + 10, FIELD.height - 24 - c.h, c.x + 14, FIELD.height - 24);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, state) {
  // Top bar.
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 0, 0, FIELD.width, 74, 0);
  ctx.fill();
  ctx.fillStyle = 'rgba(142, 241, 255, 0.25)';
  ctx.fillRect(0, 74, FIELD.width, 2);

  // Lives, top left, as hearts.
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '700 13px ' + '"Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('LIVES', 24, 24);
  for (let i = 0; i < 3; i += 1) {
    heart(ctx, 40 + i * 34, 50, 15, i < state.lives, '#ff5d7a');
  }
  if (state.player.shield) {
    ctx.fillStyle = '#aee9ff';
    ctx.font = '700 13px "Trebuchet MS", sans-serif';
    ctx.fillText('🛡 SHIELD', 140, 56);
  }

  // Score, big, top centre.
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = '800 32px "Trebuchet MS", sans-serif';
  ctx.fillText(String(state.score).padStart(6, '0'), FIELD.width / 2, 46);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '700 11px "Trebuchet MS", sans-serif';
  ctx.fillText('SCORE', FIELD.width / 2, 15);
  if (state.best > 0) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '700 13px "Trebuchet MS", sans-serif';
    ctx.fillText(`BEST ${String(state.best).padStart(6, '0')}`, FIELD.width / 2, 66);
  }

  // Combo meter under the score.
  if (state.multiplier > 1 || state.combo > 0) {
    const w = 150;
    const frac = Math.max(0, state.comboTimer / 3);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    roundRect(ctx, FIELD.width / 2 - w / 2, 78, w, 8, 4);
    ctx.fill();
    ctx.fillStyle = state.frenzy > 0 ? '#ffb84d' : '#7df9c8';
    roundRect(ctx, FIELD.width / 2 - w / 2, 78, w * frac, 8, 4);
    ctx.fill();
    ctx.fillStyle = state.frenzy > 0 ? '#ffb84d' : '#7df9c8';
    ctx.font = '800 15px "Trebuchet MS", sans-serif';
    ctx.fillText(`COMBO x${state.multiplier}${state.frenzy > 0 ? '  FRENZY!' : ''}`, FIELD.width / 2, 106);
  }

  // Depth (wave) number, top right, with progress to the next depth.
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '700 12px "Trebuchet MS", sans-serif';
  ctx.fillText('DEPTH', FIELD.width - 24, 20);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '800 30px "Trebuchet MS", sans-serif';
  ctx.fillText(`${state.depth}`, FIELD.width - 24, 48);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  roundRect(ctx, FIELD.width - 164, 58, 140, 7, 3);
  ctx.fill();
  ctx.fillStyle = '#8ef1ff';
  roundRect(ctx, FIELD.width - 164, 58, 140 * Math.min(1, state.depthTime / 22), 7, 3);
  ctx.fill();

  // Dash cooldown, bottom left.
  const p = state.player;
  const dashFrac = 1 - Math.max(0, p.dashCooldown) / 1.6;
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '700 12px "Trebuchet MS", sans-serif';
  ctx.fillText('DASH  [SPACE]', 24, FIELD.height - 36);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  roundRect(ctx, 24, FIELD.height - 28, 120, 8, 4);
  ctx.fill();
  ctx.fillStyle = dashFrac >= 1 ? '#ffd94d' : '#8fb8d8';
  roundRect(ctx, 24, FIELD.height - 28, 120 * dashFrac, 8, 4);
  ctx.fill();

  // Slow-mo indicator, bottom right.
  if (state.slowmo > 0) {
    ctx.textAlign = 'right';
    ctx.fillStyle = '#c8a2ff';
    ctx.font = '800 15px "Trebuchet MS", sans-serif';
    ctx.fillText(`SLOW-MO ${state.slowmo.toFixed(0)}s`, FIELD.width - 24, FIELD.height - 36);
  }
}

function drawPlayer(ctx, state, time) {
  const p = state.player;
  if (p.invuln > 0 && Math.floor(time * 14) % 2 === 0 && !state.over) return; // blink while invulnerable
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 74);
  glow.addColorStop(0, 'rgba(255, 239, 158, 0.55)');
  glow.addColorStop(1, 'rgba(255, 239, 158, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 74, 0, TAU);
  ctx.fill();

  if (p.shield) {
    ctx.strokeStyle = 'rgba(174, 233, 255, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, TAU);
    ctx.stroke();
  }

  // Tail.
  const wag = Math.sin(time * 10) * 6;
  ctx.fillStyle = '#f5b81e';
  ctx.beginPath();
  ctx.moveTo(-16, 0);
  ctx.lineTo(-34, -12 + wag);
  ctx.lineTo(-34, 12 + wag);
  ctx.closePath();
  ctx.fill();

  // Body.
  const body = ctx.createLinearGradient(-20, -16, 22, 16);
  body.addColorStop(0, '#ffe98a');
  body.addColorStop(1, '#f5a623');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, 0, 24, 15, 0, 0, TAU);
  ctx.fill();

  // Belly stripes.
  ctx.strokeStyle = 'rgba(180, 110, 0, 0.5)';
  ctx.lineWidth = 2;
  for (const off of [-6, 2, 10]) {
    ctx.beginPath();
    ctx.arc(off, 0, 12, -1.1, 1.1);
    ctx.stroke();
  }

  // Eye.
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(12, -5, 5.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#10202f';
  ctx.beginPath();
  ctx.arc(14, -5, 2.8, 0, TAU);
  ctx.fill();

  // Lure: stalk + glowing bulb ahead.
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(14, -12);
  ctx.quadraticCurveTo(24, -26, 30, -24);
  ctx.stroke();
  ctx.fillStyle = '#fff6c8';
  ctx.shadowColor = '#ffe98a';
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.arc(31, -24, 5 + Math.sin(time * 6) * 1.2, 0, TAU);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.restore();

  if (p.flash > 0) {
    ctx.save();
    ctx.globalAlpha = p.flash * 1.4;
    ctx.fillStyle = '#ff5d5d';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 40, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

function drawPrey(ctx, state, time) {
  for (const q of state.prey) {
    const bobX = Math.sin(q.phase) * 6;
    if (q.kind === 'pearl') {
      ctx.save();
      ctx.translate(q.x + bobX, q.y + Math.sin(q.phase * 1.4) * 4);
      ctx.rotate(q.vx > 0 ? 0 : Math.PI);
      ctx.fillStyle = 'rgba(232, 246, 255, 0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#e8f6ff';
      ctx.beginPath();
      ctx.ellipse(0, 0, 13, 8, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-11, 0);
      ctx.lineTo(-19, -6);
      ctx.lineTo(-19, 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#10202f';
      ctx.beginPath();
      ctx.arc(6, -3, 2.2, 0, TAU);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.save();
      ctx.globalAlpha = 0.75 + 0.25 * Math.sin(q.phase * 3);
      ctx.fillStyle = q.hue;
      ctx.shadowColor = q.hue;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(q.x + bobX, q.y + Math.sin(q.phase) * 3, q.r, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }
}

function drawEels(ctx, state) {
  for (const e of state.eels) {
    ctx.save();
    // Wavy segmented body trailing behind the head.
    for (let i = 5; i >= 0; i -= 1) {
      const back = i / 5;
      const bx = e.x - Math.cos(e.angle) * back * e.len + Math.sin(e.wiggle - back * 4) * 7 * back;
      const by = e.y - Math.sin(e.angle) * back * e.len + Math.cos(e.wiggle - back * 4) * 7 * back;
      ctx.fillStyle = i % 2 ? '#c22747' : '#ff4d6d';
      ctx.beginPath();
      ctx.arc(bx, by, e.r * (1 - back * 0.45), 0, TAU);
      ctx.fill();
    }
    ctx.translate(e.x, e.y);
    ctx.rotate(e.angle);
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.ellipse(0, 0, e.r + 6, e.r - 3, 0, 0, TAU);
    ctx.fill();
    // Jaw + eye.
    ctx.fillStyle = '#7d0f26';
    ctx.beginPath();
    ctx.moveTo(e.r - 2, -6);
    ctx.lineTo(e.r + 12, -2);
    ctx.lineTo(e.r - 2, 3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(8, -8, 4.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ff1f4d';
    ctx.beginPath();
    ctx.arc(9.5, -8, 2.4, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

function drawUrchins(ctx, state, time) {
  for (const u of state.urchins) {
    ctx.save();
    ctx.translate(u.x, u.y);
    ctx.strokeStyle = '#b388ff';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * TAU + u.phase * 0.3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * u.r * 0.55, Math.sin(a) * u.r * 0.55);
      ctx.lineTo(Math.cos(a) * (u.r + 9), Math.sin(a) * (u.r + 9));
      ctx.stroke();
    }
    ctx.fillStyle = '#5b3a9e';
    ctx.beginPath();
    ctx.arc(0, 0, u.r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#8a5fd0';
    ctx.beginPath();
    ctx.arc(-4, -5, 6, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

function drawBubbles(ctx, state) {
  for (const b of state.bubbles) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.fillStyle = 'rgba(174, 233, 255, 0.16)';
    ctx.strokeStyle = 'rgba(174, 233, 255, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(-5, -6, 4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = b.kind === 'frenzy' ? '#ffb84d' : b.kind === 'shield' ? '#aee9ff' : '#c8a2ff';
    ctx.font = '800 15px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.kind === 'shield' ? 'S' : b.kind === 'frenzy' ? 'x2' : '◷', 0, 1);
    ctx.restore();
  }
}

function drawParticles(ctx, state) {
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, f.life / f.max);
    ctx.fillStyle = f.color;
    ctx.font = '800 18px "Trebuchet MS", sans-serif';
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(3, 14, 26, 0.82)';
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(142, 241, 255, 0.5)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 18);
  ctx.stroke();
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(3, 12, 24, 0.45)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  panel(ctx, FIELD.width / 2 - 360, 150, 720, 380);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7df9c8';
  ctx.font = '700 20px "Trebuchet MS", sans-serif';
  ctx.fillText('A  N E O N  U N D E R W A T E R  A R C A D E', FIELD.width / 2, 196);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '800 64px "Trebuchet MS", sans-serif';
  ctx.shadowColor = '#ffd94d';
  ctx.shadowBlur = 24;
  ctx.fillText('GLOWFISH REEF', FIELD.width / 2, 268);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '400 19px "Trebuchet MS", sans-serif';
  ctx.fillText('You are Lumi, the last lantern fish. Eat the glowing plankton,', FIELD.width / 2, 312);
  ctx.fillText('dodge the hunter eels and the spiky urchins, and dive deeper.', FIELD.width / 2, 340);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '700 17px "Trebuchet MS", sans-serif';
  ctx.fillText('Move:  WASD / Arrows / Mouse      Dash:  SPACE      Pause:  P      Sound:  M', FIELD.width / 2, 392);
  ctx.fillStyle = '#ffd94d';
  ctx.font = '800 22px "Trebuchet MS", sans-serif';
  const blink = 0.65 + 0.35 * Math.sin(performance.now() / 300);
  ctx.globalAlpha = blink;
  ctx.fillText('Press ENTER or CLICK to dive in', FIELD.width / 2, 452);
  ctx.globalAlpha = 1;
  if (state.best > 0) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '700 16px "Trebuchet MS", sans-serif';
    ctx.fillText(`BEST  ${String(state.best).padStart(6, '0')}`, FIELD.width / 2, 496);
  }
}

function drawGameOver(ctx, state) {
  ctx.fillStyle = 'rgba(10, 2, 8, 0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  panel(ctx, FIELD.width / 2 - 330, 168, 660, 360);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5d7a';
  ctx.font = '800 58px "Trebuchet MS", sans-serif';
  ctx.shadowColor = '#ff2d55';
  ctx.shadowBlur = 22;
  ctx.fillText('GAME OVER', FIELD.width / 2, 248);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '700 16px "Trebuchet MS", sans-serif';
  ctx.fillText('THE REEF GOES DARK', FIELD.width / 2, 282);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '700 20px "Trebuchet MS", sans-serif';
  ctx.fillText('FINAL SCORE', FIELD.width / 2, 330);
  ctx.fillStyle = '#ffd94d';
  ctx.font = '800 52px "Trebuchet MS", sans-serif';
  ctx.fillText(String(state.score).padStart(6, '0'), FIELD.width / 2, 388);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '700 17px "Trebuchet MS", sans-serif';
  ctx.fillText(`DEPTH REACHED  ${state.depth}      BEST  ${String(Math.max(state.best, state.score)).padStart(6, '0')}`, FIELD.width / 2, 430);
  ctx.fillStyle = '#7df9c8';
  ctx.font = '800 20px "Trebuchet MS", sans-serif';
  const blink = 0.65 + 0.35 * Math.sin(performance.now() / 300);
  ctx.globalAlpha = blink;
  ctx.fillText('Press R or CLICK to play again', FIELD.width / 2, 486);
  ctx.globalAlpha = 1;
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(3, 12, 24, 0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = '800 54px "Trebuchet MS", sans-serif';
  ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 10);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '700 18px "Trebuchet MS", sans-serif';
  ctx.fillText('Press P to keep swimming', FIELD.width / 2, FIELD.height / 2 + 32);
}

/** Draw the whole frame for `screen` over `state`. */
export function render(ctx, state, screen, time) {
  ctx.save();
  if (state.shake > 0) {
    const m = state.shake * 14;
    ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
  }
  drawBackground(ctx, state, time);
  drawPrey(ctx, state, time);
  drawUrchins(ctx, state, time);
  drawBubbles(ctx, state);
  drawEels(ctx, state);
  drawPlayer(ctx, state, time);
  drawParticles(ctx, state);
  ctx.restore();

  // One-life warning vignette.
  if (state.lives === 1 && !state.over && state.started) {
    const pulse = 0.10 + 0.07 * Math.sin(time * 4);
    const vg = ctx.createRadialGradient(
      FIELD.width / 2, FIELD.height / 2, FIELD.height * 0.42,
      FIELD.width / 2, FIELD.height / 2, FIELD.height * 0.85,
    );
    vg.addColorStop(0, 'rgba(255, 40, 60, 0)');
    vg.addColorStop(1, `rgba(255, 40, 60, ${pulse})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  if (screen === SCREEN_TITLE) drawTitle(ctx, state);
  else if (screen === SCREEN_OVER) drawGameOver(ctx, state);
  else if (screen === SCREEN_PAUSE) drawPause(ctx);
  // HUD last, so the score, lives and depth stay bright and readable even
  // under the game-over dimming.
  drawHud(ctx, state);
}
