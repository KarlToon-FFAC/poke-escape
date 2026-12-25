#!/usr/bin/env node
/**
 * sync_pokemon_cries.mjs — batch-localize Pokémon cries (OGG) into the repo.
 *
 * Zero external dependencies (Node >= 18, uses global fetch).
 *
 * Usage:
 *   node scripts/sync_pokemon_cries.mjs                        # Gen 1: --ids 1-151
 *   node scripts/sync_pokemon_cries.mjs --ids 152-251          # Gen 2 (future expansion)
 *   node scripts/sync_pokemon_cries.mjs --ids 152,155,158      # arbitrary national dex IDs
 *   node scripts/sync_pokemon_cries.mjs --force                # re-download existing files
 *   node scripts/sync_pokemon_cries.mjs --concurrency 12       # parallel downloads (default 12)
 *   node scripts/sync_pokemon_cries.mjs --dry-run              # only print what would be fetched
 *
 * Source (PokeAPI/cries):
 *   primary : https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/latest/{id}.ogg
 *   fallback: https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/legacy/{id}.ogg
 *
 * Output:
 *   public/assets/audio/cries/gen{N}/{pad4}.ogg   e.g. gen1/0001.ogg … gen1/0151.ogg, gen2/0152.ogg …
 *   Organized by National Dex generation: gen1/ (0001–0151), gen2/ (0152–0251), gen3/ (0252–0386),
 *   gen4/ (0387–0493), gen5/ (0494–0649), …
 *   Legacy flat files (cries/{pad4}.ogg) are moved into gen{N}/ instead of being downloaded again.
 *
 * Idempotent: existing files that start with the 4-byte "OggS" magic are skipped unless --force.
 * Transient failures are retried up to 3 times per source URL. Every written file is validated
 * against the "OggS" header; invalid downloads are never kept.
 */
import { mkdir, open, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(SCRIPT_DIR, '..');
const OUT_DIR = path.join(ROOT, 'public', 'assets', 'audio', 'cries');

const CRIES_BASE = 'https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon';
const SOURCES = [
  { label: 'latest', url: (id) => `${CRIES_BASE}/latest/${id}.ogg` },
  { label: 'legacy', url: (id) => `${CRIES_BASE}/legacy/${id}.ogg` },
];
const MAX_RETRIES = 3;
const TIMEOUT_MS = 30000;

function printHelp() {
  console.log(`Usage: node scripts/sync_pokemon_cries.mjs [options]

Options:
  --ids <list>        Comma-separated national dex IDs and/or ranges, e.g. 152-251 or 152,155,158
                      (default: 1-151, all Gen 1 Kanto species)
  --force             Re-download even if the local file already exists and is a valid OGG
  --concurrency <n>   Number of parallel downloads (default 12)
  --dry-run           Print the plan without downloading
  -h, --help          Show this help`);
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

function parseArgs(argv) {
  const opts = { ids: null, force: false, concurrency: 12, dryRun: false, help: false };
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

const pad4 = (id) => String(id).padStart(4, '0');

function isOgg(buf) {
  return buf.length >= 4 && buf[0] === 0x4f && buf[1] === 0x67 && buf[2] === 0x67 && buf[3] === 0x53; // "OggS"
}

async function readHeader(file) {
  let fh;
  try {
    fh = await open(file, 'r');
    const buf = Buffer.alloc(4);
    const { bytesRead } = await fh.read(buf, 0, 4, 0);
    return bytesRead === 4 ? buf : null;
  } catch {
    return null;
  } finally {
    await fh?.close();
  }
}

async function isValidOggFile(file) {
  const head = await readHeader(file);
  return head !== null && isOgg(head);
}

const sleep = (ms) => new Promise((res) => setTimeout(res, ms));

/** Fetch one URL with retries. Returns { buf } | { notFound: true } | { error }. */
async function fetchWithRetry(url) {
  let lastError = null;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (res.status === 404) return { notFound: true };
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (!isOgg(buf)) throw new Error(`response is not an OGG file (${buf.length} bytes)`);
      return { buf };
    } catch (err) {
      lastError = err;
      if (attempt < MAX_RETRIES) await sleep(400 * attempt);
    }
  }
  return { error: lastError?.message ?? String(lastError) };
}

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

const cryPath = (id) => path.join(OUT_DIR, `gen${dexToGen(id)}`, `${pad4(id)}.ogg`);

async function syncOne(id, opts) {
  const dest = cryPath(id);
  if (!opts.force && (await isValidOggFile(dest))) return { id, status: 'skipped' };
  const legacy = path.join(OUT_DIR, `${pad4(id)}.ogg`);
  if (!opts.force && (await isValidOggFile(legacy))) {
    await mkdir(path.dirname(dest), { recursive: true });
    await rename(legacy, dest);
    return { id, status: 'migrated' };
  }
  if (opts.dryRun) return { id, status: 'planned' };
  await mkdir(path.dirname(dest), { recursive: true });

  const errors = [];
  for (const src of SOURCES) {
    const result = await fetchWithRetry(src.url(id));
    if (result.buf) {
      const tmp = `${dest}.tmp-${process.pid}`;
      await writeFile(tmp, result.buf);
      await rename(tmp, dest);
      if (!(await isValidOggFile(dest))) {
        await rm(dest, { force: true });
        errors.push(`${src.label}: written file failed OggS validation`);
        continue;
      }
      return { id, status: 'downloaded', source: src.label, bytes: result.buf.length };
    }
    errors.push(`${src.label}: ${result.notFound ? '404 not found' : result.error}`);
  }
  return { id, status: 'failed', error: errors.join('; ') };
}

async function runPool(items, concurrency, worker) {
  const results = new Array(items.length);
  let next = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await worker(items[i]);
    }
  });
  await Promise.all(runners);
  return results;
}

async function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`Error: ${err.message}\n`);
    printHelp();
    process.exit(2);
  }
  if (opts.help) {
    printHelp();
    return;
  }
  const ids = opts.ids ?? parseIdList('1-151');
  await mkdir(OUT_DIR, { recursive: true });

  console.log(
    `Syncing ${ids.length} Pokémon cries → ${path.relative(ROOT, OUT_DIR)}/ ` +
      `(concurrency ${opts.concurrency}${opts.force ? ', force' : ''}${opts.dryRun ? ', dry-run' : ''})`,
  );

  const results = await runPool(ids, opts.concurrency, (id) => syncOne(id, opts));
  const count = (s) => results.filter((r) => r.status === s).length;
  const fallback = results.filter((r) => r.status === 'downloaded' && r.source === 'legacy');
  const failed = results.filter((r) => r.status === 'failed');

  for (const r of fallback) console.log(`  #${pad4(r.id)} used legacy fallback`);
  for (const r of failed) console.error(`  #${pad4(r.id)} FAILED: ${r.error}`);

  // Final validation pass over every requested file.
  let invalid = 0;
  if (!opts.dryRun) {
    for (const id of ids) {
      if (!(await isValidOggFile(cryPath(id)))) {
        invalid++;
        console.error(`  #${pad4(id)} missing or invalid OggS header`);
      }
    }
  }

  console.log(
    `Done: downloaded ${count('downloaded')} (latest ${count('downloaded') - fallback.length}, legacy ${fallback.length}), ` +
      `skipped ${count('skipped')}, migrated ${count('migrated')}, planned ${count('planned')}, failed ${failed.length}` +
      (opts.dryRun ? '' : `, invalid ${invalid}`),
  );
  if (failed.length > 0 || invalid > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
