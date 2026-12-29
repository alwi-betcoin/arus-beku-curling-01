# arus-beku-curling-01

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/alwi-betcoin/arus-beku-curling-01/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/alwi-betcoin/arus-beku-curling-01/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

## ARUS BEKU — Frozen Current Curling

A complete curling game for the make.fun bounty
[Make the best curling game](https://make.fun/bounty/best-curling-game-20261228-2125),
played from above on a sheet whose ice will not sit still.

The **frozen current** shifts every end: a blue *fast current* lane runs
long, white *heavy frost* grabs the stone, and a violet *curl lane* bends
it sideways. Read the lanes, call the shot, then sweep — brushing cuts
drag by 22%, holds the line straighter, and leaves a warm brush trail
across the ice.

- **Six ends, six stones each**, real scoring (only one team counts, one
  point per stone beating the opponent's best), hammer to the team that
  did not score, blank ends keep the hammer, extra end if tied.
- **Believable stones**: friction, late curl that grows as the stone
  slows, elastic take-outs, hog-line / back-line / side removals, and
  the free-guard zone for early guards.
- **An AI skip that thinks**: River AI lays out draws, guards, freezes
  and take-outs, simulates each on the real physics including the ice
  current, and plays the best position. Three difficulties (F) change
  its execution noise, never its honesty.
- **Skip's call (T)** runs the same search for you and aims the broom.
- Scoreboard by end, live counting stones ringed in gold, stones-left
  pips, weight and curl dials, sweep power and crew energy, generated
  WebAudio (granite rumble, brush hiss, stone clack, score chime).

## Controls

- **Mouse** — aim the broom · **Click / Space** — deliver
- **Hold Space / mouse + wiggle** — sweep while the stone slides
- **W/S or ↑/↓** — weight (guard ≈30, draw ≈43, take-out ≈72)
- **Q/E or ←/→** — curl left / right · **1/2/3** — guard/draw/take-out
- **T** skip's call · **F** AI difficulty · **H** help · **P** pause
- **M** mute · **R** restart

## Run it

Static files only, no network, no build step. Serve `game/` with any
static server and open `index.html` in a desktop browser:

```sh
python3 -m http.server --directory game 8080
# then open the printed local address in your browser
```

Screenshot poses used for the dossier live at `?shot=1` (sweeping draw,
cover), `?shot=2` (curling around a guard), `?shot=3` (take-out impact)
and `?shot=4` (final-end count) — fixed mid-match moments rendered by
the same code.

## Layout

- `game/index.html` — the page; loads the ES modules under `game/src/`
- `game/src/config.js` — sheet geometry, teams, ice-current lanes
- `game/src/physics.js` — friction, curl, sweeping, collisions, shot simulation
- `game/src/rules.js` — house, scoring, hammer, hog/back/side fates, free guards
- `game/src/ai.js` — candidate shots, position evaluation, AI skip search
- `game/src/state.js` — match, ends, turn order, brush trail, settling
- `game/src/render-sheet.js` — ice, currents, house, stones, sweepers
- `game/src/render-hud.js` — scoreboard, the call, dials, banners, help
- `game/src/input.js` — keyboard and mouse, sweep wiggle
- `game/src/audio.js` — generated WebAudio, no audio files
- `game/src/shots.js` — the four screenshot poses
- `game/src/main.js` — boot, loop, delivery, sweeping, AI turns
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`
- `screenshots/` — four real renders of the game (cover first)

MIT licensed. Original idea, art, names and sound; no external assets.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>
