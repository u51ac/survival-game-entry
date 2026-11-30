// Emberwood — tuning table. Every number the game balances on lives here so
// the rest of the code reads like rules, not arithmetic.

export const TUNE = {
  // The vale itself.
  vale: {
    width: 3600,
    height: 2600,
    clearing: { x: 1800, y: 1300, r: 340 }, // the open meadow at the middle
    counts: { pine: 90, boulder: 46, tuft: 70, bramble: 34, hare: 9 },
    minGap: 90, // nodes keep at least this far apart when scattered
  },

  // The clock: how long light lasts, and how long the dark does.
  clock: {
    daySeconds: 150,
    nightSeconds: 75,
    dawnGraceSeconds: 12, // wolves melt away for this long after sunrise
  },

  // The forager's body and stride.
  forager: {
    walkSpeed: 205,
    sprintSpeed: 305,
    sprintHungerPerSec: 1.6,
    rollSpeed: 560,
    rollSeconds: 0.28,
    rollCooldown: 1.1,
    rollIframes: 0.45,
    radius: 17,
    maxHealth: 100,
    maxHunger: 100,
    maxWarmth: 100,
    hungerPerSec: 0.55,
    starvePerSec: 2.2, // health lost while hunger sits at zero
    freezePerSec: 2.6, // health lost while warmth sits at zero
    nightChillPerSec: 3.4, // warmth lost at night, away from a fire
    dayWarmPerSec: 6.0, // warmth recovered in daylight
    fireWarmPerSec: 14.0, // warmth recovered beside a lit fire
    fireWarmRadius: 300,
    torchWarmRadius: 0, // a torch lights the way; it does not warm you
    healPerSecNearFire: 1.2,
    swingArc: 1.9, // radians of the tool's arc
    swingReach: 86,
    swingSeconds: 0.34,
    swingCooldown: 0.42,
    chopPower: 1, // hits of damage a bare swing does to a node
    attackPower: 12, // damage a bare swing does to a creature
    gatherRadius: 74, // how close E reaches
    eatBerry: 14,
    eatCooked: 38,
    eatRaw: 7,
    bandageHeal: 30,
  },

  // What each harvest gives, and how tools improve it.
  harvest: {
    pineWood: 3,
    pineWoodHatchet: 5,
    pineHits: 3,
    boulderStone: 3,
    boulderStonePick: 5,
    boulderHits: 3,
    tuftFiber: 2,
    brambleBerry: 3,
    hareMeat: 2,
    regrowSeconds: 55, // a spent node grows back after this long
    saplingSeconds: 14, // a regrown node is small and ungatherable this long
  },

  // Ember wolves: the night's threat.
  wolf: {
    spawnAtDusk: 2, // plus one per day survived
    maxPack: 6,
    speed: 168,
    lungeSpeed: 330,
    lungeSeconds: 0.5,
    lungeWindup: 0.55,
    attackRange: 46,
    attackDamage: 13,
    attackCooldown: 1.3,
    health: 42,
    fireKeepAway: 235, // wolves will not step inside this of a lit fire
    torchKeepAway: 120, // a lit torch buys a little room too
    warnRadius: 420, // HUD warns when a wolf is inside this
    howlSeconds: 6,
  },

  // Hares: skittish, edible, and the only meat on the hoof.
  hare: {
    speed: 150,
    fleeSpeed: 235,
    fleeRadius: 190,
    wanderSeconds: 3.2,
    health: 12,
  },

  // Crafting costs. The beacon is the long goal; everything else is a step.
  craft: {
    campfire: { wood: 5, stone: 3 },
    hatchet: { wood: 4, stone: 2 },
    stonepick: { wood: 3, stone: 4 },
    spear: { wood: 3, stone: 2, fiber: 2 },
    torch: { wood: 2, fiber: 2 },
    bandage: { fiber: 2, berry: 1 },
    cooked: { meat: 1 },
    beacon: { wood: 20, stone: 10, fiber: 8 },
  },

  // Light: how far each flame reaches, and how it breathes.
  light: {
    fireRadius: 250,
    torchRadius: 175,
    beaconRadius: 330,
    flickerHz: 7,
    flickerAmp: 0.13,
    nightDarkness: 0.82, // how black the night overlay gets
    duskDarkness: 0.45,
  },

  // The camera never shows past the vale's edge.
  camera: { lookahead: 26, smooth: 7.5 },
};

// The keys of a fresh inventory, so every file agrees on the spelling.
export const EMPTY_PACK = Object.freeze({
  wood: 0,
  stone: 0,
  fiber: 0,
  berry: 0,
  meat: 0,
  cooked: 0,
});

export const PACK_LABELS = Object.freeze({
  wood: 'Wood',
  stone: 'Stone',
  fiber: 'Fiber',
  berry: 'Berries',
  meat: 'Raw meat',
  cooked: 'Cooked meat',
});
