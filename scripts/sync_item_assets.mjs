#!/usr/bin/env node
/**
 * sync_item_assets.mjs — batch-localize the Pokémon item icon library and the
 * type / status / UI icon library.
 *
 * Zero external dependencies (Node >= 18, global fetch).
 *
 * Usage:
 *   node scripts/sync_item_assets.mjs                    # curated full catalog (all categories below) + UI icons
 *   node scripts/sync_item_assets.mjs --all              # every flat PNG in PokeAPI sprites/items (entire library)
 *   node scripts/sync_item_assets.mjs --items oran-berry,tm-fire
 *   node scripts/sync_item_assets.mjs --force            # re-download files that already exist
 *   node scripts/sync_item_assets.mjs --concurrency 12   # parallel downloads (default 12)
 *   node scripts/sync_item_assets.mjs --dry-run          # print the plan only
 *   node scripts/sync_item_assets.mjs --skip-ui          # items only
 *   node scripts/sync_item_assets.mjs --ninja-pack <zip> # (re)extract Ninja Adventure CC0 status/UI icons from the
 *                                                       #  official itch.io pack "Ninja Adventure - Asset Pack.zip"
 *
 * Output:
 *   public/assets/items/{slug}.png        PokeAPI/sprites sprites/items (flat, same naming as the existing files)
 *   public/assets/items/INDEX.md          generated catalog grouped by category
 *   public/assets/ui-icons/types/*.svg    duiker101/pokemon-type-svg-icons (18 types)
 *   public/assets/ui-icons/status/*.png   Pixel-boy & AAA "Ninja Adventure Asset Pack" (CC0)
 *   public/assets/ui-icons/ui/*.png       Pixel-boy & AAA "Ninja Adventure Asset Pack" (CC0)
 *   public/assets/ui-icons/INDEX.md       generated icon index
 *
 * Idempotent: existing non-empty, valid files are skipped unless --force is given.
 */
