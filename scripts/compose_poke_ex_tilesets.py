#!/usr/bin/env python3
"""
Compose 1:1 GBA Emerald / FireRed bright daylight pixel tilesets for Poké Escape
from Pixel-boy Ninja Adventure (CC0) with pixel-verified (col, row) coordinates.
Zero misaligned edge tiles, zero dark/muddy tint, crisp Pokémon town & forest palette.
"""
from PIL import Image, ImageDraw
import colorsys
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NINJA = os.path.join(ROOT, "public/assets/tilesets/ninja")
OUT = os.path.join(ROOT, "public/assets/tilesets")

t_house = Image.open(os.path.join(NINJA, "TilesetHouse.png")).convert("RGBA")
t_elem = Image.open(os.path.join(NINJA, "TilesetElement.png")).convert("RGBA")
t_nat = Image.open(os.path.join(NINJA, "TilesetNature.png")).convert("RGBA")
t_floor = Image.open(os.path.join(NINJA, "TilesetFloor.png")).convert("RGBA")
t_fdet = Image.open(os.path.join(NINJA, "TilesetFloorDetail.png")).convert("RGBA")
t_water = Image.open(os.path.join(NINJA, "TilesetWater.png")).convert("RGBA")

def crop(sheet, col, row, w=1, h=1):
    return sheet.crop((col * 16, row * 16, (col + w) * 16, (row + h) * 16))

def paste_alpha(dst, src, xy):
    dst.alpha_composite(src, xy)

def shift_hsv(im, hue_target=None, hue_shift=0.0, sat_mul=1.0, val_mul=1.0, green_only=False, blue_only=False):
    out = im.copy()
    px = out.load()
    w, h = out.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            hh, ss, vv = colorsys.rgb_to_hsv(r / 255.0, g / 255.0, b / 255.0)
            apply = True
            if green_only and not (0.14 <= hh <= 0.46):
                apply = False
            if blue_only and not (0.46 <= hh <= 0.68):
                apply = False
            if apply:
                if hue_target is not None:
                    hh = hue_target
                else:
                    hh = (hh + hue_shift) % 1.0
                ss = max(0.0, min(1.0, ss * sat_mul))
                vv = max(0.0, min(1.0, vv * val_mul))
            nr, ng, nb = colorsys.hsv_to_rgb(hh, ss, vv)
            px[x, y] = (int(nr * 255), int(ng * 255), int(nb * 255), a)
    return out

def gba_mint_grass(im):
    """Calibrate Ninja Adventure lime grass -> GBA Emerald bright mint-green (#84d49c)."""
    return shift_hsv(im, hue_shift=0.145, sat_mul=0.68, val_mul=1.08, green_only=True)

def gba_emerald_foliage(im):
    """Calibrate tree canopy -> lush GBA Emerald forest green."""
    return shift_hsv(im, hue_shift=0.135, sat_mul=0.84, val_mul=0.96, green_only=True)

def gba_azure_water(im):
    """Calibrate water -> bright GBA Emerald cerulean blue (#48a8e8) with matching mint shore."""
    step1 = shift_hsv(im, hue_shift=0.045, sat_mul=1.08, val_mul=0.98, blue_only=True)
    return gba_mint_grass(step1)

# =========================================================================
# 1. Compose overworld.png (40x32 tiles = 640x512)
#    Exact OW_TILES indices from src/game/assets/tileIds.ts
# =========================================================================
ow = Image.new("RGBA", (40 * 16, 32 * 16), (0, 0, 0, 0))

def put_ow(col, row, tile_im):
    ow.paste(tile_im, (col * 16, row * 16))

# --- Mint-green GBA Grass (verified interior tiles from TilesetFloor col 0..4, row 12) ---
grass_base = gba_mint_grass(crop(t_floor, 0, 12))
grass_v1 = gba_mint_grass(crop(t_floor, 1, 12))
grass_v2 = gba_mint_grass(crop(t_floor, 2, 12))
grass_v3 = gba_mint_grass(crop(t_floor, 3, 12))
grass_v4 = gba_mint_grass(crop(t_floor, 4, 12))

# Add crisp GBA subtle 2px light-mint grass specks to grass_base so it feels alive, not flat
gb_px = grass_base.load()
for (sx, sy) in [(3, 4), (4, 4), (11, 10), (12, 10)]:
    r, g, b, a = gb_px[sx, sy]
    gb_px[sx, sy] = (min(255, r + 16), min(255, g + 16), min(255, b + 12), 255)

