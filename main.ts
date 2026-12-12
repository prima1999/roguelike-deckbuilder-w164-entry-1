// Emberdeep hand-in builder.
// Copies the static game and the screenshots into the output directory and
// writes the dossier the gate compares byte for byte. Standard library only,
// no network, no clock, no randomness: two runs write identical bytes.
import { createHash } from 'node:crypto';
import {
  cpSync,
  mkdirSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? join(HERE, 'out'));

const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
};

function clearInside(dir: string): void {
  for (const entry of readdirSync(dir).sort()) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

function copyGame(): void {
  mkdirSync(OUT, { recursive: true });
  clearInside(OUT);
  cpSync(join(HERE, 'game'), join(OUT, 'game'), { recursive: true });
  cpSync(join(HERE, 'screenshots'), join(OUT, 'screenshots'), {
    recursive: true,
  });
}

function writeDossier(): void {
  const bytes = buildDossier(OUT, DOSSIER_CAPS);
  writeFileSync(join(OUT, 'dossier.json'), bytes);
  const digest = createHash('sha256').update(bytes).digest('hex');
  const shotCount = readdirSync(join(OUT, 'screenshots')).filter((name) =>
    /\.(png|jpe?g)$/i.test(name),
  ).length;
  const gameCount = readdirSync(join(OUT, 'game'), { recursive: true }).length;
  console.log(
    `emberdeep: wrote ${OUT} (${gameCount} game entries, ${shotCount} screenshots, dossier ${bytes.length} bytes, sha256 ${digest})`,
  );
}

copyGame();
writeDossier();
