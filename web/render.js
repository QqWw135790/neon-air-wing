import { HEIGHT } from './game.js';

const stars = Array.from({ length: 150 }, (_, i) => ({
  x: ((i * 719 + i * i * 7) % 997) / 997,
  y: (i * 131 + i * i * 13) % HEIGHT,
  light: .18 + (i % 7) * .095,
  size: i % 13 === 0 ? 2 : .85,
  speed: 12 + i % 39,
}));

function polygon(context, points, color, edge) {
  context.beginPath();
  context.moveTo(...points[0]);
  for (const point of points.slice(1)) context.lineTo(...point);
  context.closePath();
  context.fillStyle = color;
  context.fill();
  if (edge) {
    context.strokeStyle = edge;
    context.stroke();
  }
}

function backdrop(ctx, width, time) {
  const sky = ctx.createLinearGradient(0, 0, width * .4, HEIGHT);
  sky.addColorStop(0, '#10152e');
  sky.addColorStop(.56, '#161534');
  sky.addColorStop(1, '#0c1028');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, HEIGHT);

  const nebula = ctx.createRadialGradient(width * .52, 195, 10, width * .52, 195, 345);
  nebula.addColorStop(0, '#6e3aa857');
  nebula.addColorStop(.54, '#632e8c29');
  nebula.addColorStop(1, '#622b8b00');
  ctx.fillStyle = nebula;
  ctx.fillRect(0, 0, width, HEIGHT);

  ctx.strokeStyle = '#9a83ff1c';
  ctx.lineWidth = 1;
  for (let x = width / 2 % 43; x < width; x += 43) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, HEIGHT);
    ctx.stroke();
  }
  for (let y = (time * 22) % 43; y < HEIGHT; y += 43) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  for (const star of stars) {
    const y = (star.y + time * star.speed) % HEIGHT;
    ctx.fillStyle = `rgba(200,221,255,${star.light})`;
    ctx.fillRect(star.x * width, y, star.size, star.size * 1.25);
  }
}

function drawShip(ctx, x, y, scale, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const thrust = 25 + Math.sin(time * 26) * 4;
  const plume = ctx.createLinearGradient(0, 12, 0, 60);
  plume.addColorStop(0, '#e5fffd');
  plume.addColorStop(.28, '#66f8df');
  plume.addColorStop(.67, '#7553fc99');
  plume.addColorStop(1, '#7654fb00');
  ctx.shadowBlur = 16;
  ctx.shadowColor = '#59e7fa';
  polygon(ctx, [[-9, 13], [9, 13], [0, 31 + thrust]], plume);
  ctx.lineWidth = 1.15;
  polygon(ctx, [[0, -33], [9, -12], [14, 1], [28, 16], [27, 24], [9, 17], [0, 23], [-9, 17], [-27, 24], [-28, 16], [-14, 1], [-9, -12]], '#243963', '#7ef9f2');
  ctx.shadowBlur = 0;
  polygon(ctx, [[0, -31], [0, 16], [-9, 17], [-14, 6]], '#97f6ff');
  polygon(ctx, [[0, -31], [13, 6], [9, 17], [0, 16]], '#4f9ddd');
  polygon(ctx, [[0, -15], [6, 3], [0, 9], [-6, 3]], '#090f35', '#c8faff');
  polygon(ctx, [[-16, 6], [-25, 19], [-13, 13]], '#d699ff');
  polygon(ctx, [[16, 6], [25, 19], [13, 13]], '#d699ff');
  ctx.restore();
}

function emblem(ctx, width, time) {
  const x = width / 2;
  const y = 176;
  const size = Math.min(1, width / 430);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  for (const radius of [82, 104, 130]) {
    ctx.strokeStyle = radius === 104 ? '#a8a9ff60' : '#9b94ff32';
    ctx.lineWidth = 1;
    ctx.setLineDash(radius === 104 ? [5, 7] : []);
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.strokeStyle = '#9878ff72';
  ctx.beginPath();
  ctx.ellipse(0, 12, 145, 37, -.31, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#d4b8ff';
  ctx.fillRect(-119, 43, 5, 5);
  ctx.fillRect(110, -36, 5, 5);
  drawShip(ctx, 0, -8 + Math.sin(time * 2) * 4, 1.75, time);
  ctx.restore();
}

function drawEnemy(ctx, enemy) {
  const { x, y, radius, color } = enemy;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(radius / 15, radius / 15);
  ctx.lineWidth = 1;
  ctx.shadowBlur = 10;
  ctx.shadowColor = color;
  polygon(ctx, [[-17, -10], [-5, -5], [0, -12], [5, -5], [17, -10], [13, 7], [0, 15], [-13, 7]], '#292345', color);
  polygon(ctx, [[0, -5], [5, 3], [0, 9], [-5, 3]], color);
  ctx.restore();
}

export function render(ctx, game, time) {
  const { width, mode, ship } = game;
  backdrop(ctx, width, mode === 'ready' ? time : game.time);
  if (mode === 'ready') {
    emblem(ctx, width, time);
    return;
  }
  for (const shot of game.shots) {
    ctx.fillStyle = '#60ffea4d';
    ctx.fillRect(shot.x - 3, shot.y - 7, 6, 22);
    ctx.fillStyle = '#aafff8';
    ctx.fillRect(shot.x - 1.5, shot.y - 8, 3, 17);
  }
  for (const enemy of game.enemies) drawEnemy(ctx, enemy);
  for (const shot of game.hazards) {
    ctx.fillStyle = '#ff5d9470';
    ctx.beginPath();
    ctx.arc(shot.x, shot.y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd0db';
    ctx.beginPath();
    ctx.arc(shot.x, shot.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const particle of game.particles) {
    ctx.globalAlpha = particle.life / particle.maxLife;
    ctx.fillStyle = particle.color;
    ctx.fillRect(particle.x, particle.y, 3, 3);
  }
  ctx.globalAlpha = 1;
  if (mode !== 'over') {
    ctx.globalAlpha = game.invulnerable && Math.floor(game.invulnerable * 16) % 2 ? .32 : 1;
    drawShip(ctx, ship.x, ship.y, .61, game.time);
    ctx.globalAlpha = 1;
  }
}