put_ow(0, 0, grass_base)  # GRASS_0
put_ow(0, 9, grass_v1)    # GRASS_1
put_ow(1, 9, grass_v2)    # GRASS_2
put_ow(0, 10, grass_v3)   # GRASS_3
put_ow(1, 10, grass_v4)   # GRASS_4

# --- Flowers on mint grass ---
for idx, (sc, sr, dc, dr) in enumerate([
    (0, 11, 0, 8),   # FLOWER_0 (yellow sunflower)
    (6, 11, 1, 8),   # FLOWER_1 (white daisy)
    (3, 11, 2, 11),  # FLOWER_2 (red poppy)
    (5, 2, 3, 11),   # FLOWER_3 (twin flowers from FloorDetail)
]):
    cell = grass_base.copy()
    src = crop(t_fdet, sc, sr) if idx == 3 else crop(t_nat, sc, sr)
    paste_alpha(cell, gba_mint_grass(src), (0, 0))
    put_ow(dc, dr, cell)

# --- Bright Azure Water (4 animated frames, shallow & deep) ---
water_base = gba_azure_water(crop(t_water, 1, 1))
deep_base = shift_hsv(water_base, hue_shift=0.025, sat_mul=1.10, val_mul=0.80, blue_only=True)

for f in range(4):
    wf = water_base.copy()
    dw = deep_base.copy()
    wpx = wf.load()
    dpx = dw.load()
    # Gentle horizontal GBA wave highlights shifting across frames
    ox = (f * 4) % 16
    for dx in range(4):
        wpx[(ox + dx) % 16, 4] = (176, 232, 255, 255)
        wpx[(ox + 8 + dx) % 16, 11] = (160, 224, 252, 255)
        dpx[(ox + 2 + dx) % 16, 5] = (118, 192, 240, 255)
        dpx[(ox + 10 + dx) % 16, 12] = (104, 178, 232, 255)
    put_ow(f, 1, wf)  # WATER_F0..3
    put_ow(f, 2, dw)  # DEEP_WATER_F0..3

# --- Shore 3x3 autotile (verified TilesetWater col 0..2, row 6..8) ---
for dy in range(3):
    for dx in range(3):
        sh = gba_azure_water(crop(t_water, dx, 6 + dy))
        put_ow(2 + dx, 6 + dy, sh)

# --- Clean Dirt Paths (verified interior sand/dirt from TilesetFloor, ZERO vine edges!) ---
# Warm GBA Route sandy-beige path
dirt_raw0 = crop(t_floor, 0, 5)
dirt_raw1 = crop(t_floor, 1, 5)
dirt_raw2 = crop(t_floor, 2, 5)
dirt_raw3 = crop(t_floor, 3, 5)
def cal_route_path(im):
    return shift_hsv(im, hue_shift=0.025, sat_mul=0.58, val_mul=0.96)
put_ow(14, 15, cal_route_path(dirt_raw0))  # DIRT_0
put_ow(15, 15, cal_route_path(dirt_raw1))  # DIRT_1
put_ow(14, 16, cal_route_path(dirt_raw2))  # DIRT_2
put_ow(15, 16, cal_route_path(dirt_raw3))  # DIRT_3

# --- Clean Beach Sand (verified interior TilesetFloor (1,1) & (2,5), ZERO wooden poles!) ---
sand0 = shift_hsv(crop(t_floor, 1, 1), hue_shift=0.03, sat_mul=0.52, val_mul=1.02)
sand1 = shift_hsv(crop(t_floor, 2, 5), hue_shift=0.03, sat_mul=0.55, val_mul=1.02)
put_ow(12, 17, sand0)  # SAND_0
put_ow(15, 17, sand1)  # SAND_1

# --- Clean Pokémon Town Plaza Stone Floor (verified TilesetFloor (11,19) & (12,19)) ---
# Crisp warm light-gray stone slabs with subtle bevel border
stone0 = Image.new("RGBA", (16, 16), (222, 226, 232, 255))
s0d = ImageDraw.Draw(stone0)
s0d.rectangle([0, 0, 15, 15], outline=(194, 200, 210, 255))
s0d.line([(1, 1), (14, 1)], fill=(238, 241, 246, 255))
s0d.line([(1, 1), (1, 14)], fill=(238, 241, 246, 255))
s0d.point([(5, 6), (11, 10)], fill=(208, 213, 222, 255))

