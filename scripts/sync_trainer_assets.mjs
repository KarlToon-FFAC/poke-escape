#!/usr/bin/env node
/**
 * sync_trainer_assets.mjs — batch-localize cross-generation Pokémon Showdown trainer sprites.
 * Organizes sprites by debut generation into public/assets/trainers-all/{gen1..gen9,other}/
 * and generates public/assets/trainers-all/INDEX.md.
 */
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(SCRIPT_DIR, '..');
const OUT_DIR = path.join(ROOT, 'public', 'assets', 'trainers-all');
const BASE_URL = 'https://play.pokemonshowdown.com/sprites/trainers';
const RETRIES = 3;

const CATALOG = {
  "gen1": {
    "title": "Gen 1 — 关都 (Kanto)",
    "files": [
      "red.png",
      "red-gen1.png",
      "red-gen3.png",
      "leaf-gen3.png",
      "blue.png",
      "blue-gen3.png",
      "oak.png",
      "brock.png",
      "misty.png",
      "ltsurge.png",
      "erika.png",
      "koga.png",
      "sabrina.png",
      "blaine.png",
      "giovanni.png",
      "lorelei-gen3.png",
      "bruno.png",
      "agatha-gen3.png",
      "lance.png",
      "teamrocket.png",
      "rocketgrunt.png",
      "rocketgruntf.png",
      "jessiejames-gen1.png",
      "bill-gen3.png"
    ]
  },
  "gen2": {
    "title": "Gen 2 — 城都 (Johto)",
    "files": [
      "ethan.png",
      "lyra.png",
      "kris.png",
      "silver.png",
      "elm.png",
      "falkner.png",
      "bugsy.png",
      "whitney.png",
      "morty.png",
      "chuck.png",
      "jasmine.png",
      "pryce.png",
      "clair.png",
      "will.png",
      "karen.png",
      "janine.png",
      "archer.png",
      "ariana.png",
      "petrel.png",
      "proton.png",
      "eusine.png"
    ]
  },
  "gen3": {
    "title": "Gen 3 — 丰缘 (Hoenn)",
    "files": [
      "brendan.png",
      "brendan-rs.png",
      "may.png",
      "may-rs.png",
      "wally.png",
      "birch.png",
      "roxanne.png",
      "brawly.png",
      "wattson.png",
      "flannery.png",
      "norman.png",
      "winona.png",
      "tateandliza-gen3.png",
      "juan.png",
      "sidney.png",
      "phoebe-gen3.png",
      "glacia.png",
      "drake-gen3.png",
      "wallace.png",
      "steven.png",
      "anabel.png",
      "noland.png",
      "tucker.png",
      "lucy.png",
      "spenser.png",
      "brandon.png",
      "greta.png",
      "archie-gen3.png",
      "aquagrunt.png",
      "aquagruntf.png",
      "matt.png",
      "shelly.png",
      "maxie-gen3.png",
      "magmagrunt.png",
      "magmagruntf.png",
      "tabitha.png",
      "courtney.png",
      "zinnia.png"
    ]
  },
  "gen4": {
    "title": "Gen 4 — 神奥 (Sinnoh)",
    "files": [
      "lucas.png",
      "dawn.png",
      "barry.png",
      "rowan.png",
      "roark.png",
      "gardenia.png",
      "maylene.png",
      "crasherwake.png",
      "fantina.png",
      "byron.png",
      "candice.png",
      "volkner.png",
      "aaron.png",
      "bertha.png",
      "flint.png",
      "lucian.png",
      "cynthia.png",
      "palmer.png",
      "cyrus.png",
      "galacticgrunt.png",
      "galacticgruntf.png",
      "mars.png",
      "jupiter.png",
      "saturn.png",
      "cheryl.png",
      "riley.png",
      "marley.png",
      "mira.png",
      "buck.png"
    ]
  },
  "gen5": {
    "title": "Gen 5 — 合众 (Unova)",
    "files": [
      "hilbert.png",
      "hilda.png",
      "nate.png",
      "rosa.png",
      "cheren.png",
      "bianca.png",
      "hugh.png",
      "n.png",
      "juniper.png",
      "cilan.png",
      "chili.png",
      "cress.png",
      "lenora.png",
      "burgh.png",
      "elesa.png",
      "clay.png",
      "skyla.png",
      "brycen.png",
      "drayden.png",
      "iris.png",
      "iris-gen5bw2.png",
      "roxie.png",
      "marlon.png",
      "shauntal.png",
      "grimsley.png",
      "caitlin.png",
      "marshal.png",
      "alder.png",
      "ingo.png",
      "emmet.png",
      "ghetsis.png",
      "colress.png",
      "plasmagrunt.png",
      "plasmagruntf.png"
    ]
  },
  "gen6": {
    "title": "Gen 6 — 卡洛斯 (Kalos)",
    "files": [
      "calem.png",
      "serena.png",
      "shauna.png",
      "tierno.png",
      "trevor.png",
      "sycamore.png",
      "viola.png",
      "grant.png",
      "korrina.png",
      "ramos.png",
      "clemont.png",
      "valerie.png",
      "olympia.png",
      "wulfric.png",
      "malva.png",
      "siebold.png",
      "wikstrom.png",
      "drasna.png",
      "diantha.png",
      "lysandre.png",
      "flaregrunt.png",
      "flaregruntf.png",
      "az.png"
    ]
  },
  "gen7": {
    "title": "Gen 7 — 阿罗拉 (Alola)",
    "files": [
      "elio.png",
      "selene.png",
      "hau.png",
      "gladion.png",
      "lillie.png",
      "kukui.png",
      "burnet.png",
      "ilima.png",
      "lana.png",
      "kiawe.png",
      "mallow.png",
      "sophocles.png",
      "acerola.png",
      "mina.png",
      "hala.png",
      "olivia.png",
      "nanu.png",
      "hapu.png",
      "kahili.png",
      "lusamine.png",
      "guzma.png",
      "plumeria.png",
      "skullgrunt.png",
      "skullgruntf.png",
      "faba.png",
      "wicke.png"
    ]
  },
  "gen8": {
    "title": "Gen 8 — 伽勒尔 & 洗翠 (Galar / Hisui)",
    "files": [
      "victor.png",
      "gloria.png",
      "hop.png",
      "bede.png",
      "marnie.png",
      "sonia.png",
      "magnolia.png",
      "milo.png",
      "nessa.png",
      "kabu.png",
      "bea.png",
      "allister.png",
      "opal.png",
      "gordie.png",
      "melony.png",
      "piers.png",
      "raihan.png",
      "leon.png",
      "rose.png",
      "oleana.png",
      "yellgrunt.png",
      "yellgruntf.png",
      "rei.png",
      "akari.png",
      "laventon.png",
      "adaman.png",
      "irida.png",
      "volo.png"
    ]
  },
  "gen9": {
    "title": "Gen 9 — 帕底亚 (Paldea)",
    "files": [
      "florian-s.png",
      "juliana-s.png",
      "nemona-v.png",
      "arven-v.png",
      "penny.png",
      "sada.png",
      "turo.png",
      "jacq.png",
      "katy.png",
      "brassius.png",
      "iono.png",
      "kofu.png",
      "larry.png",
      "ryme.png",
      "tulip.png",
      "grusha.png",
      "rika.png",
      "poppy.png",
      "hassel.png",
      "geeta.png",
      "giacomo.png",
      "mela.png",
      "atticus.png",
      "ortega.png",
      "eri.png",
      "kieran.png",
      "carmine.png"
    ]
  },
  "other": {
    "title": "Other — 经典跨世代训练家职业与路人 NPC",
    "files": [
      "youngster.png",
      "youngster-gen3.png",
      "lass.png",
      "lass-gen3.png",
      "bugcatcher.png",
      "hiker.png",
      "fisherman.png",
      "scientist.png",
      "acetrainer.png",
      "acetrainerf.png",
      "beauty.png",
      "swimmer.png",
      "swimmerf.png",
      "psychic.png",
      "psychicf.png",
      "blackbelt.png",
      "nurse.png",
      "waiter.png",
      "waitress.png",
      "picnicker.png",
      "camper.png",
      "pokemaniac.png",
      "hexmaniac-gen6.png",
      "dragontamer.png",
      "birdkeeper.png",
      "biker.png",
      "burglar.png",
      "channeler-gen3.png",
      "gentleman.png",
      "lady.png",
      "richboy.png",
      "aromalady.png",
      "pokemonranger.png",
      "pokemonrangerf.png",
      "veteran.png",
      "veteranf.png",
      "pokemonbreeder.png",
      "pokemonbreederf.png",
      "twins.png",
      "schoolkid.png",
      "ninjaboy.png"
    ]
  }
};

