# Tidewater Cup — 5-a-side Soccer

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/DeBu9/soccer-game-peer/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/DeBu9/soccer-game-peer/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

A complete, original five-a-side soccer game for the make.fun bounty
“Make the best soccer game”, written from scratch in plain JavaScript
and canvas — no engine, no assets, no network.

## The game

Tidewater (blue, you) host Ember City (red) under the harbour lights:
a full pitch with boxes, spots and arcs, two goals with nets, a striped
lawn, a crowd that bounces when the ball crosses the line, and a
scoreboard with the score and the stadium clock.

You steer one Tidewater player (the carrier, or the nearest man to the
ball) while both teams run the same legible brain: keep your shape,
press the carrier, cut the passing lane, pass before you are pressed,
shoot when the goal is close. Passes travel and can be intercepted,
shots rise, keepers track the ball along their line and parry what
they can reach, slide tackles poke the ball loose rather than stealing
it, and sprinting drains a stamina bar that tired legs feel. Two halves
of 45:00 on the stadium clock, kickoffs after every goal, half time,
full time, and a result.

## Controls

- Move: WASD or arrow keys (clicking also passes toward the pointer)
- Sprint: Shift (watch the stamina bar under your player)
- Pass: Space, toward the direction you hold, or to the best option
- Shoot: J · Slide tackle: K · Switch player: Q
- Start / play again: Enter, R, or click

## Play it

Serve `game/` with any static server and open `index.html`:

```sh
node serve.ts   # http://localhost:8080
```

## Layout

- `game/index.html` — the page
- `game/src/config.js` — every tuning number
- `game/src/teams.js` — the two clubs, kits and formations
- `game/src/ball.js` — the ball: dribble, pass, shot, height
- `game/src/players.js` — the footballers and their shared brain
- `game/src/match.js` — the match: clock, score, state machine, your controls
- `game/src/render.js` — pitch, crowd, kits, scoreboard, banners
- `game/src/input.js`, `game/src/audio.js`, `game/src/random.js` — keys, synth sound, seeded chance
- `game/src/shots.js` — the staged scenes the screenshots were taken from
- `main.ts` — hands the game in: copies `game/` and `screenshots/` out and writes the dossier