import { mkdir, readFile, readdir, rename, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(SCRIPT_DIR, '..');
const ITEMS_DIR = path.join(ROOT, 'public', 'assets', 'items');
const UI_DIR = path.join(ROOT, 'public', 'assets', 'ui-icons');

const POKEAPI_ITEMS = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items';
const TYPE_SVG_BASE = 'https://raw.githubusercontent.com/duiker101/pokemon-type-svg-icons/master/icons';
const GH_API = 'https://api.github.com/repos/PokeAPI/sprites';

/**
 * Curated catalog. `slug` is the local file name (PokeAPI slug); `source` is the PokeAPI file
 * when it differs (PokeAPI spells the Aurora Ticket "auroraticket").
 */
export const ITEM_CATEGORIES = [
  {
    id: 'balls',
    title: '精灵球 Poké Balls',
    items: 'poke-ball great-ball ultra-ball master-ball safari-ball nest-ball net-ball dive-ball luxury-ball premier-ball quick-ball timer-ball dusk-ball heal-ball fast-ball level-ball lure-ball heavy-ball love-ball friend-ball moon-ball beast-ball repeat-ball dream-ball cherish-ball park-ball sport-ball',
  },
  {
    id: 'medicine',
    title: '药品 / 回复 / 营养剂 Medicine, Recovery & Vitamins',
    items: 'potion super-potion hyper-potion max-potion full-restore fresh-water soda-pop lemonade moomoo-milk antidote burn-heal ice-heal awakening paralyze-heal full-heal lava-cookie revive max-revive revival-herb energy-powder energy-root heal-powder ether max-ether elixir max-elixir x-attack x-defense x-sp-atk x-sp-def x-speed x-accuracy dire-hit guard-spec hp-up protein iron calcium zinc carbos pp-up pp-max rare-candy ability-capsule ability-patch bottle-cap gold-bottle-cap',
  },
  {
    id: 'berries',
    title: '经典树果 Berries',
    items: 'oran-berry sitrus-berry pecha-berry cheri-berry chesto-berry rawst-berry aspear-berry persim-berry lum-berry leppa-berry figy-berry wiki-berry mago-berry aguav-berry iapapa-berry liechi-berry ganlon-berry salac-berry petaya-berry apicot-berry lansat-berry starf-berry enigma-berry yache-berry chople-berry shuca-berry coba-berry occa-berry passho-berry wacan-berry rindo-berry haban-berry colbur-berry babiri-berry roseli-berry',
  },
  {
    id: 'evolution',
    title: '进化石与进化道具 Evolution Stones & Items',
    items: 'fire-stone water-stone thunder-stone leaf-stone moon-stone sun-stone shiny-stone dusk-stone dawn-stone ice-stone oval-stone everstone kings-rock metal-coat dragon-scale up-grade dubious-disc electirizer magmarizer protector reaper-cloth razor-claw razor-fang prism-scale deep-sea-tooth deep-sea-scale linking-cord',
  },
  {
    id: 'held',
    title: '经典携带道具 Held Items（含 18 属性强化道具）',
    items: 'leftovers life-orb choice-band choice-specs choice-scarf focus-sash focus-band assault-vest amulet-coin exp-share lucky-egg soothe-bell smoke-ball eject-button eject-pack red-card eviolite black-sludge toxic-orb flame-orb rocky-helmet heavy-duty-boots weakness-policy air-balloon expert-belt muscle-band wise-glasses scope-lens quick-claw bright-powder white-herb power-herb mental-herb shell-bell metronome light-clay damp-rock heat-rock smooth-rock icy-rock destiny-knot power-weight power-bracer power-belt power-lens power-band power-anklet charcoal mystic-water miracle-seed magnet never-melt-ice black-belt poison-barb soft-sand sharp-beak twisted-spoon silver-powder hard-stone spell-tag dragon-fang black-glasses metal-coat silk-scarf pixie-plate fairy-feather',
  },
  {
    id: 'treasures',
    title: '搜打撤宝物 / 化石 / 碎片 Treasures, Fossils & Shards',
    items: 'nugget big-nugget pearl big-pearl pearl-string stardust star-piece comet-shard tiny-mushroom big-mushroom balm-mushroom rare-bone relic-copper relic-silver relic-gold relic-vase relic-band relic-statue relic-crown heart-scale red-shard blue-shard yellow-shard green-shard helix-fossil dome-fossil old-amber root-fossil claw-fossil skull-fossil armor-fossil cover-fossil plume-fossil jaw-fossil sail-fossil',
  },
  {
    id: 'key',
    title: '重要物品与探索道具 Key Items & Exploration',
    items: 'old-rod good-rod super-rod bicycle dowsing-machine town-map vs-seeker coin-case poke-flute silph-scope card-key lift-key secret-key basement-key storage-key ss-ticket eon-ticket auroraticket mysticticket old-sea-map tri-pass rainbow-pass escape-rope repel super-repel max-repel poke-doll fluffy-tail honey sacred-ash shiny-charm oval-charm catching-charm',
  },
  {
    id: 'tm',
    title: '18 属性招式学习器 TMs',
    items: 'tm-normal tm-fire tm-water tm-grass tm-electric tm-ice tm-fighting tm-poison tm-ground tm-flying tm-psychic tm-bug tm-rock tm-ghost tm-dragon tm-dark tm-steel tm-fairy',
  },
].map((c) => ({ ...c, items: c.items.split(/\s+/).filter(Boolean) }));

/** Local slug -> PokeAPI source slug when they differ. */
const SOURCE_ALIAS = {};

const TYPES = 'normal fire water grass electric ice fighting poison ground flying psychic bug rock ghost dragon dark steel fairy'.split(' ');

/**
 * Status & UI icons extracted from the official Ninja Adventure Asset Pack (CC0).
 * `note` marks icons where the pack has no literal match and the closest same-pack icon is used.
 */
export const NINJA_ICONS = [
  // status
  { dir: 'status', name: 'psn', src: 'Items/Object/ScrollPlant.png', desc: '中毒 Poison（绿色植物卷轴）' },
  { dir: 'status', name: 'tox', src: 'Items/Equipment/Book/BookDeath.png', desc: '剧毒 Badly poisoned（紫黑死亡之书）' },
  { dir: 'status', name: 'brn', src: 'Items/Object/ScrollFire.png', desc: '灼伤 Burn（火焰卷轴）' },
  { dir: 'status', name: 'par', src: 'Items/Object/ScrollThunder.png', desc: '麻痹 Paralysis（雷电卷轴）' },
  { dir: 'status', name: 'slp', src: 'Ui/Emote/emote28.png', desc: '睡眠 Sleep（Zzz 表情气泡）' },
  { dir: 'status', name: 'frz', src: 'Items/Object/ScrollIce.png', desc: '冰冻 Freeze（冰晶卷轴）' },
  { dir: 'status', name: 'fnt', src: 'Items/Object/Skull.png', desc: '濒死 Fainted（骷髅）' },
  { dir: 'status', name: 'physical', src: 'Items/Equipment/Weapon/Sword.png', desc: '物理招式 Physical（剑）' },
  { dir: 'status', name: 'special', src: 'Items/Magic/AlchemyCircle.png', desc: '特殊招式 Special（魔法阵）' },
  { dir: 'status', name: 'status', src: 'Items/Object/Scroll.png', desc: '变化招式 Status（卷轴）' },
  // ui
  { dir: 'ui', name: 'heart', src: 'Ui/Receptacle/IconHeart.png', desc: '生命 / 爱心 Heart' },
  { dir: 'ui', name: 'coin', src: 'Items/Treasure/GoldCoin.png', desc: '金币 Coin' },
  { dir: 'ui', name: 'coin-silver', src: 'Items/Treasure/SilverCoin.png', desc: '银币 Silver coin' },
  { dir: 'ui', name: 'money-bag', src: 'Items/Object/MoneyBag.png', desc: '钱袋 Money bag' },
  { dir: 'ui', name: 'backpack', src: 'Items/Object/Bag.png', desc: '背包 Backpack' },
  { dir: 'ui', name: 'chest', src: 'Items/Treasure/LittleTreasureChest.png', desc: '宝箱 Chest' },
  { dir: 'ui', name: 'chest-big', src: 'Items/Treasure/BigTreasureChest.png', desc: '大宝箱 Big chest' },
  { dir: 'ui', name: 'key', src: 'Items/Treasure/GoldKey.png', desc: '钥匙 Key' },
  { dir: 'ui', name: 'key-silver', src: 'Items/Treasure/SilverKey.png', desc: '银钥匙 Silver key' },
  { dir: 'ui', name: 'compass', src: 'Items/Symbol/Vision.png', desc: '探索 / 视野 Exploration', note: '素材包内没有指南针，使用同包的“视野之眼”图标' },
  { dir: 'ui', name: 'sword', src: 'Items/Equipment/Weapon/Sword.png', desc: '剑 Sword' },
  { dir: 'ui', name: 'shield', src: 'Items/Equipment/Weapon/Shield.png', desc: '盾 Shield' },
  { dir: 'ui', name: 'star', src: 'Ui/Emote/emote29.png', desc: '星星 Star' },
  { dir: 'ui', name: 'settings', src: 'Items/Equipment/Tool/Repair.png', desc: '设置 Settings', note: '素材包内没有齿轮，使用同包的“修理工具（锤+扳手）”图标' },
  { dir: 'ui', name: 'music', src: 'Items/Symbol/Note.png', desc: '音乐 / 声音 Music & sound' },
  { dir: 'ui', name: 'sound', src: 'Ui/Skill Icon/Job & Action/Sing.png', desc: '声音 Sound（唱歌 / 声波）' },
  { dir: 'ui', name: 'hourglass', src: 'Items/Object/Hourglass.png', desc: '时间 Hourglass' },
  { dir: 'ui', name: 'map', src: 'Items/Object/Paper.png', desc: '地图 / 文书 Map' },
  { dir: 'ui', name: 'heal', src: 'Items/Potion/Medipack.png', desc: '治疗 Heal（医疗包）' },
  { dir: 'ui', name: 'gem', src: 'Items/Resource/GemGreen.png', desc: '宝石 Gem' },
];

function printHelp() {
  console.log(`Usage: node scripts/sync_item_assets.mjs [options]

Options:
  --all                 Download every flat PNG in PokeAPI sprites/items (the entire item library)
  --items <a,b,c>       Download only these PokeAPI item slugs
  --force               Re-download even if the local file already exists and is valid
  --concurrency <n>     Parallel downloads (default 12)
  --dry-run             Print the plan without downloading or writing INDEX.md
  --skip-ui             Do not sync public/assets/ui-icons/
  --ninja-pack <zip>    Extract Ninja Adventure CC0 status/UI icons from the official asset pack zip
  -h, --help            Show this help`);
}

function parseArgs(argv) {
  const opts = { all: false, items: null, force: false, concurrency: 12, dryRun: false, skipUi: false, ninjaPack: null, help: false };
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
      case '--all': opts.all = true; break;
      case '--items': opts.items = value().split(',').map((s) => s.trim().replace(/\.png$/, '')).filter(Boolean); break;
      case '--force': opts.force = true; break;
      case '--concurrency': {
        const n = Number.parseInt(value(), 10);
        if (!Number.isFinite(n) || n < 1) throw new Error('--concurrency must be a positive integer');
        opts.concurrency = n;
        break;
      }
      case '--dry-run': opts.dryRun = true; break;
      case '--skip-ui': opts.skipUi = true; break;
      case '--ninja-pack': opts.ninjaPack = value(); break;
      case '-h':
      case '--help': opts.help = true; break;
      default: throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return opts;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function isPng(buf) {
  return buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
}
function isSvg(buf) {
  const head = buf.subarray(0, 512).toString('utf8');
  return /<svg[\s>]/i.test(head) && buf.toString('utf8').includes('</svg>');
}

async function readIfValid(file, kind) {
  try {
    const buf = await readFile(file);
    if (buf.length === 0) return null;
    if (kind === 'png' && !isPng(buf)) return null;
    if (kind === 'svg' && !isSvg(buf)) return null;
    return buf;
  } catch {
    return null;
  }
}

async function fetchBinary(url, kind, retries = 3) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'poke-escape-asset-sync' } });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length === 0) throw new Error('empty payload');
      if (kind === 'png' && !isPng(buf)) throw new Error('payload is not a PNG');
      if (kind === 'svg' && !isSvg(buf)) throw new Error('payload is not an SVG');
      if (kind === 'json') return JSON.parse(buf.toString('utf8'));
      return buf;
    } catch (err) {
      lastErr = err;
      if (attempt < retries) await sleep(400 * 2 ** attempt);
    }
  }
  throw new Error(`${url}: ${lastErr?.message ?? lastErr}`);
}

