// The living things: the forager, the ember wolves that hunt at night, and
// the rabbits that feed you by day. Movement, hunger and cold, swings and
// gathers, and the damage numbers that make a night out survivable — or not.
import { PLAYER, TOOLS, WOLF, RABBIT, WORLD, FIRE, YIELDS, DAY_TOTAL } from './config.js';

export function createPlayer(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    face: -Math.PI / 2, // aim angle, radians
    moving: false,
    sprinting: false,
    hp: PLAYER.maxHp,
    hunger: PLAYER.maxHunger,
    warmth: PLAYER.maxWarmth,
    stamina: PLAYER.maxStamina,
    tools: { hands: true }, // owned tool ids
    selected: 'hands',
    inv: { wood: 0, stone: 0, fiber: 0, berry: 0, meat: 0, cooked: 0 },
    torchLit: false,
    swingTimer: 0,
    swingCooldown: 0,
    rollTimer: 0,
    rollCooldown: 0,
    rollDx: 0, rollDy: 0,
    hurtTimer: 0,
    dead: false,
  };
}

export function createWolves() {
  return []; // {x, y, hp, state: 'stalk'|'chase', attackTimer, growlTimer, hitFlash}
}
export function createRabbits() {
  return []; // {x, y, hp, vx, vy, wanderTimer, fleeing, hop}
}

// --- Collision -------------------------------------------------------------

// Push a body out of a solid circle it has walked into.
function pushOutOfCircle(body, cx, cy, r) {
  const dx = body.x - cx;
  const dy = body.y - cy;
  const d = Math.hypot(dx, dy);
  const min = r + PLAYER.radius * 0.8;
  if (d < min && d > 0.001) {
    body.x = cx + (dx / d) * min;
    body.y = cy + (dy / d) * min;
  }
}

// Trees, rocks, the pond and the fires are solid; the vale's edge is a wall.
export function collideWorld(body, world) {
  body.x = Math.max(24, Math.min(WORLD.width - 24, body.x));
  body.y = Math.max(24, Math.min(WORLD.height - 24, body.y));
  for (const t of world.state.trees) if (t.hp > 0) pushOutOfCircle(body, t.x, t.y, 20 * t.size);
  for (const r of world.state.rocks) if (r.hp > 0) pushOutOfCircle(body, r.x, r.y, 20 * r.size);
  const pond = world.state.pond;
  pushOutOfCircle(body, pond.x, pond.y, pond.r - 6);
  for (const f of world.state.fires) pushOutOfCircle(body, f.x, f.y, 16);
}

function toolOf(player) {
  return TOOLS[player.selected] || TOOLS.hands;
}

// --- Swinging --------------------------------------------------------------

// The swing's best target: everything in reach and roughly in front of the
// aim, scored by distance minus how squarely it is aimed at.
function pickTarget(player, world, wolves, rabbits, reach) {
  const dirX = Math.cos(player.face);
  const dirY = Math.sin(player.face);
  let best = null;
  let bestScore = Infinity;
  const consider = (x, y, kind, ref) => {
    const dx = x - player.x;
    const dy = y - player.y;
    const d = Math.hypot(dx, dy);
    if (d > reach + 18) return;
    const facing = (dx * dirX + dy * dirY) / (d || 1);
    if (facing < -0.25) return; // behind the player
    const score = d - facing * 30;
    if (score < bestScore) { bestScore = score; best = { kind, ref }; }
  };
  for (const t of world.state.trees) if (t.hp > 0) consider(t.x, t.y, 'tree', t);
  for (const r of world.state.rocks) if (r.hp > 0) consider(r.x, r.y, 'rock', r);
  for (const w of wolves) consider(w.x, w.y, 'wolf', w);
  for (const rb of rabbits) consider(rb.x, rb.y, 'rabbit', rb);
  return best;
}

