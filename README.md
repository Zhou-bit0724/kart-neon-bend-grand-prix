# Neon Bend Grand Prix 《霓虹弯道大奖赛》

[![make.fun competition](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![make.fun rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/Zhou-bit0724/kart-neon-bend-grand-prix/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![make.fun reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/Zhou-bit0724/kart-neon-bend-grand-prix/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

A pseudo-3D chase-view kart racer in a single canvas. Eight karts, three
laps, drift-charged mini-turbos, roulette items and three neon venues —
every kart, palm tree, lantern and grandstand is drawn in code, and every
sound is synthesized with WebAudio. No assets, no network, no libraries.

![Cover](screenshots/1-cover.jpg)

## Tracks

| # | Track | Mood |
|---|-------|------|
| 1 | **Neon Bay 霓虹海湾** | Sunset coast, palm bends, a turning ferris wheel, sea glitter |
| 2 | **Bamboo Lantern Festival 竹林灯会** | Dusk bamboo groves, lantern posts and gates, festival strings |
| 3 | **Snowpeak Star Night 雪山星夜** | Moonlit pines, snowmen, aurora ribbons over frozen straights |

Each circuit has a hairpin, sweepers, climbs and drops, boost pads, and a
glowing cyan **boost lane** on the outside of one bend — the fast,
shortcut-feeling line if you dare to hold it.

## Items

Drive through a glowing `?` crate and the roulette stops on one of:

| Item | Effect |
|------|--------|
| 🌶 **Chili Turbo 辣椒涡轮** | A fiery burst of top speed with exhaust flames |
| 🫧 **Bubble Shield 泡泡护盾** | 8 seconds of bubble that shrugs off spins and bumps |
| ⭐ **Magnet Star 磁力星尘** | Pulls you toward item crates and adds pace for 5 seconds |
| ❄ **Frost Slick 冰霜滑块** | Drops an ice slick behind you — whoever hits it spins once |
| 🌀 **Spring Hop 弹簧跳** | A hop that clears slicks and off-road slowdown |

Trailing racers draw stronger comeback items, and rivals use items too —
watch for slicks on the racing line.

## Controls

| Input | Action |
|-------|--------|
| `W` / `↑` | Accelerate |
| `S` / `↓` | Brake / reverse |
| `A` `D` / `←` `→` | Steer |
| `Shift` / `Space` + steer | Drift — hold to charge sparks, release for a mini-turbo |
| `E` / `Ctrl` / mouse click | Use item |
| Mouse move | Steer toward the pointer |
| Hold mouse button | Accelerate |
| `1` `2` `3` | Choose track (title / results) |
| `Enter` | Start race / next track |
| `P` | Pause |
| `R` | Restart race |
| `M` | Mute |

## Run it

```bash
python3 -m http.server -d game 8080
# then open the local address your terminal prints, port 8080
```

Or just open `game/index.html` in a desktop browser.

## Build the entry output

```bash
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` into the output directory (`/output` when
`MAKEFUN_OUTPUT_DIR` is unset) and writes `dossier.json` there via the
vendored library in `vendor/makefun-game.ts`.

## Source layout

- `game/src/config.js` — constants, racer roster, item catalogue
- `game/src/tracks.js` — the three circuits, palettes, props, item rows
- `game/src/road.js` — segmented road projection, sky, roadside props
- `game/src/karts.js` — the detailed rear-view kart painter
- `game/src/items.js` — item effects, icons, crates and slicks
- `game/src/hud.js` — lap/position, speedometer, item slot, minimap
- `game/src/render.js` — scene composition and overlays
- `game/src/input.js`, `game/src/audio.js` — keyboard/mouse, synth sound
- `game/src/shots.js` — deterministic screenshot staging (`?shot=cover`…)
- `game/src/main.js` — race simulation: physics, AI, collisions, results

## License

MIT — see [LICENSE](LICENSE).
