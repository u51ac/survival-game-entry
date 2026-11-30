# Emberwood — Survive the Ashen Vale

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/u51ac/survival-game-entry/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/u51ac/survival-game-entry/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A complete survival game that plays offline in a desktop browser from its own files. You are a forager stranded in the Ashen Vale: gather wood, stone, fiber and berries by day, craft a campfire before dark, endure the ember wolves that hunt at night, and raise the Signal Beacon — light it and hold until dawn to be rescued.

## How it plays

- **Move** WASD / arrows, **aim** with the mouse, **click** to swing your tool, **E** to gather or interact, **Q** to eat, **C** to craft, **Space** to dodge-roll, **Shift** to sprint, **P** to pause, **M** to mute.
- **Day/night cycle** (150 s day, 75 s night): warmth drains at night unless you are near a lit campfire; wolves spawn after dark and keep their distance from firelight — the HUD warns you when one is close.
- **Gather → craft → survive**: fell trees for wood, crack rocks for stone, pick berries and cut grass for fiber, hunt rabbits for meat. Craft a campfire, a hatchet, a stone pick, a spear, a torch, bandages and cooked meat — then the Signal Beacon (20 wood, 10 stone, 8 fiber).
- **Win** by lighting the beacon and surviving to the next dawn. **Lose** to hunger, cold, or wolves.

## Layout

- `game/index.html` — the page; `game/src/` — the game, one file per job: `config.js` (tuning), `random.js` (seeded RNG), `world.js` (generation, clock, weather, fires), `entities.js` (player, wolves, rabbits), `crafting.js` (recipes and the objective), `input.js`, `audio.js` (synthesized WebAudio sounds), `render.js` (canvas world, lighting, HUD), `shots.js` (screenshot staging), `main.js` (loop and screens).
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored `vendor/makefun-game.ts`.
- `screenshots/` — 4 real renders of the game's own code, staged with `?shot=day|night|craft|beacon&seed=1`.

## Play it locally

Serve `game/` with any static server and open it in desktop Chrome, e.g. `python3 -m http.server` inside `game/`, then open http://localhost:8000. To hand it in locally: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.
