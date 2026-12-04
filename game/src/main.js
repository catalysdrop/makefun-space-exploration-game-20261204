// The game loop: a fixed 1/60 s simulation step, live keyboard/mouse control, the
// title/pause/over screens, the best score in localStorage, and the staged scenes
// (?shot=start|play|survey|end&seed=1) the screenshots are taken from. A scene is
// driven synchronously by the autopilot, painted twice, then announces itself with
// window.__shotReady so a capture script knows the frame is settled.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld,
  EVENT_DEPLETED,
  EVENT_DOCK,
  EVENT_FLARE,
  EVENT_HIT,
  EVENT_MINE,
  EVENT_OVER,
  EVENT_SCAN,
  EVENT_WIN,
  steerTo,
} from './world.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { ACTION_CONFIRM, ACTION_DOCK, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { autopilot } from './shots.js';

const IDLE = { ax: 0, ay: 0, scan: false, mine: false, dock: false };
const SHOT_SECONDS = { start: 6, play: 55, survey: 150, end: 900 };

const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') ?? '1', 10) || 1;
const shot = params.get('shot');

const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');
const renderer = createRenderer(canvas);
const audio = createAudio();
const input = createInput(canvas, (clientX, clientY) => renderer.toField(clientX, clientY));
const world = createWorld(createRandom(seed));

let screen = SCREEN_TITLE;
let navTarget = null;
let best = 0;
try {
  best = Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
} catch {
  best = 0;
}

function setStatus(message) {
  if (statusLine) statusLine.textContent = message;
}

function saveBest() {
  if (shot) return; // Staged scenes never write the browser's best score.
  try {
    window.localStorage.setItem(BEST_KEY, String(best));
  } catch {
    // Private mode or no storage: the game still runs, the score just is not kept.
  }
}

/** React to what the last step reported: sounds and the screen-reader line. */
function handleEvents(events) {
  if (events === 0) return;
  const state = world.state;
  if (events & EVENT_SCAN) {
    audio.scan();
    setStatus(state.log[state.log.length - 1]);
  }
  if (events & EVENT_MINE) {
    audio.mine();
    if (state.mineTarget) setStatus(`Menambang ${state.mineTarget.resource}…`);
  }
  if (events & EVENT_DEPLETED) setStatus(state.log[state.log.length - 1]);
  if (events & EVENT_DOCK) {
    audio.dock();
    setStatus(state.log[state.log.length - 1]);
  }
  if (events & EVENT_FLARE) {
    audio.flare();
    setStatus(state.log[state.log.length - 1]);
  }
  if (events & EVENT_HIT) {
    audio.hit();
    setStatus(state.log[state.log.length - 1]);
  }
  if (events & EVENT_WIN) {
    audio.win();
    if (state.score > best) {
      best = state.score;
      saveBest();
    }
    setStatus(`Misi selesai! Skor ${state.score}, ${state.starCount} bintang.`);
  } else if (events & EVENT_OVER) {
    if (state.score > best) {
      best = state.score;
      saveBest();
    }
    setStatus(`${state.reason} Skor ${state.score}.`);
  }
}

function startGame() {
  world.reset();
  navTarget = null;
  screen = SCREEN_PLAY;
  audio.ensure();
  setStatus('Misi dimulai. Survei 6 planet, tambang, kembali ke Stasiun Lintang.');
}

/** One fixed step of live play, from whatever screen is showing. */
function tick(dt) {
  const actions = input.takeActions();
  if (actions & ACTION_MUTE) setStatus(audio.toggleMute() ? 'Suara dimatikan.' : 'Suara dinyalakan.');
  if (screen === SCREEN_TITLE) {
    world.step(dt, IDLE);
    if (actions & ACTION_CONFIRM) startGame();
    return;
  }
  if (screen === SCREEN_PAUSED) {
    if (actions & ACTION_PAUSE) screen = SCREEN_PLAY;
    return;
  }
  if (screen === SCREEN_OVER) {
    if (actions & ACTION_CONFIRM) startGame();
    return;
  }
  if (actions & ACTION_PAUSE) {
    screen = SCREEN_PAUSED;
    return;
  }
  const clicked = input.takeNav();
  if (clicked) navTarget = clicked;
  const keys = input.thrust();
  let control;
  if (keys.x !== 0 || keys.y !== 0) {
    navTarget = null;
    control = { ax: keys.x, ay: keys.y, scan: input.scanning(), mine: input.mining(), dock: Boolean(actions & ACTION_DOCK) };
  } else if (navTarget) {
    const leg = steerTo(world.state.ship, navTarget.x, navTarget.y);
    if (leg.ax === 0 && leg.ay === 0) navTarget = null;
    control = { ...leg, scan: false, mine: false, dock: false };
  } else {
    control = { ax: 0, ay: 0, scan: input.scanning(), mine: input.mining(), dock: Boolean(actions & ACTION_DOCK) };
  }
  const events = world.step(dt, control);
  handleEvents(events);
  if (world.state.over) screen = SCREEN_OVER;
}

/** Drive one staged scene with the autopilot, then paint twice and signal ready. */
function runScene() {
  const seconds = SHOT_SECONDS[shot] ?? 0;
  const limit = Math.round(seconds / STEP);
  screen = shot === 'start' ? SCREEN_TITLE : SCREEN_PLAY;
  for (let stepIndex = 0; stepIndex < limit; stepIndex += 1) {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, IDLE);
      continue;
    }
    const control = autopilot(world);
    if (!control) break;
    const events = world.step(STEP, control);
    handleEvents(events);
    if (world.state.over) break;
  }
  const shown = world.state.over ? SCREEN_OVER : screen;
  renderer.draw(world.state, world, shown, best);
  requestAnimationFrame(() => {
    renderer.draw(world.state, world, shown, best);
    window.__shotReady = true;
  });
}

if (shot) {
  runScene();
} else {
  let last = performance.now();
  let accumulator = 0;
  setStatus('Lintang — Penjelajah Antariksa. Tekan Spasi atau klik untuk berangkat.');
  const frame = (now) => {
    const dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    accumulator += dt;
    let steps = 0;
    while (accumulator >= STEP && steps < 5) {
      tick(STEP);
      accumulator -= STEP;
      steps += 1;
    }
    if (steps === 5) accumulator = 0;
    renderer.draw(world.state, world, screen, best);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