function fellTree(player, world, tree, tool, events) {
  if (tool.chop <= 0) {
    events.push({ type: 'thud' });
    world.toast('You need a hatchet to fell a tree. Craft one with C.');
    return;
  }
  tree.hp -= tool.chop;
  events.push({ type: 'chop', x: tree.x, y: tree.y });
  if (tree.hp > 0) return;
  const n = YIELDS.treeWood;
  player.inv.wood += n;
  world.state.stats.wood += n;
  world.state.stats.gathered += n;
  world.floatText(tree.x, tree.y - 30, `+${n} wood`, '#e8b06a');
  events.push({ type: 'fell', x: tree.x, y: tree.y });
}

function crackRock(player, world, rock, tool, events) {
  if (tool.mine <= 0) {
    events.push({ type: 'thud' });
    world.toast('You need a stone pick to crack rock. Craft one with C.');
    return;
  }
  rock.hp -= tool.mine;
  events.push({ type: 'mine', x: rock.x, y: rock.y });
  if (rock.hp > 0) return;
  const n = YIELDS.rockStone;
  player.inv.stone += n;
  world.state.stats.stone += n;
  world.state.stats.gathered += n;
  world.floatText(rock.x, rock.y - 30, `+${n} stone`, '#c9d2da');
  events.push({ type: 'break', x: rock.x, y: rock.y });
}

function strikeCreature(player, world, kind, creature, tool, events) {
  creature.hp -= tool.damage;
  events.push({ type: 'hit', x: creature.x, y: creature.y });
  if (creature.hp > 0) return;
  const meat = kind === 'wolf' ? YIELDS.wolfMeat : YIELDS.rabbitMeat;
  player.inv.meat += meat;
  world.state.stats.meat += meat;
  world.state.stats.kills += 1;
  world.floatText(creature.x, creature.y - 24, `+${meat} raw meat`, '#d97b6c');
  events.push({ type: kind === 'wolf' ? 'wolfDown' : 'hunt', x: creature.x, y: creature.y });
}

export function swing(player, world, wolves, rabbits, events) {
  if (player.swingCooldown > 0 || player.dead) return;
  const tool = toolOf(player);
  player.swingCooldown = PLAYER.swingCooldown / tool.speed;
  player.swingTimer = PLAYER.swingTime;
  const reach = PLAYER.reach + tool.range;
  const target = pickTarget(player, world, wolves, rabbits, reach);
  if (!target) {
    events.push({ type: 'swing' });
    return;
  }
  if (target.kind === 'tree') fellTree(player, world, target.ref, tool, events);
  else if (target.kind === 'rock') crackRock(player, world, target.ref, tool, events);
  else strikeCreature(player, world, target.kind, target.ref, tool, events);
}

// --- Interacting (E) -------------------------------------------------------

function tendFire(player, world, fire, events) {
  if (fire.kind === 'beacon') {
    if (fire.lit) return false;
    if (player.inv.fiber <= 0) {
      world.toast('The beacon needs kindling — 1 fiber to light it.');
      return false;
    }
    player.inv.fiber -= 1;
    fire.lit = true;
    world.state.beaconLit = true;
    world.state.beaconLitAt = world.state.time;
    world.state.beaconLitDay = world.state.day;
    events.push({ type: 'beacon', x: fire.x, y: fire.y });
    world.toast('The beacon is lit! Hold until dawn and the boat will come.');
    return true;
  }
  // Campfire: a log relights a dead fire, or feeds a burning one.
  if (player.inv.wood <= 0) return false;
  player.inv.wood -= 1;
  if (!fire.lit) {
    fire.lit = true;
    fire.fuel = FIRE.relightFuel;
    world.toast('The campfire catches again.');
  } else {
    fire.fuel = Math.min(FIRE.maxFuel, fire.fuel + FIRE.feedFuel);
    world.floatText(fire.x, fire.y - 30, 'fire fed', '#ffd27a');
  }
  events.push({ type: 'fire', x: fire.x, y: fire.y });
  return true;
}

