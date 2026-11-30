// Emberwood — Survive the Ashen Vale. The loop, the screens, and the rules
// that tie the modules together: gathering, crafting, the wolves, and the
// Beacon that ends the game at dawn.

import { TUNE, EMPTY_PACK } from './config.js';
import { makeRng } from './random.js';
import {
  buildVale,
  advanceClock,
  driftWeather,
  regrowVale,
  nearestFire,
  nearestNode,
  harvestNode,
  strikeNode,
} from './world.js';
import {
  spawnForager,
  spawnWolf,
  spawnHare,
  stepForager,
  beginSwing,
  swingTarget,
  stepWolf,
  stepHare,
  hurtWolf,
  hurtHare,
} from './entities.js';
import { BLUEPRINTS, blueprintById, craftOne, blockedReason } from './crafting.js';
import { Keys } from './input.js';
import { SoundBank } from './audio.js';
import {
  paintWorld,
  paintHud,
  paintTitle,
  paintPause,
  paintEnd,
  updateCamera,
  craftPanelRects,
} from './render.js';
import { poseScene, shotFromUrl } from './shots.js';

const VIEW_W = 1280;
const VIEW_H = 720;

/** A fresh game: a new vale, a forager at its heart, empty hands. */
export function newGame(seed) {
  const vale = buildVale(seed);
  const c = TUNE.vale.clearing;
  const rng = makeRng(typeof seed === 'string' ? `${seed}:hares` : seed + 7919);
  const hares = [];
  for (let i = 0; i < TUNE.vale.counts.hare; i++) {
    hares.push(spawnHare(rng.range(200, vale.width - 200), rng.range(200, vale.height - 200)));
  }
  return {
    seed,
    mode: 'title', // 'title' | 'play' | 'pause' | 'won' | 'lost'
    vale,
    forager: spawnForager(c.x, c.y),
    wolves: [],
    hares,
    inv: { ...EMPTY_PACK },
    tools: { hatchet: false, pick: false, spear: false, torch: false },
    beacon: null, // { fire, lit, litDay } once raised
    craftOpen: false,
    cam: { x: c.x - VIEW_W / 2, y: c.y - VIEW_H / 2 },
    keys: null,
    sfx: new SoundBank(),
    toast: null,
    banner: null,
    warnWolves: 0,
    deathCause: '',
    lastHarm: '',
    hareTimer: 20,
    stats: { gathered: 0, built: 0, wolvesSlain: 0 },
    shotMode: false,
    lightCanvas: null,
  };
}

function toast(game, text, seconds = 3.2) {
  game.toast = { text, t: seconds };
}

function banner(game, text, seconds = 4) {
  game.banner = { text, t: seconds };
}

function addYield(game, out) {
  for (const [k, v] of Object.entries(out)) {
    game.inv[k] = (game.inv[k] ?? 0) + v;
  }
}

// ---- the night's pack ----

function spawnNightPack(game) {
  const p = game.forager;
  const vale = game.vale;
  const count = Math.min(TUNE.wolf.maxPack, TUNE.wolf.spawnAtDusk + game.vale.day - 1);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + game.vale.rng.range(0, 1);
    const r = game.vale.rng.range(720, 950);
    const x = Math.max(60, Math.min(vale.width - 60, p.x + Math.cos(a) * r));
    const y = Math.max(60, Math.min(vale.height - 60, p.y + Math.sin(a) * r));
    game.wolves.push(spawnWolf(x, y));
  }
  return count;
}

function onDusk(game) {
  const n = spawnNightPack(game);
  game.sfx.howl();
  banner(game, `Night falls — ${n} ${n === 1 ? 'wolf' : 'wolves'} hunt the vale`, 4.5);
  toast(game, 'Stay by the fire. Wolves keep their distance from flame.', 5);
}

function onDawn(game) {
  // The win fires only at a dawn AFTER the Beacon was lit — never the same
  // day it was lit, and never in the middle of the day.
  if (game.beacon && game.beacon.lit && game.vale.day > game.beacon.litDay) {
    game.mode = 'won';
    game.sfx.win();
    return;
  }
  if (game.vale.day > 1) {
    banner(game, `Dawn of Day ${game.vale.day} — you lived through the night`, 4);
  }
}

// ---- the forager's hands ----