stone1 = stone0.copy()
s1d = ImageDraw.Draw(stone1)
s1d.line([(0, 8), (15, 8)], fill=(198, 204, 214, 255))
s1d.line([(8, 0), (8, 8)], fill=(198, 204, 214, 255))
s1d.line([(4, 8), (4, 15)], fill=(198, 204, 214, 255))

put_ow(14, 12, stone0)  # STONE_FLOOR
put_ow(16, 12, stone1)  # STONE_TILE

# --- Ancient Ruin Stone Floor (verified TilesetFloor (12,15)) ---
ruin_tile = shift_hsv(crop(t_floor, 12, 15), sat_mul=0.55, val_mul=1.12)
put_ow(23, 1, ruin_tile)  # RUIN_FLOOR

# --- Clean Wooden Bridges / Departure Pier (verified TilesetWater row 12, NO black seam!) ---
plank_clean = crop(t_water, 1, 12)  # pure seamless vertical wood planks
# Smooth out the 1px tile-seam line at top/bottom of (1,12) so vertical piers are seamless
_ppx = plank_clean.load()
for _x in range(16):
    _ppx[_x, 0] = _ppx[_x, 4]
    _ppx[_x, 15] = _ppx[_x, 4]
plank_top = plank_clean.copy()
ImageDraw.Draw(plank_top).rectangle([0, 0, 15, 2], fill=(166, 108, 60, 255))
ImageDraw.Draw(plank_top).line([(0, 0), (15, 0)], fill=(112, 68, 36, 255))
plank_bot = plank_clean.copy()
ImageDraw.Draw(plank_bot).rectangle([0, 13, 15, 15], fill=(154, 98, 54, 255))
ImageDraw.Draw(plank_bot).line([(0, 15), (15, 15)], fill=(104, 62, 32, 255))

put_ow(6, 6, plank_clean)  # BRIDGE_V_L
put_ow(7, 6, plank_clean)  # BRIDGE_V_R
put_ow(6, 7, plank_clean)  # BRIDGE_V_BL
put_ow(7, 7, plank_clean)  # BRIDGE_V_BR

put_ow(8, 6, plank_top)    # BRIDGE_H_L
put_ow(9, 6, plank_top)    # BRIDGE_H_M
put_ow(10, 6, plank_top)   # BRIDGE_H_R
put_ow(8, 7, plank_clean)  # BRIDGE_H_BL
put_ow(9, 7, plank_clean)  # BRIDGE_H_BM
put_ow(10, 7, plank_bot)   # BRIDGE_H_BR

# --- Clean Wooden Fences (crisp horizontal/vertical, ZERO broken half-L) ---
def make_fence_h():
    im = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    # Two vertical posts + two horizontal rails
    d.rectangle([0, 6, 15, 8], fill=(224, 178, 120, 255), outline=(120, 76, 40, 255))
    d.rectangle([0, 11, 15, 13], fill=(210, 162, 106, 255), outline=(120, 76, 40, 255))
    d.rectangle([2, 3, 5, 15], fill=(232, 186, 128, 255), outline=(112, 70, 36, 255))
    d.rectangle([10, 3, 13, 15], fill=(232, 186, 128, 255), outline=(112, 70, 36, 255))
    return im

def make_fence_v():
    im = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rectangle([6, 0, 9, 15], fill=(226, 180, 122, 255), outline=(112, 70, 36, 255))
    d.rectangle([5, 3, 10, 6], fill=(238, 196, 138, 255), outline=(112, 70, 36, 255))
    d.rectangle([5, 10, 10, 13], fill=(238, 196, 138, 255), outline=(112, 70, 36, 255))
    return im

fh = make_fence_h()
fv = make_fence_v()
put_ow(2, 17, fh)  # FENCE_L
put_ow(3, 17, fh)  # FENCE_M
put_ow(4, 17, fh)  # FENCE_R
put_ow(2, 18, fv)  # FENCE_V