function gatherFrom(player, world, kind, thing, events) {
  if (kind === 'bush') {
    const n = thing.berries;
    thing.berries = 0;
    thing.regrow = 0;
    player.inv.berry += n;
    world.state.stats.berries += n;
    world.state.stats.gathered += n;
    world.floatText(thing.x, thing.y - 24, `+${n} berries`, '#e05a7a');
  } else if (kind === 'grass') {
    thing.fiber = 0;
    player.inv.fiber += YIELDS.grassFiber;
    world.state.stats.fiber += YIELDS.grassFiber;
    world.state.stats.gathered += YIELDS.grassFiber;
    world.floatText(thing.x, thing.y - 24, `+${YIELDS.grassFiber} fiber`, '#c9d67a');
  } else {
    const n = thing.wood;
    thing.wood = 0;
    player.inv.wood += n;
    world.state.stats.wood += n;
    world.state.stats.gathered += n;
    world.floatText(thing.x, thing.y - 24, `+${n} wood`, '#e8b06a');
  }
  events.push({ type: 'pickup', x: thing.x, y: thing.y });
  return true;
}

// E: tend a fire or light the beacon first, then gather what is close —
// berries, then fiber, then a fallen log. One exception: an unlit beacon
// with no kindling in hand stops the press outright (it says so, and the
// forager does not reach past it to pick berries).
export function interact(player, world, events) {
  const reach = PLAYER.reach + 10;
  const fire = world.nearestFire(player.x, player.y, 70);
  if (fire) {
    const handled = tendFire(player, world, fire, events);
    if (handled) return true;
    if (fire.kind === 'beacon' && !fire.lit) return false;
  }
  const bush = world.nearestBush(player.x, player.y, reach);
  if (bush) return gatherFrom(player, world, 'bush', bush, events);
  const tuft = world.nearestGrass(player.x, player.y, reach);
  if (tuft) return gatherFrom(player, world, 'grass', tuft, events);
  const log = world.nearestLog(player.x, player.y, reach);
  if (log) return gatherFrom(player, world, 'log', log, events);
  return false;
}

// --- Eating (Q) ------------------------------------------------------------

function eat(player, world, events, item, gain, label) {
  if (player.inv[item] <= 0 || player.hunger >= PLAYER.maxHunger) return false;
  player.inv[item] -= 1;
  player.hunger = Math.min(PLAYER.maxHunger, player.hunger + gain);
  events.push({ type: 'eat' });
  world.floatText(player.x, player.y - 30, `+${gain} hunger`, label === 'berries' ? '#e05a7a' : '#e8a04c');
  return true;
}

export function eatBerries(player, world, events) {
  return eat(player, world, events, 'berry', PLAYER.berryHunger, 'berries');
}
export function eatCooked(player, world, events) {
  return eat(player, world, events, 'cooked', PLAYER.cookedHunger, 'cooked');
}

// --- The player, every step ------------------------------------------------

// Walk, sprint or roll. Returns the movement direction, or null if idle.
function movePlayer(player, input, dt, events) {
  const mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const mag = Math.hypot(mx, my);
  player.moving = mag > 0;
  player.sprinting = Boolean(input.sprint && player.stamina > 1 && mag > 0);
  if (player.rollTimer > 0) {
    player.rollTimer -= dt;
    player.x += player.rollDx * PLAYER.rollSpeed * dt;
    player.y += player.rollDy * PLAYER.rollSpeed * dt;
  } else if (mag > 0) {
    const speed = player.sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
    player.x += (mx / mag) * speed * dt;
    player.y += (my / mag) * speed * dt;
    if (player.sprinting) player.stamina = Math.max(0, player.stamina - PLAYER.sprintStamina * dt);
  }
  if (input.roll && player.rollCooldown <= 0 && mag > 0) {
    player.rollTimer = PLAYER.rollTime;
    player.rollCooldown = PLAYER.rollCooldown;
    player.rollDx = mx / mag;
    player.rollDy = my / mag;
    player.stamina = Math.max(0, player.stamina - PLAYER.rollStamina);
    events.push({ type: 'roll' });
  }
  if (!player.sprinting && player.rollTimer <= 0) {
    player.stamina = Math.min(PLAYER.maxStamina, player.stamina + PLAYER.staminaRegen * dt);
  }
  return mag > 0 ? { x: mx / mag, y: my / mag } : null;
}

