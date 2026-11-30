// The vale itself: seeded generation of trees, rocks, bushes, grass and a
// pond, the day/night clock, weather, campfires and the beacon, and the
// ambient life (embers, leaves, fireflies, rain) that makes it feel like
// a place rather than a board.
import { WORLD, DAY_LENGTH, DAY_TOTAL, LIGHT_RAMP, PALETTE, FIRE } from './config.js';

// How many hits a tree or a rock takes before it is gone.
const TREE_HP = 3;
const ROCK_HP = 3;
const MAX_PARTICLES = 420;

// Scatter `count` things across the vale: not too close to the pond or the
// spawn, not too close to each other. Returns what was actually placed.
function scatter(rand, { count, margin, keepAway, minGap, make }) {
  const placed = [];
  let tries = 0;
  while (placed.length < count && tries < count * 30) {
    tries += 1;
    const x = rand.range(margin, WORLD.width - margin);
    const y = rand.range(margin, WORLD.height - margin);
    let clear = true;
    for (const zone of keepAway) {
      const dx = x - zone.x;
      const dy = y - zone.y;
      if (dx * dx + dy * dy < zone.r * zone.r) { clear = false; break; }
    }
    if (clear) {
      for (const other of placed) {
        const dx = x - other.x;
        const dy = y - other.y;
        if (dx * dx + dy * dy < minGap * minGap) { clear = false; break; }
      }
    }
    if (clear) placed.push(make(x, y));
  }
  return placed;
}

