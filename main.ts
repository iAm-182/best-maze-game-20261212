// Lumen Labyrinth hand-in program (Node 22, standard library only).
// The game itself lives in game/ as plain static files; this program only
// packages it with its screenshots for the make.fun judge.
// It copies this repository's game/ and screenshots/ into the output directory
// and writes dossier.json there with the vendored make.fun library, which is
// the summary the judge reads. Run locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log('dossier.json written (' + dossier.length + ' bytes)');
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error('main.ts: the dossier library refused this entry: ' + err.message);
  console.error('Check game/ file caps, screenshot sizes (max 256 KiB, 3-4 images) and paths, then run again.');
  process.exitCode = 1;
}
