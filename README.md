# HOOKSHOT GP

[![make.fun bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounties/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=badge&utm_campaign=kart-racer-20261222)
[![make.fun rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/Luis-00004/kart-racer-20261222/rank.svg)](https://make.fun/bounties/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=badge&utm_campaign=kart-racer-20261222)
[![make.fun reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/Luis-00004/kart-racer-20261222/reward.svg)](https://make.fun/bounties/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=badge&utm_campaign=kart-racer-20261222)

A top-down kart racer with one twist: every hairpin has a glowing gold
**anchor pylon**. Hold SPACE as you pass one and your kart fires a hook,
swings around the corner on a taut cable, and — if you release while the
hook meter needle is in the green apex zone — slingshots out faster than
anyone who merely steered. Release early or late and you spin. Chain apex
releases to build your combo.

Eight karts (you plus seven rivals who also hook the hairpins), three laps,
one circuit, item pads, and a finish line you can cross first.

## How to play

Open `game/index.html` in any browser. It is a single self-contained file:
no network, no downloads, works offline. The race starts with a countdown
on the grid; you start 5th of 8 and have three laps to win.

- **Steer:** A/D or ←/→, or move the mouse and the kart follows your pointer.
- **Hook:** hold SPACE (or hold mouse click) near a gold anchor pylon.
  Your kart swings around it and the HOOK meter fills toward the green.
- **Release:** let go in the green **APEX BOOST** zone for a slingshot and
  +1 combo. Amber is a clean, slower release. Red spins you out — and
  holding on too long spins you too.
- **Items:** drive over pads to pick them up.
  - ⚡ **Boost canister** — instant speed burst.
  - ⚓ **Hook charge** — your next hook reaches much farther.
  - **Tar puck** — press **E** to drop it behind you; rivals who hit it crawl.
- **Respawn:** T puts you back on the racing line. Walls only slow and
  slide you — you can never get stuck.
- **Restart:** R starts a fresh race.

The HUD shows lap (of 3), position (of 8), race time, hook combo and your
item stock. Cross the finish line after lap 3 to get your result.

## Screenshots

Deterministic renders of the real game (`?shot=cover|race|item|finish&seed=1`
freezes a composed mid-action frame):

- `screenshots/1-cover.jpg` — grid start, first hook swing off the start anchor.
- `screenshots/2-race.jpg` — lap 2 apex swing around the hairpin anchor.
- `screenshots/3-item.jpg` — boost canister pickup, tar puck claiming a rival.
- `screenshots/4-finish.jpg` — crossing the finish line in P1.

## Build

Node 22, no dependencies:

```sh
node main.ts            # stages game/ + screenshots/ + dossier.json into $MAKEFUN_OUTPUT_DIR or /output
node verify.mjs         # logic + file-size autotest (apex boost vs spin, laps, items, AI progress)
```

`vendor/makefun-game.ts` is the competition kit helper, included unchanged.
Everything else — game, builder, tests, art drawn in code — is original.

## License

MIT — see `LICENSE`.