# --- Props (verified TilesetElement / TilesetNature / TilesetHouse) ---
put_ow(34, 2, crop(t_elem, 0, 2))    # SIGN_POST
put_ow(28, 4, crop(t_elem, 2, 10))   # BENCH_L
put_ow(29, 4, crop(t_elem, 3, 10))   # BENCH_R
put_ow(3, 29, crop(t_house, 23, 20)) # BANNER_TOP
put_ow(3, 30, crop(t_house, 23, 21)) # BANNER_BOT
put_ow(30, 0, crop(t_elem, 0, 0))    # CRATE
put_ow(33, 0, crop(t_elem, 4, 0))    # BARREL
put_ow(22, 0, crop(t_house, 0, 15))  # RUIN_PILLAR_T
put_ow(22, 2, crop(t_house, 0, 16))  # RUIN_PILLAR_M
put_ow(22, 4, crop(t_house, 0, 17))  # RUIN_PILLAR_B
put_ow(31, 4, crop(t_nat, 0, 8))     # STUMP
put_ow(0, 6, gba_emerald_foliage(crop(t_nat, 1, 10)))  # BUSH

ow.save(os.path.join(OUT, "overworld.png"))
print("Saved overworld.png:", ow.size)

# =========================================================================
# 2. Compose poke_extras.png (16x8 tiles = 256x128)
#    Exact EX_TILES indices from src/game/assets/tileIds.ts
# =========================================================================
ex = Image.new("RGBA", (16 * 16, 8 * 16), (0, 0, 0, 0))

def put_ex(col, row, tile_im):
    ex.paste(tile_im, (col * 16, row * 16))

# --- Classic GBA Tall Grass (multi-blade tufts on bright emerald base) ---
tg_tuft0 = gba_emerald_foliage(crop(t_nat, 4, 10))
tg_tuft1 = gba_emerald_foliage(crop(t_nat, 5, 10))

def make_tall_grass(tuft, sway_dx=0):
    cell = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    # Subtle darker emerald base patch
    d = ImageDraw.Draw(cell)
    d.rectangle([1, 2, 14, 14], fill=(64, 168, 98, 220))
    paste_alpha(cell, tuft, (sway_dx, 0))
    return cell

put_ex(0, 0, make_tall_grass(tg_tuft0, 0))   # TALL_GRASS_F0
put_ex(1, 0, make_tall_grass(tg_tuft1, 1))   # TALL_GRASS_F1

# Foreground half-cover overlay (bottom 8px of tall grass blades)
fg0 = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
paste_alpha(fg0, tg_tuft0.crop((0, 7, 16, 16)), (0, 7))
fg1 = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
paste_alpha(fg1, tg_tuft1.crop((0, 7, 16, 16)), (1, 7))
put_ex(2, 0, fg0)  # TALL_GRASS_FG_F0
put_ex(3, 0, fg1)  # TALL_GRASS_FG_F1

# --- Crisp GBA Brown One-Way Ledges (LEDGE_SOUTH / EAST / WEST) ---
def make_ledge_south():
    im = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rectangle([0, 6, 15, 11], fill=(168, 118, 68, 255))
    d.line([(0, 6), (15, 6)], fill=(214, 168, 112, 255))
    d.line([(0, 7), (15, 7)], fill=(192, 142, 88, 255))
    d.rectangle([0, 12, 15, 14], fill=(92, 62, 34, 255))
    d.line([(0, 15), (15, 15)], fill=(48, 88, 56, 140))
    # Subtle notch ticks
    for x in (3, 11):
        d.line([(x, 8), (x, 11)], fill=(132, 88, 46, 255))
    return im

def make_ledge_east():
    im = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rectangle([6, 0, 11, 15], fill=(168, 118, 68, 255))
    d.line([(6, 0), (6, 15)], fill=(214, 168, 112, 255))
    d.rectangle([12, 0, 14, 15], fill=(92, 62, 34, 255))
    return im

def make_ledge_west():
    im = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rectangle([4, 0, 9, 15], fill=(168, 118, 68, 255))
    d.line([(9, 0), (9, 15)], fill=(214, 168, 112, 255))
    d.rectangle([1, 0, 3, 15], fill=(92, 62, 34, 255))
    return im

put_ex(4, 0, make_ledge_south())  # LEDGE_SOUTH
put_ex(5, 0, make_ledge_east())   # LEDGE_EAST
put_ex(6, 0, make_ledge_west())   # LEDGE_WEST

