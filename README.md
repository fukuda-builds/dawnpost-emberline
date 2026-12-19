# Dawnpost Emberline

[![make.fun](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/fukuda-builds/dawnpost-emberline/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/fukuda-builds/dawnpost-emberline/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

Fly the dawn mail plane over the Emberline archipelago: a chase view over
sea, islands, a lighthouse and lit villages, with brass-rimmed instruments,
a compass strip, an Emberline chart, and the rising sun on your wingtip.
Three sorties, a refit between each, medals for every run, golden letters
hidden off the racing line — and one storm landing to finish.

## How to play

Open `game/index.html` in a desktop browser (or serve the folder with any
static server). No build step, no network, no assets to load: every sound
is synthesized with WebAudio and every pixel is drawn on one canvas.

- **W / S** — throttle up / down (fuel burn follows the throttle)
- **↑ / ↓** — pitch: climbing trades speed, diving buys it back
- **← → or A / D** — roll into a bank; bank turns the nose
- **Hold mouse** — steer toward the pointer
- **SPACE** — drop a mail crate (Cargo Run)
- **SHIFT** — ember boost: fast, wingtip vapour, drinks fuel
- **P** pause · **R** restart sortie · **H** help · **M** mute

Watch the airspeed: below about 50 kt the wing stalls and the nose drops.
Birds, hard water touches and storm gusts all cost hull. Crosswind drifts
you sideways on every sortie, hardest in the storm. Golden letters ✉ bob
a little off the racing line on every sortie: fly through one for +150
and a splash of fuel, collect them all for a +300 bonus. The chart (top
right) plots islands, objectives and letters; on final approach a brass
localizer/glideslope aid talks you down to the strip.

## The three sorties

1. **Dawn Rings** — thread eight glowing rings in order. Dead-centre
   passes build a combo multiplier up to ×5.
2. **Cargo Run** — drop parachuted mail crates onto six buoy targets.
   Crates keep your speed and drift with the wind, so lead the drop.
3. **Storm Landing** — gusty crosswind, four rings, then line up on the
   lit island runway. Alignment, descent rate, speed and centreline
   grade the touchdown: Greased, Firm, Hard — or a crash.

Between sorties, choose one refit that stays fitted for the campaign:
a long-range tank, a reinforced hull, or the big Ember prop. Each sortie
awards a Bronze, Silver or Gold medal, and the campaign score carries
through to the victory screen. Crash, ditch or run dry and the debrief
tells you exactly what happened.

## Layout

- `game/index.html` — the page; loads the classic scripts below
- `game/src/config.js` — constants, dawn palette, helpers
- `game/src/world.js` — the Emberline archipelago: islands, lighthouse, runway
- `game/src/flightModel.js` — throttle, pitch, bank, stall, fuel, hull
- `game/src/missions.js` — the three sorties, refits, medals, landing grades
- `game/src/render.js` — chase-view projection, scenery, rings, the plane
- `game/src/hud.js` — lit gauges, compass, and every screen
- `game/src/audio.js` — synthesized engine, wind, chimes and fanfare
- `game/src/input.js` — keyboard and mouse
- `game/src/main.js` — game state, sortie logic, screenshot poses
- `main.ts` — hands `game/` and `screenshots/` in with the vendored library
- `screenshots/` — renders of the game itself (`?shot=flight|title|landing|victory|defeat|refit`)

MIT licensed; see `LICENSE`.
