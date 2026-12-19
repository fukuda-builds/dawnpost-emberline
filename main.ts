// Dawnpost Emberline — hand-in program for the make.fun flight bounty.
//
// The grader runs this file with Node 22. Its whole job is to stage the
// entry: copy the playable game and its screenshots into the output
// directory, then ask the kit library (vendor/makefun-game.ts, shipped
// unchanged) to describe them as dossier.json for the judge.
//
// Output goes to /output in the grader; set MAKEFUN_OUTPUT_DIR to stage
// the same bundle somewhere else when testing locally, e.g.
//   MAKEFUN_OUTPUT_DIR=out node main.ts

import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, DossierError } from "./vendor/makefun-game.ts";

const here = fileURLToPath(new URL(".", import.meta.url));
const destination = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// The bounty's published caps. Passing them to buildDossier means a
// local run refuses exactly what the sealed gate would refuse, instead
// of staging an entry that only fails after it counts.
const caps = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
  game_max_files: 993,
  game_max_bytes: 50_331_648,
  game_path_max_bytes: 1_000,
};

function bail(problem: string): never {
  console.error(`dawnpost-emberline hand-in: ${problem}`);
  process.exit(1);
}

// Fail early, with a readable reason, on the two mistakes a maker can
// actually make: no game entry page, or the wrong number of shots.
if (!existsSync(join(here, "game", "index.html"))) {
  bail("game/index.html is missing, so there is no game to hand in");
}

const shotsDir = join(here, "screenshots");
const shots = existsSync(shotsDir)
  ? readdirSync(shotsDir)
      .filter((name) => !name.startsWith("."))
      .sort()
  : [];
if (shots.length < 3 || shots.length > caps.screenshots.max) {
  bail(
    `screenshots/ holds ${shots.length} images; the bounty asks for 3 or 4`,
  );
}
for (const name of shots) {
  const bytes = statSync(join(shotsDir, name)).size;
  if (bytes > caps.screenshots.max_bytes) {
    bail(`screenshots/${name} is ${bytes} bytes, over the 262144 cap`);
  }
}

// Stage from a clean slate so repeat runs produce identical bytes:
// the gate rebuilds the dossier and compares it byte for byte.
for (const part of ["game", "screenshots", "dossier.json"]) {
  rmSync(join(destination, part), { recursive: true, force: true });
}
mkdirSync(destination, { recursive: true });
cpSync(join(here, "game"), join(destination, "game"), { recursive: true });
cpSync(shotsDir, join(destination, "screenshots"), { recursive: true });

let dossier: Uint8Array;
try {
  dossier = buildDossier(destination, caps);
} catch (err) {
  if (err instanceof DossierError) {
    bail(`the kit library refused the entry: ${err.message}`);
  }
  throw err;
}
writeFileSync(join(destination, "dossier.json"), dossier);

const gameBytes = readdirSync(join(here, "game"), { recursive: true })
  .map((name) => join(here, "game", String(name)))
  .filter((path) => statSync(path).isFile())
  .reduce((total, path) => total + statSync(path).size, 0);

console.log(
  `Dawnpost Emberline staged: game ${gameBytes} bytes, ` +
    `screenshots ${shots.join(", ")}, ` +
    `dossier.json ${dossier.byteLength} bytes -> ${destination}`,
);
