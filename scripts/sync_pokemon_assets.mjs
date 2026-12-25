#!/usr/bin/env node
/**
 * sync_pokemon_assets.mjs — batch-localize Pokémon battle sprites & party mini-icons.
 *
 * Zero external dependencies (Node >= 18, uses global fetch).
 *
 * Usage:
 *   node scripts/sync_pokemon_assets.mjs                     # every dexId in src/core/data/species.ts
 *   node scripts/sync_pokemon_assets.mjs --ids 152,155,158    # arbitrary Gen 2–9 national dex IDs
 *   node scripts/sync_pokemon_assets.mjs --ids 152-251        # ranges are accepted too
 *   node scripts/sync_pokemon_assets.mjs --force             # re-download files that already exist
 *   node scripts/sync_pokemon_assets.mjs --concurrency 8     # parallel downloads (default 8)
 *   node scripts/sync_pokemon_assets.mjs --dry-run           # only print what would be fetched
 *
 * Output (public/assets/battle-sprites/):
 * Files are organized by National Dex generation: gen1/ (1–151), gen2/ (152–251), gen3/ (252–386),
 * gen4/ (387–493), gen5/ (494–649), … Each gen{N}/ holds the 7 subdirectories:
 *   front/{id}.gif         Gen 5 B/W animated front   (fallback: Showdown animated front)
 *   back/{id}.gif          Gen 5 B/W animated back    (fallback: Showdown animated back)
 *   front-shiny/{id}.gif   Gen 5 B/W animated shiny front (fallback: Showdown shiny front)
 *   back-shiny/{id}.gif    Gen 5 B/W animated shiny back  (fallback: Showdown shiny back)
 *   front-static/{id}.png  static front pixel sprite
 *   back-static/{id}.png   static back pixel sprite
 *   icon/{id}.png          Gen 7 menu mini-icon (fallback: Gen 8 Sword/Shield icon, then static front)
 *
 * Example: public/assets/battle-sprites/gen2/front-shiny/152.gif
 *
 * Legacy flat layout migration: if a file still sits in an old flat directory (front/, back/,
 * shiny-front/, shiny-back/, front-static/, back-static/, icon/ directly under battle-sprites/),
 * it is moved into gen{N}/{subdir}/ instead of being downloaded again.
 *
 * Idempotent: existing non-empty files are skipped unless --force is given.
 */
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(SCRIPT_DIR, '..');
const SPECIES_FILE = path.join(ROOT, 'src', 'core', 'data', 'species.ts');
const OUT_DIR = path.join(ROOT, 'public', 'assets', 'battle-sprites');

const POKEAPI = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon';
const GEN5 = `${POKEAPI}/versions/generation-v/black-white/animated`;
const SHOWDOWN = `${POKEAPI}/other/showdown`;

/** National Dex generation (Gen 1: 1–151, Gen 2: 152–251, Gen 3: 252–386, Gen 4: 387–493, Gen 5: 494–649, …). */
export function dexToGen(dexId) {
  if (dexId <= 151) return 1;
  if (dexId <= 251) return 2;
  if (dexId <= 386) return 3;
  if (dexId <= 493) return 4;
  if (dexId <= 649) return 5;
  if (dexId <= 721) return 6;
  if (dexId <= 809) return 7;
  if (dexId <= 905) return 8;
  return 9;
}

/** @typedef {{ dir: string, ext: string, sources: string[], label: string }} AssetSpec */

