// Neon Bend Grand Prix — entry builder.
//
// Copies the playable game/ directory and the screenshots/ directory
// beside this file into the output directory (MAKEFUN_OUTPUT_DIR, or
// /output when unset), then writes dossier.json describing them using
// the vendored make.fun game library. Node 22 standard library only;
// run it with:  node main.ts

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

function copyEntryTree(name: string): void {
  const source = join(here, name);
  if (!existsSync(source)) {
    throw new Error(`missing ${name}/ beside main.ts — nothing to hand in`);
  }
  const target = join(outputDir, name);
  rmSync(target, { recursive: true, force: true });
  cpSync(source, target, { recursive: true });
  console.log(`copied ${name}/ -> ${target}`);
}

function main(): void {
  mkdirSync(outputDir, { recursive: true });
  copyEntryTree('game');
  copyEntryTree('screenshots');

  const dossier = buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  const dossierPath = join(outputDir, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  console.log(`wrote ${dossierPath} (${dossier.length} bytes)`);
}

try {
  main();
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier refused: ${err.message}`);
    if (err.limit) console.error(`limit: ${err.limit}`);
  } else {
    console.error(err instanceof Error ? err.message : String(err));
  }
  process.exitCode = 1;
}
