// The vale: its ground, its clock, its weather, and the things that grow in
// it. World code owns placement and regrowth; the player and the creatures
// only ever ask it questions ("what is near me?").

import { TUNE } from './config.js';
import { makeRng } from './random.js';

// What a harvest node looks like while it is alive, spent, or still a sprout.
export const NODE_STATE = Object.freeze({ READY: 0, SPENT: 1, SAPLING: 2 });

const NODE_DEFS = {
  pine: { hits: TUNE.harvest.pineHits, radius: 26, solid: true },
  boulder: { hits: TUNE.harvest.boulderHits, radius: 30, solid: true },
  tuft: { hits: 1, radius: 18, solid: false },
  bramble: { hits: 1, radius: 20, solid: false },
};

export function buildVale(seed) {
  const rng = makeRng(seed);
  const vale = {
    seed,
    rng,
    width: TUNE.vale.width,
    height: TUNE.vale.height,
    clock: 8, // seconds into the current day or night
    day: 1,
    phase: 'day', // 'day' | 'night'
    fires: [], // {x, y, fuel, kind: 'camp' | 'beacon', lit}
    rain: 0, // 0 dry .. 1 pouring
    rainTarget: 0,
    embers: [], // drifting night motes, purely visual
    elapsed: 0,
    duskHowled: false,
  };
  vale.nodes = scatterNodes(vale);
  for (let i = 0; i < 40; i++) {
    vale.embers.push({
      x: rng.range(0, vale.width),
      y: rng.range(0, vale.height),
      drift: rng.range(6, 22),
      phase: rng.range(0, Math.PI * 2),
      size: rng.range(1.5, 3.2),
    });
  }
  return vale;
}

function farEnough(list, x, y, gap) {
  for (const n of list) {
    const dx = n.x - x;
    const dy = n.y - y;
    if (dx * dx + dy * dy < gap * gap) return false;
  }
  return true;
}

function scatterNodes(vale) {
  const rng = vale.rng;
  const nodes = [];
  const c = TUNE.vale.clearing;
  const kinds = ['pine', 'boulder', 'tuft', 'bramble'];
  const counts = {
    pine: TUNE.vale.counts.pine,
    boulder: TUNE.vale.counts.boulder,
    tuft: TUNE.vale.counts.tuft,
    bramble: TUNE.vale.counts.bramble,
  };
  for (const kind of kinds) {
    let placed = 0;
    let tries = 0;
    while (placed < counts[kind] && tries < counts[kind] * 30) {
      tries++;
      const x = rng.range(90, vale.width - 90);
      const y = rng.range(90, vale.height - 90);
      const dc = Math.hypot(x - c.x, y - c.y);
      if (dc < c.r + 40 && kind !== 'tuft') continue; // keep the clearing open
      if (!farEnough(nodes, x, y, TUNE.vale.minGap)) continue;
      const def = NODE_DEFS[kind];
      nodes.push({
        kind,
        x,
        y,
        hp: def.hits,
        maxHp: def.hits,
        radius: def.radius * rng.range(0.85, 1.2),
        state: NODE_STATE.READY,
        regrow: 0,
        sway: rng.range(0, Math.PI * 2),
        tint: rng.range(-8, 8),
      });
      placed++;
    }
  }
  return nodes;
}

/** 0 = high noon, 1 = dead of night. Smooth through dawn and dusk. */
export function darknessOf(vale) {
  const { daySeconds, nightSeconds } = TUNE.clock;
  if (vale.phase === 'day') {
    const t = vale.clock / daySeconds;
    if (t < 0.8) return 0;
    return TUNE.light.duskDarkness * ((t - 0.8) / 0.2);
  }
  const t = vale.clock / nightSeconds;
  if (t > 0.92) return TUNE.light.nightDarkness * (1 - (t - 0.92) / 0.08) + TUNE.light.duskDarkness * ((t - 0.92) / 0.08);
  return TUNE.light.nightDarkness;
}

export function isNight(vale) {
  return vale.phase === 'night';
}

/** Seconds of daylight left, or of night left, for the clock face. */
export function phaseLeft(vale) {
  const total = vale.phase === 'day' ? TUNE.clock.daySeconds : TUNE.clock.nightSeconds;
  return Math.max(0, total - vale.clock);
}

/**
 * Advance the clock. Returns an object naming what changed this frame:
 * `{ dusk: true }` when night just fell, `{ dawn: true }` at sunrise.
 */
export function advanceClock(vale, dt) {
  vale.clock += dt;
  vale.elapsed += dt;
  const total = vale.phase === 'day' ? TUNE.clock.daySeconds : TUNE.clock.nightSeconds;
  if (vale.clock < total) return {};
  vale.clock = 0;
  if (vale.phase === 'day') {
    vale.phase = 'night';
    vale.duskHowled = false;
    return { dusk: true };
  }
  vale.phase = 'day';
  vale.day += 1;
  return { dawn: true, day: vale.day };
}

