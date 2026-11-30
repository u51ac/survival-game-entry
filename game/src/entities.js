// The creatures of the vale: the forager you play, the ember wolves that
// hunt after dark, and the hares that feed you. Each one is plain data plus
// a step function; nothing here draws anything.

import { TUNE } from './config.js';
import { nearestFire } from './world.js';

export function spawnForager(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    face: -Math.PI / 2, // looking up the screen
    walkPhase: 0,
    moving: false,
    sprinting: false,
    hp: TUNE.forager.maxHealth,
    hunger: TUNE.forager.maxHunger,
    warmth: TUNE.forager.maxWarmth,
    swingT: 0, // time left in the current swing animation
    swingCd: 0,
    swingAngle: 0,
    rollT: 0,
    rollCd: 0,
    rollDx: 0,
    rollDy: 0,
    iframes: 0,
    dead: false,
  };
}

export function spawnWolf(x, y) {
  return {
    kind: 'wolf',
    x,
    y,
    vx: 0,
    vy: 0,
    hp: TUNE.wolf.health,
    state: 'stalk', // 'stalk' | 'windup' | 'lunge' | 'flee'
    stateT: 0,
    atkCd: 0,
    face: 0,
    stepPhase: Math.random() * 6,
    growlT: 0,
    dead: false,
  };
}

export function spawnHare(x, y) {
  return {
    kind: 'hare',
    x,
    y,
    vx: 0,
    vy: 0,
    hp: TUNE.hare.health,
    state: 'graze',
    stateT: Math.random() * 2,
    wanderA: 0,
    face: 0,
    hopPhase: Math.random() * 6,
    dead: false,
  };
}

/** Keep a body inside the vale, with a soft margin from the edge. */
function clampToVale(body, vale, margin = 24) {
  body.x = Math.max(margin, Math.min(vale.width - margin, body.x));
  body.y = Math.max(margin, Math.min(vale.height - margin, body.y));
}

function pushOutOfSolids(body, vale, radius) {
  for (const n of vale.nodes) {
    if (n.state !== 0) continue; // only standing nodes block
    const def = n.kind === 'pine' || n.kind === 'boulder';
    if (!def) continue;
    const dx = body.x - n.x;
    const dy = body.y - n.y;
    const d = Math.hypot(dx, dy);
    const min = radius + n.radius * 0.55;
    if (d > 0.01 && d < min) {
      body.x = n.x + (dx / d) * min;
      body.y = n.y + (dy / d) * min;
    }
  }
}

/**
 * Step the forager: movement, sprint, the dodge roll, swing timing, and the
 * slow drain of hunger and warmth. Returns nothing; the vitals are on the
 * forager itself. `nearFire` is the distance to the nearest lit fire, or
 * Infinity when none is lit.
 */
