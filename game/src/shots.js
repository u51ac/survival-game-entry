// Screenshot scenes: each one plays the real rules forward from a fresh
// world for a fixed stretch, steered by a simple autopilot, so the frame is
// what a short game really looks like and the same seed always gives the
// same frame.
// ?shot=day|night|craft|beacon (with &seed=N) stages that scene instead of
// running the loop, paints it twice and sets window.__shotReady.
import { STEP, DAY_LENGTH, DAY_TOTAL } from './config.js';
import { swing, spawnWolves, spawnRabbits, updatePlayer, updateWolves, updateRabbits } from './entities.js';
import { SCREEN_PLAY, SCREEN_WIN } from './render.js';

// A blank hand: no keys, no aim. The autopilot fills in what it needs.
function blankInput() {
  return {
    up: false, down: false, left: false, right: false,
    sprint: false, roll: false, aimX: null, aimY: null,
  };
}

// One fixed step of the real game, driven by a synthetic input.
function stepSim(g, dt, input) {
  const { world, player, wolves, rabbits } = g;
  world.step(dt);
  if (input.aimX !== null) {
    player.face = Math.atan2(input.aimY - player.y, input.aimX - player.x);
  }
  updatePlayer(player, input, world, dt, g.events);
  updateWolves(wolves, player, world, dt, g.events);
  updateRabbits(rabbits, player, world, dt);
}

// Run the simulation for `seconds`, letting `drive` choose each step's
// input. `after` runs after each step (for swings); `stopWhen` ends the
// run early. Stops early if the player dies.
function runSteps(g, seconds, drive, after, stopWhen) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepSim(g, STEP, drive(i));
    if (after) after(i);
    if (g.player.dead) break;
    if (stopWhen && stopWhen()) break;
  }
}

// Walk toward a point, one step at a time. Returns the distance left.
function walkTo(g, x, y, dt) {
  const input = blankInput();
  const dx = x - g.player.x;
  const dy = y - g.player.y;
  if (Math.abs(dx) > 14) input[dx > 0 ? 'right' : 'left'] = true;
  if (Math.abs(dy) > 14) input[dy > 0 ? 'down' : 'up'] = true;
  input.aimX = x;
  input.aimY = y;
  stepSim(g, STEP, input);
  return Math.hypot(dx, dy);
}

// Hand the staged player a full pack and every tool, so the scene is about
// the game, not about what the autopilot failed to gather.
function grant(player, inv) {
  Object.assign(player.inv, inv);
  player.tools.hatchet = true;
  player.tools.pick = true;
  player.tools.spear = true;
  player.tools.torch = true;
}

function buildFireAt(g, kind) {
  const p = g.player;
  const fire = g.world.addFire(p.x + Math.cos(p.face) * 70, p.y + Math.sin(p.face) * 70, kind);
  if (kind === 'campfire') fire.lit = true;
  return fire;
}

function freshScene(g) {
  const { world, player } = g;
  world.reset();
  g.wolves.length = 0;
  g.rabbits.length = 0;
  spawnRabbits(g.rabbits, world, world.state.rand);
  player.x = world.state.spawn.x;
  player.y = world.state.spawn.y;
  player.face = -Math.PI / 2;
}

function stageNight(g) {
  const { world, player } = g;
  // Dusk just fell: the fire is lit, the torch is on, the wolves are closing in.
  grant(player, { wood: 12, stone: 8, fiber: 6, berry: 5, meat: 2 });
  player.selected = 'spear';
  player.torchLit = true;
  world.state.time = DAY_LENGTH + 6;
  const fire = buildFireAt(g, 'campfire');
  fire.fuel = 300;
  player.x = fire.x - 60;
  player.y = fire.y + 30;
  spawnWolves(g.wolves, world, 1, world.state.rand, player);
  const nearestWolf = () => g.wolves.find((w) => Math.hypot(w.x - player.x, w.y - player.y) < 120);
  runSteps(g, 14, () => {
    // Stand by the fire and face anything that comes close.
    const near = nearestWolf();
    const input = blankInput();
    if (near) {
      input.aimX = near.x;
      input.aimY = near.y;
    } else {
      input.aimX = fire.x;
      input.aimY = fire.y;
    }
    return input;
  }, () => {
    // Swing at a close wolf whenever the cooldown allows.
    const near = nearestWolf();
    if (near && player.swingCooldown <= 0) swing(player, world, g.wolves, g.rabbits, g.events);
  });
  return { screen: SCREEN_PLAY, craftOpen: false };
}

