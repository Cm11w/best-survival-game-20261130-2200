// Emberfall — the hand-in program for the make.fun best survival game bounty
// (Node 22, standard library only). It copies this repository's game/ and
// screenshots/ into the output directory and writes /output/dossier.json with
// the kit's vendored library, so the judge can read the game. Outside the
// grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The two runs the grader does must write the same bytes: this program only
// copies files and builds the dossier, so its output is deterministic.
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

// The scorer's own caps, mirrored here so a local run refuses exactly what
// the gate would refuse (see the kit's competition.yaml, "The gate").
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** Every problem with the output directory, one line each, or [] when clean. */
function validateOutput(dir) {
  const problems = [];
  const gameDir = join(dir, 'game');
  if (!existsSync(gameDir) || !lstatSync(gameDir).isDirectory()) {
    problems.push('game/ is missing or not a directory');
    return problems;
  }
  let entries = 0;
  let bytes = 0;
  const walk = (path, rel) => {
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      const childRel = rel === '' ? entry.name : `${rel}/${entry.name}`;
      entries += 1;
      if (Buffer.byteLength(childRel) > CAPS.game_path_max_bytes) {
        problems.push(`game/${childRel}: path is over ${CAPS.game_path_max_bytes} bytes`);
      }
      const child = join(path, entry.name);
      if (entry.isDirectory()) walk(child, childRel);
      else if (entry.isFile()) bytes += lstatSync(child).size;
      else problems.push(`game/${childRel}: not a plain file (game/ holds plain files only)`);
    }
  };
  walk(gameDir, '');
  if (entries > CAPS.game_max_files) problems.push(`game/ has ${entries} files and directories (max ${CAPS.game_max_files})`);
  if (bytes > CAPS.game_max_bytes) problems.push(`game/ is ${bytes} bytes in all (max ${CAPS.game_max_bytes})`);
  const index = join(gameDir, 'index.html');
  if (!existsSync(index)) problems.push('game/index.html is missing');
  else if (lstatSync(index).size > 1048576) problems.push('game/index.html is over 1 MiB');

  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir) || !lstatSync(shotsDir).isDirectory()) {
    problems.push('screenshots/ is missing or not a directory');
    return problems;
  }
  const shots = readdirSync(shotsDir, { withFileTypes: true })
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
  if (shots.length === 0) problems.push('screenshots/ holds no image (the first by name is the cover)');
  if (shots.length > CAPS.screenshots.max) problems.push(`screenshots/ has ${shots.length} files (max ${CAPS.screenshots.max})`);
  for (const name of shots) {
    const file = join(shotsDir, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) problems.push(`screenshots/${name}: bad name`);
    if (lstatSync(file).size > CAPS.screenshots.max_bytes) problems.push(`screenshots/${name} is over 256 KiB`);
    const head = readFileSync(file, { start: 0, end: 7 });
    const isPng = head.length === 8 && head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
    const isJpeg = head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) problems.push(`screenshots/${name} is neither a PNG nor a JPEG`);
  }
  return problems;
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

const problems = validateOutput(out);
let dossierBytes = 0;
try {
  const dossier = buildDossier(out, CAPS);
  dossierBytes = Buffer.byteLength(dossier);
  writeFileSync(join(out, 'dossier.json'), dossier);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error('main.ts: no dossier.json written: buildDossier refuses this entry:');
  for (const line of problems.length > 0 ? problems : [err.message]) console.error(`  ${line}`);
  console.error(`(buildDossier stopped at the first it met: ${err.message})`);
  process.exitCode = 1;
}
if (problems.length > 0) {
  console.error('main.ts: the output has problems the gate would refuse:');
  for (const line of problems) console.error(`  ${line}`);
  process.exitCode = 1;
} else {
  console.log(`main.ts: dossier.json written (${dossierBytes.toLocaleString('en-US')} bytes)`);
}
