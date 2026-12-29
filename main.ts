// ARUS BEKU — Frozen Current Curling: hand-in program (Node 22).
//
// The playable game is the static site under game/ — index.html plus ES
// modules, no build step and no network. This program is only the courier:
// it copies game/ and screenshots/ from beside this file into the output
// directory (/output in the grader, MAKEFUN_OUTPUT_DIR anywhere else) and
// writes dossier.json there with the vendored make.fun library, so the
// judge reads the same screenshots and source outline the maker saw.

import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Caps mirror the gate: 4 screenshots of at most 256 KiB, game/ within
// 993 entries and 48 MiB, paths within 1000 bytes, dossier text 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyGameTree(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(repoDir, 'game'), join(outputDir, 'game'), { recursive: true });
  const shotsDir = join(repoDir, 'screenshots');
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  if (existsSync(shotsDir)) {
    cpSync(shotsDir, join(outputDir, 'screenshots'), { recursive: true });
  }
}

function summariseTree(dir: string): { files: number; bytes: number } {
  let files = 0;
  let bytes = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = summariseTree(path);
      files += sub.files;
      bytes += sub.bytes;
    } else if (entry.isFile()) {
      files += 1;
      bytes += statSync(path).size;
    }
  }
  return { files, bytes };
}

copyGameTree();
try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  const game = summariseTree(join(outputDir, 'game'));
  const shots = summariseTree(join(outputDir, 'screenshots'));
  console.log(
    `ARUS BEKU handed in: game/ ${game.files} files (${game.bytes} bytes), `
      + `screenshots/ ${shots.files} files (${shots.bytes} bytes), `
      + `dossier.json ${dossier.length} bytes -> ${outputDir} `
      + '(six ends, hammer in play, sweep to bend the line)',
  );
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier refused (${err.limit ?? 'rule'}): ${err.message}`);
    console.error('Trim the entry to the caps, then run main.ts again.');
    process.exitCode = 1;
  } else {
    throw err;
  }
}