/** @returns {AssetSpec[]} */
function assetSpecs(id) {
  return [
    { dir: 'front', ext: 'gif', label: 'front', sources: [`${GEN5}/${id}.gif`, `${SHOWDOWN}/${id}.gif`] },
    { dir: 'back', ext: 'gif', label: 'back', sources: [`${GEN5}/back/${id}.gif`, `${SHOWDOWN}/back/${id}.gif`] },
    {
      dir: 'front-shiny',
      ext: 'gif',
      label: 'front-shiny',
      legacyDir: 'shiny-front',
      sources: [`${GEN5}/shiny/${id}.gif`, `${SHOWDOWN}/shiny/${id}.gif`],
    },
    {
      dir: 'back-shiny',
      ext: 'gif',
      label: 'back-shiny',
      legacyDir: 'shiny-back',
      sources: [`${GEN5}/back/shiny/${id}.gif`, `${SHOWDOWN}/back/shiny/${id}.gif`],
    },
    { dir: 'front-static', ext: 'png', label: 'front-static', sources: [`${POKEAPI}/${id}.png`] },
    { dir: 'back-static', ext: 'png', label: 'back-static', sources: [`${POKEAPI}/back/${id}.png`, `${POKEAPI}/${id}.png`] },
    {
      dir: 'icon',
      ext: 'png',
      label: 'icon',
      sources: [
        `${POKEAPI}/versions/generation-vii/icons/${id}.png`,
        // PokeAPI stores the Gen 8 menu icons under sword-shield/icons (there is no generation-viii/icons/).
        `${POKEAPI}/versions/generation-viii/sword-shield/icons/${id}.png`,
        `${POKEAPI}/${id}.png`,
      ],
    },
  ];
}

function printHelp() {
  console.log(`Usage: node scripts/sync_pokemon_assets.mjs [options]

Options:
  --ids <list>        Comma-separated national dex IDs and/or ranges, e.g. 152,155,158 or 152-251
                      (default: every dexId found in src/core/data/species.ts)
  --force             Re-download even if the local file already exists and is non-empty
  --concurrency <n>   Number of parallel downloads (default 8)
  --dry-run           Print the plan without downloading
  -h, --help          Show this help`);
}

