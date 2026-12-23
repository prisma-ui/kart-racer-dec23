# Coral Cove Karting

[![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/prisma-ui/kart-racer-dec23/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/prisma-ui/kart-racer-dec23/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

Eight little karts, three laps around a seaside circuit, and one muddy
shortcut across the chicane that is either genius or a trap depending on how
brave you feel. You start at the back of the grid; Mira, Toro, Pippa, Kaz,
Lulo, Nix and Bram are already rolling.

The handling is built around the drift: hold Shift as you turn in and the
kart slides with its nose pointed at the apex while a meter charges — blue
sparks first, then orange. Let go and the stored charge fires as a
mini-turbo. Grass is slow, the dirt cut is quick but slippery, and the
chevron pads fling you down the straights.

Item boxes hand out turbos, stars, shells, banana peels and shields, and
the draw is weighted by position: leaders mostly get defence, while whoever
is trailing gets the comeback gear. Rivals brake for corners, drift the
tight ones, fire their items, and rubber-band just enough that a race is
rarely decided before the final lap.

## Playing it

You need Node 22 or newer, only to serve the files:

```sh
node serve.ts
# then open http://localhost:8080
```

Any static file server pointed at `game/` works just as well; the game
itself is plain HTML, CSS and JavaScript modules with no build step, no
libraries and no network requests. Sound is synthesized live with WebAudio.

- Drive with WASD or the arrow keys; hold the mouse to steer toward the pointer
- Shift drifts, Space or X uses the item in your slot
- P or Esc pauses, R restarts the race, M mutes

## How the code is laid out

- `game/src/track.js` — the circuit spline, surfaces, scenery, shortcut
- `game/src/karts.js` — kart physics, drift model, rival drivers, autopilot
- `game/src/items.js` — item boxes, the position-weighted draw, projectiles
- `game/src/race.js` — grid, countdown, laps, positions, collisions, finish
- `game/src/render.js` — world, karts, HUD, minimap, title and results
- `game/src/audio.js` — synthesized engine, beeps and fanfares
- `game/src/shots.js` — deterministic scenes behind `?shot=race` and friends
- `game/src/main.js` — input, fixed-step loop, particles, screen flow

`main.ts` at the root is the make.fun hand-in: it copies `game/` and
`screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes the
dossier with the vendored library in `vendor/makefun-game.ts`.
