export const HEIGHT = 640;
export const MAX_SHIELD = 3;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const overlaps = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 < (a.radius + b.radius) ** 2;
const enemies = [
  { radius: 13, hp: 1, speed: 100, points: 100, color: '#ff5d97' },
  { radius: 17, hp: 2, speed: 80, points: 220, color: '#b799ff' },
  { radius: 22, hp: 4, speed: 57, points: 500, color: '#ffbd6d' },
];

export function createGame(width, random = Math.random) {
  return {
    width, random, mode: 'ready', score: 0, wave: 1, time: 0,
    spawnIn: 0.55, fireIn: 0, shield: MAX_SHIELD, invulnerable: 0, target: null,
    ship: { x: width / 2, y: HEIGHT - 77, radius: 13 },
    shots: [], enemies: [], hazards: [], particles: [],
  };
}

export function startGame(game) {
  Object.assign(game, createGame(game.width, game.random), { mode: 'playing' });
}

export function resizeGame(game, width) {
  const ratio = width / game.width;
  for (const item of [game.ship, ...game.shots, ...game.enemies, ...game.hazards, ...game.particles]) {
    item.x *= ratio;
    if ('origin' in item) item.origin *= ratio;
  }
  if (game.target) game.target.x *= ratio;
  game.width = width;
}

export function togglePause(game) {
  if (game.mode === 'playing') {
    game.mode = 'paused';
    game.target = null;
  } else if (game.mode === 'paused') {
    game.mode = 'playing';
  }
}

function spawn(game) {
  const { width, random, wave } = game;
  const roll = random();
  const type = wave >= 3 && roll < 0.16 ? 2 : wave >= 2 && roll < 0.52 ? 1 : 0;
  const origin = 35 + random() * (width - 70);
  game.enemies.push({
    ...enemies[type], type, origin, x: origin, y: -30, age: 0,
    phase: random() * Math.PI * 2, fireIn: 1.15 + random(),
  });
}

function burst(game, x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const angle = game.random() * Math.PI * 2;
    const speed = 35 + game.random() * 145;
    const life = .22 + game.random() * .38;
    game.particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life, maxLife: life, color });
  }
}

function hitShip(game, threat, events) {
  if (game.invulnerable > 0) return;
  game.shield--;
  game.invulnerable = 1.1;
  burst(game, game.ship.x, game.ship.y, '#72f9e6', game.shield ? 15 : 35);
  threat.dead = true;
  events.push('hit');
  if (game.shield === 0) {
    game.mode = 'over';
    game.target = null;
  }
}

export function step(game, dt, direction = {}) {
  const events = [];
  if (game.mode !== 'playing') return events;
  const { ship } = game;
  game.time += dt;
  game.wave = Math.floor(game.time / 17) + 1;
  game.invulnerable = Math.max(0, game.invulnerable - dt);

  const dx = direction.x || 0;
  const dy = direction.y || 0;
  if (dx || dy) {
    const length = Math.hypot(dx, dy);
    ship.x += dx / length * 360 * dt;
    ship.y += dy / length * 360 * dt;
  } else if (game.target) {
    const amount = Math.min(1, 24 * dt);
    ship.x += (game.target.x - ship.x) * amount;
    ship.y += (game.target.y - ship.y) * amount;
  }
  ship.x = clamp(ship.x, 21, game.width - 21);
  ship.y = clamp(ship.y, 36, HEIGHT - 27);

  game.fireIn -= dt;
  if (game.fireIn <= 0) {
    game.fireIn += .145;
    for (const offset of [-9, 9]) {
      game.shots.push({ x: ship.x + offset, y: ship.y - 17, radius: 4 });
    }
  }

  game.spawnIn -= dt;
  if (game.spawnIn <= 0) {
    spawn(game);
    game.spawnIn += Math.max(.32, .94 - game.wave * .092);
  }

  for (const enemy of game.enemies) {
    enemy.age += dt;
    enemy.y += (enemy.speed + Math.min(90, (game.wave - 1) * 10)) * dt;
    enemy.x = clamp(enemy.origin + Math.sin(enemy.age * 2.2 + enemy.phase) * (enemy.type ? 32 : 16), 22, game.width - 22);
    enemy.fireIn -= dt;
    if (enemy.fireIn <= 0 && enemy.y > 20 && enemy.y < HEIGHT - 35) {
      enemy.fireIn = Math.max(.8, 2.3 - game.wave * .13);
      const angle = Math.atan2(ship.y - enemy.y, ship.x - enemy.x);
      const spread = enemy.type === 2 ? [-.3, 0, .3] : [0];
      const speed = 165 + Math.min(95, game.wave * 13);
      for (const offset of spread) {
        game.hazards.push({ x: enemy.x, y: enemy.y, radius: 5, vx: Math.cos(angle + offset) * speed, vy: Math.sin(angle + offset) * speed });
      }
    }
  }

  for (const shot of game.shots) {
    shot.y -= 640 * dt;
    const enemy = game.enemies.find(item => !item.dead && overlaps(shot, item));
    if (!enemy) continue;
    shot.dead = true;
    enemy.hp--;
    if (enemy.hp === 0) {
      enemy.dead = true;
      game.score += enemy.points;
      burst(game, enemy.x, enemy.y, enemy.color, 12);
      events.push('blast');
    }
  }

  for (const hazard of game.hazards) {
    hazard.x += hazard.vx * dt;
    hazard.y += hazard.vy * dt;
    if (overlaps(hazard, ship)) hitShip(game, hazard, events);
  }
  for (const enemy of game.enemies) {
    if (!enemy.dead && overlaps(enemy, ship)) hitShip(game, enemy, events);
  }
  for (const particle of game.particles) {
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
  }
  game.shots = game.shots.filter(shot => !shot.dead && shot.y > -20);
  game.enemies = game.enemies.filter(enemy => !enemy.dead && enemy.y < HEIGHT + 35);
  game.hazards = game.hazards.filter(hazard => !hazard.dead && hazard.y > -20 && hazard.y < HEIGHT + 20 && hazard.x > -20 && hazard.x < game.width + 20);
  game.particles = game.particles.filter(particle => particle.life > 0);
  return events;
}
