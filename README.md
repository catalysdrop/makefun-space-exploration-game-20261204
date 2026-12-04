[![make.fun bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Node >=22.18](https://img.shields.io/badge/node-%3E%3D22.18-brightgreen)](https://nodejs.org/en/download)
[![License MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

# Lintang — Penjelajah Antariksa

A complete 2D canvas space exploration game, built for the
[make.fun bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200):
**Make the best space exploration game**.

You pilot a small survey ship through the Lintang system. Survey all six
planets, mine their resources, dodge drifting asteroids and solar flares, then
bring the cargo home to Stasiun Lintang. The mission ends when you dock with
every planet surveyed and at least one unit mined from each.

## How to play

- **WASD / arrow keys** — thrust (the ship has inertia, so plan your burns)
- **Mouse click** — set an autopilot nav target; the ship steers there itself
- **Space (hold)** — scan a nearby unscanned planet (1.6 s steady beam)
- **E (hold)** — mine a nearby scanned planet (1 unit per second into cargo)
- **F** — dock at Stasiun Lintang when close and slow (sells cargo, refuels, repairs)
- **P** — pause · **M** — mute

Fuel burns while you thrust (double during a solar flare). Hull drops when an
asteroid hits you. Docking sells everything in the hold and pays refuel
(1 credit per unit) and repairs (2 credits per unit) out of the sale.

## The system

| Planet | Resource | Value | Survey data |
| --- | --- | --- | --- |
| Thalassa | Es Air | 6 | 14 |
| Ferrum | Bijih Ferrum | 8 | 12 |
| Zephyra | Helium-3 | 11 | 16 |
| Verdania | Biomassa | 9 | 18 |
| Aurora | Kristal Aurora | 14 | 20 |
| Kala | Artefak Kala | 20 | 25 |

Score on a win is credits + data × 2 + hull. Five stars need 1600 or more.

## Run it

```sh
node serve.ts
```

Then open <http://localhost:8080> in a desktop browser. No build step, no
network: `game/` is plain static files, and every sound is synthesised with
WebAudio.

## Screenshots

The four staged scenes (`?shot=start|play|survey|end&seed=1`) are captured
from the real game with the autopilot flying the mission itself.

## License

MIT — see [LICENSE](LICENSE).