async function saveAtomic(file, buf) {
  await mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  await writeFile(tmp, buf);
  await rename(tmp, file);
}

async function runPool(jobs, concurrency, fn) {
  let cursor = 0;
  const workers = Array.from({ length: Math.min(concurrency, jobs.length) }, async () => {
    while (cursor < jobs.length) {
      const job = jobs[cursor++];
      await fn(job);
    }
  });
  await Promise.all(workers);
}

/** List every flat PNG slug in PokeAPI sprites/items by walking the git trees (the full recursive tree is truncated). */
async function listAllPokeApiItems() {
  const root = await fetchBinary(`${GH_API}/git/trees/master`, 'json');
  const sprites = root.tree.find((e) => e.path === 'sprites');
  const spritesTree = await fetchBinary(`${GH_API}/git/trees/${sprites.sha}`, 'json');
  const items = spritesTree.tree.find((e) => e.path === 'items');
  const itemsTree = await fetchBinary(`${GH_API}/git/trees/${items.sha}?recursive=1`, 'json');
  if (itemsTree.truncated) throw new Error('PokeAPI items tree listing was truncated');
  return itemsTree.tree
    .filter((e) => e.type === 'blob' && !e.path.includes('/') && e.path.endsWith('.png'))
    .map((e) => e.path.slice(0, -4))
    .sort();
}