// Hunger, warmth and health: the slow squeeze that makes the day matter.
function drainVitals(player, world, dt) {
  const night = world.isNight();
  const nearFire = world.nearestFire(player.x, player.y, FIRE.warmRadius);
  const warm = Boolean(nearFire && nearFire.lit);
  player.hunger = Math.max(0, player.hunger - PLAYER.hungerDrain * (player.sprinting ? 1.8 : 1) * dt);
  if (night && !warm) {
    const drain = PLAYER.warmthNightDrain + (world.state.weather === 'rain' ? PLAYER.warmthRainDrain : 0);
    player.warmth = Math.max(0, player.warmth - drain * dt);
  } else if (warm) {
    player.warmth = Math.min(PLAYER.maxWarmth, player.warmth + PLAYER.warmthNearFire * dt);
  } else if (!night) {
    player.warmth = Math.min(PLAYER.maxWarmth, player.warmth + PLAYER.warmthDay * dt);
  }
  if (player.hunger <= 0) {
    player.hp -= PLAYER.starveDps * dt;
    if (Math.random() < dt * 0.5) world.toast('You are starving — eat berries or cooked meat (Q).');
  }
  if (player.warmth <= 0) {
    player.hp -= PLAYER.freezeDps * dt;
    if (Math.random() < dt * 0.5) world.toast('You are freezing — get to a campfire.');
  }
  if (player.hunger > 40 && player.warmth > 40 && player.hp > 0) {
    player.hp = Math.min(PLAYER.maxHp, player.hp + PLAYER.hpRegen * dt);
  }
  if (player.hp <= 0) {
    player.hp = 0;
    player.dead = true;
    return true;
  }
  return false;
}

export function updatePlayer(player, input, world, dt, events) {
  if (player.dead) return;
  player.swingCooldown = Math.max(0, player.swingCooldown - dt);
  player.swingTimer = Math.max(0, player.swingTimer - dt);
  player.rollCooldown = Math.max(0, player.rollCooldown - dt);
  player.hurtTimer = Math.max(0, player.hurtTimer - dt);

  // Aim follows the mouse (screen space is converted by the caller).
  if (input.aimX !== null && input.aimY !== null) {
    player.face = Math.atan2(input.aimY - player.y, input.aimX - player.x);
  }
  movePlayer(player, input, dt, events);
  collideWorld(player, world);
  if (drainVitals(player, world, dt)) events.push({ type: 'death' });
  if (player.torchLit && !player.tools.torch) player.torchLit = false;
}

// --- Wolves ----------------------------------------------------------------

export function spawnWolves(wolves, world, day, rand, player) {
  const count = Math.min(2 + day, 6);
  const px = player ? player.x : world.state.spawn.x;
  const py = player ? player.y : world.state.spawn.y;
  for (let i = 0; i < count; i += 1) {
    const angle = rand.range(0, Math.PI * 2);
    const dist = rand.range(460, 600);
    wolves.push({
      x: Math.max(40, Math.min(WORLD.width - 40, px + Math.cos(angle) * dist)),
      y: Math.max(40, Math.min(WORLD.height - 40, py + Math.sin(angle) * dist)),
      hp: WOLF.hp, state: 'stalk', attackTimer: 0, growlTimer: rand.range(1, 4),
      vx: 0, vy: 0, hitFlash: 0,
    });
  }
}

