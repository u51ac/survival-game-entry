// Staged screenshot scenes. The game reads ?shot=day|night|craft|beacon
// (plus &seed=1) and poses itself: real renders of the real game code, with
// the world, the HUD and the threat all on screen. Nothing here is faked —
// each scene sets up a genuine game state and lets the loop run it.

import { TUNE, EMPTY_PACK } from './config.js';
import { addBeacon, addCampfire, isNight } from './world.js';
import { spawnWolf } from './entities.js';

function givePack(game, pack) {
  for (const k of Object.keys(EMPTY_PACK)) game.inv[k] = pack[k] ?? 0;
}

function parkByPine(game) {
  // Find a pine near the clearing and stand the forager beside it, facing it.
  const p = game.forager;
  let best = null;
  let bestD = Infinity;
  for (const n of game.vale.nodes) {
    if (n.kind !== 'pine' || n.state !== 0) continue;
    const d = Math.hypot(n.x - TUNE.vale.clearing.x, n.y - TUNE.vale.clearing.y);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  if (!best) return;
  p.x = best.x - 70;
  p.y = best.y + 30;
  p.face = Math.atan2(best.y - p.y, best.x - p.x);
  p.swingAngle = p.face;
  p.swingT = TUNE.forager.swingSeconds * 0.55; // mid-swing, the axe is out
  game.cam.x = p.x - 640;
  game.cam.y = p.y - 360;
  game.cam.x = Math.max(0, Math.min(game.vale.width - 1280, game.cam.x));
  game.cam.y = Math.max(0, Math.min(game.vale.height - 720, game.cam.y));
}

function buildCampfireBeside(game, dx, dy) {
  const p = game.forager;
  return addCampfire(game.vale, p.x + dx, p.y + dy);
}

/**
 * Pose one of the four scenes. `game` is a fresh game from newGame(); this
 * only moves things around and hands out supplies.
 */
export function poseScene(game, name) {
  const vale = game.vale;
  const p = game.forager;
  game.mode = 'play';
  game.shotMode = true;
  game.shotName = name;
  game.shotSwingT = 0;

  if (name === 'day') {
    vale.phase = 'day';
    vale.clock = 42; // mid-morning, full light
    vale.rain = 0;
    vale.rainTarget = 0;
    parkByPine(game);
    buildCampfireBeside(game, 130, -90);
    givePack(game, { wood: 7, stone: 4, fiber: 5, berry: 3 });
    game.tools.hatchet = true;
    game.toast = { text: 'Chop pines for wood — the Beacon needs 20', t: 99 };
  } else if (name === 'night') {
    vale.phase = 'night';
    vale.clock = 26; // deep night, firelight doing the work
    vale.rain = 0;
    vale.rainTarget = 0;
    p.x = TUNE.vale.clearing.x;
    p.y = TUNE.vale.clearing.y;
    p.face = Math.PI * 0.25;
    buildCampfireBeside(game, 110, -60);
    givePack(game, { wood: 9, stone: 6, fiber: 4, berry: 2, meat: 1 });
    game.tools.hatchet = true;
    game.tools.torch = true;
    p.warmth = 64;
    // One ember wolf circling just outside the firelight.
    const w = spawnWolf(p.x + 330, p.y - 120);
    w.state = 'stalk';
    game.wolves.push(w);
    game.toast = { text: 'Night falls — stay by the fire', t: 99 };
  } else if (name === 'craft') {
    vale.phase = 'day';
    vale.clock = 88; // late afternoon, still bright
    vale.rain = 0;
    vale.rainTarget = 0;
    p.x = TUNE.vale.clearing.x - 40;
    p.y = TUNE.vale.clearing.y + 20;
    p.face = -Math.PI / 2;
    buildCampfireBeside(game, 120, 40);
    givePack(game, { wood: 26, stone: 16, fiber: 12, berry: 6, meat: 3, cooked: 2 });
    game.tools.hatchet = true;
    game.tools.pick = true;
    game.craftOpen = true;
    game.cam.x = Math.max(0, Math.min(game.vale.width - 1280, p.x - 640));
    game.cam.y = Math.max(0, Math.min(game.vale.height - 720, p.y - 360));
    game.toast = { text: 'Craft what the night demands', t: 99 };
  } else if (name === 'beacon') {
    // Dawn, the Beacon lit the night before, rescue on its way: the win
    // screen over a living dawn world.
    vale.phase = 'day';
    vale.clock = 3;
    vale.day = 2; // one night survived, so the end screen says so
    vale.rain = 0;
    vale.rainTarget = 0;
    p.x = TUNE.vale.clearing.x;
    p.y = TUNE.vale.clearing.y + 60;
    p.face = -Math.PI / 2;
    const b = addBeacon(game.vale, p.x - 280, p.y - 210);
    b.lit = true;
    game.beacon = { fire: b, lit: true, litDay: vale.day - 1 };
    buildCampfireBeside(game, 150, 90);
    givePack(game, { wood: 2, stone: 1, fiber: 1, berry: 1, cooked: 1 });
    game.tools.hatchet = true;
    game.tools.torch = true;
    game.mode = 'won';
    game.stats.gathered = 41;
    game.stats.built = 6;
    game.stats.wolvesSlain = 3;
    game.cam.x = Math.max(0, Math.min(game.vale.width - 1280, p.x - 640));
    game.cam.y = Math.max(0, Math.min(game.vale.height - 720, p.y - 360));
  }
  // Settle the camera on the forager wherever the scene put them.
  game.cam.x = Math.max(0, Math.min(game.vale.width - 1280, p.x - 640));
  game.cam.y = Math.max(0, Math.min(game.vale.height - 720, p.y - 360));
}

/** Read ?shot= and ?seed= from the page URL; null when no scene was asked for. */
export function shotFromUrl() {
  const q = new URLSearchParams(window.location.search);
  const shot = q.get('shot');
  if (!shot) return null;
  return {
    name: ['day', 'night', 'craft', 'beacon'].includes(shot) ? shot : 'day',
    seed: q.get('seed') ?? '1',
  };
}

export function isNightShot(game) {
  return isNight(game.vale);
}
