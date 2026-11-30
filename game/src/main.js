// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. Screens:
// title, play, paused, game over, rescued. ?seed=N fixes the vale;
// ?shot=day|night|craft|beacon (with &seed=N) stages that scene instead of
// running the loop, paints it twice and sets window.__shotReady for a
// screenshot.
import { STEP, VIEW, WORLD, BEST_KEY, DAY_TOTAL } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import {
  createPlayer, createWolves, createRabbits, spawnWolves, spawnRabbits,
  updatePlayer, updateWolves, updateRabbits, swing, interact, eatBerries, eatCooked,
} from './entities.js';
import { craft, objective, hotbarSlots, RECIPES } from './crafting.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';

// At most a quarter-second of real time is ever simulated in one frame, so
// a hiccup cannot spiral into a long catch-up.
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

const g = {
  world,
  player: createPlayer(world.state.spawn.x, world.state.spawn.y),
  wolves: createWolves(),
  rabbits: createRabbits(),
  events: [],
  screen: SCREEN_TITLE,
  craftOpen: false,
  craftIndex: 0,
  best: 0,
  objective: '',
  spawnedForNight: 0,
};
spawnRabbits(g.rabbits, world, world.state.rand);

// Best run, kept across visits in local storage (or this visit only, when
// storage is off).
function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}
function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best then lasts this visit only.
  }
}
g.best = readBest();

function announce(message) {
  status.textContent = message;
}

// The camera keeps the player centred, clamped to the vale's edge.
function cameraFor(player) {
  return {
    x: Math.max(0, Math.min(WORLD.width - VIEW.width, player.x - VIEW.width / 2)),
    y: Math.max(0, Math.min(WORLD.height - VIEW.height, player.y - VIEW.height / 2)),
  };
}

// Play the sounds the last step queued, and keep the fire crackle in step
// with whether a lit fire is near.
function drainEvents() {
  for (const e of g.events) audio.play(e.type, e.x, e.y);
  g.events.length = 0;
  const nearFire = world.nearestFire(g.player.x, g.player.y, 170);
  audio.setNearFire(Boolean(nearFire && nearFire.lit));
}

function startGame() {
  world.reset();
  g.wolves.length = 0;
  g.rabbits.length = 0;
  spawnRabbits(g.rabbits, world, world.state.rand);
  g.player = createPlayer(world.state.spawn.x, world.state.spawn.y);
  g.events.length = 0;
  g.craftOpen = false;
  g.craftIndex = 0;
  g.spawnedForNight = 0;
  g.screen = SCREEN_PLAY;
  announce('Playing. Gather wood and stone, craft a campfire before nightfall.');
}

function endGame(won) {
  g.screen = won ? SCREEN_WIN : SCREEN_OVER;
  const days = world.state.day;
  if (days > g.best) {
    g.best = days;
    saveBest(days);
  }
  announce(won ? `Rescued after ${days} days.` : `Game over after ${days} days.`);
  audio.play(won ? 'win' : 'death');
}

// One fixed step of the live game.
function stepGame(dt) {
  const { player } = g;
  world.step(dt);
  // Wolves arrive with the dark, more of them each night.
  if (world.isNight() && g.spawnedForNight !== world.state.day) {
    g.spawnedForNight = world.state.day;
    spawnWolves(g.wolves, world, world.state.day, world.state.rand, g.player);
    world.toast(`Night ${world.state.day} — something moves in the trees.`);
  }
  updatePlayer(player, g.input, world, dt, g.events);
  updateWolves(g.wolves, player, world, dt, g.events);
  updateRabbits(g.rabbits, player, world, dt);
  // A lit beacon brings the boat at the next dawn after it was lit — the
  // forager has to hold through the night, not just strike a spark.
  if (world.state.beaconLit && world.state.day > world.state.beaconLitDay && !world.isNight()) {
    endGame(true);
  } else if (player.dead) {
    endGame(false);
  }
  g.objective = objective(player, world);
}