/** Click to swing: hit a node, a wolf, or a hare inside the arc. */
function trySwing(game) {
  const p = game.forager;
  const m = game.keys.mouse;
  const wx = m.x + game.cam.x;
  const wy = m.y + game.cam.y;
  if (!beginSwing(p, wx, wy)) return;
  const target = swingTarget(p, game.vale, game.wolves, game.hares);
  if (!target) {
    return; // swung at air
  }
  if (target.kind === 'node') {
    const node = target.obj;
    const out = strikeNode(game.vale, node, game.tools);
    game.sfx.chop();
    if (Object.keys(out).length > 0) {
      addYield(game, out);
      game.stats.gathered += 1;
      const what = Object.entries(out).map(([k, v]) => `+${v} ${k}`).join(', ');
      toast(game, what, 1.6);
      game.sfx.pickup();
    }
    return;
  }
  const power = TUNE.forager.attackPower * (game.tools.spear ? 2 : 1);
  if (target.kind === 'wolf') {
    const killed = hurtWolf(target.obj, power);
    game.sfx.wolfHit();
    if (killed) {
      game.stats.wolvesSlain += 1;
      toast(game, 'Wolf driven off — the pack thins', 2.5);
    }
    return;
  }
  const killed = hurtHare(target.obj, power);
  game.sfx.thud();
  if (killed) {
    addYield(game, { meat: TUNE.harvest.hareMeat });
    game.stats.gathered += 1;
    toast(game, `Hare caught +${TUNE.harvest.hareMeat} raw meat`, 2.5);
    game.sfx.pickup();
  }
}

/** E: gather what is close, or light the Beacon. */
function tryGather(game) {
  const p = game.forager;
  const F = TUNE.forager;
  // The Beacon first: lighting it is the whole point of the game.
  if (game.beacon && !game.beacon.lit) {
    const b = game.beacon.fire;
    if (Math.hypot(b.x - p.x, b.y - p.y) < 110) {
      b.lit = true;
      game.beacon.lit = true;
      game.beacon.litDay = game.vale.day;
      game.sfx.beacon();
      banner(game, 'The Beacon burns — hold until dawn!', 4.5);
      toast(game, `Lit on Day ${game.vale.day}. Survive the night to be rescued.`, 5);
      return;
    }
  }
  const found = nearestNode(game.vale, p.x, p.y, F.gatherRadius, ['tuft', 'bramble', 'pine', 'boulder']);
  if (!found) {
    toast(game, 'Nothing to gather here — walk up to a tree, rock, bush or grass', 2);
    return;
  }
  const out = harvestNode(game.vale, found.node, game.tools);
  game.sfx.gather();
  if (Object.keys(out).length > 0) {
    addYield(game, out);
    game.stats.gathered += 1;
    const what = Object.entries(out).map(([k, v]) => `+${v} ${k}`).join(', ');
    toast(game, what, 1.6);
    game.sfx.pickup();
  }
}

/** Q: eat the best food you carry. */
function tryEat(game) {
  const p = game.forager;
  const F = TUNE.forager;
  const order = [
    ['cooked', F.eatCooked, 'Cooked meat'],
    ['berry', F.eatBerry, 'Berries'],
    ['meat', F.eatRaw, 'Raw meat'],
  ];
  for (const [key, restore, label] of order) {
    if (game.inv[key] > 0 && p.hunger < F.maxHunger) {
      game.inv[key] -= 1;
      p.hunger = Math.min(F.maxHunger, p.hunger + restore);
      game.sfx.eat();
      toast(game, `Ate ${label} +${restore} hunger`, 1.8);
      return;
    }
  }
  if (p.hunger >= F.maxHunger) toast(game, 'You are full', 1.5);
  else toast(game, 'Nothing to eat — pick berries or hunt hares', 2.2);
}

// ---- input, one frame at a time ----