async function syncDownloads(jobs, opts, stats) {
  await runPool(jobs, opts.concurrency, async (job) => {
    if (!opts.force && (await readIfValid(job.file, job.kind))) {
      stats.skipped++;
      return;
    }
    if (opts.dryRun) {
      console.log(`  would fetch ${path.relative(ROOT, job.file)} ← ${job.url}`);
      return;
    }
    try {
      const buf = await fetchBinary(job.url, job.kind);
      if (!buf) {
        stats.failed++;
        stats.failures.push(`${path.relative(ROOT, job.file)}: 404 ${job.url}`);
        return;
      }
      await saveAtomic(job.file, buf);
      stats.downloaded++;
      stats.bytes += buf.length;
    } catch (err) {
      stats.failed++;
      stats.failures.push(`${path.relative(ROOT, job.file)}: ${err.message}`);
    }
  });
}

/** Minimal ZIP reader (stored + deflate) so the Ninja Adventure pack can be unpacked without dependencies. */
function readZipEntries(zipBuf) {
  let eocd = -1;
  for (let i = zipBuf.length - 22; i >= Math.max(0, zipBuf.length - 65557); i--) {
    if (zipBuf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('Not a zip file (EOCD not found)');
  const count = zipBuf.readUInt16LE(eocd + 10);
  let off = zipBuf.readUInt32LE(eocd + 16);
  const entries = new Map();
  for (let n = 0; n < count; n++) {
    if (zipBuf.readUInt32LE(off) !== 0x02014b50) throw new Error('Bad central directory');
    const method = zipBuf.readUInt16LE(off + 10);
    const compSize = zipBuf.readUInt32LE(off + 20);
    const nameLen = zipBuf.readUInt16LE(off + 28);
    const extraLen = zipBuf.readUInt16LE(off + 30);
    const commentLen = zipBuf.readUInt16LE(off + 32);
    const localOff = zipBuf.readUInt32LE(off + 42);
    const name = zipBuf.subarray(off + 46, off + 46 + nameLen).toString('utf8');
    entries.set(name, { method, compSize, localOff });
    off += 46 + nameLen + extraLen + commentLen;
  }
  return {
    get(name) {
      const e = entries.get(name);
      if (!e) return null;
      const nameLen = zipBuf.readUInt16LE(e.localOff + 26);
      const extraLen = zipBuf.readUInt16LE(e.localOff + 28);
      const start = e.localOff + 30 + nameLen + extraLen;
      const data = zipBuf.subarray(start, start + e.compSize);
      if (e.method === 0) return Buffer.from(data);
      if (e.method === 8) return inflateRawSync(data);
      throw new Error(`Unsupported zip compression method ${e.method} for ${name}`);
    },
    names: [...entries.keys()],
  };
}

async function syncNinjaIcons(opts, stats) {
  const missing = [];
  for (const icon of NINJA_ICONS) {
    const file = path.join(UI_DIR, icon.dir, `${icon.name}.png`);
    if (!opts.force && (await readIfValid(file, 'png'))) { stats.skipped++; continue; }
    missing.push({ icon, file });
  }
  if (missing.length === 0) return;
  if (!opts.ninjaPack) {
    for (const m of missing) {
      stats.failed++;
      stats.failures.push(`${path.relative(ROOT, m.file)}: missing — pass --ninja-pack <"Ninja Adventure - Asset Pack.zip"> to extract it`);
    }
    return;
  }
  if (opts.dryRun) {
    for (const m of missing) console.log(`  would extract ${path.relative(ROOT, m.file)} ← ${m.icon.src}`);
    return;
  }
  const zip = readZipEntries(await readFile(opts.ninjaPack));
  const prefix = zip.names.find((n) => n.endsWith('LICENSE.txt') && n.includes('/'))?.replace(/LICENSE\.txt$/, '') ?? '';
  for (const m of missing) {
    const buf = zip.get(prefix + m.icon.src) ?? zip.get(m.icon.src);
    if (!buf || !isPng(buf)) {
      stats.failed++;
      stats.failures.push(`${path.relative(ROOT, m.file)}: ${m.icon.src} not found in pack`);
      continue;
    }
    await saveAtomic(m.file, buf);
    stats.downloaded++;
    stats.bytes += buf.length;
  }
}

function fmtBytes(n) {
  return `${n.toLocaleString('en-US')} B (${(n / 1024).toFixed(1)} KiB)`;
}

async function listFiles(dir, ext) {
  try {
    return (await readdir(dir)).filter((f) => f.endsWith(ext)).sort();
  } catch {
    return [];
  }
}

async function pngInfo(file) {
  const buf = await readFile(file);
  const ok = isPng(buf);
  const w = ok && buf.length >= 24 ? buf.readUInt32BE(16) : 0;
  const h = ok && buf.length >= 24 ? buf.readUInt32BE(20) : 0;
  return { ok, size: buf.length, w, h };
}

async function writeItemsIndex() {
  const files = await listFiles(ITEMS_DIR, '.png');
  const present = new Set(files.map((f) => f.slice(0, -4)));
  const categorized = new Set();
  const lines = [];
  lines.push('# 道具图标库索引 Item Icon Library Index');
  lines.push('');
  lines.push('> 自动生成：`node scripts/sync_item_assets.mjs`。所有图标来自 [PokeAPI/sprites](https://github.com/PokeAPI/sprites) `sprites/items/`，文件名与 PokeAPI 道具 slug 一致，路径为 `public/assets/items/{slug}.png`。');
  lines.push('');
  let totalBytes = 0;
  let invalid = 0;
  const info = new Map();
  for (const f of files) {
    const i = await pngInfo(path.join(ITEMS_DIR, f));
    info.set(f, i);
    totalBytes += i.size;
    if (!i.ok) invalid++;
  }
  lines.push(`- 图标总数：**${files.length}** 个 PNG，合计 **${fmtBytes(totalBytes)}**`);
  lines.push(`- PNG 文件头校验：${invalid === 0 ? '全部通过 ✅' : `${invalid} 个异常 ❌`}`);
  lines.push('- 重新同步 / 扩充：`node scripts/sync_item_assets.mjs`（精选全目录）、`--all`（PokeAPI 全部道具）、`--items a,b`（指定 slug）、`--force`（强制重下）');
  lines.push('');
  for (const cat of ITEM_CATEGORIES) {
    const rows = cat.items.filter((s) => present.has(s));
    const missing = cat.items.filter((s) => !present.has(s));
    lines.push(`## ${cat.title}（${rows.length}）`);
    lines.push('');
    lines.push('| 图标 | 文件 | 尺寸 | 大小 |');
    lines.push('|---|---|---|---|');
    for (const s of rows) {
      categorized.add(s);
      const i = info.get(`${s}.png`);
      const alias = s === 'auroraticket' ? ' （Aurora Ticket）' : '';
      lines.push(`| ![${s}](${s}.png) | \`${s}.png\`${alias} | ${i.w}×${i.h} | ${i.size} B |`);
    }
    if (missing.length) lines.push(`\n缺失：${missing.map((m) => `\`${m}\``).join(', ')}`);
    lines.push('');
  }
  const extra = [...present].filter((s) => !categorized.has(s));
  if (extra.length) {
    lines.push(`## 其他 / 项目专用道具 Other & project-specific（${extra.length}）`);
    lines.push('');
    lines.push('| 图标 | 文件 | 尺寸 | 大小 |');
    lines.push('|---|---|---|---|');
    for (const s of extra) {
      const i = info.get(`${s}.png`);
      lines.push(`| ![${s}](${s}.png) | \`${s}.png\` | ${i.w}×${i.h} | ${i.size} B |`);
    }
    lines.push('');
  }
  await writeFile(path.join(ITEMS_DIR, 'INDEX.md'), lines.join('\n'));
  return { count: files.length, bytes: totalBytes, invalid };
}

async function writeUiIndex() {
  const lines = [];
  lines.push('# UI 图标库索引 Type / Status / UI Icon Library');
  lines.push('');
  lines.push('> 自动生成：`node scripts/sync_item_assets.mjs`。');
  lines.push('');
  let count = 0;
  let bytes = 0;
  let invalid = 0;
  const types = await listFiles(path.join(UI_DIR, 'types'), '.svg');
  lines.push(`## 18 属性图标 Types（${types.length}）`);
  lines.push('');
  lines.push('来源：[duiker101/pokemon-type-svg-icons](https://github.com/duiker101/pokemon-type-svg-icons)（仓库未附 LICENSE 文件；README 写明 "for any use"）。');
  lines.push('');
  lines.push('| 图标 | 文件 | 大小 |');
  lines.push('|---|---|---|');
  for (const f of types) {
    const buf = await readFile(path.join(UI_DIR, 'types', f));
    count++; bytes += buf.length;
    if (!isSvg(buf)) invalid++;
    lines.push(`| ![${f}](types/${f}) | \`types/${f}\` | ${buf.length} B |`);
  }
  lines.push('');
  for (const [dir, title] of [['status', '状态 / 招式分类图标 Status & move category'], ['ui', '通用 UI 图标 UI']]) {
    const files = await listFiles(path.join(UI_DIR, dir), '.png');
    lines.push(`## ${title}（${files.length}）`);
    lines.push('');
    lines.push('来源：Pixel-boy & AAA "Ninja Adventure Asset Pack"（[itch.io](https://pixel-boy.itch.io/ninja-adventure-asset-pack)），CC0 1.0。');
    lines.push('');
    lines.push('| 图标 | 文件 | 说明 | 原始文件 | 大小 |');
    lines.push('|---|---|---|---|---|');
    for (const f of files) {
      const i = await pngInfo(path.join(UI_DIR, dir, f));
      count++; bytes += i.size;
      if (!i.ok) invalid++;
      const meta = NINJA_ICONS.find((n) => n.dir === dir && `${n.name}.png` === f);
      const desc = meta ? `${meta.desc}${meta.note ? `（注：${meta.note}）` : ''}` : '';
      lines.push(`| ![${f}](${dir}/${f}) | \`${dir}/${f}\` | ${desc} | ${meta ? `\`${meta.src}\`` : ''} | ${i.size} B |`);
    }
    lines.push('');
  }
  lines.push(`合计 **${count}** 个图标，${fmtBytes(bytes)}；完整性校验：${invalid === 0 ? '全部通过 ✅' : `${invalid} 个异常 ❌`}`);
  lines.push('');
  await mkdir(UI_DIR, { recursive: true });
  await writeFile(path.join(UI_DIR, 'INDEX.md'), lines.join('\n'));
  return { count, bytes, invalid };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) { printHelp(); return; }

  let slugs;
  if (opts.items) slugs = opts.items;
  else if (opts.all) slugs = await listAllPokeApiItems();
  else slugs = [...new Set(ITEM_CATEGORIES.flatMap((c) => c.items))];

  const itemJobs = slugs.map((slug) => ({
    file: path.join(ITEMS_DIR, `${slug}.png`),
    url: `${POKEAPI_ITEMS}/${SOURCE_ALIAS[slug] ?? slug}.png`,
    kind: 'png',
  }));
  console.log(`Items: ${itemJobs.length} slugs → public/assets/items/ (concurrency ${opts.concurrency}${opts.force ? ', force' : ''})`);
  const itemStats = { downloaded: 0, skipped: 0, failed: 0, bytes: 0, failures: [] };
  await syncDownloads(itemJobs, opts, itemStats);

  const uiStats = { downloaded: 0, skipped: 0, failed: 0, bytes: 0, failures: [] };
  if (!opts.skipUi) {
    const typeJobs = TYPES.map((t) => ({ file: path.join(UI_DIR, 'types', `${t}.svg`), url: `${TYPE_SVG_BASE}/${t}.svg`, kind: 'svg' }));
    await syncDownloads(typeJobs, opts, uiStats);
    await syncNinjaIcons(opts, uiStats);
  }

  for (const s of [itemStats, uiStats]) for (const f of s.failures) console.log(`  ✗ ${f}`);

  const mb = (n) => (n / 1024 / 1024).toFixed(2);
  console.log(`Items summary: downloaded ${itemStats.downloaded} (${mb(itemStats.bytes)} MB) | skipped ${itemStats.skipped} | failed ${itemStats.failed}`);
  if (!opts.skipUi) console.log(`UI icons summary: downloaded ${uiStats.downloaded} (${mb(uiStats.bytes)} MB) | skipped ${uiStats.skipped} | failed ${uiStats.failed}`);

  if (!opts.dryRun) {
    const items = await writeItemsIndex();
    console.log(`public/assets/items/: ${items.count} PNG, ${fmtBytes(items.bytes)}, invalid ${items.invalid}`);
    if (!opts.skipUi) {
      const ui = await writeUiIndex();
      console.log(`public/assets/ui-icons/: ${ui.count} icons, ${fmtBytes(ui.bytes)}, invalid ${ui.invalid}`);
    }
  }
  if (itemStats.failed + uiStats.failed > 0) process.exitCode = 1;
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  main().catch((err) => {
    console.error(`sync_item_assets failed: ${err.message}`);
    process.exitCode = 1;
  });
}