// A staged screenshot scene: paint it twice, then signal readiness.
function runShot(name) {
  const scene = stageShot(name, g);
  g.screen = scene.screen;
  g.craftOpen = scene.craftOpen;
  g.objective = objective(g.player, world);
  let painted = 0;
  function paint() {
    renderer.draw(g);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  g.input = input;
  let accumulator = 0;
  let last = performance.now();

  // Number keys: in the craft panel they craft by recipe; otherwise they
  // pick a hotbar slot.
  function pickByNumber(code) {
    const n = Number.parseInt(code.replace('Digit', ''), 10);
    if (!Number.isInteger(n) || n < 1) return;
    if (g.craftOpen) {
      if (n <= RECIPES.length) craft(g.player, world, RECIPES[n - 1].id, g.events);
    } else {
      const slots = hotbarSlots(g.player);
      if (n <= slots.length) g.player.selected = slots[n - 1].id;
    }
  }

  // The mouse wheel cycles the craft list, or the hotbar when the panel
  // is closed.
  function cycleWithWheel(delta) {
    if (delta === 0) return;
    const dir = delta > 0 ? 1 : -1;
    if (g.craftOpen) {
      g.craftIndex = (g.craftIndex + dir + RECIPES.length) % RECIPES.length;
      return;
    }
    const slots = hotbarSlots(g.player);
    const i = slots.findIndex((s) => s.id === g.player.selected);
    g.player.selected = slots[(i + dir + slots.length) % slots.length].id;
  }

  function handleKeys() {
    const pressed = input.consumePressed();
    for (const code of pressed) {
      if (code === 'KeyM') {
        audio.toggleMute();
        world.toast(audio.muted ? 'Sound off.' : 'Sound on.');
      }
      if (g.screen === SCREEN_TITLE) {
        if (code === 'Enter' || code === 'Space') startGame();
        continue;
      }
      if (g.screen === SCREEN_OVER || g.screen === SCREEN_WIN) {
        if (code === 'Enter' || code === 'Space' || code === 'KeyR') startGame();
        continue;
      }
      if (code === 'KeyP' || code === 'Escape') {
        if (g.screen === SCREEN_PLAY) g.screen = SCREEN_PAUSED;
        else if (g.screen === SCREEN_PAUSED) g.screen = SCREEN_PLAY;
        continue;
      }
      if (g.screen !== SCREEN_PLAY) continue;
      if (code === 'KeyC') {
        g.craftOpen = !g.craftOpen;
        continue;
      }
      if (code === 'KeyE') {
        interact(g.player, world, g.events);
        continue;
      }
      if (code === 'KeyQ') {
        // Cooked meat first — it is worth more than a berry.
        if (g.player.inv.cooked > 0) eatCooked(g.player, world, g.events);
        else eatBerries(g.player, world, g.events);
        continue;
      }
      if (g.craftOpen && code === 'Enter') {
        craft(g.player, world, RECIPES[g.craftIndex].id, g.events);
        continue;
      }
      pickByNumber(code);
    }
    if (g.screen === SCREEN_PLAY) cycleWithWheel(input.consumeWheel());
    else input.consumeWheel();

    // Clicks: start / restart, or swing the tool.
    if (input.consumeClick()) {
      audio.ensure();
      if (g.screen === SCREEN_TITLE) startGame();
      else if (g.screen === SCREEN_OVER || g.screen === SCREEN_WIN) startGame();
      else if (g.screen === SCREEN_PLAY && !g.craftOpen) swing(g.player, world, g.wolves, g.rabbits, g.events);
    }
    // Hold to keep swinging.
    if (input.mouseDown && g.screen === SCREEN_PLAY && !g.craftOpen && g.player.swingCooldown <= 0) {
      swing(g.player, world, g.wolves, g.rabbits, g.events);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    // Aim: mouse in view space, then into the world through the camera.
    const rect = canvas.getBoundingClientRect();
    const vx = (input.mouseX / Math.max(1, rect.width)) * VIEW.width;
    const vy = (input.mouseY / Math.max(1, rect.height)) * VIEW.height;
    const cam = cameraFor(g.player);
    input.aimX = vx + cam.x;
    input.aimY = vy + cam.y;
    handleKeys();
    if (g.screen === SCREEN_PLAY) {
      accumulator += dt;
      while (accumulator >= STEP) {
        stepGame(STEP);
        accumulator -= STEP;
        if (g.screen !== SCREEN_PLAY) break;
      }
      drainEvents();
    }
    g.objective = objective(g.player, world);
    renderer.draw(g);
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