function stageCraft(g) {
  const { world, player } = g;
  // A well-stocked camp at midday: fire lit, stores full, the panel open.
  grant(player, { wood: 24, stone: 14, fiber: 12, berry: 8, meat: 4, cooked: 2 });
  player.selected = 'hatchet';
  const fire = buildFireAt(g, 'campfire');
  fire.fuel = 300;
  player.x = fire.x - 70;
  player.y = fire.y + 44;
  runSteps(g, 2, blankInput);
  return { screen: SCREEN_PLAY, craftOpen: true };
}

function stageBeacon(g) {
  const { world, player } = g;
  // The beacon is lit and dawn is breaking: run the sim past sunrise.
  grant(player, { wood: 24, stone: 14, fiber: 12, berry: 8, meat: 4, cooked: 2 });
  player.selected = 'torch';
  player.torchLit = true;
  const fire = buildFireAt(g, 'campfire');
  fire.fuel = 300;
  const beacon = buildFireAt(g, 'beacon');
  beacon.lit = true;
  world.state.beaconLit = true;
  world.state.beaconLitAt = world.state.time;
  world.state.beaconLitDay = world.state.day;
  world.state.time = DAY_TOTAL - 6;
  player.x = beacon.x - 90;
  player.y = beacon.y + 50;
  // Stop just past sunrise, at the moment the win screen reads true.
  runSteps(g, 10, blankInput, null, () => world.state.time % DAY_TOTAL < 4 && world.state.time > DAY_TOTAL);
  return { screen: SCREEN_WIN, craftOpen: false };
}

function stageDay(g) {
  const { world, player } = g;
  // The cover: morning light, chopping a pine by a lit campfire. The
  // autopilot works tree to tree, and ends mid-swing at a living tree so
  // the cover shows the tool in use.
  grant(player, { wood: 8, stone: 6, fiber: 4, berry: 3 });
  player.selected = 'hatchet';
  const fire = buildFireAt(g, 'campfire');
  fire.fuel = 300;
  const steps = Math.round(9 / STEP);
  for (let t = 0; t < steps; t += 1) {
    const tree = world.nearestTree(player.x, player.y, 600);
    if (!tree) break;
    const d = walkTo(g, tree.x, tree.y - 60, STEP);
    if (d < 110 && tree.hp > 0) {
      const input = blankInput();
      input.aimX = tree.x;
      input.aimY = tree.y;
      stepSim(g, STEP, input);
      if (player.swingCooldown <= 0) swing(player, world, g.wolves, g.rabbits, g.events);
    }
    if (player.dead) break;
  }
  const tree = world.nearestTree(player.x, player.y, 600);
  if (tree && Math.hypot(tree.x - player.x, tree.y - player.y) < 120) {
    player.face = Math.atan2(tree.y - player.y, tree.x - player.x);
    if (player.swingCooldown <= 0) swing(player, world, g.wolves, g.rabbits, g.events);
  }
  return { screen: SCREEN_PLAY, craftOpen: false };
}

export function stageShot(name, g) {
  freshScene(g);
  if (name === 'night') return stageNight(g);
  if (name === 'craft') return stageCraft(g);
  if (name === 'beacon') return stageBeacon(g);
  return stageDay(g);
}
