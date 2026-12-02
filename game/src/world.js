// Glowfish Reef — the world: one fixed-step simulation. The player fish swims
// freely, eats glowing plankton and pearl fish to build a combo, dodges hunter
// eels and drifting urchins, and grabs bubble power-ups. Every depth (wave)
// the reef drops deeper: faster, hungrier, darker.
import { BUBBLE, COMBO, DEPTH, EEL, FIELD, LIVES, PLAYER, PREY, STEP, URCHIN } from './config.js';
import { makeRandom, pick, range } from './random.js';
import { playCatch, playDash, playDepth, playGameOver, playHurt, playPearl, playPower, playStart } from './audio.js';

export const EVENT_OVER = 1;
export const EVENT_DEPTH = 2;

const TAU = Math.PI * 2;

function dist2(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

export function createWorld(seed) {
  const world = {
    random: makeRandom(seed),
    state: null,
    reset() {
      const r = this.random;
      this.state = {
        time: 0,
        score: 0,
        best: 0,
        lives: LIVES,
        depth: 1,
        depthTime: 0,
        eatenThisDepth: 0,
        combo: 0,
        comboTimer: 0,
        multiplier: 1,
        frenzy: 0,
        slowmo: 0,
        shake: 0,
        over: false,
        started: false,
        spawnPlankton: 0,
        spawnPearl: 2,
        spawnEel: 8,
        spawnBubble: 6,
        player: {
          x: FIELD.width / 2,
          y: FIELD.height / 2,
          vx: 0,
          vy: 0,
          angle: 0,
          invuln: 0,
          dashTime: 0,
          dashCooldown: 0,
          shield: false,
          flash: 0,
        },
        prey: [],
        eels: [],
        urchins: [],
        bubbles: [],
        particles: [],
        floaters: [],
        ambient: [],
      };
      const s = this.state;
      for (let i = 0; i < 46; i += 1) {
        s.ambient.push({ x: r() * FIELD.width, y: r() * FIELD.height, size: range(r, 1, 3.5), drift: range(r, 4, 14), phase: r() * TAU });
      }
      for (let i = 0; i < 10; i += 1) this.spawnPlankton(true);
      for (let i = 0; i < URCHIN.baseCount; i += 1) this.spawnUrchin(true);
      this.spawnEel(true);
    },
    spawnPlankton(anywhere) {
      const s = this.state;
      const r = this.random;
      const p = {
        kind: 'plankton',
        x: range(r, 30, FIELD.width - 30),
        y: anywhere ? range(r, 90, FIELD.height - 60) : range(r, -20, -8),
        r: range(r, 5, 9),
        phase: r() * TAU,
        bob: range(r, 0.6, 1.6),
        vy: range(r, 12, 30),
        hue: pick(r, ['#7df9c8', '#8ef1ff', '#c8ff7d', '#ffd97d']),
      };
      s.prey.push(p);
    },
    spawnPearl() {
      const s = this.state;
      const r = this.random;
      s.prey.push({
        kind: 'pearl',
        x: r() < 0.5 ? -30 : FIELD.width + 30,
        y: range(r, 110, FIELD.height - 120),
        r: 13,
        phase: r() * TAU,
        bob: 1.2,
        vy: 0,
        vx: (r() < 0.5 ? 1 : -1) * range(r, 55, 85),
        hue: '#e8f6ff',
      });
    },
    spawnEel(anywhere) {
      const s = this.state;
      const r = this.random;
      const edge = Math.floor(r() * 4);
      let x = 0;
      let y = 0;
      if (edge === 0) { x = range(r, 0, FIELD.width); y = -40; }
      else if (edge === 1) { x = range(r, 0, FIELD.width); y = FIELD.height + 40; }
      else if (edge === 2) { x = -40; y = range(r, 90, FIELD.height - 40); }
      else { x = FIELD.width + 40; y = range(r, 90, FIELD.height - 40); }
      if (anywhere) { x = range(r, 80, FIELD.width - 80); y = range(r, 100, 260); }
      s.eels.push({
        x, y, vx: 0, vy: 0, angle: 0, r: EEL.radius,
        speed: EEL.speed + (s.depth - 1) * EEL.speedPerDepth,
        wiggle: r() * TAU, len: range(r, 46, 62),
      });
    },
    spawnUrchin(anywhere) {
      const s = this.state;
      const r = this.random;
      s.urchins.push({
        x: range(r, 60, FIELD.width - 60),
        y: anywhere ? range(r, 120, FIELD.height - 80) : range(r, -30, -16),
        r: URCHIN.radius,
        phase: r() * TAU,
        vy: range(r, 8, 20),
        drift: range(r, -URCHIN.drift, URCHIN.drift),
      });
    },
    spawnBubble() {
      const s = this.state;
      const r = this.random;
      s.bubbles.push({
        kind: pick(r, BUBBLE.kinds),
        x: range(r, 60, FIELD.width - 60),
        y: FIELD.height + 24,
        r: 17,
        vy: range(r, 26, 40),
        phase: r() * TAU,
      });
    },
    burst(x, y, color, count, speed) {
      const s = this.state;
      const r = this.random;
      for (let i = 0; i < count; i += 1) {
        const a = r() * TAU;
        const v = range(r, speed * 0.3, speed);
        s.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: range(r, 0.3, 0.7), max: 0.7, size: range(r, 2, 5), color });
      }
    },
    floater(x, y, text, color) {
      this.state.floaters.push({ x, y, text, color, life: 1.1, max: 1.1 });
    },
    eatPrey(prey, index) {
      const s = this.state;
      s.prey.splice(index, 1);
      s.combo += 1;
      s.comboTimer = COMBO.window;
      s.multiplier = Math.min(1 + Math.floor(s.combo / 3), COMBO.maxMult);
      const base = prey.kind === 'pearl' ? PREY.pearlPoints : PREY.planktonPoints;
      const gained = base * s.multiplier * (s.frenzy > 0 ? 2 : 1);
      s.score += gained;
      s.eatenThisDepth += 1;
      this.burst(prey.x, prey.y, prey.hue, prey.kind === 'pearl' ? 16 : 8, 130);
      this.floater(prey.x, prey.y - 14, `+${gained}`, s.frenzy > 0 ? '#ffb84d' : '#eef7ff');
      if (prey.kind === 'pearl') playPearl();
      else playCatch(s.multiplier);
    },
    hurtPlayer(source) {
      const s = this.state;
      const p = s.player;
      if (p.invuln > 0 || p.dashTime > 0 || s.over) return;
      if (p.shield) {
        p.shield = false;
        p.invuln = 1.2;
        this.burst(p.x, p.y, '#aee9ff', 18, 200);
        this.floater(p.x, p.y - 30, 'SHIELD SAVED YOU!', '#aee9ff');
        playPower('shield');
        return;
      }
      s.lives -= 1;
      s.combo = 0;
      s.multiplier = 1;
      s.shake = 0.5;
      p.invuln = PLAYER.invulnerable;
      p.flash = 0.4;
      this.burst(p.x, p.y, '#ff4d6d', 22, 240);
      this.floater(p.x, p.y - 30, 'OUCH!', '#ff5d5d');
      playHurt();
      if (source && source.kind === 'eel') {
        source.x = source.x < FIELD.width / 2 ? -60 : FIELD.width + 60;
        source.y = range(this.random, 100, FIELD.height - 100);
      }
      if (s.lives <= 0) {
        s.over = true;
        s.best = Math.max(s.best, s.score);
        playGameOver();
      }
    },
    applyBubble(bubble, index) {
      const s = this.state;
      s.bubbles.splice(index, 1);
      const p = s.player;
      if (bubble.kind === 'shield') {
        p.shield = true;
        this.floater(p.x, p.y - 30, 'SHIELD!', '#aee9ff');
      } else if (bubble.kind === 'frenzy') {
        s.frenzy = BUBBLE.frenzySeconds;
        this.floater(p.x, p.y - 30, 'FRENZY x2!', '#ffb84d');
      } else {
        s.slowmo = BUBBLE.slowmoSeconds;
        this.floater(p.x, p.y - 30, 'SLOW-MO!', '#c8a2ff');
      }
      this.burst(bubble.x, bubble.y, '#aee9ff', 14, 160);
      playPower(bubble.kind);
    },
    nextDepth() {
      const s = this.state;
      if (s.depth >= DEPTH.max) return EVENT_DEPTH;
      s.depth += 1;
      s.depthTime = 0;
      s.eatenThisDepth = 0;
      const wantEels = Math.min(EEL.baseCount + (s.depth - 1) * EEL.perDepth, EEL.maxCount);
      while (s.eels.length < wantEels) this.spawnEel(false);
      const wantUrchins = Math.min(URCHIN.baseCount + (s.depth - 1) * URCHIN.perDepth, URCHIN.maxCount);
      while (s.urchins.length < wantUrchins) this.spawnUrchin(false);
      this.floater(FIELD.width / 2, FIELD.height / 2 - 40, `DEPTH ${s.depth}`, '#8ef1ff');
      playDepth();
      return EVENT_DEPTH;
    },
    start() {
      const s = this.state;
      if (s.started && !s.over) return;
      this.reset();
      this.state.best = s.best;
      this.state.started = true;
      playStart();
    },
    /** Advance the simulation one fixed step. `steer` is {x, y} in -1..1, `dash` a boolean. Returns event bits. */
    step(dt, steer, dash) {
      const s = this.state;
      if (!s || !s.started || s.over) return 0;
      let events = 0;
      const slow = s.slowmo > 0 ? 0.55 : 1;
      s.time += dt;
      s.depthTime += dt;
      if (s.depthTime >= DEPTH.seconds) events |= this.nextDepth();
      if (s.comboTimer > 0) {
        s.comboTimer -= dt;
        if (s.comboTimer <= 0) {
          s.combo = 0;
          s.multiplier = 1;
        }
      }
      if (s.frenzy > 0) s.frenzy -= dt;
      if (s.slowmo > 0) s.slowmo -= dt;
      if (s.shake > 0) s.shake -= dt;

      // --- player ---
      const p = s.player;
      if (p.invuln > 0) p.invuln -= dt;
      if (p.flash > 0) p.flash -= dt;
      if (p.dashCooldown > 0) p.dashCooldown -= dt;
      const wantDash = dash && p.dashCooldown <= 0 && p.dashTime <= 0;
      if (wantDash) {
        p.dashTime = PLAYER.dashTime;
        p.dashCooldown = PLAYER.dashCooldown;
        playDash();
        this.burst(p.x, p.y, '#ffd94d', 6, 90);
      }
      let mx = steer.x;
      let my = steer.y;
      const len = Math.hypot(mx, my);
      if (len > 1) { mx /= len; my /= len; }
      if (p.dashTime > 0) {
        p.dashTime -= dt;
        const dx = len > 0.1 ? mx : Math.cos(p.angle);
        const dy = len > 0.1 ? my : Math.sin(p.angle);
        p.vx = dx * PLAYER.dashSpeed;
        p.vy = dy * PLAYER.dashSpeed;
      } else {
        p.vx += mx * PLAYER.accel * dt;
        p.vy += my * PLAYER.accel * dt;
        const drag = Math.pow(PLAYER.drag, dt * 60);
        p.vx *= drag;
        p.vy *= drag;
        const sp = Math.hypot(p.vx, p.vy);
        if (sp > PLAYER.maxSpeed) {
          p.vx = (p.vx / sp) * PLAYER.maxSpeed;
          p.vy = (p.vy / sp) * PLAYER.maxSpeed;
        }
      }
      p.x = Math.min(FIELD.width - PLAYER.radius, Math.max(PLAYER.radius, p.x + p.vx * dt));
      p.y = Math.min(FIELD.height - PLAYER.radius, Math.max(84 + PLAYER.radius, p.y + p.vy * dt));
      if (Math.hypot(p.vx, p.vy) > 30) p.angle = Math.atan2(p.vy, p.vx);

      // --- spawns ---
      s.spawnPlankton -= dt;
      if (s.spawnPlankton <= 0) {
        s.spawnPlankton = Math.max(0.18, PREY.planktonInterval - s.depth * 0.03);
        const plankton = s.prey.filter((q) => q.kind === 'plankton').length;
        if (plankton < PREY.maxPlankton) this.spawnPlankton(false);
      }
      s.spawnPearl -= dt;
      if (s.spawnPearl <= 0) {
        s.spawnPearl = PREY.pearlInterval;
        if (s.prey.filter((q) => q.kind === 'pearl').length < PREY.maxPearl) this.spawnPearl();
      }
      s.spawnEel -= dt;
      if (s.spawnEel <= 0) {
        s.spawnEel = EEL.spawnInterval;
        const want = Math.min(EEL.baseCount + (s.depth - 1) * EEL.perDepth, EEL.maxCount);
        if (s.eels.length < want) this.spawnEel(false);
      }
      s.spawnBubble -= dt;
      if (s.spawnBubble <= 0) {
        s.spawnBubble = BUBBLE.interval;
        if (s.bubbles.length < 2) this.spawnBubble();
      }

      // --- prey drift ---
      for (let i = s.prey.length - 1; i >= 0; i -= 1) {
        const q = s.prey[i];
        q.phase += dt * q.bob * 2;
        q.y += (q.vy || 0) * dt;
        if (q.kind === 'pearl') {
          q.x += (q.vx || 0) * dt;
          if (q.x < -50 || q.x > FIELD.width + 50) { s.prey.splice(i, 1); continue; }
        } else if (q.y > FIELD.height + 20) {
          q.y = -12;
          q.x = range(this.random, 30, FIELD.width - 30);
        }
        if (dist2(q, p) < (q.r + PLAYER.radius - 4) * (q.r + PLAYER.radius - 4)) {
          this.eatPrey(q, i);
        }
      }

      // --- eels hunt ---
      for (const e of s.eels) {
        e.wiggle += dt * 6;
        const dx = p.x - e.x;
        const dy = p.y - e.y;
        const d = Math.hypot(dx, dy) || 1;
        const sp = e.speed * slow * (s.frenzy > 0 ? 1.1 : 1);
        e.vx = (dx / d) * sp + Math.cos(e.wiggle) * 26;
        e.vy = (dy / d) * sp + Math.sin(e.wiggle) * 26;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.angle = Math.atan2(e.vy, e.vx);
        e.x = Math.min(FIELD.width + 80, Math.max(-80, e.x));
        e.y = Math.min(FIELD.height + 80, Math.max(60, e.y));
        if (dist2(e, p) < (e.r + PLAYER.radius - 6) * (e.r + PLAYER.radius - 6)) {
          this.hurtPlayer(e);
          if (s.over) return EVENT_OVER;
        }
      }

      // --- urchins drift down ---
      for (let i = s.urchins.length - 1; i >= 0; i -= 1) {
        const u = s.urchins[i];
        u.phase += dt;
        u.y += u.vy * dt;
        u.x += Math.sin(u.phase * 0.8) * u.drift * dt;
        if (u.y > FIELD.height + 30) {
          u.y = -24;
          u.x = range(this.random, 60, FIELD.width - 60);
        }
        if (dist2(u, p) < (u.r + PLAYER.radius - 8) * (u.r + PLAYER.radius - 8)) {
          this.hurtPlayer(u);
          if (s.over) return EVENT_OVER;
        }
      }

      // --- bubbles rise; grab them ---
      for (let i = s.bubbles.length - 1; i >= 0; i -= 1) {
        const b = s.bubbles[i];
        b.phase += dt * 2;
        b.y -= b.vy * dt;
        b.x += Math.sin(b.phase) * 14 * dt;
        if (b.y < 70) { s.bubbles.splice(i, 1); continue; }
        if (dist2(b, p) < (b.r + PLAYER.radius) * (b.r + PLAYER.radius)) {
          this.applyBubble(b, i);
        }
      }

      // --- particles, floaters, ambient motes ---
      for (let i = s.particles.length - 1; i >= 0; i -= 1) {
        const pt = s.particles[i];
        pt.life -= dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        if (pt.life <= 0) s.particles.splice(i, 1);
      }
      for (let i = s.floaters.length - 1; i >= 0; i -= 1) {
        const f = s.floaters[i];
        f.life -= dt;
        f.y -= 34 * dt;
        if (f.life <= 0) s.floaters.splice(i, 1);
      }
      for (const m of s.ambient) {
        m.phase += dt * 0.5;
        m.y -= m.drift * dt * 0.4;
        m.x += Math.sin(m.phase) * 6 * dt;
        if (m.y < -6) { m.y = FIELD.height + 6; m.x = range(this.random, 0, FIELD.width); }
      }
      if (s.over) return EVENT_OVER;
      return events;
    },
  };
  world.reset();
  return world;
}
