/**
 * HOOKSHOT GP — entry builder.
 *
 * The game is a single self-contained page (game/index.html): eight
 * karts, three laps, and a hook you fire at the gold anchor pylon in
 * every hairpin to swing around the corner and slingshot out on an
 * apex release. This builder does no game logic of its own; it stages
 * the playable tree plus the screenshot renders into the output
 * directory and asks the vendored kit helper for the canonical
 * dossier, so what judges download is byte-for-byte what was built
 * and verified locally (see verify.mjs).
 *
 * Output directory: $MAKEFUN_OUTPUT_DIR, else /output.
 * The build is deterministic: same inputs, same dossier bytes.
 */
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

/** Caps handed down by this competition's kit; keep in sync with it. */
const KIT_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
} as const;

const entryDir = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// Stage a clean copy of the playable game and its renders. cpSync with
// force overwrites stale files from a previous build in the same
// output directory; nothing outside game/ and screenshots/ ships.
mkdirSync(outDir, { recursive: true });
for (const part of ['game', 'screenshots'] as const) {
  cpSync(join(entryDir, part), join(outDir, part), {
    recursive: true,
    force: true,
  });
}

// The dossier describes the entry directory (game/ + screenshots/);
// buildDossier enforces every cap above and throws on a violation,
// which fails the build loudly instead of shipping a broken entry.
const dossier = buildDossier(entryDir, { ...KIT_CAPS });
writeFileSync(join(outDir, 'dossier.json'), dossier);

console.log(
  `HOOKSHOT GP staged in ${outDir}: game/, screenshots/, ` +
    `dossier.json (${dossier.length} bytes)`,
);