export function stepForager(p, keys, vale, dt, tools) {
  const F = TUNE.forager;
  p.swingCd = Math.max(0, p.swingCd - dt);
  p.rollCd = Math.max(0, p.rollCd - dt);
  p.iframes = Math.max(0, p.iframes - dt);

  const mv = keys.moveVector();
  const wantSprint = keys.isHeld('sprint') && (mv.x !== 0 || mv.y !== 0) && p.hunger > 5;
  p.sprinting = wantSprint;
  const speed = wantSprint ? F.sprintSpeed : F.walkSpeed;

  if (p.rollT > 0) {
    // A roll carries its own momentum and cannot be steered.
    p.rollT -= dt;
    p.x += p.rollDx * F.rollSpeed * dt;
    p.y += p.rollDy * F.rollSpeed * dt;
    p.walkPhase += dt * 14;
  } else {
    p.x += mv.x * speed * dt;
    p.y += mv.y * speed * dt;
    p.moving = mv.x !== 0 || mv.y !== 0;
    if (p.moving) p.walkPhase += dt * (wantSprint ? 13 : 9);
    if (keys.wasPressed('roll') && p.rollCd <= 0 && p.moving) {
      p.rollT = F.rollSeconds;
      p.rollCd = F.rollCooldown;
      p.iframes = Math.max(p.iframes, F.rollIframes);
      p.rollDx = mv.x;
      p.rollDy = mv.y;
      return 'rolled';
    }
  }

  // Face the mouse when idle or swinging; face travel while moving.
  if (p.swingT <= 0 && p.moving) {
    p.face = Math.atan2(mv.y, mv.x);
  }

  clampToVale(p, vale, F.radius + 6);
  pushOutOfSolids(p, vale, F.radius);

  // Hunger always drains; sprinting drains it faster.
  p.hunger = Math.max(0, p.hunger - F.hungerPerSec * dt - (wantSprint ? F.sprintHungerPerSec * dt : 0));
  if (p.hunger <= 0) {
    p.hp -= F.starvePerSec * dt;
  }

  // Warmth: the night chills, daylight and fire restore.
  const fire = nearestFire(vale, p.x, p.y);
  const nearFire = fire && fire.dist < F.fireWarmRadius;
  if (vale.phase === 'night') {
    if (nearFire) p.warmth = Math.min(F.maxWarmth, p.warmth + F.fireWarmPerSec * dt);
    else p.warmth = Math.max(0, p.warmth - F.nightChillPerSec * dt);
  } else {
    p.warmth = Math.min(F.maxWarmth, p.warmth + F.dayWarmPerSec * dt);
  }
  if (p.warmth <= 0) {
    p.hp -= F.freezePerSec * dt;
  }
  if (nearFire && p.hp < F.maxHealth) {
    p.hp = Math.min(F.maxHealth, p.hp + F.healPerSecNearFire * dt);
  }

  if (p.swingT > 0) p.swingT -= dt;
  if (p.hp <= 0) {
    p.hp = 0;
    p.dead = true;
  }
  return null;
}

/** Start a swing toward a world point; returns false while on cooldown. */
export function beginSwing(p, wx, wy) {
  if (p.swingCd > 0 || p.rollT > 0) return false;
  p.swingAngle = Math.atan2(wy - p.y, wx - p.x);
  p.face = p.swingAngle;
  p.swingT = TUNE.forager.swingSeconds;
  p.swingCd = TUNE.forager.swingCooldown;
  return true;
}

/**
 * What the swing hits: the first node or creature inside the arc and reach.
 * The caller applies the damage/yield; this only picks the target.
 */
export function swingTarget(p, vale, wolves, hares) {
  const F = TUNE.forager;
  const reach = F.swingReach;
  const arc = F.swingArc / 2;
  let best = null;
  let bestScore = Infinity;
  const consider = (obj, radius, kind) => {
    const dx = obj.x - p.x;
    const dy = obj.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d > reach + radius) return;
    let da = Math.atan2(dy, dx) - p.swingAngle;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    if (Math.abs(da) > arc) return;
    const score = d - radius;
    if (score < bestScore) {
      bestScore = score;
      best = { kind, obj, dist: d };
    }
  };
  for (const n of vale.nodes) {
    if (n.state !== 0) continue;
    consider(n, n.radius * 0.5, 'node');
  }
  for (const w of wolves) if (!w.dead) consider(w, 20, 'wolf');
  for (const h of hares) if (!h.dead) consider(h, 12, 'hare');
  return best;
}

// ---- wolves ----
// A wolf stalks at a distance, winds up, then lunges. It will not cross a
// campfire's glow, and at dawn it gives up and runs for the treeline.

