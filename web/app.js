import { createGame, HEIGHT, MAX_SHIELD, resizeGame, startGame, step, togglePause } from './game.js';
import { render } from './render.js';

const byId = id => document.getElementById(id);
const canvas = byId('field');
const ctx = canvas.getContext('2d');
const overlay = byId('overlay');
const action = byId('action');
const pause = byId('pause');
const sound = byId('sound');
const status = byId('status');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const keys = new Set();
const bestKey = 'neon-air-wing.best';
const scores = value => String(value).padStart(6, '0');
const game = createGame(640);
let displayScale = 1;
let activePointer = null;
let previousTime = 0;
let visibleMode;
let audio;
let soundEnabled = false;
let best = 0;

try {
  const stored = Number(localStorage.getItem(bestKey));
  if (Number.isSafeInteger(stored) && stored > 0) best = stored;
} catch {
  // Play remains available if browser storage is disabled.
}

function updateText(node, text) {
  if (node.textContent !== text) node.textContent = text;
}

function updateHud() {
  if (game.score > best) {
    best = game.score;
    try {
      localStorage.setItem(bestKey, String(best));
    } catch {
      // Keep this session's high score in memory.
    }
  }
  updateText(byId('score'), scores(game.score));
  updateText(byId('best'), scores(best));
  updateText(byId('wave'), String(game.wave).padStart(2, '0'));
  const shield = byId('shield');
  const shieldLabel = `${game.shield} / ${MAX_SHIELD}`;
  if (shield.getAttribute('aria-label') !== shieldLabel) {
    shield.setAttribute('aria-label', shieldLabel);
    Array.from(shield.children).forEach((pip, i) => pip.classList.toggle('empty', i >= game.shield));
  }
}

function clearPointer() {
  if (activePointer && canvas.hasPointerCapture(activePointer.id)) {
    canvas.releasePointerCapture(activePointer.id);
  }
  activePointer = null;
  game.target = null;
}

function updateMode() {
  if (visibleMode === game.mode) return;
  visibleMode = game.mode;
  overlay.hidden = game.mode === 'playing';
  pause.disabled = game.mode === 'ready' || game.mode === 'over';
  updateText(pause, game.mode === 'paused' ? '继续' : '暂停');

  if (game.mode === 'playing') {
    updateText(status, '飞行中');
    if (document.activeElement === action) pause.focus({ preventScroll: true });
    return;
  }

  keys.clear();
  clearPointer();
  const messages = {
    ready: ['等待起飞', '街机飞行射击', '霓虹空翼', '穿越火线，守住护盾，挑战最高分。', '开始飞行'],
    paused: ['已暂停', 'FLIGHT PAUSED', '飞行暂停', '准备好后继续当前战局。', '继续飞行'],
    over: ['飞行结束', 'MISSION OVER', '飞行结束', `得分 ${scores(game.score)} · 波次 ${game.wave}`, '再次起飞'],
  };
  const [state, label, title, note, button] = messages[game.mode];
  updateText(status, state);
  updateText(byId('overlay-label'), label);
  updateText(byId('overlay-title'), title);
  updateText(byId('overlay-note'), note);
  action.firstChild.nodeValue = `${button} `;
  if (game.mode !== 'ready' && !document.hidden) action.focus({ preventScroll: true });
}

function resize() {
  const { width, height } = canvas.getBoundingClientRect();
  if (!width || !height) return;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  displayScale = height / HEIGHT;
  resizeGame(game, width / displayScale);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(canvas.width / game.width, 0, 0, canvas.height / HEIGHT, 0, 0);
  clearPointer();
}

function playSound(kind) {
  if (!soundEnabled || audio?.state !== 'running') return;
  const oscillator = audio.createOscillator();
  const volume = audio.createGain();
  const now = audio.currentTime;
  const [start, end, duration] = kind === 'hit' ? [155, 45, .21] : [570, 190, .1];
  oscillator.type = kind === 'hit' ? 'triangle' : 'sine';
  oscillator.frequency.setValueAtTime(start, now);
  oscillator.frequency.exponentialRampToValueAtTime(end, now + duration);
  volume.gain.setValueAtTime(.085, now);
  volume.gain.exponentialRampToValueAtTime(.001, now + duration);
  oscillator.connect(volume).connect(audio.destination);
  oscillator.start(now);
  oscillator.stop(now + duration);
}

sound.addEventListener('click', async () => {
  if (soundEnabled) {
    soundEnabled = false;
  } else {
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      audio ??= new Audio();
      await audio.resume();
      soundEnabled = audio.state === 'running';
    } catch {
      soundEnabled = false;
    }
  }
  sound.setAttribute('aria-pressed', String(soundEnabled));
  updateText(sound.querySelector('span'), soundEnabled ? '开' : '关');
  if (soundEnabled) playSound('blast');
});

action.addEventListener('click', () => {
  if (game.mode === 'paused') togglePause(game);
  else startGame(game);
  updateHud();
  updateMode();
});
pause.addEventListener('click', () => {
  togglePause(game);
  updateMode();
});

const movement = ['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'w', 'a', 's', 'd'];
window.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const key = event.key.toLowerCase();
  if (game.mode === 'playing' && movement.includes(key)) {
    event.preventDefault();
    keys.add(key);
  }
  if (!event.repeat && (key === 'p' || key === 'escape') && !pause.disabled) {
    event.preventDefault();
    togglePause(game);
    updateMode();
  }
});
window.addEventListener('keyup', event => keys.delete(event.key.toLowerCase()));

canvas.addEventListener('pointerdown', event => {
  if (game.mode !== 'playing' || activePointer || event.button !== 0) return;
  canvas.setPointerCapture(event.pointerId);
  activePointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
  game.target = { x: game.ship.x, y: game.ship.y };
});
canvas.addEventListener('pointermove', event => {
  if (activePointer?.id !== event.pointerId) return;
  game.target.x = Math.max(21, Math.min(game.width - 21, game.target.x + (event.clientX - activePointer.x) / displayScale));
  game.target.y = Math.max(36, Math.min(HEIGHT - 27, game.target.y + (event.clientY - activePointer.y) / displayScale));
  activePointer.x = event.clientX;
  activePointer.y = event.clientY;
});
for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(eventName, event => {
    if (activePointer?.id === event.pointerId) clearPointer();
  });
}

function onBackground() {
  keys.clear();
  clearPointer();
  if (game.mode === 'playing') {
    togglePause(game);
    updateMode();
  }
}
window.addEventListener('blur', onBackground);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) onBackground();
});

const held = (...options) => Number(options.some(key => keys.has(key)));

function animate(now) {
  const dt = Math.min(.033, (now - (previousTime || now)) / 1000);
  previousTime = now;
  const events = step(game, dt, {
    x: held('arrowright', 'd') - held('arrowleft', 'a'),
    y: held('arrowdown', 's') - held('arrowup', 'w'),
  });
  for (const event of events) playSound(event);
  updateHud();
  updateMode();
  render(ctx, game, reducedMotion.matches ? 0 : now / 1000);
  requestAnimationFrame(animate);
}

new ResizeObserver(resize).observe(canvas);
updateHud();
updateMode();
requestAnimationFrame(animate);
