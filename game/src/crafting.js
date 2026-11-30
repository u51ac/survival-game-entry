// Crafting: eight recipes, one panel, and the objective they all serve.
// A recipe knows its cost, its blurb, and what it does when made. The panel
// is drawn by render.js; this file only decides what is possible.

import { TUNE, PACK_LABELS } from './config.js';
import { addBeacon, addCampfire, nearestFire } from './world.js';

export const BLUEPRINTS = [
  {
    id: 'campfire',
    name: 'Campfire',
    blurb: 'Warmth and light. Wolves keep their distance, and meat cooks here.',
    cost: TUNE.craft.campfire,
    needsFire: false,
    key: '1',
  },
  {
    id: 'hatchet',
    name: 'Hatchet',
    blurb: 'A stone head on a pine haft. Fells trees in fewer swings, more wood.',
    cost: TUNE.craft.hatchet,
    needsFire: false,
    key: '2',
  },
  {
    id: 'stonepick',
    name: 'Stone Pick',
    blurb: 'Cracks boulders faster and shakes loose more stone per rock.',
    cost: TUNE.craft.stonepick,
    needsFire: false,
    key: '3',
  },
  {
    id: 'spear',
    name: 'Spear',
    blurb: 'Longer reach, harder hits. The only honest answer to a wolf.',
    cost: TUNE.craft.spear,
    needsFire: false,
    key: '4',
  },
  {
    id: 'torch',
    name: 'Torch',
    blurb: 'A pine brand wrapped in fiber. Carry your own light into the dark.',
    cost: TUNE.craft.torch,
    needsFire: false,
    key: '5',
  },
  {
    id: 'bandage',
    name: 'Bandages',
    blurb: 'Fiber and berry poultice. Press B (or craft here) to bind a wound.',
    cost: TUNE.craft.bandage,
    needsFire: false,
    key: '6',
  },
  {
    id: 'cooked',
    name: 'Cooked Meat',
    blurb: 'Roast raw meat over a lit campfire. Fills you far better than berries.',
    cost: TUNE.craft.cooked,
    needsFire: true,
    key: '7',
  },
  {
    id: 'beacon',
    name: 'Signal Beacon',
    blurb: 'A tall pyre of wood and stone. Light it with E, then live to dawn.',
    cost: TUNE.craft.beacon,
    needsFire: false,
    key: '8',
  },
];

export function blueprintById(id) {
  return BLUEPRINTS.find((b) => b.id === id) || null;
}

export function costText(cost) {
  return Object.entries(cost)
    .map(([k, v]) => `${v} ${PACK_LABELS[k] ?? k}`)
    .join(' · ');
}

function payFor(inv, cost) {
  for (const [k, v] of Object.entries(cost)) {
    if ((inv[k] ?? 0) < v) return false;
  }
  for (const [k, v] of Object.entries(cost)) inv[k] -= v;
  return true;
}

/**
 * Why a recipe cannot be made right now, or null when it can. The panel
 * shows this reason beside the recipe, so the player is never guessing.
 */
export function blockedReason(game, bp) {
  const inv = game.inv;
  for (const [k, v] of Object.entries(bp.cost)) {
    if ((inv[k] ?? 0) < v) return `Need ${v - (inv[k] ?? 0)} more ${PACK_LABELS[k] ?? k}`;
  }
  if (bp.id === 'hatchet' && game.tools.hatchet) return 'Already made';
  if (bp.id === 'stonepick' && game.tools.pick) return 'Already made';
  if (bp.id === 'spear' && game.tools.spear) return 'Already made';
  if (bp.id === 'torch' && game.tools.torch) return 'Already lit';
  if (bp.id === 'beacon' && game.beacon) return 'Beacon already raised';
  if (bp.needsFire) {
    const near = nearestFire(game.vale, game.forager.x, game.forager.y);
    if (!near || near.dist > 320) return 'Needs a lit campfire nearby';
  }
  if (bp.id === 'bandage' && game.forager.hp >= TUNE.forager.maxHealth) return 'Already at full health';
  return null;
}

export function canCraft(game, bp) {
  return blockedReason(game, bp) === null;
}

/**
 * Make one recipe. Returns a message for the toast line, or null when the
 * recipe was blocked (the panel already showed why).
 */
export function craftOne(game, id) {
  const bp = blueprintById(id);
  if (!bp) return null;
  const why = blockedReason(game, bp);
  if (why) return null;
  if (!payFor(game.inv, bp.cost)) return null;

  const p = game.forager;
  switch (bp.id) {
    case 'campfire': {
      const f = addCampfire(game.vale, p.x + Math.cos(p.face) * 52, p.y + Math.sin(p.face) * 52);
      game.stats.built += 1;
      return `Campfire lit — stay close when the dark comes`;
    }
    case 'hatchet':
      game.tools.hatchet = true;
      game.stats.built += 1;
      return 'Hatchet made — trees fall faster now';
    case 'stonepick':
      game.tools.pick = true;
      game.stats.built += 1;
      return 'Stone pick made — boulders crack open';
    case 'spear':
      game.tools.spear = true;
      game.stats.built += 1;
      return 'Spear made — keep the wolves at arm\u2019s length';
    case 'torch':
      game.tools.torch = true;
      game.stats.built += 1;
      return 'Torch lit — the dark is a little smaller now';
    case 'bandage':
      p.hp = Math.min(TUNE.forager.maxHealth, p.hp + TUNE.forager.bandageHeal);
      return `Bandaged +${TUNE.forager.bandageHeal} health`;
    case 'cooked':
      game.inv.cooked += 1;
      return 'Meat roasted — eat it with Q when you are hungry';
    case 'beacon': {
      const b = addBeacon(game.vale, p.x + Math.cos(p.face) * 70, p.y + Math.sin(p.face) * 70);
      game.beacon = { fire: b, lit: false, litDay: 0 };
      game.stats.built += 1;
      return 'Beacon raised — light it with E, then survive to dawn';
    }
    default:
      return null;
  }
}
