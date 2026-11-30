# Emberwood — Survive the Ashen Vale

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/u51ac/survival-game-entry/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/u51ac/survival-game-entry/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A complete survival game that plays offline in a desktop browser, from its own files and nothing else. You are a forager stranded in the Ashen Vale: a pine valley with one clearing, one long night at a time, and ember wolves that hunt after dark. Gather by day, keep a campfire burning through the night, craft what you need — and raise the Signal Beacon. Light it, live until dawn, and the rescue comes with the sun.

## How it plays

- **Move** with WASD or the arrow keys, **aim** with the mouse, **click** to swing your tool, **E** to gather or interact, **Q** to eat, **C** to open crafting, **Space** to dodge-roll, **Shift** to sprint, **P** to pause, **M** to mute.
- **Day and night** (150 s of day, 75 s of night): warmth drains in the dark unless you stand by a lit campfire; wolves spawn at dusk and will not cross firelight — the HUD warns you in amber when one is close. At dawn the pack melts away.
- **Gather, then craft, then survive**: fell pines for wood, crack boulders for stone, cut grass tufts for fiber, pick brambles for berries, hunt hares for meat. Spent nodes regrow, so the vale never runs dry.
- **Crafting** (press C, or keys 1–8): campfire, hatchet, stone pick, spear, torch, bandages, cooked meat (roasted at a campfire), and the Signal Beacon (20 wood, 10 stone, 8 fiber). Tools change how you gather — a hatchet fells faster and yields more wood, a pick cracks more stone, a spear hits harder and reaches further.
- **Win** by lighting the Beacon and surviving to the *next* dawn. Light it in daylight and you still have a whole night to endure — the rescue only comes at dawn. **Lose** to hunger, cold, or wolves.

## What is in the game

- Health, hunger and warmth, all draining and recovering by rules you can feel: sprinting costs hunger, starving costs health, fire heals.
- Ember wolves with a real hunt: they stalk, crouch, lunge, and circle your fire instead of walking through it.
- Hares that graze, wander, and bolt when you get close — the only meat on the hoof.
- Weather that drifts in and out (rain streaks across the vale), drifting embers at night, and firelight that breathes — every flame flickers, and the torchlight pulses gently.
- Synthesized sound throughout: chops, pickups, crafting chimes, growls and howls, all built with WebAudio. No audio files.
- Four staged scenes for screenshots, driven by the game's own code: `?shot=day&seed=1` (chopping a pine), `?shot=night&seed=1` (firelight with a wolf close), `?shot=craft&seed=1` (the crafting panel), `?shot=beacon&seed=1` (rescue at dawn).

## Layout

- `game/index.html` — the page; `game/src/` — the game, one file per job: `config.js` (tuning), `random.js` (seeded RNG), `world.js` (the vale, its clock, weather and fires), `entities.js` (the forager, wolves and hares), `crafting.js` (the eight recipes), `input.js`, `audio.js` (synthesized WebAudio sounds), `render.js` (canvas world, firelight, HUD and screens), `shots.js` (the staged screenshot scenes), `main.js` (the loop and the title/pause/win/lose screens).
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored `vendor/makefun-game.ts`.
- `screenshots/` — 4 real renders of the game's own code, staged with `?shot=day|night|craft|beacon&seed=1`.

## Play it locally

Serve `game/` with any static server and open it in desktop Chrome, e.g. `python3 -m http.server` inside `game/`, then open http://localhost:8000. To hand it in locally: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.