function handleKeys(game) {
  const keys = game.keys;
  const p = game.forager;

  if (keys.wasPressed('mute')) {
    game.sfx.setMuted(!game.sfx.muted);
    toast(game, game.sfx.muted ? 'Sound off [M]' : 'Sound on [M]', 1.4);
  }
  if (game.mode === 'title') {
    if (keys.wasPressed('confirm') || keys.takeClick()) {
      game.mode = 'play';
      game.sfx.unlock();
      banner(game, 'Day 1 — gather before dark', 4);
    }
    return;
  }
  if (game.mode === 'won' || game.mode === 'lost') {
    if (keys.wasPressed('confirm') && !game.shotMode) {
      restart(game);
    }
    return;
  }
  if (keys.wasPressed('pause') || keys.wasPressed('escape')) {
    if (game.mode === 'play') {
      game.mode = 'pause';
      game.craftOpen = false;
    } else if (game.mode === 'pause') {
      game.mode = 'play';
    }
    return;
  }
  if (game.mode !== 'play') return;

  if (keys.wasPressed('craft')) {
    game.craftOpen = !game.craftOpen;
    game.sfx.pickup();
  }
  if (keys.wasPressed('eat')) tryEat(game);
  if (keys.wasPressed('bandage')) {
    const msg = craftOne(game, 'bandage');
    if (msg) {
      game.sfx.craft();
      toast(game, msg, 2.2);
    } else {
      game.sfx.denied();
      toast(game, blockedReason(game, blueprintById('bandage')) ?? 'Cannot bandage now', 2);
    }
  }
  if (keys.wasPressed('gather')) tryGather(game);

  // Number keys craft straight from the panel, open or not.
  for (let i = 0; i < BLUEPRINTS.length; i++) {
    if (keys.wasPressed(`slot${i + 1}`)) {
      const bp = BLUEPRINTS[i];
      const msg = craftOne(game, bp.id);
      if (msg) {
        game.sfx.craft();
        toast(game, msg, 2.6);
      } else {
        game.sfx.denied();
      }
    }
  }

  // Clicks: on the crafting panel they craft; in the world they swing.
  if (keys.takeClick()) {
    game.sfx.unlock();
    if (game.craftOpen) {
      const m = keys.mouse;
      let hitPanel = false;
      for (const r of craftPanelRects(game)) {
        if (m.x >= r.x && m.x <= r.x + r.w && m.y >= r.y && m.y <= r.y + r.h) {
          hitPanel = true;
          const msg = craftOne(game, r.id);
          if (msg) {
            game.sfx.craft();
            toast(game, msg, 2.6);
          } else {
            game.sfx.denied();
          }
          break;
        }
      }
      if (!hitPanel) trySwing(game);
    } else {
      trySwing(game);
    }
  }
}

function restart(game) {
  const fresh = newGame(String(Date.now()));
  fresh.keys = game.keys;
  fresh.sfx = game.sfx;
  Object.keys(game).forEach((k) => delete game[k]);
  Object.assign(game, fresh);
  game.mode = 'play';
}

// ---- the update ----

