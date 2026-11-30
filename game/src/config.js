// Emberwood — every tunable number in one place.
//
// Nothing else in the game hard-codes a balance value: speeds, costs,
// drains and damage all live here, so tuning the game means editing this
// file and nothing else. Values are seconds, pixels or points-per-second
// unless a comment says otherwise.

export const STEP = 1 / 60; // fixed simulation step

export const WORLD = { width: 2600, height: 1900 };
export const VIEW = { width: 1280, height: 800 };

// One full day: a long bright stretch to gather in, a shorter dark stretch
// to survive through.
export const DAY_LENGTH = 150;
export const NIGHT_LENGTH = 75;
export const DAY_TOTAL = DAY_LENGTH + NIGHT_LENGTH;

// Dawn and dusk each fade over this many seconds.
export const LIGHT_RAMP = 12;

// The forager.
export const PLAYER = {
  radius: 16,
  walkSpeed: 205,
  sprintSpeed: 300,
  sprintStamina: 26, // stamina burned per second of sprinting
  rollSpeed: 460,
  rollTime: 0.32,
  rollCooldown: 0.9,
  rollStamina: 12, // stamina spent on one dodge-roll
  reach: 92, // how far a swing or a gather reaches
  swingTime: 0.34,
  swingCooldown: 0.42,
  maxHp: 100,
  maxHunger: 100,
  maxWarmth: 100,
  maxStamina: 100,
  staminaRegen: 14, // per second while not sprinting or rolling
  hungerDrain: 0.55, // per second; x1.8 while sprinting
  warmthNightDrain: 1.5, // per second at night, away from fire
  warmthRainDrain: 0.8, // extra per second in rain at night
  warmthNearFire: 12, // regained per second beside a lit fire
  warmthDay: 3, // regained per second in daylight
  hpRegen: 1.6, // per second while fed and warm
  starveDps: 2.2,
  freezeDps: 2.6,
  // Eating.
  berryHunger: 14,
  cookedHunger: 35,
  bandageHeal: 30,
};

// Fire: how long a campfire burns, and what feeding it buys.
export const FIRE = {
  burnTime: 300, // seconds a fresh campfire lasts
  relightFuel: 120, // seconds a relit fire starts with
  feedFuel: 90, // seconds one fed log adds
  maxFuel: 300,
  warmRadius: 150, // distance that counts as "by the fire"
  lightRadius: 230,
  beaconLightRadius: 320,
};

// Tools: damage, chopping power, mining power, extra reach, swing speed.
// Hands can fight, but they cannot fell a tree or crack a rock.
export const TOOLS = {
  hands: { name: 'Hands', damage: 6, chop: 0, mine: 0, range: 0, speed: 1 },
  hatchet: { name: 'Hatchet', damage: 14, chop: 2, mine: 0, range: 6, speed: 1.25 },
  pick: { name: 'Stone Pick', damage: 10, chop: 0, mine: 2, range: 4, speed: 1.1 },
  spear: { name: 'Spear', damage: 24, chop: 0, mine: 0, range: 26, speed: 0.8 },
};

// Every craftable thing. `needsFire` means a lit campfire must be close.
export const RECIPES = [
  { id: 'campfire', name: 'Campfire', cost: { wood: 5, stone: 3 }, desc: 'Light, warmth, cooks meat. Burns all night.' },
  { id: 'torch', name: 'Torch', cost: { wood: 2, fiber: 1 }, desc: 'Portable light. Keeps the dark back.' },
  { id: 'hatchet', name: 'Hatchet', cost: { wood: 3, stone: 2 }, desc: 'Fells trees in half the swings.' },
  { id: 'pick', name: 'Stone Pick', cost: { wood: 3, stone: 3 }, desc: 'Cracks rocks open for stone.' },
  { id: 'spear', name: 'Spear', cost: { wood: 4, fiber: 2 }, desc: 'Long reach, heavy bite. Good for wolves.' },
  { id: 'bandage', name: 'Bandage', cost: { fiber: 3 }, desc: 'Woven fiber. Restores 30 health.' },
  { id: 'cooked', name: 'Cooked Meat', cost: { meat: 1 }, needsFire: true, desc: 'Roast raw meat at a campfire. +35 hunger.' },
  { id: 'beacon', name: 'Signal Beacon', cost: { wood: 20, stone: 10, fiber: 8 }, desc: 'Light it at dawn and the rescue boat comes. Win the game.' },
];

// What the vale gives you, and the colour each one wears in the HUD.
export const ITEMS = {
  wood: { name: 'Wood', color: '#b07a45' },
  stone: { name: 'Stone', color: '#9aa3ad' },
  fiber: { name: 'Fiber', color: '#c9d67a' },
  berry: { name: 'Berries', color: '#e05a7a' },
  meat: { name: 'Raw Meat', color: '#d97b6c' },
  cooked: { name: 'Cooked Meat', color: '#e8a04c' },
};

// Yields: what one felled tree, cracked rock, cut tuft or kill is worth.
export const YIELDS = {
  treeWood: 3,
  rockStone: 3,
  grassFiber: 2,
  wolfMeat: 2,
  rabbitMeat: 1,
};

// The threat. Wolves grow more numerous with each night; rabbits are
// daytime prey that bolt when you get close.
export const WOLF = {
  radius: 15,
  hp: 42,
  speed: 178,
  damage: 11,
  attackRange: 34,
  attackCooldown: 1.1,
  senseRadius: 560, // inside this, a wolf knows where you are
  fireKeepOut: 170, // a lit fire holds them at least this far off
};
export const RABBIT = { radius: 10, hp: 12, speed: 150, fleeRadius: 190 };

// Local storage keys. The save key is reserved for a future continue feature.
export const BEST_KEY = 'emberwood-best-days';
export const SAVE_KEY = 'emberwood-save-v1';

// One dusk-to-dawn family of colours, shared by the world and the HUD so
// the two read as the same game.
export const PALETTE = {
  grassDay: '#5d8a4a',
  grassDusk: '#7a6a44',
  grassNight: '#2c3d33',
  dirt: '#8a6a48',
  water: '#3f7d8c',
  waterNight: '#1d3a4a',
  pine: '#2f6b3a',
  pineNight: '#1c3d28',
  trunk: '#6b4a2f',
  rock: '#8d949c',
  rockNight: '#565e66',
  berry: '#e05a7a',
  fireCore: '#ffd27a',
  fireMid: '#ff9a3d',
  fireEdge: '#e85d2a',
  wolf: '#3a3f4a',
  wolfEye: '#ffb347',
  playerCloak: '#c96f2e',
  playerHood: '#8a4a1d',
  hudWood: '#3a2a1a',
  hudParchment: '#f2e3c2',
};
