#!/usr/bin/env python3
"""
Export complete GBA Pokémon FireRed / LeafGreen (FRLG) PNG asset library
from pret/pokefirered into public/assets/maps/gen3-kanto-frlg/.
"""

import argparse
import json
import os
import re
import struct
from pathlib import Path
from PIL import Image


def load_jasc_pal(path: Path) -> list[tuple[int, int, int]]:
    with open(path, "r", encoding="utf-8") as f:
        raw_lines = [line.strip() for line in f if line.strip()]
    return [tuple(map(int, line.split())) for line in raw_lines[3:19]]


def load_tiles_indexed(path: Path) -> list[bytes]:
    img = Image.open(path)
    if img.mode != "P":
        img = img.convert("P")
    w, h = img.size
    tiles: list[bytes] = []
    for r in range(h // 8):
        for c in range(w // 8):
            crop = img.crop((c * 8, r * 8, c * 8 + 8, r * 8 + 8))
            data = crop.get_flattened_data() if hasattr(crop, "get_flattened_data") else crop.getdata()
            tiles.append(bytes(data))
    return tiles


def render_tile(
    tiles_prim: list[bytes],
    tiles_sec: list[bytes] | None,
    pals: dict[int, list[tuple[int, int, int]]],
    entry: int,
    transparent_zero: bool = True,
) -> Image.Image:
    tid = entry & 0x3FF
    xflip = (entry >> 10) & 1
    yflip = (entry >> 11) & 1
    pidx = (entry >> 12) & 0xF
    if tid < 640:
        data = tiles_prim[tid] if tid < len(tiles_prim) else bytes(64)
    else:
        st = tid - 640
        data = tiles_sec[st] if (tiles_sec is not None and st < len(tiles_sec)) else bytes(64)
    pal = pals.get(pidx) or pals.get(0) or [(0, 0, 0)] * 16
    img = Image.new("RGBA", (8, 8), (0, 0, 0, 0))
    px = img.load()
    for y in range(8):
        sy = (7 - y) if yflip else y
        row_off = sy * 8
        for x in range(8):
            sx = (7 - x) if xflip else x
            ci = data[row_off + sx] & 0xF
            if ci == 0 and transparent_zero:
                continue
            r, g, b = pal[ci]
            px[x, y] = (r, g, b, 255)
    return img


def render_metatile(
    raw: bytes,
    idx: int,
    tiles_prim: list[bytes],
    tiles_sec: list[bytes] | None,
    pals: dict[int, list[tuple[int, int, int]]],
    bg_rgba: tuple[int, int, int, int] = (0, 0, 0, 0),
) -> Image.Image:
    tile_img = Image.new("RGBA", (16, 16), bg_rgba)
    if idx * 16 + 16 > len(raw):
        return tile_img
    vals = struct.unpack_from("<8H", raw, idx * 16)
    for i, (ox, oy) in enumerate(((0, 0), (8, 0), (0, 8), (8, 8))):
        t = render_tile(tiles_prim, tiles_sec, pals, vals[i], transparent_zero=True)
        tile_img.alpha_composite(t, (ox, oy))
    for i, (ox, oy) in enumerate(((0, 0), (8, 0), (0, 8), (8, 8))):
        t = render_tile(tiles_prim, tiles_sec, pals, vals[4 + i], transparent_zero=True)
        tile_img.alpha_composite(t, (ox, oy))
    return tile_img


def load_palettes_for_pair(root: Path, prim_folder: str, sec_pal_folder: str | None) -> dict[int, list[tuple[int, int, int]]]:
    pals: dict[int, list[tuple[int, int, int]]] = {}
    for i in range(7):
        p = root / "data/tilesets/primary" / prim_folder / "palettes" / f"{i:02d}.pal"
        if p.exists():
            pals[i] = load_jasc_pal(p)
    if sec_pal_folder:
        for i in range(7, 13):
            p = root / "data/tilesets/secondary" / sec_pal_folder / "palettes" / f"{i:02d}.pal"
            if p.exists():
                pals[i] = load_jasc_pal(p)
    return pals


def parse_tileset_metadata(root: Path):
    graphics_h = (root / "src/data/tilesets/graphics.h").read_text(encoding="utf-8")
    tiles_sym_to_folder: dict[str, tuple[str, str]] = {}
    for m in re.finditer(r'gTilesetTiles_(\w+)\[\]\s*=\s*INCBIN_U32\("data/tilesets/(primary|secondary)/([^/]+)/tiles', graphics_h):
        tiles_sym_to_folder[f"gTilesetTiles_{m.group(1)}"] = (m.group(2), m.group(3))

    pal_sym_to_folder: dict[str, tuple[str, str]] = {}
    for m in re.finditer(r'gTilesetPalettes_(\w+)\[\]\[16\]\s*=\s*\{[^}]*INCBIN_U16\("data/tilesets/(primary|secondary)/([^/]+)/palettes/', graphics_h, re.S):
        pal_sym_to_folder[f"gTilesetPalettes_{m.group(1)}"] = (m.group(2), m.group(3))

    metatiles_h = (root / "src/data/tilesets/metatiles.h").read_text(encoding="utf-8")
    mt_sym_to_folder: dict[str, tuple[str, str]] = {}
    for m in re.finditer(r'(gMetatiles_\w+)\[\]\s*=\s*INCBIN_U16\("data/tilesets/(primary|secondary)/([^/]+)/metatiles\.bin"\)', metatiles_h):
        mt_sym_to_folder[m.group(1)] = (m.group(2), m.group(3))

    headers_h = (root / "src/data/tilesets/headers.h").read_text(encoding="utf-8")
    tilesets = {}
    for m in re.finditer(r"const struct Tileset (gTileset_\w+)\s*=\s*\{([^}]+)\}", headers_h):
        gname, body = m.group(1), m.group(2)
        is_sec = ".isSecondary = TRUE" in body
        tm = re.search(r"\.tiles\s*=\s*(\w+)", body)
        pm = re.search(r"\.palettes\s*=\s*(\w+)", body)
        mm = re.search(r"\.metatiles\s*=\s*(\w+)", body)
        if not (tm and pm and mm):
            continue
        mt_ref = mt_sym_to_folder.get(mm.group(1))
        if not mt_ref:
            continue
        tiles_ref = tiles_sym_to_folder.get(tm.group(1), mt_ref)
        pal_ref = pal_sym_to_folder.get(pm.group(1), mt_ref)
        tilesets[gname] = {
            "gname": gname,
            "is_secondary": is_sec,
            "folder": mt_ref[1],
            "tiles_folder": tiles_ref[1],
            "pal_folder": pal_ref[1],
            "mt_folder": mt_ref[1],
        }

    layouts = json.loads((root / "data/layouts/layouts.json").read_text(encoding="utf-8"))["layouts"]
    sec_to_prim_counts: dict[str, dict[str, int]] = {}
    for l in layouts:
        p = l.get("primary_tileset")
        s = l.get("secondary_tileset")
        if p and s and p in tilesets and s in tilesets:
            sec_to_prim_counts.setdefault(s, {})
            sec_to_prim_counts[s][p] = sec_to_prim_counts[s].get(p, 0) + 1

    sec_primary_folder: dict[str, str] = {}
    for gname, info in tilesets.items():
        if not info["is_secondary"]:
            continue
        counts = sec_to_prim_counts.get(gname, {})
        if counts:
            best_prim = max(counts.items(), key=lambda kv: kv[1])[0]
            sec_primary_folder[gname] = tilesets[best_prim]["folder"]
        else:
            sec_primary_folder[gname] = "general" if "gatehouse" not in info["folder"] else "building"

    return tilesets, sec_primary_folder, layouts


def export_tilesets(root: Path, out_dir: Path, tilesets: dict, sec_primary_folder: dict) -> list[dict]:
    tilesets_out = out_dir / "tilesets"
    tilesets_out.mkdir(parents=True, exist_ok=True)
    records: list[dict] = []

    prim_tiles_cache = {
        "general": load_tiles_indexed(root / "data/tilesets/primary/general/tiles.png"),
        "building": load_tiles_indexed(root / "data/tilesets/primary/building/tiles.png"),
    }

    COLS = 16

    for prim_name in ("general", "building"):
        raw = (root / "data/tilesets/primary" / prim_name / "metatiles.bin").read_bytes()
        count = len(raw) // 16
        pals = load_palettes_for_pair(root, prim_name, "pallet_town" if prim_name == "general" else "generic_building_1")
        rows = (count + COLS - 1) // COLS
        sheet = Image.new("RGBA", (COLS * 16, rows * 16), (0, 0, 0, 0))
        last_non_empty_row = -1
        for idx in range(count):
            mt = render_metatile(raw, idx, prim_tiles_cache[prim_name], None, pals, bg_rgba=(0, 0, 0, 0))
            if mt.getbbox() is not None:
                r, c = divmod(idx, COLS)
                sheet.paste(mt, (c * 16, r * 16))
                if r > last_non_empty_row:
                    last_non_empty_row = r
        if last_non_empty_row >= 0:
            sheet = sheet.crop((0, 0, COLS * 16, (last_non_empty_row + 1) * 16))
        fname = f"primary_{prim_name}.png"
        fpath = tilesets_out / fname
        sheet.save(fpath, "PNG", optimize=True)
        records.append({
            "file": f"tilesets/{fname}",
            "size": sheet.size,
            "bytes": fpath.stat().st_size,
            "source": f"data/tilesets/primary/{prim_name}/",
            "desc": f"主瓦片集（{prim_name}，{count} 个 16×16 metatile，16 列排布）",
        })

    sec_items = sorted((info for info in tilesets.values() if info["is_secondary"]), key=lambda x: x["folder"])
    for info in sec_items:
        folder = info["folder"]
        if folder.startswith("dummy_"):
            continue
        prim_name = sec_primary_folder.get(info["gname"], "general")
        raw_path = root / "data/tilesets/secondary" / info["mt_folder"] / "metatiles.bin"
        tiles_path = root / "data/tilesets/secondary" / info["tiles_folder"] / "tiles.png"
        if not (raw_path.exists() and tiles_path.exists()):
            continue
        raw = raw_path.read_bytes()
        count = len(raw) // 16
        if count == 0:
            continue
        sec_tiles = load_tiles_indexed(tiles_path)
        pals = load_palettes_for_pair(root, prim_name, info["pal_folder"])

        rows = (count + COLS - 1) // COLS
        sheet = Image.new("RGBA", (COLS * 16, rows * 16), (0, 0, 0, 0))
        last_non_empty_row = -1
        non_empty_count = 0
        for idx in range(count):
            mt = render_metatile(raw, idx, prim_tiles_cache[prim_name], sec_tiles, pals, bg_rgba=(0, 0, 0, 0))
            if mt.getbbox() is not None:
                r, c = divmod(idx, COLS)
                sheet.paste(mt, (c * 16, r * 16))
                non_empty_count += 1
                if r > last_non_empty_row:
                    last_non_empty_row = r
        if non_empty_count == 0:
            continue
        sheet = sheet.crop((0, 0, COLS * 16, (last_non_empty_row + 1) * 16))
        fname = f"secondary_{folder}.png"
        fpath = tilesets_out / fname
        sheet.save(fpath, "PNG", optimize=True)
        src_note = f"data/tilesets/secondary/{folder}/"
        if info["tiles_folder"] != folder:
            src_note += f" (tiles/palettes: {info['tiles_folder']})"
        records.append({
            "file": f"tilesets/{fname}",
            "size": sheet.size,
            "bytes": fpath.stat().st_size,
            "source": src_note,
            "desc": f"次要瓦片集（配对 primary/{prim_name}，{non_empty_count} 个有效 16×16 metatile）",
        })

    return records


def flood_strip_bg(img: Image.Image, bg_colors: set[tuple[int, int, int]]) -> Image.Image:
    out = img.copy()
    w, h = out.size
    px = out.load()
    visited = set()
    stack = []
    for x in range(w):
        stack.append((x, 0))
        stack.append((x, h - 1))
    for y in range(h):
        stack.append((0, y))
        stack.append((w - 1, y))
    while stack:
        x, y = stack.pop()
        if (x, y) in visited or x < 0 or y < 0 or x >= w or y >= h:
            continue
        visited.add((x, y))
        r, g, b, a = px[x, y]
        if a == 0 or (r, g, b) in bg_colors:
            px[x, y] = (0, 0, 0, 0)
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < w and 0 <= ny < h and (nx, ny) not in visited:
                    stack.append((nx, ny))
    return out


def export_buildings(root: Path, out_dir: Path, layouts: list[dict]) -> list[dict]:
    bld_out = out_dir / "buildings"
    bld_out.mkdir(parents=True, exist_ok=True)
    records: list[dict] = []

    layout_by_name = {l.get("name"): l for l in layouts if l.get("name")}
    prim_tiles = load_tiles_indexed(root / "data/tilesets/primary/general/tiles.png")
    prim_raw = (root / "data/tilesets/primary/general/metatiles.bin").read_bytes()
    sec_cache: dict[str, tuple[list[bytes], bytes, dict]] = {}

    def get_sec(sec_folder: str):
        if sec_folder not in sec_cache:
            ts = load_tiles_indexed(root / "data/tilesets/secondary" / sec_folder / "tiles.png")
            rs = (root / "data/tilesets/secondary" / sec_folder / "metatiles.bin").read_bytes()
            pals = load_palettes_for_pair(root, "general", sec_folder)
            sec_cache[sec_folder] = (ts, rs, pals)
        return sec_cache[sec_folder]

    def render_layout_region(
        layout_name: str,
        sec_folder: str,
        x0: int,
        y0: int,
        x1: int,
        y1: int,
        strip_border_bg: bool = True,
        extra_bg_coords: list[tuple[int, int]] | None = None,
    ) -> Image.Image:
        l = layout_by_name[layout_name]
        lw = l["width"]
        map_bin = (root / l["blockdata_filepath"]).read_bytes()
        ts, rs, pals = get_sec(sec_folder)

        def get_mt(mid: int) -> Image.Image:
            if mid < 640:
                return render_metatile(prim_raw, mid, prim_tiles, ts, pals, bg_rgba=(0, 0, 0, 0))
            return render_metatile(rs, mid - 640, prim_tiles, ts, pals, bg_rgba=(0, 0, 0, 0))

        bg_colors: set[tuple[int, int, int]] = set()
        if strip_border_bg:
            grass_mt = get_mt(1)
            for p in (grass_mt.get_flattened_data() if hasattr(grass_mt, "get_flattened_data") else grass_mt.getdata()):
                if p[3] > 0:
                    bg_colors.add((p[0], p[1], p[2]))
            if extra_bg_coords:
                for gx, gy in extra_bg_coords:
                    val = struct.unpack_from("<H", map_bin, (gy * lw + gx) * 2)[0]
                    gmt = get_mt(val & 0x3FF)
                    for p in (gmt.get_flattened_data() if hasattr(gmt, "get_flattened_data") else gmt.getdata()):
                        if p[3] > 0:
                            bg_colors.add((p[0], p[1], p[2]))

        out = Image.new("RGBA", ((x1 - x0) * 16, (y1 - y0) * 16), (0, 0, 0, 0))
        for ty in range(y0, y1):
            for tx in range(x0, x1):
                val = struct.unpack_from("<H", map_bin, (ty * lw + tx) * 2)[0]
                mt = get_mt(val & 0x3FF)
                out.paste(mt, ((tx - x0) * 16, (ty - y0) * 16))

        if strip_border_bg and bg_colors:
            out = flood_strip_bg(out, bg_colors)
        return out

    BUILDING_SPECS = [
        ("pokemon_center.png", "ViridianCity_Layout", "viridian_city", (24, 22, 29, 27), True, [(23, 24), (24, 21)], "红顶 P.C 宝可梦中心"),
        ("poke_mart.png", "ViridianCity_Layout", "viridian_city", (34, 16, 38, 20), True, [(33, 18)], "蓝顶 MART 友好商店"),
        ("pallet_house_red.png", "PalletTown_Layout", "pallet_town", (5, 3, 10, 8), True, [(4, 3)], "真新镇红顶民居"),
        ("oaks_lab.png", "PalletTown_Layout", "pallet_town", (13, 9, 20, 14), True, [(12, 9)], "真新镇大木研究所"),
        ("viridian_house_green.png", "ViridianCity_Layout", "viridian_city", (24, 8, 29, 12), True, [(23, 10)], "常磐市绿顶民居"),
        ("viridian_house_garden.png", "ViridianCity_Layout", "viridian_city", (24, 15, 29, 19), True, [(23, 17)], "常磐市花坛绿顶民居"),
        ("gym.png", "ViridianCity_Layout", "viridian_city", (33, 6, 39, 11), True, [(32, 8)], "关都标准道馆（金顶 GYM）"),
        ("cerulean_house_blue.png", "CeruleanCity_Layout", "cerulean_city", (28, 8, 35, 12), True, [(27, 10)], "华蓝市蓝顶民居"),
        ("bike_shop.png", "CeruleanCity_Layout", "cerulean_city", (12, 23, 16, 29), True, [(11, 25)], "华蓝市奇迹自行车店"),
        ("lavender_house_purple.png", "LavenderTown_Layout", "lavender_town", (8, 8, 13, 12), True, [(7, 10)], "紫苑镇紫顶民居"),
        ("pokemon_tower.png", "LavenderTown_Layout", "lavender_town", (15, 0, 22, 7), True, [(14, 6)], "紫苑镇宝可梦塔"),
        ("department_store.png", "CeladonCity_Layout", "celadon_city", (9, 5, 18, 15), True, [(8, 12)], "玉虹市百货大楼"),
        ("celadon_mansion.png", "CeladonCity_Layout", "celadon_city", (27, 4, 34, 12), True, [(26, 10)], "玉虹大厦公寓楼"),
        ("game_corner.png", "CeladonCity_Layout", "celadon_city", (31, 17, 38, 22), True, [(30, 19)], "玉虹市火箭队游戏城"),
        ("celadon_house.png", "CeladonCity_Layout", "celadon_city", (44, 17, 48, 22), True, [(43, 19)], "玉虹市平顶民居"),
        ("silph_co.png", "SaffronCity_Layout", "saffron_city", (29, 16, 38, 31), True, [(28, 16)], "金黄市西尔佛公司大楼"),
        ("saffron_house_yellow.png", "SaffronCity_Layout", "saffron_city", (19, 25, 24, 31), True, [(18, 27)], "金黄市黄墙绿顶民居"),
        ("gatehouse_city.png", "SaffronCity_Layout", "saffron_city", (32, 46, 38, 52), True, [(31, 48)], "关都城市游廊 / 闸口"),
        ("gatehouse_forest.png", "Route2_Layout", "viridian_city", (16, 42, 22, 48), True, [(15, 44)], "常磐森林通道闸口"),
        ("wooden_lodge.png", "Route2_Layout", "viridian_city", (14, 20, 19, 23), True, [(13, 21)], "2号道路森林蓝顶小屋"),
        ("truck.png", "SSAnne_Exterior_Layout", "vermilion_city", (55, 2, 58, 4), True, [(54, 2), (54, 3)], "圣安奴号码头传说卡车"),
    ]

    for fname, lname, sec_folder, (x0, y0, x1, y1), strip_bg, bg_coords, desc in BUILDING_SPECS:
        img = render_layout_region(lname, sec_folder, x0, y0, x1, y1, strip_bg, bg_coords)
        fpath = bld_out / fname
        img.save(fpath, "PNG", optimize=True)
        records.append({
            "file": f"buildings/{fname}",
            "size": img.size,
            "bytes": fpath.stat().st_size,
            "source": f"data/layouts/{lname.replace('_Layout', '')}/map.bin + secondary/{sec_folder}",
            "desc": desc,
        })

    props_sheet = Image.new("RGBA", (8 * 32, 3 * 32), (0, 0, 0, 0))

    def put_prop(col: int, row: int, img: Image.Image):
        ox = col * 32 + (32 - img.width) // 2
        oy = row * 32 + (32 - img.height) // 2
        props_sheet.alpha_composite(img, (ox, oy))

    put_prop(0, 0, render_layout_region("PalletTown_Layout", "pallet_town", 5, 14, 6, 15, True, [(4, 14)]))
    put_prop(1, 0, render_layout_region("PalletTown_Layout", "pallet_town", 9, 11, 10, 12, True, [(8, 10)]))
    put_prop(2, 0, render_layout_region("PalletTown_Layout", "pallet_town", 4, 6, 5, 8, True, [(3, 7)]))
    put_prop(3, 0, render_layout_region("ViridianCity_Layout", "viridian_city", 32, 9, 33, 11, True, [(31, 10)]))
    put_prop(4, 0, render_layout_region("PalletTown_Layout", "pallet_town", 5, 11, 7, 12, True, [(4, 11)]))
    put_prop(5, 0, render_layout_region("Route2_Layout", "viridian_city", 16, 25, 18, 26, True, [(16, 24)]))
    put_prop(6, 0, render_layout_region("PalletTown_Layout", "pallet_town", 6, 12, 7, 13, True, [(4, 12)]))
    put_prop(7, 0, render_layout_region("ViridianCity_Layout", "viridian_city", 23, 8, 24, 9, True, [(22, 8)]))

    put_prop(0, 1, render_layout_region("SSAnne_Exterior_Layout", "vermilion_city", 59, 2, 61, 4, True, [(58, 2), (58, 3)]))
    put_prop(1, 1, render_layout_region("PalletTown_Layout", "pallet_town", 14, 16, 16, 17, True, [(13, 16)]))
    put_prop(2, 1, render_layout_region("ViridianCity_Layout", "viridian_city", 36, 23, 38, 25, True, [(35, 23)]))
    put_prop(3, 1, render_layout_region("PalletTown_Layout", "pallet_town", 12, 11, 13, 13, True, [(11, 11)]))
    put_prop(4, 1, render_layout_region("CeruleanCity_Layout", "cerulean_city", 11, 25, 12, 26, False, None))
    put_prop(5, 1, render_layout_region("Route2_Layout", "viridian_city", 2, 12, 4, 13, True, [(1, 12)]))
    put_prop(6, 1, render_layout_region("ViridianCity_Layout", "viridian_city", 20, 8, 21, 10, True, [(21, 8)]))
    put_prop(7, 1, render_layout_region("PalletTown_Layout", "pallet_town", 6, 13, 8, 14, True, [(4, 13)]))

    misc_specs = [
        ("item_ball.png", "npc_white.pal"),
        ("cut_tree.png", "npc_green.pal"),
        ("rock_smash_rock.png", "npc_white.pal"),
        ("strength_boulder.png", "npc_white.pal"),
        ("pokedex.png", "npc_blue.pal"),
        ("town_map.png", "npc_blue.pal"),
        ("fossil.png", "npc_white.pal"),
        ("clipboard.png", "npc_white.pal"),
    ]
    for col, (mfile, pal_name) in enumerate(misc_specs):
        mp = root / "graphics/object_events/pics/misc" / mfile
        pp = root / "graphics/object_events/palettes" / pal_name
        if mp.exists() and pp.exists():
            im = Image.open(mp)
            if im.mode != "P":
                im = im.convert("P")
            pal = load_jasc_pal(pp)
            rgba = Image.new("RGBA", im.size, (0, 0, 0, 0))
            ipx = im.load()
            opx = rgba.load()
            for y in range(im.height):
                for x in range(im.width):
                    ci = ipx[x, y] & 0xF
                    if ci != 0:
                        r, g, b = pal[ci]
                        opx[x, y] = (r, g, b, 255)
            if rgba.width > 32:
                rgba = rgba.crop((0, 0, 16, min(32, rgba.height)))
            put_prop(col, 2, rgba)

    props_path = bld_out / "outdoor_props.png"
    props_sheet.save(props_path, "PNG", optimize=True)
    records.append({
        "file": "buildings/outdoor_props.png",
        "size": props_sheet.size,
        "bytes": props_path.stat().st_size,
        "source": "data/layouts/* + graphics/object_events/pics/misc/",
        "desc": "关都室外道具与装饰合集（8×3 格，每格 32×32：路牌、信箱、栅栏、花丛、码头货箱、自行车、喷泉、道具球、居合斩树、碎岩、怪力巨石、图鉴等）",
    })

    return records


def export_trainers(root: Path, out_dir: Path) -> list[dict]:
    trn_out = out_dir / "trainers"
    trn_out.mkdir(parents=True, exist_ok=True)
    records: list[dict] = []

    oeg = (root / "src/data/object_events/object_event_graphics.h").read_text(encoding="utf-8")
    pic_to_file: dict[str, str] = {}
    for m in re.finditer(r'const u(?:16|32) (gObjectEventPic_\w+)\[\]\s*=\s*INCBIN_U(?:16|32)\("([^"]+)"\)', oeg):
        pic_to_file[m.group(1)] = m.group(2).replace(".4bpp", ".png")

    oept = (root / "src/data/object_events/object_event_pic_tables.h").read_text(encoding="utf-8")
    table_to_pic: dict[str, str] = {}
    for m in re.finditer(r"const struct SpriteFrameImage (sPicTable_\w+)\[\]\s*=\s*\{([^}]+)\};", oept):
        pm = re.search(r"overworld_frame\((gObjectEventPic_\w+)", m.group(2))
        if pm:
            table_to_pic[m.group(1)] = pm.group(1)

    oegi = (root / "src/data/object_events/object_event_graphics_info.h").read_text(encoding="utf-8")
    PAL_TAG_TO_FILE = {
        "OBJ_EVENT_PAL_TAG_PLAYER_RED": "player.pal",
        "OBJ_EVENT_PAL_TAG_PLAYER_GREEN": "player.pal",
        "OBJ_EVENT_PAL_TAG_NPC_BLUE": "npc_blue.pal",
        "OBJ_EVENT_PAL_TAG_NPC_PINK": "npc_pink.pal",
        "OBJ_EVENT_PAL_TAG_NPC_GREEN": "npc_green.pal",
        "OBJ_EVENT_PAL_TAG_NPC_WHITE": "npc_white.pal",
        "OBJ_EVENT_PAL_TAG_RS_QUINTY_PLUMP": "rs_quinty_plump.pal",
    }
    file_to_info: dict[str, tuple[str, int, int]] = {}
    for m in re.finditer(r"const struct ObjectEventGraphicsInfo (gObjectEventGraphicsInfo_\w+)\s*=\s*\{([^}]+)\};", oegi):
        body = m.group(2)
        pt = re.search(r"\.paletteTag\s*=\s*(\w+)", body)
        im = re.search(r"\.images\s*=\s*(sPicTable_\w+)", body)
        w = re.search(r"\.width\s*=\s*(\d+)", body)
        h = re.search(r"\.height\s*=\s*(\d+)", body)
        if pt and im and im.group(1) in table_to_pic:
            fp = pic_to_file.get(table_to_pic[im.group(1)])
            if fp and "pics/people/" in fp:
                bn = os.path.basename(fp)
                file_to_info[bn] = (PAL_TAG_TO_FILE.get(pt.group(1), "npc_blue.pal"), int(w.group(1)), int(h.group(1)))

    TRAINER_SPECS = [
        ("red.png", "red_normal.png", "主角：赤红（Red）四向行走精灵图"),
        ("leaf.png", "green_normal.png", "主角：碧蓝/叶子（Leaf）四向行走精灵图"),
        ("blue.png", "blue.png", "劲敌：青绿（Blue）四向行走精灵图"),
        ("prof_oak.png", "prof_oak.png", "大木博士（Prof. Oak）四向行走精灵图"),
        ("mom.png", "mom.png", "主角妈妈（Mom）四向站立精灵图"),
        ("nurse.png", "nurse.png", "宝可梦中心乔伊小姐（Nurse Joy）四向精灵图"),
        ("policeman.png", "policeman.png", "关都警察 / 君莎（Policeman）四向行走精灵图"),
        ("rocket_m.png", "rocket_m.png", "火箭队男队员（Team Rocket Grunt M）四向行走精灵图"),
        ("rocket_f.png", "rocket_f.png", "火箭队女队员（Team Rocket Grunt F）四向行走精灵图"),
        ("clerk.png", "clerk.png", "友好商店店员（Poké Mart Clerk）四向行走精灵图"),
        ("fisher.png", "fisher.png", "钓鱼佬（Fisher）四向行走精灵图"),
        ("youngster.png", "youngster.png", "短裤小子（Youngster）四向行走精灵图"),
        ("hiker.png", "hiker.png", "登山男（Hiker）四向行走精灵图"),
        ("lass.png", "lass.png", "迷你裙少女（Lass）四向行走精灵图"),
        ("camper.png", "camper.png", "露营少年（Camper）四向行走精灵图"),
        ("picnicker.png", "picnicker.png", "野餐少女（Picnicker）四向行走精灵图"),
        ("scientist.png", "scientist.png", "研究员 / 科学家（Scientist）四向行走精灵图"),
        ("biker.png", "biker.png", "暴走族（Biker，32×32 帧）四向行走精灵图"),
        ("gentleman.png", "gentleman.png", "绅士（Gentleman）四向行走精灵图"),
        ("beauty.png", "beauty.png", "大姐姐 / 美女（Beauty）四向行走精灵图"),
        ("old_man.png", "old_man_1.png", "关都老爷爷（Old Man）四向行走精灵图"),
        ("old_woman.png", "old_woman.png", "关都老奶奶（Old Woman）四向行走精灵图"),
        ("swimmer_m.png", "swimmer_m_land.png", "泳裤小伙（Swimmer M）四向行走精灵图"),
        ("swimmer_f.png", "swimmer_f_land.png", "泳装少女（Swimmer F）四向行走精灵图"),
        ("bug_catcher.png", "bug_catcher.png", "捕虫少年（Bug Catcher）四向行走精灵图"),
        ("sailor.png", "sailor.png", "水手（Sailor）四向行走精灵图"),
        ("black_belt.png", "black_belt.png", "空手道王（Black Belt）四向行走精灵图"),
        ("cooltrainer_m.png", "cooltrainer_m.png", "精英训练家男（Cooltrainer M）四向行走精灵图"),
        ("cooltrainer_f.png", "cooltrainer_f.png", "精英训练家女（Cooltrainer F）四向行走精灵图"),
        ("gym_guy.png", "gym_guy.png", "道馆向导大叔（Gym Guide）四向行走精灵图"),
        ("brock.png", "brock.png", "尼比道馆馆主：小刚（Brock）四向站立精灵图"),
        ("misty.png", "misty.png", "华蓝道馆馆主：小霞（Misty）四向站立精灵图"),
        ("giovanni.png", "giovanni.png", "火箭队老大：坂木（Giovanni）四向行走精灵图"),
    ]

    pal_cache: dict[str, list[tuple[int, int, int]]] = {}

    def apply_pal(src_path: Path, pal_file: str) -> Image.Image:
        if pal_file not in pal_cache:
            pal_cache[pal_file] = load_jasc_pal(root / "graphics/object_events/palettes" / pal_file)
        pal = pal_cache[pal_file]
        im = Image.open(src_path)
        if im.mode != "P":
            im = im.convert("P")
        rgba = Image.new("RGBA", im.size, (0, 0, 0, 0))
        ipx = im.load()
        opx = rgba.load()
        for y in range(im.height):
            for x in range(im.width):
                ci = ipx[x, y] & 0xF
                if ci != 0:
                    r, g, b = pal[ci]
                    opx[x, y] = (r, g, b, 255)
        return rgba

    for out_name, src_name, desc in TRAINER_SPECS:
        src_path = root / "graphics/object_events/pics/people" / src_name
        if not src_path.exists():
            continue
        pal_file, fw, fh = file_to_info.get(src_name, ("npc_blue.pal", 16, 32))
        strip = apply_pal(src_path, pal_file)
        n_frames = strip.width // fw

        def get_frame(i: int) -> Image.Image:
            return strip.crop((i * fw, 0, (i + 1) * fw, fh))

        if n_frames >= 9:
            grid = Image.new("RGBA", (fw * 3, fh * 4), (0, 0, 0, 0))
            rows_frames = [
                (get_frame(0), get_frame(3), get_frame(4)),
                (get_frame(1), get_frame(5), get_frame(6)),
                (get_frame(2), get_frame(7), get_frame(8)),
                (
                    get_frame(2).transpose(Image.Transpose.FLIP_LEFT_RIGHT),
                    get_frame(7).transpose(Image.Transpose.FLIP_LEFT_RIGHT),
                    get_frame(8).transpose(Image.Transpose.FLIP_LEFT_RIGHT),
                ),
            ]
            for r_idx, triplet in enumerate(rows_frames):
                for c_idx, fr in enumerate(triplet):
                    grid.paste(fr, (c_idx * fw, r_idx * fh))
            layout_note = f"4行×3列（下/上/左/右 × 站立/左步/右步，单帧 {fw}×{fh}）"
        else:
            cols = 2 if n_frames >= 4 else 1
            grid = Image.new("RGBA", (fw * cols, fh * 4), (0, 0, 0, 0))
            f_down = get_frame(0)
            f_up = get_frame(1) if n_frames > 1 else f_down
            f_left = get_frame(2) if n_frames > 2 else f_down
            f_right = f_left.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            grid.paste(f_down, (0, 0))
            grid.paste(f_up, (0, fh))
            grid.paste(f_left, (0, fh * 2))
            grid.paste(f_right, (0, fh * 3))
            if n_frames >= 4:
                grid.paste(get_frame(3), (fw, 0))
            layout_note = f"4行×{cols}列（下/上/左/右，单帧 {fw}×{fh}）"

        fpath = trn_out / out_name
        grid.save(fpath, "PNG", optimize=True)
        records.append({
            "file": f"trainers/{out_name}",
            "size": grid.size,
            "bytes": fpath.stat().st_size,
            "source": f"graphics/object_events/pics/people/{src_name} + palettes/{pal_file}",
            "desc": f"{desc}（{layout_note}）",
        })

    return records


def write_index_md(out_dir: Path, tileset_recs: list[dict], building_recs: list[dict], trainer_recs: list[dict]):
    all_recs = tileset_recs + building_recs + trainer_recs
    total_files = len(all_recs)
    total_bytes = sum(r["bytes"] for r in all_recs)
    bt = chr(96)

    def fmt_bytes(b: int) -> str:
        return f"{b / 1024:.1f} KB" if b >= 1024 else f"{b} B"

    md = [
        "# GBA《火红/叶绿》(FRLG) 全量本地 PNG 资产库目录清单",
        "",
        f"本目录由 {bt}scripts/export_frlg_library.py{bt} 从开源反编译仓库 [pret/pokefirered](https://github.com/pret/pokefirered) 确定性导出，全部使用 GBA 官方原生调色板与 4bpp 瓦片规则拼合，透明通道规范、开箱即用，供后续扩建关都地图、城镇、建筑、室内与 NPC 直接取用。",
        "",
        "## 总览统计",
        "",
        f"- **{bt}tilesets/{bt}**：{len(tileset_recs)} 张（{fmt_bytes(sum(r['bytes'] for r in tileset_recs))}）— 涵盖全部 {bt}primary{bt}（{bt}general{bt}、{bt}building{bt}）与全部有效 {bt}secondary{bt} 关都城镇/野外/洞窟/室内/七岛瓦片集",
        f"- **{bt}buildings/{bt}**：{len(building_recs)} 张（{fmt_bytes(sum(r['bytes'] for r in building_recs))}）— 关都标志性独立建筑透明切图与室外道具合集",
        f"- **{bt}trainers/{bt}**：{len(trainer_recs)} 张（{fmt_bytes(sum(r['bytes'] for r in trainer_recs))}）— 主角赤红/碧蓝及 30+ 常用关都 NPC 完整四向精灵图（严格按 {bt}object_event_graphics_info.h{bt} 官方调色板着色）",
        f"- **PNG 资产总计**：**{total_files} 个 PNG 文件**，总磁盘占用 **{total_bytes / 1024:.1f} KB ({total_bytes / (1024 * 1024):.2f} MB)**",
        "",
    ]

    def append_section(title: str, recs: list[dict]):
        md.append(f"## {title}（{len(recs)} 张）")
        md.append("")
        md.append(f"| 文件路径 | 像素尺寸 | 体积 | {bt}pokefirered{bt} 来源 | 说明与用途 |")
        md.append("|---|---:|---:|---|---|")
        for r in recs:
            w, h = r["size"]
            md.append(f"| {bt}{r['file']}{bt} | {w}×{h} | {fmt_bytes(r['bytes'])} | {bt}{r['source']}{bt} | {r['desc']} |")
        md.append("")

    append_section(f"1. 瓦片集图集 {bt}tilesets/{bt}", tileset_recs)
    append_section(f"2. 关都标志性建筑与室外道具 {bt}buildings/{bt}", building_recs)
    append_section(f"3. 主角与关都 NPC 四向精灵图 {bt}trainers/{bt}", trainer_recs)

    (out_dir / "INDEX.md").write_text("\n".join(md) + "\n", encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description="Export full FRLG PNG asset library from pret/pokefirered.")
    parser.add_argument("--pokefirered", type=Path, default=Path("/tmp/pokefirered"))
    parser.add_argument("--out", type=Path, default=Path(__file__).resolve().parent.parent / "public/assets/maps/gen3-kanto-frlg")
    args = parser.parse_args()

    if not args.pokefirered.exists():
        raise SystemExit(f"pokefirered repo not found at {args.pokefirered}")

    args.out.mkdir(parents=True, exist_ok=True)
    tilesets, sec_primary_folder, layouts = parse_tileset_metadata(args.pokefirered)

    t_recs = export_tilesets(args.pokefirered, args.out, tilesets, sec_primary_folder)
    b_recs = export_buildings(args.pokefirered, args.out, layouts)
    p_recs = export_trainers(args.pokefirered, args.out)
    write_index_md(args.out, t_recs, b_recs, p_recs)

    total_pngs = len(t_recs) + len(b_recs) + len(p_recs)
    total_bytes = sum(r["bytes"] for r in (t_recs + b_recs + p_recs))
    print(f"Export complete -> {args.out}")
    print(f"  tilesets/:  {len(t_recs)} PNGs ({sum(r['bytes'] for r in t_recs)/1024:.1f} KB)")
    print(f"  buildings/: {len(b_recs)} PNGs ({sum(r['bytes'] for r in b_recs)/1024:.1f} KB)")
    print(f"  trainers/:  {len(p_recs)} PNGs ({sum(r['bytes'] for r in p_recs)/1024:.1f} KB)")
    print(f"  TOTAL:      {total_pngs} PNGs + INDEX.md ({total_bytes/1024:.1f} KB / {total_bytes/(1024*1024):.2f} MB)")


if __name__ == "__main__":
    main()