function parseArgs(argv) {
  const opts = { ids: null, force: false, concurrency: 8, dryRun: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const [flag, inline] = arg.includes('=') ? [arg.slice(0, arg.indexOf('=')), arg.slice(arg.indexOf('=') + 1)] : [arg, null];
    const value = () => {
      if (inline !== null) return inline;
      const next = argv[++i];
      if (next === undefined) throw new Error(`Missing value for ${flag}`);
      return next;
    };
    switch (flag) {
      case '--ids':
        opts.ids = parseIdList(value());
        break;
      case '--force':
        opts.force = true;
        break;
      case '--concurrency': {
        const n = Number.parseInt(value(), 10);
        if (!Number.isFinite(n) || n < 1) throw new Error('--concurrency must be a positive integer');
        opts.concurrency = n;
        break;
      }
      case '--dry-run':
        opts.dryRun = true;
        break;
      case '-h':
      case '--help':
        opts.help = true;
        break;
      default:
        throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return opts;
}

function parseIdList(text) {
  const ids = new Set();
  for (const part of text.split(',').map((s) => s.trim()).filter(Boolean)) {
    const range = part.match(/^(\d+)\s*-\s*(\d+)$/);
    if (range) {
      const a = Number(range[1]);
      const b = Number(range[2]);
      for (let n = Math.min(a, b); n <= Math.max(a, b); n++) ids.add(n);
    } else if (/^\d+$/.test(part)) {
      ids.add(Number(part));
    } else {
      throw new Error(`Invalid dex id in --ids: "${part}"`);
    }
  }
  const list = [...ids].filter((n) => n > 0).sort((a, b) => a - b);
  if (list.length === 0) throw new Error('--ids did not contain any valid dex id');
  return list;
}

async function readSpeciesDexIds() {
  const src = await readFile(SPECIES_FILE, 'utf8');
  const ids = new Set();
  for (const m of src.matchAll(/\bdexId:\s*(\d+)/g)) ids.add(Number(m[1]));
  return [...ids].sort((a, b) => a - b);
}

async function isNonEmptyFile(file) {
  try {
    const s = await stat(file);
    return s.isFile() && s.size > 0;
  } catch {
    return false;
  }
}

function looksLikeImage(buf, ext) {
  if (buf.length < 8) return false;
  if (ext === 'gif') return buf.subarray(0, 3).toString('ascii') === 'GIF';
  if (ext === 'png') return buf[0] === 0x89 && buf.subarray(1, 4).toString('ascii') === 'PNG';
  return true;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Fetch with up to 3 retries on transient errors. Returns Buffer, or null on 404. */
async function fetchBinary(url, ext, retries = 3) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'poke-escape-asset-sync' } });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length === 0) throw new Error('empty payload');
      if (!looksLikeImage(buf, ext)) throw new Error(`payload is not a ${ext.toUpperCase()} image`);
      return buf;
    } catch (err) {
      lastErr = err;
      if (attempt < retries) await sleep(400 * 2 ** attempt);
    }
  }
  throw new Error(`${url}: ${lastErr?.message ?? lastErr}`);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return;
  }
  const ids = opts.ids ?? (await readSpeciesDexIds());
  console.log(`Syncing ${ids.length} Pokémon → ${path.relative(ROOT, OUT_DIR)}/  (concurrency ${opts.concurrency}${opts.force ? ', force' : ''})`);

  const jobs = [];
  for (const id of ids) {
    for (const spec of assetSpecs(id)) {
      jobs.push({
        id,
        spec,
        file: path.join(OUT_DIR, `gen${dexToGen(id)}`, spec.dir, `${id}.${spec.ext}`),
        legacyFile: path.join(OUT_DIR, spec.legacyDir ?? spec.dir, `${id}.${spec.ext}`),
      });
    }
  }

  const stats = { downloaded: 0, skipped: 0, migrated: 0, failed: 0, fallback: 0, bytes: 0 };
  const failures = [];
  const fallbacks = [];
  let cursor = 0;

  async function worker() {
    while (cursor < jobs.length) {
      const job = jobs[cursor++];
      const rel = path.relative(OUT_DIR, job.file);
      if (!opts.force && (await isNonEmptyFile(job.file))) {
        stats.skipped++;
        continue;
      }
      if (!opts.force && !opts.dryRun && (await isNonEmptyFile(job.legacyFile))) {
        await mkdir(path.dirname(job.file), { recursive: true });
        await rename(job.legacyFile, job.file);
        stats.migrated++;
        continue;
      }
      if (opts.dryRun) {
        console.log(`  would fetch ${rel}`);
        continue;
      }
      let saved = false;
      const errors = [];
      for (let s = 0; s < job.spec.sources.length; s++) {
        const url = job.spec.sources[s];
        try {
          const buf = await fetchBinary(url, job.spec.ext);
          if (!buf) {
            errors.push(`404 ${url}`);
            continue;
          }
          await mkdir(path.dirname(job.file), { recursive: true });
          const tmp = `${job.file}.tmp`;
          await writeFile(tmp, buf);
          await rename(tmp, job.file);
          stats.downloaded++;
          stats.bytes += buf.length;
          if (s > 0) {
            stats.fallback++;
            fallbacks.push(`${rel} ← ${url.replace(POKEAPI, '…')}`);
          }
          saved = true;
          break;
        } catch (err) {
          errors.push(err.message);
        }
      }
      if (!saved) {
        stats.failed++;
        failures.push(`${rel}: ${errors.join(' | ')}`);
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(opts.concurrency, jobs.length) }, worker));

  // Total on-disk size of the localized sprite folder.
  let totalBytes = 0;
  let totalFiles = 0;
  for (const id of ids) {
    for (const spec of assetSpecs(id)) {
      const f = path.join(OUT_DIR, `gen${dexToGen(id)}`, spec.dir, `${id}.${spec.ext}`);
      try {
        const s = await stat(f);
        if (s.size > 0) {
          totalBytes += s.size;
          totalFiles++;
        }
      } catch {
        /* missing */
      }
    }
  }

  if (fallbacks.length) {
    console.log(`\nUsed fallback source for ${fallbacks.length} file(s):`);
    for (const f of fallbacks) console.log(`  ~ ${f}`);
  }
  if (failures.length) {
    console.log(`\nFailed (${failures.length}):`);
    for (const f of failures) console.log(`  ✗ ${f}`);
  }
  const mb = (n) => (n / 1024 / 1024).toFixed(2);
  console.log(
    `\nSummary: ${ids.length} species, ${jobs.length} expected files | downloaded ${stats.downloaded} (${mb(stats.bytes)} MB)` +
      ` | skipped ${stats.skipped} | migrated ${stats.migrated} | fallback ${stats.fallback} | failed ${stats.failed}`,
  );
  console.log(`On disk for these species: ${totalFiles}/${jobs.length} files, ${mb(totalBytes)} MB`);
  if (stats.failed > 0 || (!opts.dryRun && totalFiles < jobs.length)) process.exitCode = 1;
}

main().catch((err) => {
  console.error(`sync_pokemon_assets failed: ${err.message}`);
  process.exitCode = 1;
});