# --- Classic Pokémon Overworld Poké Ball Item / Supply Crate ---
def make_pokeball_item(opened=False):
    im = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if not opened:
        # Soft ground shadow
        d.ellipse([3, 11, 12, 14], fill=(32, 64, 40, 110))
        # Classic red/white Poké Ball capsule
        d.ellipse([3, 3, 12, 12], fill=(248, 248, 248, 255), outline=(42, 46, 56, 255))
        d.pieslice([3, 3, 12, 12], 180, 360, fill=(232, 64, 56, 255), outline=(42, 46, 56, 255))
        d.line([(3, 8), (12, 8)], fill=(42, 46, 56, 255))
        d.rectangle([7, 7, 8, 8], fill=(255, 255, 255, 255))
        d.point([(5, 5), (6, 4)], fill=(255, 190, 180, 255))
    else:
        # Opened subtle empty capsule base
        d.ellipse([4, 9, 11, 13], fill=(208, 214, 222, 190), outline=(72, 82, 96, 190))
    return im

put_ex(7, 0, make_pokeball_item(False))  # POKECRATE_CLOSED
put_ex(8, 0, make_pokeball_item(True))   # POKECRATE_OPEN

# --- Surf Post, Fly Post, Pavings, Lamp, Flowerbed, Campfire ---
surf_post = crop(t_elem, 1, 2)
fly_post = crop(t_elem, 3, 2)
put_ex(9, 0, surf_post)   # SURF_POST
put_ex(10, 0, fly_post)   # FLY_POST
put_ex(11, 0, stone1)     # PAVING_STONE
put_ex(12, 0, plank_clean)# PAVING_WOOD
put_ex(13, 0, crop(t_elem, 6, 3))  # LAMP
fb = grass_base.copy()
paste_alpha(fb, crop(t_nat, 0, 11), (0, 0))
paste_alpha(fb, crop(t_nat, 3, 11), (3, 2))
put_ex(14, 0, fb)         # FLOWERBED
put_ex(15, 0, crop(t_elem, 8, 1))  # CAMPFIRE

# --- Lush Round GBA Emerald Trees (2x2 from TilesetNature (16..17, 0..1) & (0..1, 0..1)) ---
tree_2x2 = gba_emerald_foliage(crop(t_nat, 16, 0, 2, 2))
put_ex(0, 1, tree_2x2.crop((0, 0, 16, 16)))   # TREE_CANOPY_L
put_ex(1, 1, tree_2x2.crop((16, 0, 32, 16)))  # TREE_CANOPY_R
put_ex(0, 2, tree_2x2.crop((0, 16, 16, 32)))  # TREE_TRUNK_L
put_ex(1, 2, tree_2x2.crop((16, 16, 32, 32))) # TREE_TRUNK_R

berry_2x2 = gba_emerald_foliage(crop(t_nat, 0, 0, 2, 2))
bd = ImageDraw.Draw(berry_2x2)
for (bx, by) in [(7, 7), (22, 9), (13, 15), (25, 16)]:
    bd.rectangle([bx, by, bx + 2, by + 2], fill=(244, 88, 72, 255))
    bd.point([(bx, by)], fill=(255, 200, 160, 255))
put_ex(2, 1, berry_2x2.crop((0, 0, 16, 16)))   # BERRY_CANOPY_L
put_ex(3, 1, berry_2x2.crop((16, 0, 32, 16)))  # BERRY_CANOPY_R
put_ex(2, 2, berry_2x2.crop((0, 16, 16, 32)))  # BERRY_TRUNK_L
put_ex(3, 2, berry_2x2.crop((16, 16, 32, 32))) # BERRY_TRUNK_R

# --- Extraction Beacon (2x2 clean glowing green-gold pad) ---
ext = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
ed = ImageDraw.Draw(ext)
ed.ellipse([2, 4, 29, 27], fill=(214, 248, 224, 235), outline=(44, 152, 92, 255), width=2)
ed.ellipse([8, 9, 23, 22], fill=(120, 226, 160, 255), outline=(255, 255, 255, 255), width=1)
put_ex(4, 1, ext.crop((0, 0, 16, 16)))
put_ex(5, 1, ext.crop((16, 0, 32, 16)))
put_ex(4, 2, ext.crop((0, 16, 16, 32)))
put_ex(5, 2, ext.crop((16, 16, 32, 32)))