function update(game, dt) {
  const p = game.forager;
  const vale = game.vale;

  if (game.mode === 'title') {
    vale.elapsed += dt * 0.25; // the title world breathes, slowly
    return;
  }
  if (game.mode !== 'play') return;

  const hpBefore = p.hp;
  const rolled = stepForager(p, game.keys, vale, dt, game.tools);
  if (rolled === 'rolled') game.sfx.roll();
  if (p.hp < hpBefore) {
    if (p.hunger <= 0) game.lastHarm = 'hunger';
    else if (p.warmth <= 0) game.lastHarm = 'cold';
  }

  // Aim follows the mouse.
  const m = game.keys.mouse;
  if (p.swingT <= 0 && !p.moving) {
    p.face = Math.atan2(m.y + game.cam.y - p.y, m.x + game.cam.x - p.x);
  }

  // The clock, and what dawn and dusk bring.
  const change = advanceClock(vale, dt);
  if (change.dusk) onDusk(game);
  if (change.dawn) {
    onDawn(game);
    if (game.mode !== 'play') return; // the dawn may have ended the game
  }
  driftWeather(vale, dt);
  regrowVale(vale, dt);

  // Wolves: hunt, lunge, and pay for it when they reach you.
  for (const w of game.wolves) {
    if (w.dead) continue;
    const hit = stepWolf(w, p, vale, dt, game.sfx);
    if (hit) {
      p.hp = Math.max(0, p.hp - hit.damage);
      p.iframes = Math.max(p.iframes, 0.9);
      game.lastHarm = 'wolf';
      game.sfx.hurt();
      toast(game, `A wolf bites! -${hit.damage} health`, 1.8);
    }
  }
  game.wolves = game.wolves.filter((w) => !w.dead);

  // Hares: wander, flee, and slowly return to the vale.
  for (const h of game.hares) {
    if (!h.dead) stepHare(h, p, vale, dt);
  }
  game.hares = game.hares.filter((h) => !h.dead);
  game.hareTimer -= dt;
  if (game.hares.length < 7 && game.hareTimer <= 0) {
    game.hareTimer = 30;
    const a = Math.random() * Math.PI * 2;
    game.hares.push(spawnHare(
      Math.max(100, Math.min(vale.width - 100, p.x + Math.cos(a) * 800)),
      Math.max(100, Math.min(vale.height - 100, p.y + Math.sin(a) * 800)),
    ));
  }

  // How close is the nearest wolf, for the amber warning?
  game.warnWolves = 0;
  if (vale.phase === 'night') {
    for (const w of game.wolves) {
      if (Math.hypot(w.x - p.x, w.y - p.y) < TUNE.wolf.warnRadius) game.warnWolves += 1;
    }
  }

  // A fire crackles when you stand by one.
  const fire = nearestFire(vale, p.x, p.y);
  if (fire && fire.dist < 320) game.sfx.crackle(vale.elapsed);

  // In the staged day scene, keep chopping the same pine so the shot
  // catches the swing mid-arc no matter when it is taken.
  if (game.shotMode && game.shotName === 'day') {
    game.shotSwingT -= dt;
    if (game.shotSwingT <= 0) {
      game.shotSwingT = 0.85;
      const near = nearestNode(vale, p.x, p.y, 130, ['pine']);
      if (near) {
        p.face = Math.atan2(near.node.y - p.y, near.node.x - p.x);
        if (beginSwing(p, near.node.x, near.node.y)) {
          const target = swingTarget(p, vale, game.wolves, game.hares);
          if (target && target.kind === 'node') {
            const out = strikeNode(vale, target.obj, game.tools);
            if (Object.keys(out).length > 0) {
              addYield(game, out);
              game.stats.gathered += 1;
            }
            // The staged pine never falls: reset it so the chopping goes on.
            if (target.obj.state !== 0) {
              target.obj.state = 0;
              target.obj.hp = target.obj.maxHp;
            }
          }
        }
      }
    }
  }

  if (game.toast) {
    game.toast.t -= dt;
    if (game.toast.t <= 0) game.toast = null;
  }
  if (game.banner) {
    game.banner.t -= dt;
    if (game.banner.t <= 0) game.banner = null;
  }

  updateCamera(game, dt);

  if (p.dead) {
    game.mode = 'lost';
    game.deathCause =
      game.lastHarm === 'wolf' ? 'The ember wolves found you in the dark.'
      : game.lastHarm === 'cold' ? 'The night cold took you — a campfire would have saved you.'
      : game.lastHarm === 'hunger' ? 'Hunger hollowed you out. Berries and hares were all around.'
      : 'The vale proved too much this time.';
    game.sfx.lose();
  }
}

// ---- the frame ----

function frame(game, ctx, now) {
  const dt = Math.min(0.05, (now - frame.last) / 1000 || 0.016);
  frame.last = now;
  handleKeys(game);
  update(game, dt);
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (game.mode === 'title') paintTitle(ctx, game);
  else if (game.mode === 'pause') paintPause(ctx, game);
  else if (game.mode === 'won') paintEnd(ctx, game, true);
  else if (game.mode === 'lost') paintEnd(ctx, game, false);
  else {
    paintWorld(ctx, game);
    paintHud(ctx, game);
  }
  if (game.shotMode) syncShotDebug(game);
  game.keys.endFrame();
  requestAnimationFrame((t) => frame(game, ctx, t));
}
frame.last = 0;

/** In a staged scene, the page title carries the live state for headless checks. */
function syncShotDebug(game) {
  const p = game.forager;
  document.title = [
    `EMBER-OK`,
    `mode=${game.mode}`,
    `day=${game.vale.day}`,
    `phase=${game.vale.phase}`,
    `hp=${Math.round(p.hp)}`,
    `hunger=${Math.round(p.hunger)}`,
    `warmth=${Math.round(p.warmth)}`,
    `wolves=${game.wolves.length}`,
    `warn=${game.warnWolves}`,
    `inv=${game.inv.wood}w/${game.inv.stone}s/${game.inv.fiber}f`,
    `beacon=${game.beacon ? (game.beacon.lit ? 'lit' : 'built') : 'none'}`,
  ].join(' ');
}

// ---- boot ----

function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const shot = shotFromUrl();
  const seed = shot ? shot.seed : String(Date.now() % 100000);
  const game = newGame(seed);
  game.keys = new Keys(canvas);
  window.__ember = game; // for play-testing and headless checks
  if (shot) poseScene(game, shot.name);
  window.addEventListener('keydown', () => game.sfx.unlock(), { once: true });
  window.addEventListener('mousedown', () => game.sfx.unlock(), { once: true });
  requestAnimationFrame((t) => frame(game, ctx, t));
}

boot();
