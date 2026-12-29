# Last Rock — a curling duel

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/sasigay3/last-rock/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/sasigay3/last-rock/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

A complete curling game in the browser: top-down sheet, house, both teams'
stones, brush trail, end / hammer / score on screen. Play the AI skip at
three levels or share the mouse with a second player.

## Play

Serve `game/` with any static server and open it:

    python3 -m http.server -d game 8080

- **Aim** with the mouse — the broom is the target.
- **A / D** set the curl; the stone bends late, so aim wide.
- **Hold** mouse or SPACE: the weight meter sweeps guard → draw → hit.
  Release to throw.
- **Sweep** by holding while the stone slides: it carries farther and
  holds its line.
- On touch screens, drag to aim, then hold the **HOLD TO THROW** button.
- Closest stone to the button scores, plus every team-mate nearer than
  the other side's best. Score and you give up the hammer; blank the end
  and you keep it. Hog-line and free-guard-zone rules are enforced.

Keys: `P` shot preview, `M` sound, `Esc` pause, `R` restart.

## How it is built

- `game/src/physics.js` — sliding, late curl, elastic collisions; pure
  functions so the AI and the shot preview simulate the same ice.
- `game/src/rules.js` — scoring, hammer, hog line, free guard zone.
- `game/src/ai.js` — the opposing skip: lays out draws, guards, freezes
  and take-outs, simulates each, throws the best with human error.
- `game/src/curlers.js` — the people: joint-skeleton figures in team kit
  (delivery lunge, sweeping stride, skip calling the line, celebrations),
  poses blended so the thrower slides out and rises, sweepers lean in.
- `game/src/render.js` — pebbled ice, painted house, brush trail,
  scoreboard, and the cover, help and final screens.
- `game/src/audio.js` — synthesised rumble, clack and brush; no audio files.
- `game/src/main.js` — match flow and input.

`main.ts` hands the game in: copies `game/` and `screenshots/` to
`/output` and writes `dossier.json` with the vendored make.fun library.
MIT licensed.