export function createWorld(rand) {
  const pond = { x: WORLD.width * 0.72, y: WORLD.height * 0.3, r: 150 };
  const spawn = { x: WORLD.width * 0.5, y: WORLD.height * 0.55 };
  const keepAway = [
    { x: pond.x, y: pond.y, r: pond.r + 60 },
    { x: spawn.x, y: spawn.y, r: 130 },
  ];

  const state = {
    rand,
    time: 0, // seconds since the first dawn
    day: 1,
    weather: 'clear',
    weatherTimer: 45,
    pond,
    spawn,
    trees: scatter(rand, { count: 150, margin: 60, keepAway, minGap: 52, make: (x, y) => ({
      x, y, hp: TREE_HP, maxHp: TREE_HP,
      kind: rand.chance(0.55) ? 'pine' : 'oak',
      sway: rand.range(0, Math.PI * 2),
      size: rand.range(0.85, 1.3),
    }) }),
    rocks: scatter(rand, { count: 42, margin: 60, keepAway, minGap: 70, make: (x, y) => ({
      x, y, hp: ROCK_HP, maxHp: ROCK_HP, size: rand.range(0.8, 1.35),
    }) }),
    bushes: scatter(rand, { count: 36, margin: 60, keepAway, minGap: 90, make: (x, y) => ({
      x, y, berries: rand.int(2, 4), maxBerries: 4, regrow: 0,
    }) }),
    grass: scatter(rand, { count: 90, margin: 40, keepAway, minGap: 34, make: (x, y) => ({
      x, y, fiber: 1, size: rand.range(0.7, 1.2),
    }) }),
    logs: scatter(rand, { count: 14, margin: 60, keepAway, minGap: 120, make: (x, y) => ({
      x, y, wood: rand.int(2, 3),
    }) }),
    // A few flower meadows, for colour against all that green.
    flowers: scatter(rand, { count: 60, margin: 40, keepAway, minGap: 30, make: (x, y) => ({
      x, y, color: rand.pick(['#e8a0b4', '#f2d06b', '#b48ae0', '#f2f2f2']),
    }) }),
    fires: [], // {x, y, kind: 'campfire'|'beacon', fuel, lit}
    particles: [], // {x, y, vx, vy, life, maxLife, kind, size, color}
    floats: [], // floating pickup text {x, y, text, life, color}
    toasts: [], // objective / event messages {text, life}
    beaconLit: false,
    beaconLitAt: -1,
    beaconLitDay: 0, // the day the beacon was lit; rescue comes the next dawn
    stats: { wood: 0, stone: 0, fiber: 0, berries: 0, meat: 0, gathered: 0, built: 0, kills: 0 },
  };

  function reset() {
    // A fresh vale from the same (continuing) random stream.
    const fresh = createWorld(rand);
    Object.assign(state, fresh.state);
    state.rand = rand;
  }

  function timeOfDay() {
    return state.time % DAY_TOTAL;
  }
  function isNight() {
    return timeOfDay() >= DAY_LENGTH;
  }
  // 1 is full daylight, 0 is deep night, with smooth dawn/dusk ramps.
  function lightLevel() {
    const t = timeOfDay();
    if (t < DAY_LENGTH - LIGHT_RAMP) return 1;
    if (t < DAY_LENGTH) return 1 - (t - (DAY_LENGTH - LIGHT_RAMP)) / LIGHT_RAMP;
    if (t < DAY_TOTAL - LIGHT_RAMP) return 0;
    return (t - (DAY_TOTAL - LIGHT_RAMP)) / LIGHT_RAMP;
  }

  function burnFires(dt) {
    for (const fire of state.fires) {
      if (fire.kind === 'campfire' && fire.lit) {
        fire.fuel -= dt;
        if (fire.fuel <= 0) {
          fire.lit = false;
          toast('Your campfire has burned out.');
        }
      }
    }
  }

  function regrowBerries(dt) {
    for (const bush of state.bushes) {
      if (bush.berries >= bush.maxBerries) continue;
      bush.regrow += dt;
      if (bush.regrow > 25) {
        bush.regrow = 0;
        bush.berries += 1;
      }
    }
  }

  function spawnAmbient() {
    if (rand.chance(0.5)) {
      for (const fire of state.fires) {
        if (!fire.lit) continue;
        state.particles.push({
          x: fire.x + rand.range(-14, 14), y: fire.y - 6,
          vx: rand.range(-6, 6), vy: rand.range(-34, -16),
          life: rand.range(0.6, 1.4), maxLife: 1.4,
          kind: 'ember', size: rand.range(1.5, 3.5),
          color: rand.pick([PALETTE.fireCore, PALETTE.fireMid, PALETTE.fireEdge]),
        });
      }
    }
    if (isNight() && rand.chance(0.35)) {
      state.particles.push({
        x: rand.range(0, WORLD.width), y: rand.range(0, WORLD.height),
        vx: rand.range(-8, 8), vy: rand.range(-6, 6),
        life: rand.range(1.5, 3), maxLife: 3,
        kind: 'firefly', size: 2, color: '#d8f79a',
      });
    }
    const raining = state.weather === 'rain' || state.weather === 'drizzle';
    if (raining && rand.chance(state.weather === 'rain' ? 0.9 : 0.4)) {
      state.particles.push({
        x: rand.range(0, WORLD.width), y: rand.range(-20, WORLD.height),
        vx: -30, vy: 420,
        life: 1.2, maxLife: 1.2, kind: 'rain', size: 1.5, color: '#9db8c9',
      });
    }
    if (rand.chance(0.12)) {
      state.particles.push({
        x: rand.range(0, WORLD.width), y: rand.range(0, WORLD.height),
        vx: rand.range(-14, -4), vy: rand.range(8, 20),
        life: rand.range(2, 4), maxLife: 4, kind: 'leaf', size: 2.5,
        color: rand.pick(['#7fae56', '#c9a227', '#8a6f3c']),
      });
    }
  }

  function ageEphemera(dt) {
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    if (state.particles.length > MAX_PARTICLES) {
      state.particles.splice(0, state.particles.length - MAX_PARTICLES);
    }
    for (let i = state.floats.length - 1; i >= 0; i -= 1) {
      const f = state.floats[i];
      f.life -= dt;
      f.y -= 26 * dt;
      if (f.life <= 0) state.floats.splice(i, 1);
    }
    for (let i = state.toasts.length - 1; i >= 0; i -= 1) {
      state.toasts[i].life -= dt;
      if (state.toasts[i].life <= 0) state.toasts.splice(i, 1);
    }
  }

  function step(dt) {
    state.time += dt;
    state.day = Math.floor(state.time / DAY_TOTAL) + 1;
    // The weather drifts every 40–70 seconds.
    state.weatherTimer -= dt;
    if (state.weatherTimer <= 0) {
      state.weatherTimer = rand.range(40, 70);
      const roll = rand.next();
      state.weather = roll < 0.6 ? 'clear' : roll < 0.85 ? 'drizzle' : 'rain';
    }
    burnFires(dt);
    regrowBerries(dt);
    spawnAmbient();
    ageEphemera(dt);
  }

  // Nearest living thing of a list, inside maxDist, or null.
  function nearest(list, x, y, maxDist, alive) {
    let best = null;
    let bestD = maxDist;
    for (const item of list) {
      if (alive && !alive(item)) continue;
      const dx = item.x - x;
      const dy = item.y - y;
      const d = Math.hypot(dx, dy);
      if (d < bestD) { bestD = d; best = item; }
    }
    return best;
  }
  const nearestTree = (x, y, maxDist) => nearest(state.trees, x, y, maxDist, (t) => t.hp > 0);
  const nearestRock = (x, y, maxDist) => nearest(state.rocks, x, y, maxDist, (r) => r.hp > 0);
  const nearestBush = (x, y, maxDist) => nearest(state.bushes, x, y, maxDist, (b) => b.berries > 0);
  const nearestGrass = (x, y, maxDist) => nearest(state.grass, x, y, maxDist, (g) => g.fiber > 0);
  const nearestLog = (x, y, maxDist) => nearest(state.logs, x, y, maxDist, (l) => l.wood > 0);
  const nearestFire = (x, y, maxDist) => nearest(state.fires, x, y, maxDist, null);

  function addFire(x, y, kind) {
    const fire = {
      x, y, kind,
      fuel: kind === 'campfire' ? FIRE.burnTime : 0,
      lit: kind === 'campfire',
    };
    state.fires.push(fire);
    state.stats.built += 1;
    return fire;
  }

  function toast(text) {
    // Saying the same thing twice is saying it once: refresh, don't stack.
    const same = state.toasts.find((t) => t.text === text);
    if (same) {
      same.life = 4.5;
      return;
    }
    state.toasts.push({ text, life: 4.5 });
    if (state.toasts.length > 3) state.toasts.shift();
  }

  function floatText(x, y, text, color) {
    state.floats.push({ x, y, text, life: 1.1, color: color || '#f2e3c2' });
  }

  return {
    state, reset, step, timeOfDay, isNight, lightLevel,
    nearestTree, nearestRock, nearestBush, nearestGrass, nearestLog, nearestFire,
    addFire, toast, floatText,
  };
}
