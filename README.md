# DRIFTLINE — A Painted Star-Chart Survey

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/septiadini1996-sudo/driftline-survey/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/septiadini1996-sudo/driftline-survey/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A make.fun entry for **best-space-exploration-game-20261204-1200** ($175).

You command the survey ship *Kestrel* across a hand-painted nebula sector of
12 sites. Fuel is the only map: every jump spends fuel you cannot manufacture,
only find. Scan a site to learn what it holds, land to take it, and let each
discovery rewrite the route. Reach THE CRADLE at the sector's far edge and log
5 discoveries before the tank runs dry — or drift home short and be scored on
what you found.

**FUEL DRAWS THE MAP — EVERY JUMP SPENDS A STAR.**

## Play

- Serve `game/` and open it in a desktop browser: `node serve.ts`, then
  http://localhost:8080
- **WASD / arrows** — thrust (3 fuel/sec). Release to drift; the solar wind
  bends you.
- **Click a site** to select it, **Q** to scan (2 fuel), **E** to jump
  (fuel by distance, 1 day), **F** to dock when in range.
- **1 / 2** — answer a decision card. **1–4** in the shop — buy upgrades
  with science.
- Win: dock at THE CRADLE with 5 discoveries before day 30.
  Lose: fuel 0 between sites (ADRIFT), or day 30.

## Hand in

`main.ts` (Node 22, stdlib only) copies `game/` and `screenshots/` to
`/output` and writes `/output/dossier.json` with the vendored make.fun
library. Run it twice — the output is byte-identical.

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are real renders of the game's own code, staged with
`?shot=cover|title|decision|cradle` from the fixed seed 20261204.

## License

MIT — see LICENSE.