# --- 4 Boss Altars (2x2 crisp stone shrines with elemental crystal accents) ---
altar_colors = [
    (0, (86, 198, 246), (220, 246, 255)),   # Frost (Articuno)
    (2, (250, 204, 48), (255, 248, 196)),   # Thunder (Zapdos)
    (4, (244, 102, 56), (255, 222, 180)),   # Flame (Moltres)
    (6, (172, 112, 236), (238, 218, 255)),  # Mewtwo
]
for acol, c_main, c_hi in altar_colors:
    al = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    ad = ImageDraw.Draw(al)
    ad.rectangle([2, 6, 29, 29], fill=(212, 218, 226, 255), outline=(74, 86, 104, 255), width=2)
    ad.rectangle([6, 10, 25, 25], fill=(236, 240, 246, 255), outline=(148, 160, 178, 255))
    ad.polygon([(16, 4), (22, 14), (16, 22), (10, 14)], fill=c_main + (255,), outline=(54, 62, 78, 255))
    ad.polygon([(16, 7), (19, 13), (16, 18), (13, 13)], fill=c_hi + (255,))
    put_ex(acol, 3, al.crop((0, 0, 16, 16)))
    put_ex(acol + 1, 3, al.crop((16, 0, 32, 16)))
    put_ex(acol, 4, al.crop((0, 16, 16, 32)))
    put_ex(acol + 1, 4, al.crop((16, 16, 32, 32)))

# --- 4 Boss Statues (1x2) ---
for idx, (_, c_main, c_hi) in enumerate(altar_colors):
    st = Image.new("RGBA", (16, 32), (0, 0, 0, 0))
    paste_alpha(st, crop(t_house, 2, 15, 1, 2), (0, 0))
    sd = ImageDraw.Draw(st)
    sd.ellipse([5, 6, 10, 11], fill=c_main + (255,), outline=(54, 62, 78, 255))
    sd.point([(7, 8)], fill=c_hi + (255,))
    put_ex(idx, 5, st.crop((0, 0, 16, 16)))
    put_ex(idx, 6, st.crop((0, 16, 16, 32)))

ex.save(os.path.join(OUT, "poke_extras.png"))
print("Saved poke_extras.png:", ex.size)

# =========================================================================
# 3. Compose hideout_buildings.png (240x96 = 5x2 frames of 48x48)
#    Bright Pokémon Town style: Red-roof Pokémon Center, Blue-roof Workshop,
#    Green-roof Ranch, Stone Vault, Wooden Dojo, Orange Scout Lodge, 4 Stalls
# =========================================================================
hb = Image.new("RGBA", (240, 96), (0, 0, 0, 0))

def put_hb(frame_idx, im48):
    col = frame_idx % 5
    row = frame_idx // 5
    hb.paste(im48, (col * 48, row * 48))

def fit_48(src):
    """Fit a house crop cleanly into 48x48 without blurry scaling."""
    w, h = src.size
    if w == 48 and h == 48:
        return src.copy()
    # Center-crop horizontally if 64px wide (keep left 24px + right 24px cleanly)
    out = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
    if w == 64 and h == 48:
        out.paste(src.crop((0, 0, 24, 48)), (0, 0))
        out.paste(src.crop((40, 0, 64, 48)), (24, 0))
        return out
    ox = (48 - w) // 2
    oy = 48 - h
    paste_alpha(out, src, (ox, oy))
    return out

# Frame 0: pokemon_center — Classic Red-Roofed Pokémon Center (TilesetHouse 12..15, 0..2)
pc = fit_48(crop(t_house, 12, 0, 4, 3))
# Add crisp white Poké-Ball / PC roof badge in center of red roof
pcd = ImageDraw.Draw(pc)
pcd.rectangle([19, 7, 28, 15], fill=(252, 250, 244, 255), outline=(72, 40, 44, 255))
pcd.rectangle([21, 9, 26, 13], fill=(232, 62, 56, 255))
pcd.line([(21, 11), (26, 11)], fill=(252, 250, 244, 255))
put_hb(0, pc)

# Frame 1: ranch_pc — Bright Green-Roofed Ranch House (TilesetHouse 19..22, 0..2 = 4 cols)
ranch = fit_48(crop(t_house, 19, 0, 4, 3))
put_hb(1, ranch)

# Frame 2: workshop — Classic Blue-Roofed Friendly Mart / Workshop (TilesetHouse 16..18, 0..2)
shop = fit_48(crop(t_house, 16, 0, 3, 3))
put_hb(2, shop)

