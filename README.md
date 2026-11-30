[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/Cm11w/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/Cm11w/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

# Emberfall — Survive the Long Night

A complete survival game for the [make.fun best survival game bounty](https://make.fun/bounty/best-survival-game-20261130-2200): gather by day, craft and build before dusk, and hold out against the wolves after dark. One night survived is one day earned — how many dawns can you see?

## Play

Serve `game/` with any static server (`node serve.ts`, then open http://localhost:8080) and play in a desktop browser. No network requests, no build step.

- **Move:** WASD / arrow keys · **Gather:** hold `E` near a tree, rock, berry bush or dry grass (or hold the mouse button) · **Attack:** click or `Space` · **Eat:** `Q` berry, `F` wolf meat · **Build & craft:** `B` (then click a recipe or press `1–6`; click the ground to place a build) · **Pause:** `P` / `Esc` · **Mute:** `M`.

## What makes it a survival game

- **A real day/night rhythm that changes what is safe:** 100-second days; at dusk the light dies, the wolves come out of the dark, and everything you built during the day is what stands between you and them.
- **Gathering that leads to crafting that answers a danger:** wood, stone, berries and fibre become an axe (gather 2× faster, hit harder), a spear (long reach), and a torch (wolves keep their distance) — then a campfire (light and healing, wolves will not cross its glow), log walls (wolves chew through them, slowly), and a lean-to shelter (heal faster, hunger drains half as fast at night).
- **Choices that spend one resource to save another:** every berry eaten is a berry not saved; every log in a wall is a log not in a campfire; meat from a slain wolf is the best food there is, but only if you can kill the wolf first.
- **Hunger and health that talk to each other:** hunger drains faster at night, starving drains health, and health only comes back when you are fed — faster still beside a fire.
- **A threat you can see coming:** wolves spawn at the edge of the dark, circle firelight, and hunt in growing packs as the days pass. Each dawn heals you a little and scores 100 points.

## Feel and polish

Synthesised WebAudio sounds (chop, pickup, growl, craft, dawn, night — no sound files), screen shake and particles on every hit, a floating score breakdown when the night takes you, a day dial with a travelling sun and moon, a hotbar inventory, and a title screen that teaches the game in five seconds.

## Layout

```
main.ts                 hand-in program (Node 22, stdlib only)
vendor/makefun-game.ts  kit library, unchanged
game/                   the playable game, static files only
  index.html
  src/config.js         constants, palette, recipes, wolf tuning
  src/random.js         seeded RNG + deterministic ground detail
  src/world.js          world gen, day/night, hunger, gather, craft, build, wolves
  src/input.js          keyboard and mouse
  src/render.js         canvas drawing, night + firelight, HUD, screens
  src/audio.js          synthesised WebAudio sounds
  src/shots.js          staged screenshot scenes
  src/main.js           boot, the one loop, build-panel clicks
```

## Screenshots

1. `1-day.jpg` — noon: gathering a pine with the axe, pack filling up.
2. `2-night.jpg` — night: campfire lit, shelter and walls up, three wolves closing in.
3. `3-build.jpg` — the build & craft panel open over a midday clearing.
4. `4-title.jpg` — the title screen over the dawn clearing.
