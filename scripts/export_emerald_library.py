#!/usr/bin/env python3
"""
Export complete GBA Pokemon Emerald (Gen 3 Hoenn) PNG asset library
from pret/pokeemerald into public/assets/maps/gen3-hoenn-emerald/.

Verified constants from pret/pokeemerald include/fieldmap.h:
  NUM_TILES_IN_PRIMARY     = 512
  NUM_TILES_TOTAL          = 1024
  NUM_METATILES_IN_PRIMARY = 512
  NUM_METATILES_TOTAL      = 1024
  NUM_PALS_IN_PRIMARY      = 6
  NUM_PALS_TOTAL           = 13
"""
import argparse
import json
import re
import struct
from pathlib import Path
from PIL import Image

NUM_TILES_IN_PRIMARY = 512
NUM_METATILES_IN_PRIMARY = 512
NUM_PALS_IN_PRIMARY = 6
NUM_PALS_TOTAL = 13


def load_jasc_pal(path: Path) -> list[tuple[int, int, int, int]]:
    lines = [l.strip() for l in path.read_text().splitlines() if l.strip()]
    if not lines or lines[0] != 'JASC-PAL':
        raise ValueError(f'Not JASC-PAL: {path}')
    count = int(lines[2])
    colors = []
    for i in range(count):
        r, g, b = map(int, lines[3 + i].split())
        colors.append((r, g, b, 0 if i == 0 else 255))
    while len(colors) < 16:
        colors.append((0, 0, 0, 0))
    return colors[:16]


def load_tileset_palettes(ts_dir: Path) -> list[list[tuple[int, int, int, int]]]:
    pals = []
    pal_dir = ts_dir / 'palettes'
    for i in range(16):
        p = pal_dir / f'{i:02d}.pal'
        if p.exists():
            pals.append(load_jasc_pal(p))
        else:
            pals.append([(0, 0, 0, 0)] * 16)
    return pals


def load_tiles_4bpp_indices(tiles_png: Path) -> list[list[list[int]]]:
    """Load 128px-wide indexed PNG into list of 8x8 tiles of palette indices (0..15)."""
    img = Image.open(tiles_png)
    if img.mode != 'P':
        img = img.convert('P')
    w, h = img.size
    px = img.load()
    tiles = []
    for ty in range(0, h, 8):
        for tx in range(0, w, 8):
            tile = []
            for y in range(8):
                row = [px[tx + x, ty + y] & 0x0F for x in range(8)]
                tile.append(row)
            tiles.append(tile)
    return tiles


def parse_metatiles(bin_path: Path) -> list[list[int]]:
    data = bin_path.read_bytes()
    count = len(data) // 16
    mts = []
    for i in range(count):
        entries = list(struct.unpack_from('<8H', data, i * 16))
        mts.append(entries)
    return mts