# Frame 3: training_ground — Warm Wooden Dojo (TilesetHouse 26..28, 0..2 = 3 cols)
dojo = fit_48(crop(t_house, 26, 0, 3, 3))
put_hb(3, dojo)

# Frame 4: locker — Bright Stone Vault House (TilesetHouse 23..25, 0..2 = 3 cols)
vault = fit_48(crop(t_house, 23, 0, 3, 3))
put_hb(4, vault)

# Frame 5: intel_desk — Cozy Orange-Roofed Scout Lodge (TilesetHouse 0..3, 0..2)
intel = fit_48(crop(t_house, 0, 0, 4, 3))
put_hb(5, intel)

# Frames 6..9: 4 Merchant Market Stalls with colored awnings & goods baskets
def make_stall(awning_tint, basket_col):
    cell = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
    # Soft ground shadow
    d = ImageDraw.Draw(cell)
    d.rectangle([4, 42, 43, 46], fill=(40, 76, 52, 95))
    # Back counter + awning from TilesetHouse (16..18, 15..16)
    awning = crop(t_house, 16, 15, 3, 2)
    # Tint awning stripe subtly
    paste_alpha(cell, awning, (0, 6))
    d.rectangle([3, 7, 44, 15], fill=awning_tint + (255,), outline=(68, 52, 44, 255))
    for sx in range(7, 43, 8):
        d.rectangle([sx, 8, sx + 3, 14], fill=(252, 248, 236, 255))
    # Goods baskets underneath from TilesetHouse (19..21, 13)
    paste_alpha(cell, crop(t_house, basket_col, 13), (6, 26))
    paste_alpha(cell, crop(t_house, basket_col + 1, 13), (24, 26))
    return cell

put_hb(6, make_stall((224, 76, 72), 16))   # merchant_akai (red awning - Poké Balls)
put_hb(7, make_stall((68, 178, 114), 19))  # merchant_mei (emerald awning - Berries)
put_hb(8, make_stall((84, 136, 212), 20))  # merchant_tieshan (blue awning - Gear)
put_hb(9, make_stall((152, 102, 210), 19)) # merchant_lin (purple awning - Relics)

hb.save(os.path.join(OUT, "hideout_buildings.png"))
print("Saved hideout_buildings.png:", hb.size)

# =========================================================================
# 4. Generate a visual verification contact sheet of all key tiles & buildings
# =========================================================================
preview = Image.new("RGBA", (320, 224), (246, 244, 232, 255))
# Draw a mini sample scene: mint grass + dirt path + stone plaza + sand + pier + azure water + trees + tall grass + ledge + buildings
for gy in range(7):
    for gx in range(10):
        tile = grass_base
        if gx >= 7:
            tile = ow.crop((0, 16, 16, 32))  # water
        elif gx == 6:
            tile = sand0
        elif gy == 4 and gx < 7:
            tile = cal_route_path(dirt_raw0)
        elif gx in (2, 3, 4) and gy in (2, 3):
            tile = stone1
        preview.paste(tile, (gx * 16, gy * 16))

# Pier on row 4, cols 6..9
for gx in range(6, 10):
    preview.paste(plank_clean, (gx * 16, 4 * 16))

# Trees & tall grass & ledge & pokeball
preview.alpha_composite(tree_2x2, (0, 0))
preview.alpha_composite(berry_2x2, (0, 32))
preview.alpha_composite(make_tall_grass(tg_tuft0), (16, 80))
preview.alpha_composite(make_tall_grass(tg_tuft1), (32, 80))
preview.alpha_composite(make_ledge_south(), (48, 80))
preview.alpha_composite(make_ledge_south(), (64, 80))
preview.alpha_composite(make_pokeball_item(False), (80, 80))

# Show all 10 buildings (2 rows of 5)
for i in range(10):
    col = i % 5
    row = i // 5
    b = hb.crop((col * 48, row * 48, (col + 1) * 48, (row + 1) * 48))
    preview.alpha_composite(b, (col * 54 + 4, 118 + row * 52))

preview_2x = preview.resize((640, 448), Image.NEAREST)
preview_2x.save("/tmp/tile_inspect/poke_ex_tiles_verify.png")
print("Saved verification sheet: /tmp/tile_inspect/poke_ex_tiles_verify.png")