/** Rain drifts toward its target; a new target is picked every so often. */
export function driftWeather(vale, dt) {
  vale.rain += (vale.rainTarget - vale.rain) * Math.min(1, dt * 0.2);
  if (vale.rng.chance(dt * 0.02)) {
    vale.rainTarget = vale.rng.pick([0, 0, 0.25, 0.45, 0.7]);
  }
  for (const e of vale.embers) {
    e.x += e.drift * dt * 0.4;
    e.y += Math.sin(vale.elapsed * 0.7 + e.phase) * 6 * dt;
    if (e.x > vale.width + 10) e.x = -10;
  }
}

/** Spent nodes grow back; saplings grow up. */
export function regrowVale(vale, dt) {
  for (const n of vale.nodes) {
    if (n.state === NODE_STATE.SPENT) {
      n.regrow -= dt;
      if (n.regrow <= 0) {
        n.state = NODE_STATE.SAPLING;
        n.regrow = TUNE.harvest.saplingSeconds;
      }
    } else if (n.state === NODE_STATE.SAPLING) {
      n.regrow -= dt;
      if (n.regrow <= 0) {
        n.state = NODE_STATE.READY;
        n.hp = n.maxHp;
      }
    }
  }
  // Campfires burn down; a beacon's fire never dies once lit.
  for (const f of vale.fires) {
    if (f.kind === 'camp' && f.lit) {
      f.fuel -= dt;
      if (f.fuel <= 0) {
        f.lit = false;
        f.fuel = 0;
      }
    }
  }
}

/** The nearest lit fire to a point, and how far, or null when none is lit. */
export function nearestFire(vale, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const f of vale.fires) {
    if (!f.lit) continue;
    const d = Math.hypot(f.x - x, f.y - y);
    if (d < bestD) {
      bestD = d;
      best = f;
    }
  }
  return best ? { fire: best, dist: bestD } : null;
}

/** The nearest gatherable node of the given kinds inside a radius. */
export function nearestNode(vale, x, y, radius, kinds) {
  let best = null;
  let bestD = Infinity;
  for (const n of vale.nodes) {
    if (n.state !== NODE_STATE.READY) continue;
    if (kinds && !kinds.includes(n.kind)) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < radius + n.radius && d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best ? { node: best, dist: bestD } : null;
}

/** A node gives up its yield and goes spent; returns what came out of it. */
export function harvestNode(vale, node, tools) {
  const out = {};
  if (node.kind === 'pine') {
    out.wood = tools.hatchet ? TUNE.harvest.pineWoodHatchet : TUNE.harvest.pineWood;
  } else if (node.kind === 'boulder') {
    out.stone = tools.pick ? TUNE.harvest.boulderStonePick : TUNE.harvest.boulderStone;
  } else if (node.kind === 'tuft') {
    out.fiber = TUNE.harvest.tuftFiber;
  } else if (node.kind === 'bramble') {
    out.berry = TUNE.harvest.brambleBerry;
  }
  node.hp -= 1;
  if (node.hp <= 0) {
    node.state = NODE_STATE.SPENT;
    node.regrow = TUNE.harvest.regrowSeconds;
  }
  return out;
}

/** Strike a node with the tool: returns the yield when the node breaks. */
export function strikeNode(vale, node, tools) {
  const power = node.kind === 'pine' && tools.hatchet ? 2
    : node.kind === 'boulder' && tools.pick ? 2
    : TUNE.forager.chopPower;
  node.hp -= power;
  if (node.hp > 0) return {};
  const out = {};
  if (node.kind === 'pine') out.wood = tools.hatchet ? TUNE.harvest.pineWoodHatchet : TUNE.harvest.pineWood;
  if (node.kind === 'boulder') out.stone = tools.pick ? TUNE.harvest.boulderStonePick : TUNE.harvest.boulderStone;
  if (node.kind === 'tuft') out.fiber = TUNE.harvest.tuftFiber;
  if (node.kind === 'bramble') out.berry = TUNE.harvest.brambleBerry;
  node.state = NODE_STATE.SPENT;
  node.regrow = TUNE.harvest.regrowSeconds;
  return out;
}

export function addCampfire(vale, x, y) {
  const fire = { x, y, kind: 'camp', lit: true, fuel: 240, phase: vale.rng.range(0, 6) };
  vale.fires.push(fire);
  return fire;
}

export function addBeacon(vale, x, y) {
  const fire = { x, y, kind: 'beacon', lit: false, fuel: Infinity, phase: vale.rng.range(0, 6) };
  vale.fires.push(fire);
  return fire;
}

export function removeFire(vale, fire) {
  const i = vale.fires.indexOf(fire);
  if (i >= 0) vale.fires.splice(i, 1);
}
