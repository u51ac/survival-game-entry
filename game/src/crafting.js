// Crafting: what the forager's hands can make from the vale, and the
// one-line objective that tells the player what matters next. Every recipe
// spends one resource to answer a danger — a fire for the cold, a spear
// for the wolves, a beacon for the way home.
import { RECIPES, ITEMS, PLAYER } from './config.js';

export { RECIPES };

// Where a built thing appears: a short step in front of the forager.
function buildSpot(player, distance) {
  return {
    x: player.x + Math.cos(player.face) * distance,
    y: player.y + Math.sin(player.face) * distance,
  };
}

// What each recipe does once its cost is paid. Structures land in the
// world; tools join the hotbar; food and bandages apply at once.
const EFFECTS = {
  campfire(player, world, events) {
    const spot = buildSpot(player, 64);
    world.addFire(spot.x, spot.y, 'campfire');
    world.toast('Campfire built — its light holds the night back.');
    events.push({ type: 'build', x: spot.x, y: spot.y });
  },
  beacon(player, world, events) {
    const spot = buildSpot(player, 90);
    world.addFire(spot.x, spot.y, 'beacon');
    world.toast('Signal beacon raised. Light it with E (1 fiber), then survive to dawn.');
    events.push({ type: 'build', x: spot.x, y: spot.y });
  },
  cooked(player, world, events) {
    player.inv.cooked += 1;
    world.toast('Meat roasted. +35 hunger when eaten.');
    events.push({ type: 'craft' });
  },
  bandage(player, world, events) {
    player.hp = Math.min(PLAYER.maxHp, player.hp + PLAYER.bandageHeal);
    world.toast('Bandage applied. +30 health.');
    events.push({ type: 'craft' });
  },
};

function applyEffect(recipe, player, world, events) {
  const effect = EFFECTS[recipe.id];
  if (effect) {
    effect(player, world, events);
    return;
  }
  // Anything else is a tool: it joins the hotbar and is selected at once.
  player.tools[recipe.id] = true;
  player.selected = recipe.id;
  if (recipe.id === 'torch') player.torchLit = true;
  world.toast(`${recipe.name} crafted.`);
  events.push({ type: 'craft' });
}

// Can this recipe be made right now? Returns {ok} or {ok:false, reason}.
export function canCraft(player, world, recipe) {
  if (recipe.needsFire) {
    const fire = world.nearestFire(player.x, player.y, 130);
    if (!fire || !fire.lit) return { ok: false, reason: 'Needs a lit campfire nearby.' };
  }
  for (const [key, count] of Object.entries(recipe.cost)) {
    if ((player.inv[key] || 0) < count) {
      return { ok: false, reason: `Needs ${count} ${ITEMS[key].name}.` };
    }
  }
  return { ok: true };
}

export function craft(player, world, recipeId, events) {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return false;
  const check = canCraft(player, world, recipe);
  if (!check.ok) {
    world.toast(check.reason);
    events.push({ type: 'deny' });
    return false;
  }
  for (const [key, count] of Object.entries(recipe.cost)) player.inv[key] -= count;
  applyEffect(recipe, player, world, events);
  return true;
}

// Hotbar slots, in order, for the HUD: hands plus every tool the player
// owns. The torch hangs at the end of the row.
export function hotbarSlots(player) {
  const names = { hatchet: 'Hatchet', pick: 'Stone Pick', spear: 'Spear' };
  const slots = [{ id: 'hands', name: 'Hands' }];
  for (const id of ['hatchet', 'pick', 'spear']) {
    if (player.tools[id]) slots.push({ id, name: names[id] });
  }
  if (player.tools.torch) slots.push({ id: 'torch', name: 'Torch' });
  return slots;
}

// The current objective, in one line, for the banner under the clock.
// The order matters: the beacon outranks everything, then the night,
// then the next thing the player still lacks.
export function objective(player, world) {
  const fires = world.state.fires;
  const hasFire = fires.some((f) => f.kind === 'campfire' && f.lit);
  const beacon = fires.find((f) => f.kind === 'beacon');
  if (world.state.beaconLit) return 'Beacon lit — survive until dawn!';
  if (beacon) return 'Light the beacon (E) with 1 fiber.';
  if (!hasFire && world.isNight()) return 'Night has fallen — build a campfire!';
  if (player.inv.wood < 5 || player.inv.stone < 3) return 'Gather wood and stone — craft a campfire (C).';
  if (!hasFire) return 'Craft a campfire (C) before nightfall.';
  const need = { wood: 20, stone: 10, fiber: 8 };
  const short = Object.entries(need).some(([k, n]) => player.inv[k] < n);
  if (short) return 'Stock up: the beacon needs 20 wood, 10 stone, 8 fiber.';
  return 'Craft the Signal Beacon (C) and light it.';
}