def render_metatile(
    entries: list[int],
    pri_tiles: list[list[list[int]]],
    sec_tiles: list[list[list[int]]],
    pals: list[list[tuple[int, int, int, int]]],
    opaque_bg: bool = True,
) -> Image.Image:
    img = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
    px = img.load()
    # Two layers: 0..3 bottom, 4..7 top
    for layer in (0, 1):
        for q in range(4):
            val = entries[layer * 4 + q]
            tile_id = val & 0x3FF
            xflip = bool((val >> 10) & 1)
            yflip = bool((val >> 11) & 1)
            pal_idx = (val >> 12) & 0x0F
            if tile_id < NUM_TILES_IN_PRIMARY:
                tile = pri_tiles[tile_id] if tile_id < len(pri_tiles) else None
            else:
                sid = tile_id - NUM_TILES_IN_PRIMARY
                tile = sec_tiles[sid] if sid < len(sec_tiles) else None
            if tile is None:
                continue
            pal = pals[pal_idx] if pal_idx < len(pals) else pals[0]
            ox = (q % 2) * 8
            oy = (q // 2) * 8
            for y in range(8):
                sy = 7 - y if yflip else y
                row = tile[sy]
                for x in range(8):
                    sx = 7 - x if xflip else x
                    ci = row[sx]
                    if ci == 0:
                        if layer == 0 and opaque_bg and pal_idx < len(pals):
                            r, g, b, _ = pal[0]
                            px[ox + x, oy + y] = (r, g, b, 255)
                        continue
                    px[ox + x, oy + y] = pal[ci]
    return img


def combine_palettes(pri_pals, sec_pals):
    out = []
    for i in range(16):
        if i < NUM_PALS_IN_PRIMARY:
            out.append(pri_pals[i])
        elif sec_pals is not None:
            out.append(sec_pals[i])
        else:
            out.append(pri_pals[i])
    return out


def is_nonempty_metatile(entries: list[int]) -> bool:
    return any((e & 0x3FF) != 0 for e in entries)


def fmt_bytes(n: int) -> str:
    return f'{n / 1024:.1f} KB' if n >= 1024 else f'{n} B'


def parse_tileset_folder_map(em: Path) -> dict[str, str]:
    """Map gTileset_Name -> folder name under data/tilesets/{primary,secondary}/."""
    headers = (em / 'src/data/tilesets/headers.h').read_text()
    graphics = (em / 'src/data/tilesets/graphics.h').read_text()
    # gTilesetTiles_Foo -> data/tilesets/(primary|secondary)/<folder>/tiles.png
    tile_sym_to_path = {}
    for m in re.finditer(r'gTilesetTiles_(\w+)\[\][^\"]*\"(data/tilesets/[^\"]+)\"', graphics):
        tile_sym_to_path[f'gTilesetTiles_{m.group(1)}'] = m.group(2)
    ts_map = {}
    for m in re.finditer(r'const struct Tileset (gTileset_\w+)\s*=\s*\{([^}]+)\};', headers):
        name, body = m.group(1), m.group(2)
        tm = re.search(r'\.tiles\s*=\s*(gTilesetTiles_\w+)', body)
        if tm and tm.group(1) in tile_sym_to_path:
            p = tile_sym_to_path[tm.group(1)]
            # e.g. data/tilesets/secondary/fortree/tiles.png
            parts = p.split('/')
            ts_map[name] = '/'.join(parts[2:-1])  # primary/general or secondary/fortree
    return ts_map


def export_tilesets(em: Path, out_dir: Path):
    ts_out = out_dir / 'tilesets'
    ts_out.mkdir(parents=True, exist_ok=True)
    records = []

    # Build secondary -> primary pairing from data/layouts/layouts.json
    ts_sym_map = parse_tileset_folder_map(em)
    layouts_data = json.loads((em / 'data/layouts/layouts.json').read_text())['layouts']
    sec_to_pri: dict[str, str] = {}
    for lay in layouts_data:
        pri_rel = ts_sym_map.get(lay.get('primary_tileset', ''))
        sec_rel = ts_sym_map.get(lay.get('secondary_tileset', ''))
        if pri_rel and sec_rel and pri_rel.startswith('primary/') and sec_rel.startswith('secondary/'):
            sec_key = sec_rel.split('/', 1)[1]
            pri_key = pri_rel.split('/', 1)[1]
            sec_to_pri.setdefault(sec_key, pri_key)

    # Cache loaded primary tilesets
    pri_cache = {}
    for pri_name in ('general', 'building', 'secret_base'):
        pdir = em / 'data/tilesets/primary' / pri_name
        tiles = load_tiles_4bpp_indices(pdir / 'tiles.png')
        pals = load_tileset_palettes(pdir)
        mts = parse_metatiles(pdir / 'metatiles.bin')
        pri_cache[pri_name] = (tiles, pals, mts)

        # Render primary sheet (16 cols)
        valid_count = len(mts)
        while valid_count > 0 and not is_nonempty_metatile(mts[valid_count - 1]):
            valid_count -= 1
        rows = (valid_count + 15) // 16
        sheet = Image.new('RGBA', (256, max(1, rows) * 16), (0, 0, 0, 0))
        for i in range(valid_count):
            mt_img = render_metatile(mts[i], tiles, [], pals, opaque_bg=True)
            sheet.paste(mt_img, ((i % 16) * 16, (i // 16) * 16))
        fname = f'primary_{pri_name}.png'
        fpath = ts_out / fname
        sheet.save(fpath, 'PNG', optimize=True)
        records.append({
            'file': f'tilesets/{fname}',
            'size': sheet.size,
            'bytes': fpath.stat().st_size,
            'source': f'data/tilesets/primary/{pri_name}/',
            'desc': f'主瓦片集（{pri_name}，{valid_count} 个 16×16 metatile，16 列排布）',
        })

    # Export all secondary tilesets (including secret_base variants)
    sec_root = em / 'data/tilesets/secondary'
    for sdir in sorted(sec_root.iterdir()):
        if not sdir.is_dir() or sdir.name.startswith('unused'):
            continue
        if sdir.name == 'secret_base':
            # Export each color variant of secret_base
            pri_tiles, pri_pals, _ = pri_cache['secret_base']
            sb_mts_path = sdir / 'metatiles.bin'
            if not sb_mts_path.exists():
                continue
            sb_mts = parse_metatiles(sb_mts_path)
            for vdir in sorted(sdir.iterdir()):
                if not vdir.is_dir() or not (vdir / 'tiles.png').exists():
                    continue
                sec_tiles = load_tiles_4bpp_indices(vdir / 'tiles.png')
                sec_pals = load_tileset_palettes(vdir)
                pals = combine_palettes(pri_pals, sec_pals)
                valid_count = len(sb_mts)
                while valid_count > 0 and not is_nonempty_metatile(sb_mts[valid_count - 1]):
                    valid_count -= 1
                if valid_count == 0:
                    continue
                rows = (valid_count + 15) // 16
                sheet = Image.new('RGBA', (256, rows * 16), (0, 0, 0, 0))
                for i in range(valid_count):
                    if not is_nonempty_metatile(sb_mts[i]):
                        continue
                    mt_img = render_metatile(sb_mts[i], pri_tiles, sec_tiles, pals, opaque_bg=True)
                    sheet.paste(mt_img, ((i % 16) * 16, (i // 16) * 16))
                fname = f'secondary_secret_base_{vdir.name}.png'
                fpath = ts_out / fname
                sheet.save(fpath, 'PNG', optimize=True)
                records.append({
                    'file': f'tilesets/{fname}',
                    'size': sheet.size,
                    'bytes': fpath.stat().st_size,
                    'source': f'data/tilesets/secondary/secret_base/{vdir.name}/',
                    'desc': f'秘密基地次要瓦片集（{vdir.name}，配对 primary/secret_base，{valid_count} 个 metatile）',
                })
            continue

        if not (sdir / 'tiles.png').exists() or not (sdir / 'metatiles.bin').exists():
            continue
        pri_name = sec_to_pri.get(sdir.name)
        if not pri_name:
            # Heuristic fallback for outdoor vs indoor
            outdoor_hints = ('petalburg', 'rustboro', 'dewford', 'slateport', 'mauville', 'lavaridge', 'fallarbor', 'fortree', 'lilycove', 'mossdeep', 'sootopolis', 'pacifidlog', 'ever_grande', 'cave', 'meteor_falls', 'mirage_tower', 'underwater', 'navel_rock', 'island_harbor', 'battle_frontier_outside')
            pri_name = 'general' if any(sdir.name == h or sdir.name.startswith(h) for h in outdoor_hints) else 'building'
        pri_tiles, pri_pals, _ = pri_cache[pri_name]
        sec_tiles = load_tiles_4bpp_indices(sdir / 'tiles.png')
        sec_pals = load_tileset_palettes(sdir)
        pals = combine_palettes(pri_pals, sec_pals)
        mts = parse_metatiles(sdir / 'metatiles.bin')
        valid_count = len(mts)
        while valid_count > 0 and not is_nonempty_metatile(mts[valid_count - 1]):
            valid_count -= 1
        if valid_count == 0:
            continue
        rows = (valid_count + 15) // 16
        sheet = Image.new('RGBA', (256, rows * 16), (0, 0, 0, 0))
        non_empty = 0
        for i in range(valid_count):
            if not is_nonempty_metatile(mts[i]):
                continue
            non_empty += 1
            mt_img = render_metatile(mts[i], pri_tiles, sec_tiles, pals, opaque_bg=True)
            sheet.paste(mt_img, ((i % 16) * 16, (i // 16) * 16))
        fname = f'secondary_{sdir.name}.png'
        fpath = ts_out / fname
        sheet.save(fpath, 'PNG', optimize=True)
        records.append({
            'file': f'tilesets/{fname}',
            'size': sheet.size,
            'bytes': fpath.stat().st_size,
            'source': f'data/tilesets/secondary/{sdir.name}/',
            'desc': f'次要瓦片集（配对 primary/{pri_name}，{non_empty} 个有效 16×16 metatile）',
        })
    return records, pri_cache


def export_buildings(em: Path, out_dir: Path, pri_cache):
    bld_out = out_dir / 'buildings'
    bld_out.mkdir(parents=True, exist_ok=True)
    layouts_by_name = {l['name']: l for l in json.loads((em / 'data/layouts/layouts.json').read_text())['layouts']}
    pri_tiles, pri_pals, pri_mts = pri_cache['general']
    sec_cache = {}

    def get_sec(sec_folder: str):
        if sec_folder not in sec_cache:
            sdir = em / 'data/tilesets/secondary' / sec_folder
            sec_cache[sec_folder] = (
                load_tiles_4bpp_indices(sdir / 'tiles.png'),
                combine_palettes(pri_pals, load_tileset_palettes(sdir)),
                parse_metatiles(sdir / 'metatiles.bin'),
            )
        return sec_cache[sec_folder]

    def render_region(lname: str, sec_folder: str, x0: int, y0: int, x1: int, y1: int, strip_bg: bool = True, bg_samples=None):
        lay = layouts_by_name[lname]
        data = (em / lay['blockdata_filepath']).read_bytes()
        lw = lay['width']
        sec_tiles, pals, sec_mts = get_sec(sec_folder)
        w, h = (x1 - x0) * 16, (y1 - y0) * 16
        img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        for y in range(y0, y1):
            for x in range(x0, x1):
                mt_id = struct.unpack_from('<H', data, (y * lw + x) * 2)[0] & 0x3FF
                if mt_id < NUM_METATILES_IN_PRIMARY:
                    entries = pri_mts[mt_id]
                else:
                    entries = sec_mts[mt_id - NUM_METATILES_IN_PRIMARY]
                tile_img = render_metatile(entries, pri_tiles, sec_tiles, pals, opaque_bg=True)
                img.paste(tile_img, ((x - x0) * 16, (y - y0) * 16))
        if strip_bg and bg_samples:
            # Flood-fill strip outer ground color matching sampled ground pixels
            bg_colors = set()
            for bx, by in bg_samples:
                mt_id = struct.unpack_from('<H', data, (by * lw + bx) * 2)[0] & 0x3FF
                entries = pri_mts[mt_id] if mt_id < NUM_METATILES_IN_PRIMARY else sec_mts[mt_id - NUM_METATILES_IN_PRIMARY]
                t = render_metatile(entries, pri_tiles, sec_tiles, pals, opaque_bg=True)
                for yy in range(16):
                    for xx in range(16):
                        bg_colors.add(t.getpixel((xx, yy)))
            px = img.load()
            visited = set()
            stack = []
            for x in range(w):
                stack.append((x, 0))
                stack.append((x, h - 1))
            for y in range(h):
                stack.append((0, y))
                stack.append((w - 1, y))
            while stack:
                cx, cy = stack.pop()
                if (cx, cy) in visited or not (0 <= cx < w and 0 <= cy < h):
                    continue
                visited.add((cx, cy))
                if px[cx, cy] in bg_colors:
                    px[cx, cy] = (0, 0, 0, 0)
                    stack.extend([(cx+1, cy), (cx-1, cy), (cx, cy+1), (cx, cy-1)])
        return img

    # Carefully verified Hoenn landmark building regions
    BUILDING_SPECS = [
        ('pokemon_center.png', 'OldaleTown_Layout', 'petalburg', (5, 13, 9, 17), True, [(4, 15)], '丰缘红顶宝可梦中心 (P.C)'),
        ('pokemart.png', 'OldaleTown_Layout', 'petalburg', (13, 3, 17, 7), True, [(12, 5)], '丰缘蓝顶友好商店 (MART)'),
        ('oldale_house_a.png', 'OldaleTown_Layout', 'petalburg', (14, 13, 18, 17), True, [(13, 15)], '古辰镇红瓦民居'),
        ('oldale_house_b.png', 'OldaleTown_Layout', 'petalburg', (4, 4, 8, 8), True, [(3, 6)], '古辰镇蓝瓦民居'),
        ('littleroot_house_player.png', 'LittlerootTown_Layout', 'petalburg', (2, 4, 7, 9), True, [(1, 6)], '未白镇主角家红顶民居'),
        ('littleroot_house_rival.png', 'LittlerootTown_Layout', 'petalburg', (13, 4, 18, 9), True, [(12, 6)], '未白镇对手家民居'),
        ('birch_lab.png', 'LittlerootTown_Layout', 'petalburg', (3, 12, 10, 17), True, [(2, 14)], '未白镇小田卷博士研究所'),
        ('fortree_treehouse_a.png', 'FortreeCity_Layout', 'fortree', (7, 1, 13, 6), False, None, '茵郁市特色高架树屋 A'),
        ('fortree_treehouse_b.png', 'FortreeCity_Layout', 'fortree', (22, 1, 28, 6), False, None, '茵郁市特色高架树屋 B'),
        ('fortree_gym.png', 'FortreeCity_Layout', 'fortree', (17, 7, 25, 13), False, None, '茵郁市道馆树屋入口'),
        ('dewford_gym.png', 'DewfordTown_Layout', 'dewford', (5, 13, 11, 18), True, [(4, 15)], '武斗镇海岛道馆'),
        ('dewford_hall.png', 'DewfordTown_Layout', 'dewford', (1, 4, 6, 8), True, [(0, 6)], '武斗镇海岛民居/集会所'),
        ('slateport_oceanic_museum.png', 'SlateportCity_Layout', 'slateport', (22, 22, 35, 29), False, None, '凯那市海洋博物馆'),
        ('slateport_shipyard.png', 'SlateportCity_Layout', 'slateport', (2, 33, 14, 44), False, None, '凯那市造船厂'),
        ('sootopolis_white_house.png', 'SootopolisCity_Layout', 'sootopolis', (14, 24, 20, 30), False, None, '琉璃市白色石砌民居群'),
        ('sootopolis_gym.png', 'SootopolisCity_Layout', 'sootopolis', (25, 25, 36, 35), False, None, '琉璃市湖心白色道馆'),
        ('lavaridge_hot_springs.png', 'LavaridgeTown_Layout', 'lavaridge', (0, 3, 9, 11), False, None, '釜炎镇露天温泉与道馆区'),
        ('mossdeep_space_center.png', 'MossdeepCity_Layout', 'mossdeep', (32, 20, 42, 26), True, [(31, 22)], '绿岭市宇宙中心 / 特色建筑'),
    ]

    records = []
    for fname, lname, sec_folder, (x0, y0, x1, y1), strip_bg, bg_samples, desc in BUILDING_SPECS:
        img = render_region(lname, sec_folder, x0, y0, x1, y1, strip_bg, bg_samples)
        fpath = bld_out / fname
        img.save(fpath, 'PNG', optimize=True)
        records.append({
            'file': f'buildings/{fname}',
            'size': img.size,
            'bytes': fpath.stat().st_size,
            'source': f'data/layouts/{lname.replace("_Layout", "")}/map.bin + secondary/{sec_folder}',
            'desc': desc,
        })

    # Export a clean Hoenn outdoor props sheet (tropical palm, ash grass, signs, secret base bush/tree)
    props = Image.new('RGBA', (8 * 32, 2 * 32), (0, 0, 0, 0))
    def put_prop(col, row, img):
        ox = col * 32 + (32 - img.width) // 2
        oy = row * 32 + (32 - img.height) // 2
        props.paste(img, (ox, oy), img)
    # Sample recognizable 16x16 / 32x32 Hoenn primary general metatiles (trees, flowers, signs, rocks)
    # Put 16 iconic primary_general props in a 8x2 32x32 grid
    sample_mt_ids = [1, 2, 3, 4, 5, 6, 7, 11, 13, 14, 15, 16, 17, 18, 22, 23]
    for idx, mt_id in enumerate(sample_mt_ids):
        if mt_id < len(pri_mts):
            t = render_metatile(pri_mts[mt_id], pri_tiles, [], pri_pals, opaque_bg=True)
            put_prop(idx % 8, idx // 8, t)
    pf = bld_out / 'hoenn_outdoor_props.png'
    props.save(pf, 'PNG', optimize=True)
    records.append({
        'file': 'buildings/hoenn_outdoor_props.png',
        'size': props.size,
        'bytes': pf.stat().st_size,
        'source': 'data/tilesets/primary/general/',
        'desc': '丰缘室外常用地形与道具切片合集（8×2，32×32 格）',
    })
    return records


def export_trainers(em: Path, out_dir: Path):
    tr_out = out_dir / 'trainers'
    tr_out.mkdir(parents=True, exist_ok=True)

    # 1. Parse OBJ_EVENT_PAL_TAG_* -> gObjectEventPal_* from src/event_object_movement.c
    eom_txt = (em / 'src/event_object_movement.c').read_text()
    tag_to_pal_sym = {}
    for m in re.finditer(r'\{(gObjectEventPal_\w+),\s*(OBJ_EVENT_PAL_TAG_\w+)\}', eom_txt):
        tag_to_pal_sym[m.group(2)] = m.group(1)

    # 2. Parse gObjectEventPal_* -> .pal path and gObjectEventPic_* -> .png path from object_event_graphics.h
    gfx_txt = (em / 'src/data/object_events/object_event_graphics.h').read_text()
    pal_sym_to_path = {}
    for m in re.finditer(r'(gObjectEventPal_\w+)\[\][^\"]*\"([^\"]+\.pal)\"', gfx_txt):
        pal_sym_to_path[m.group(1)] = m.group(2)
    pic_sym_to_path = {}
    for m in re.finditer(r'(gObjectEventPic_\w+)\[\][^\"]*\"([^\"]+\.png)\"', gfx_txt):
        pic_sym_to_path[m.group(1)] = m.group(2)

    # 3. Parse sPicTable_* -> first gObjectEventPic_* from object_event_pic_tables.h
    pt_txt = (em / 'src/data/object_events/object_event_pic_tables.h').read_text()
    pictable_to_pic = {}
    for m in re.finditer(r'sPicTable_(\w+)\[\]\s*=\s*\{([^}]+)\};', pt_txt):
        pm = re.search(r'(gObjectEventPic_\w+)', m.group(2))
        if pm:
            pictable_to_pic[f'sPicTable_{m.group(1)}'] = pm.group(1)

    # 4. Parse gObjectEventGraphicsInfo_* -> (paletteTag, picTable) from object_event_graphics_info.h
    info_txt = (em / 'src/data/object_events/object_event_graphics_info.h').read_text()
    info_map = {}
    for m in re.finditer(r'const struct ObjectEventGraphicsInfo gObjectEventGraphicsInfo_(\w+)\s*=\s*\{([^}]+)\};', info_txt):
        name, body = m.group(1), m.group(2)
        tm = re.search(r'\.paletteTag\s*=\s*(OBJ_EVENT_PAL_TAG_\w+)', body)
        im = re.search(r'\.images\s*=\s*(sPicTable_\w+)', body)
        if tm and im:
            info_map[name] = (tm.group(1), im.group(1))

    # Curated 38 Hoenn characters (protagonists, professor, Aqua/Magma, Gym Leaders, Elite 4, Champions, NPCs)
    TRAINER_SPECS = [
        ('brendan.png', 'BrendanNormal', '丰缘男主角·祐树（行走）'),
        ('brendan_running.png', 'BrendanNormal', '丰缘男主角·祐树（奔跑）'),
        ('may.png', 'MayNormal', '丰缘女主角·小遥（行走）'),
        ('may_running.png', 'MayNormal', '丰缘女主角·小遥（奔跑）'),
        ('wally.png', 'Wally', '劲敌·满充'),
        ('prof_birch.png', 'ProfBirch', '小田卷博士'),
        ('mom.png', 'Mom', '主角妈妈'),
        ('scott.png', 'Scott', '亚希达（对战开拓区老板）'),
        ('aqua_m.png', 'AquaMemberM', '水舰队手下（男）'),
        ('aqua_f.png', 'AquaMemberF', '水舰队手下（女）'),
        ('archie.png', 'Archie', '水舰队老大·水梧桐'),
        ('magma_m.png', 'MagmaMemberM', '熔岩队手下（男）'),
        ('magma_f.png', 'MagmaMemberF', '熔岩队手下（女）'),
        ('maxie.png', 'Maxie', '熔岩队老大·赤焰松'),
        ('roxanne.png', 'Roxanne', '卡那兹道馆馆主·杜鹃'),
        ('brawly.png', 'Brawly', '武斗道馆馆主·藤树'),
        ('wattson.png', 'Wattson', '紫堇道馆馆主·铁旋'),
        ('flannery.png', 'Flannery', '釜炎道馆馆主·亚莎'),
        ('norman.png', 'Norman', '橙华道馆馆主·千里'),
        ('winona.png', 'Winona', '茵郁道馆馆主·娜琪'),
        ('tate.png', 'Tate', '绿岭道馆馆主·枫'),
        ('liza.png', 'Liza', '绿岭道馆馆主·南'),
        ('juan.png', 'Juan', '琉璃道馆馆主·亚当'),
        ('sidney.png', 'Sidney', '丰缘四天王·花月'),
        ('phoebe.png', 'Phoebe', '丰缘四天王·芙蓉'),
        ('glacia.png', 'Glacia', '丰缘四天王·波妮'),
        ('drake.png', 'Drake', '丰缘四天王·源治'),
        ('steven.png', 'Steven', '冠军·大吾'),
        ('wallace.png', 'Wallace', '冠军·米可利'),
        ('nurse.png', 'Nurse', '宝可梦中心乔伊小姐'),
        ('mart_employee.png', 'MartEmployee', '友好商店店员'),
        ('youngster.png', 'Youngster', '短裤小子'),
        ('lass.png', 'Lass', '迷你裙'),
        ('hiker.png', 'Hiker', '登山男'),
        ('fisherman.png', 'Fisherman', '垂钓者'),
        ('bug_catcher.png', 'BugCatcher', '捕虫少年'),
        ('scientist.png', 'Scientist1', '研究员'),
        ('hex_maniac.png', 'HexManiac', '灵异迷'),
        ('ninja_boy.png', 'NinjaBoy', '忍者小子'),
        ('swimmer_m.png', 'SwimmerM', '泳裤小伙子'),
        ('swimmer_f.png', 'SwimmerF', '比基尼姐姐'),
        ('devon_employee.png', 'DevonEmployee', '德文公司职员'),
    ]

    records = []
    for fname, info_key, desc in TRAINER_SPECS:
        if info_key not in info_map:
            print(f'WARN: {info_key} not found in object_event_graphics_info.h')
            continue
        pal_tag, pic_table = info_map[info_key]
        pal_sym = tag_to_pal_sym.get(pal_tag)
        pal_rel = pal_sym_to_path.get(pal_sym) if pal_sym else None
        pic_sym = pictable_to_pic.get(pic_table)
        pic_rel = pic_sym_to_path.get(pic_sym) if pic_sym else None
        # For BrendanRunning / MayRunning, override pic_rel explicitly if pic_table pointed to walking
        if fname == 'brendan_running.png':
            pic_rel = 'graphics/object_events/pics/people/brendan/running.png'
        elif fname == 'may_running.png':
            pic_rel = 'graphics/object_events/pics/people/may/running.png'
        if not pal_rel or not pic_rel:
            print(f'WARN: missing pal/pic for {info_key}: pal={pal_rel} pic={pic_rel}')
            continue
        pal = load_jasc_pal(em / pal_rel)
        src = Image.open(em / pic_rel)
        if src.mode != 'P':
            src = src.convert('P')
        w, h = src.size
        spx = src.load()
        out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        opx = out.load()
        for y in range(h):
            for x in range(w):
                ci = spx[x, y] & 0x0F
                if ci != 0:
                    opx[x, y] = pal[ci]
        fpath = tr_out / fname
        out.save(fpath, 'PNG', optimize=True)
        records.append({
            'file': f'trainers/{fname}',
            'size': out.size,
            'bytes': fpath.stat().st_size,
            'source': f'{pic_rel} + {pal_rel}',
            'desc': desc,
        })
    return records


def write_index(out_dir: Path, ts_recs, bld_recs, tr_recs):
    ts_bytes = sum(r['bytes'] for r in ts_recs)
    bld_bytes = sum(r['bytes'] for r in bld_recs)
    tr_bytes = sum(r['bytes'] for r in tr_recs)
    tot_files = len(ts_recs) + len(bld_recs) + len(tr_recs)
    tot_bytes = ts_bytes + bld_bytes + tr_bytes
    lines = [
        '# GBA《宝可梦 绿宝石》(Gen 3 丰缘) 全量本地 PNG 资产库目录清单',
        '',
        '本目录由 `scripts/export_emerald_library.py` 从开源反编译仓库 [pret/pokeemerald](https://github.com/pret/pokeemerald) 确定性导出。严格按照 `include/fieldmap.h` 实证常量（`NUM_TILES_IN_PRIMARY=512`、`NUM_METATILES_IN_PRIMARY=512`、`NUM_PALS_IN_PRIMARY=6`）与官方原生调色板拼合。',
        '',
        '## 总览统计',
        '',
        f'- **`tilesets/`**：{len(ts_recs)} 张（{fmt_bytes(ts_bytes)}）— 涵盖全部 3 套 `primary`（`general`、`building`、`secret_base`）与全部有效 `secondary` 丰缘城镇/海滩/雨林/火山灰/沙漠/水下/洞窟/秘密基地/对战开拓区/室内瓦片集',
        f'- **`buildings/`**：{len(bld_recs)} 张（{fmt_bytes(bld_bytes)}）— 丰缘标志性独立建筑透明切图与室外道具合集',
        f'- **`trainers/`**：{len(tr_recs)} 张（{fmt_bytes(tr_bytes)}）— 祐树/小遥、小田卷博士、水舰队/熔岩队、8 位丰缘道馆馆主、四天王、大吾/米可利及常用丰缘 NPC 官方调色板四向精灵图',
        f'- **PNG 资产总计**：**{tot_files} 个 PNG 文件**，总净体积 **{fmt_bytes(tot_bytes)} ({tot_bytes / 1024 / 1024:.2f} MB)**',
        '',
    ]
    for title, recs in [
        (f'## 1. 瓦片集图集 `tilesets/`（{len(ts_recs)} 张）', ts_recs),
        (f'## 2. 丰缘独立建筑与道具 `buildings/`（{len(bld_recs)} 张）', bld_recs),
        (f'## 3. 丰缘主角与 NPC 行走精灵 `trainers/`（{len(tr_recs)} 张）', tr_recs),
    ]:
        lines.append(title)
        lines.append('')
        lines.append('| 文件路径 | 像素尺寸 | 体积 | `pokeemerald` 来源 | 说明与用途 |')
        lines.append('|---|---:|---:|---|---|')
        for r in recs:
            w, h = r['size']
            lines.append(f"| `{r['file']}` | {w}×{h} | {fmt_bytes(r['bytes'])} | `{r['source']}` | {r['desc']} |")
        lines.append('')
    (out_dir / 'INDEX.md').write_text('\n'.join(lines))
    print(f'Exported Emerald library: {tot_files} PNGs ({len(ts_recs)} tilesets, {len(bld_recs)} buildings, {len(tr_recs)} trainers), {fmt_bytes(tot_bytes)}')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--pokeemerald', type=Path, default=Path('/tmp/pokeemerald'))
    parser.add_argument('--out', type=Path, default=Path(__file__).resolve().parent.parent / 'public/assets/maps/gen3-hoenn-emerald')
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    ts_recs, pri_cache = export_tilesets(args.pokeemerald, args.out)
    bld_recs = export_buildings(args.pokeemerald, args.out, pri_cache)
    tr_recs = export_trainers(args.pokeemerald, args.out)
    write_index(args.out, ts_recs, bld_recs, tr_recs)


if __name__ == '__main__':
    main()