export function stepWolf(w, p, vale, dt, sfx) {
  const W = TUNE.wolf;
  w.atkCd = Math.max(0, w.atkCd - dt);
  w.growlT = Math.max(0, w.growlT - dt);
  w.stateT += dt;
  w.stepPhase += dt * 8;

  const dx = p.x - w.x;
  const dy = p.y - w.y;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;

  const fire = nearestFire(vale, w.x, w.y);
  const fireClose = fire && fire.dist < W.fireKeepAway;

  if (vale.phase === 'day') {
    // Dawn breaks the hunt: run away from the forager, then vanish.
    w.state = 'flee';
    w.x += -ux * W.speed * 1.15 * dt;
    w.y += -uy * W.speed * 1.15 * dt;
    w.face = Math.atan2(-uy, -ux);
    if (dist > 900) w.dead = true; // quietly despawned far away
    clampToVale(w, vale, 20);
    return null;
  }

  if (w.state === 'flee') w.state = 'stalk';

  if (w.state === 'stalk') {
    if (fireClose) {
      // Circle the fire's edge instead of crossing it.
      const fx = fire.fire.x - w.x;
      const fy = fire.fire.y - w.y;
      const fd = Math.hypot(fx, fy) || 1;
      const tx = -fy / fd;
      const ty = fx / fd;
      w.x += tx * W.speed * 0.7 * dt;
      w.y += ty * W.speed * 0.7 * dt;
      w.face = Math.atan2(uy, ux);
    } else if (dist > W.attackRange + 26) {
      w.x += ux * W.speed * dt;
      w.y += uy * W.speed * dt;
      w.face = Math.atan2(uy, ux);
    } else {
      w.state = 'windup';
      w.stateT = 0;
      if (w.growlT <= 0) {
        w.growlT = 2.5;
        if (sfx) sfx.growl();
      }
    }
  } else if (w.state === 'windup') {
    // Crouch low, then go.
    if (w.stateT >= W.lungeWindup) {
      w.state = 'lunge';
      w.stateT = 0;
      w.vx = ux * W.lungeSpeed;
      w.vy = uy * W.lungeSpeed;
    }
  } else if (w.state === 'lunge') {
    w.x += w.vx * dt;
    w.y += w.vy * dt;
    if (dist < W.attackRange + 8 && w.atkCd <= 0 && p.iframes <= 0 && !p.dead) {
      w.atkCd = W.attackCooldown;
      return { hit: true, damage: W.attackDamage };
    }
    if (w.stateT >= W.lungeSeconds) {
      w.state = 'stalk';
      w.stateT = 0;
      w.atkCd = Math.max(w.atkCd, 0.5);
    }
  }

  clampToVale(w, vale, 20);
  return null;
}

export function hurtWolf(w, damage) {
  w.hp -= damage;
  if (w.hp <= 0) {
    w.hp = 0;
    w.dead = true;
    return true;
  }
  // A wounded wolf backs off a little before it comes back.
  w.state = 'stalk';
  w.stateT = 0;
  return false;
}

// ---- hares ----
// A hare grazes, wanders, and bolts the moment anything comes close. It is
// the only meat that moves.

export function stepHare(h, p, vale, dt) {
  const H = TUNE.hare;
  h.stateT += dt;
  h.hopPhase += dt * 10;
  const dx = p.x - h.x;
  const dy = p.y - h.y;
  const dist = Math.hypot(dx, dy) || 1;

  if (dist < H.fleeRadius) {
    h.state = 'flee';
    h.stateT = 0;
  }
  if (h.state === 'flee') {
    h.x += (-dx / dist) * H.fleeSpeed * dt;
    h.y += (-dy / dist) * H.fleeSpeed * dt;
    h.face = Math.atan2(-dy, -dx);
    if (dist > H.fleeRadius * 1.6) {
      h.state = 'graze';
      h.stateT = 0;
    }
  } else if (h.state === 'graze') {
    if (h.stateT > H.wanderSeconds) {
      h.state = 'wander';
      h.stateT = 0;
      h.wanderA = Math.random() * Math.PI * 2;
    }
  } else if (h.state === 'wander') {
    h.x += Math.cos(h.wanderA) * H.speed * 0.55 * dt;
    h.y += Math.sin(h.wanderA) * H.speed * 0.55 * dt;
    h.face = h.wanderA;
    if (h.stateT > 1.4) {
      h.state = 'graze';
      h.stateT = 0;
    }
  }
  clampToVale(h, vale, 16);
}

export function hurtHare(h, damage) {
  h.hp -= damage;
  if (h.hp <= 0) {
    h.hp = 0;
    h.dead = true;
    return true;
  }
  h.state = 'flee';
  h.stateT = 0;
  return false;
}