function parseArgs(argv) {
  const opts = { concurrency: 16, force: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--concurrency') opts.concurrency = Number(argv[++i]);
    else if (argv[i] === '--force') opts.force = true;
  }
  return opts;
}

function isPng(buf) {
  return buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47 && buf.readUInt32BE(4) === 0x0d0a1a0a;
}

function pngDims(buf) {
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

async function fetchPng(url) {
  let lastErr;
  for (let attempt = 0; attempt <= RETRIES; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'poke-escape-trainer-sync' } });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const buf = Buffer.from(await res.arrayBuffer());
      if (!isPng(buf)) throw new Error('invalid PNG payload');
      return buf;
    } catch (err) {
      lastErr = err;
      if (attempt < RETRIES) await new Promise((r) => setTimeout(r, 400 * 2 ** attempt));
    }
  }
  throw new Error(url + ': ' + (lastErr?.message ?? lastErr));
}

async function runPool(items, concurrency, worker) {
  let idx = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (idx < items.length) {
      const i = idx++;
      await worker(items[i]);
    }
  });
  await Promise.all(runners);
}

function fmtBytes(b) {
  return b < 1024 ? b + ' B' : (b / 1024).toFixed(1) + ' KB';
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const tasks = [];
  for (const [gen, spec] of Object.entries(CATALOG)) {
    for (const file of spec.files) tasks.push({ gen, file });
  }
  let downloaded = 0;
  let skipped = 0;
  const failed = [];
  const records = new Map();

  await runPool(tasks, opts.concurrency, async ({ gen, file }) => {
    const dir = path.join(OUT_DIR, gen);
    await mkdir(dir, { recursive: true });
    const dest = path.join(dir, file);
    try {
      let buf = null;
      if (!opts.force) {
        try {
          const st = await stat(dest);
          if (st.size > 0) {
            const existing = await readFile(dest);
            if (isPng(existing)) { buf = existing; skipped++; }
          }
        } catch {}
      }
      if (!buf) {
        buf = await fetchPng(BASE_URL + '/' + file);
        if (!buf) { failed.push(gen + '/' + file + ': 404'); return; }
        const tmp = dest + '.tmp-' + process.pid;
        await writeFile(tmp, buf);
        await rename(tmp, dest);
        downloaded++;
      }
      const { width, height } = pngDims(buf);
      records.set(gen + '/' + file, { gen, file, width, height, bytes: buf.length });
    } catch (err) {
      failed.push(gen + '/' + file + ': ' + err.message);
    }
  });

  let totalFiles = 0;
  let totalBytes = 0;
  const lines = [
    '# 跨世代训练家像素立绘库 (`public/assets/trainers-all/`)',
    '',
    '本目录由 `scripts/sync_trainer_assets.mjs` 从 [Pokémon Showdown Sprites](https://play.pokemonshowdown.com/sprites/trainers/) 批量拉取并按角色首发世代分类整理，全部为透明底像素 PNG。',
    '',
    '## 各世代总览',
    '',
    '| 目录 | 世代 / 分类 | 文件数 | 总体积 |',
    '|---|---|---:|---:|',
  ];
  const sections = [];
  for (const [gen, spec] of Object.entries(CATALOG)) {
    const genRecs = spec.files.map((f) => records.get(gen + '/' + f)).filter(Boolean);
    const genBytes = genRecs.reduce((s, r) => s + r.bytes, 0);
    totalFiles += genRecs.length;
    totalBytes += genBytes;
    lines.push('| `' + gen + '/` | ' + spec.title + ' | ' + genRecs.length + ' | ' + fmtBytes(genBytes) + ' |');
    const sec = [
      '## ' + spec.title + ' (`' + gen + '/`, ' + genRecs.length + ' 张)',
      '',
      '| 文件路径 | 像素尺寸 | 体积 |',
      '|---|---:|---:|',
      ...genRecs.map((r) => '| `' + r.gen + '/' + r.file + '` | ' + r.width + '×' + r.height + ' | ' + fmtBytes(r.bytes) + ' |'),
      '',
    ];
    sections.push(sec.join('\n'));
  }
  lines.push('| **合计** | **Gen 1–Gen 9 + Other** | **' + totalFiles + '** | **' + fmtBytes(totalBytes) + ' (' + (totalBytes / 1024 / 1024).toFixed(2) + ' MB)** |');
  lines.push('', ...sections);
  await writeFile(path.join(OUT_DIR, 'INDEX.md'), lines.join('\n'));
  console.log('Synced trainers: ' + totalFiles + '/' + tasks.length + ' valid PNGs (downloaded ' + downloaded + ', skipped ' + skipped + ', failed ' + failed.length + '), total ' + fmtBytes(totalBytes));
  if (failed.length) { console.error('FAILED:\n  ' + failed.join('\n  ')); process.exitCode = 1; }
}

main().catch((err) => { console.error(err); process.exitCode = 1; });