function stepWolf(w, player, world, dt, events) {
  const dx = player.x - w.x;
  const dy = player.y - w.y;
  const d = Math.hypot(dx, dy);
  const ux = dx / (d || 1);
  const uy = dy / (d || 1);
  if (w.growlTimer <= 0) {
    w.growlTimer = world.state.rand.range(3, 7);
    events.push({ type: 'growl', x: w.x, y: w.y });
  }
  const fire = world.nearestFire(w.x, w.y, WOLF.fireKeepOut);
  if (fire && fire.lit) {
    // A lit fire holds them at the edge of the light: back away from you.
    w.x -= ux * WOLF.speed * 0.5 * dt;
    w.y -= uy * WOLF.speed * 0.5 * dt;
    return;
  }
  if (d < WOLF.attackRange && w.attackTimer <= 0) {
    w.attackTimer = WOLF.attackCooldown;
    player.hp -= WOLF.damage;
    player.hurtTimer = 0.5;
    events.push({ type: 'hurt', x: player.x, y: player.y });
    if (player.hp <= 0) {
      player.hp = 0;
      player.dead = true;
      events.push({ type: 'death' });
    }
    return;
  }
  // Too far to smell you yet: stalk in slowly, so the threat always
  // arrives instead of standing idle out of sight.
  const closing = d > WOLF.senseRadius && w.state === 'stalk'
    ? WOLF.speed * 0.45
    : WOLF.speed * (d > 220 ? 1.12 : 1);
  if (d < WOLF.senseRadius || w.state === 'chase') w.state = 'chase';
  w.x += ux * closing * dt;
  w.y += uy * closing * dt;
  collideWorld(w, world);
}

export function updateWolves(wolves, player, world, dt, events) {
  const night = world.isNight();
  for (let i = wolves.length - 1; i >= 0; i -= 1) {
    const w = wolves[i];
    w.hitFlash = Math.max(0, w.hitFlash - dt);
    w.attackTimer = Math.max(0, w.attackTimer - dt);
    w.growlTimer -= dt;
    if (w.hp <= 0) {
      wolves.splice(i, 1);
      continue;
    }
    if (player.dead || !night) {
      // Wolves melt away at dawn.
      const dx = player.x - w.x;
      const dy = player.y - w.y;
      const d = Math.hypot(dx, dy);
      w.x += (Math.random() - 0.5) * 40 * dt;
      w.y += (Math.random() - 0.5) * 40 * dt;
      if (!night && d > 900) wolves.splice(i, 1);
      continue;
    }
    stepWolf(w, player, world, dt, events);
  }
}

// --- Rabbits ---------------------------------------------------------------

export function spawnRabbits(rabbits, world, rand) {
  for (let i = 0; i < 5; i += 1) {
    rabbits.push({
      x: rand.range(120, WORLD.width - 120),
      y: rand.range(120, WORLD.height - 120),
      hp: RABBIT.hp, vx: 0, vy: 0, wanderTimer: rand.range(1, 4), fleeing: false, hop: 0,
    });
  }
}

export function updateRabbits(rabbits, player, world, dt) {
  for (let i = rabbits.length - 1; i >= 0; i -= 1) {
    const r = rabbits[i];
    if (r.hp <= 0) {
      rabbits.splice(i, 1);
      continue;
    }
    const dx = r.x - player.x;
    const dy = r.y - player.y;
    const d = Math.hypot(dx, dy);
    r.wanderTimer -= dt;
    r.hop += dt;
    if (d < RABBIT.fleeRadius && !player.dead) {
      r.fleeing = true;
      r.vx = (dx / (d || 1)) * RABBIT.speed;
      r.vy = (dy / (d || 1)) * RABBIT.speed;
    } else if (r.wanderTimer <= 0) {
      r.fleeing = false;
      r.wanderTimer = world.state.rand.range(2, 5);
      const a = world.state.rand.range(0, Math.PI * 2);
      r.vx = Math.cos(a) * 40;
      r.vy = Math.sin(a) * 40;
    }
    r.x = Math.max(30, Math.min(WORLD.width - 30, r.x + r.vx * dt));
    r.y = Math.max(30, Math.min(WORLD.height - 30, r.y + r.vy * dt));
    if (r.fleeing) {
      r.vx *= 0.98;
      r.vy *= 0.98;
    }
  }
  // Keep the vale stocked: a new rabbit wanders in now and then by day.
  if (!world.isNight() && rabbits.length < 5 && world.state.rand.chance(0.002)) {
    spawnRabbits(rabbits, world, world.state.rand);
  }
}

export { DAY_TOTAL };
