
import os, struct
from PIL import Image, ImageDraw

ROOT = "/tmp/pokefirered-sparse/data/tilesets"
OUT_DIR = "/workspace/poke-escape-wt-frlg-pokefrontier/public/assets/frlg"
os.makedirs(OUT_DIR, exist_ok=True)

def load_pal(path):
    with open(path, "r") as f:
        lines = [l.strip() for l in f.readlines() if l.strip()]
    return [tuple(map(int, l.split())) for l in lines[3:19]]

def load_tiles_indexed(path):
    img = Image.open(path)
    if img.mode != "P":
        img = img.convert("P")
    w, h = img.size
    cols, rows = w // 8, h // 8
    tiles = []
    for r in range(rows):
        for c in range(cols):
            crop = img.crop((c*8, r*8, c*8+8, r*8+8))
            tiles.append(list(crop.get_flattened_data() if hasattr(crop, "get_flattened_data") else crop.getdata()))
    return tiles

def load_palettes(sec_name=None):
    pals = {}
    for i in range(7):
        p = os.path.join(ROOT, f"primary/general/palettes/{i:02d}.pal")
        if os.path.exists(p):
            pals[i] = load_pal(p)
    if sec_name:
        for i in range(7, 13):
            p = os.path.join(ROOT, f"secondary/{sec_name}/palettes/{i:02d}.pal")
            if os.path.exists(p):
                pals[i] = load_pal(p)
    return pals

def render_tile(tiles_prim, tiles_sec, pals, entry, transparent_zero=True):
    tid = entry & 0x3FF
    xflip = (entry >> 10) & 1
    yflip = (entry >> 11) & 1
    pidx = (entry >> 12) & 0xF
    if tid < 640:
        data = tiles_prim[tid] if tid < len(tiles_prim) else [0]*64
    else:
        st = tid - 640
        data = tiles_sec[st] if (tiles_sec and st < len(tiles_sec)) else [0]*64
    pal = pals.get(pidx, pals[0])
    img = Image.new("RGBA", (8, 8), (0, 0, 0, 0))
    px = img.load()
    for y in range(8):
        for x in range(8):
            sx = (7 - x) if xflip else x
            sy = (7 - y) if yflip else y
            ci = data[sy * 8 + sx] & 0xF
            if ci == 0 and transparent_zero:
                px[x, y] = (0, 0, 0, 0)
            else:
                r, g, b = pal[ci]
                px[x, y] = (r, g, b, 255)
    return img

def render_metatile(raw, idx, tiles_prim, tiles_sec, pals, bg_rgba=(0, 0, 0, 0), layers="both"):
    vals = struct.unpack_from("<8H", raw, idx * 16)
    tile_img = Image.new("RGBA", (16, 16), bg_rgba)
    if layers in ("both", "bottom"):
        for i, (ox, oy) in enumerate([(0,0),(8,0),(0,8),(8,8)]):
            t = render_tile(tiles_prim, tiles_sec, pals, vals[i], transparent_zero=True)
            tile_img.alpha_composite(t, (ox, oy))
    if layers in ("both", "top"):
        for i, (ox, oy) in enumerate([(0,0),(8,0),(0,8),(8,8)]):
            t = render_tile(tiles_prim, tiles_sec, pals, vals[4+i], transparent_zero=True)
            tile_img.alpha_composite(t, (ox, oy))
    return tile_img

def strip_grass_bg(img, grass_colors):
    """Remove solid FRLG grass background pixels from sprite/building exterior edges via flood-fill from border."""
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
        if a == 0 or (r, g, b) in grass_colors:
            px[x, y] = (0, 0, 0, 0)
            for dx, dy in ((1,0),(-1,0),(0,1),(0,-1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < w and 0 <= ny < h and (nx, ny) not in visited:
                    stack.append((nx, ny))
    return out

tiles_prim = load_tiles_indexed(os.path.join(ROOT, "primary/general/tiles.png"))
raw_prim = open(os.path.join(ROOT, "primary/general/metatiles.bin"), "rb").read()
pals_prim = load_palettes("pallet_town")

def load_sec(name):
    t = load_tiles_indexed(os.path.join(ROOT, f"secondary/{name}/tiles.png"))
    r = open(os.path.join(ROOT, f"secondary/{name}/metatiles.bin"), "rb").read()
    p = load_palettes(name)
    return t, r, p

sec_pallet = load_sec("pallet_town")
sec_viridian = load_sec("viridian_city")
sec_cerulean = load_sec("cerulean_city")
sec_celadon = load_sec("celadon_city")

# Helper to get primary metatile by (row, col) in 8-col sheet
def pm(row, col, bg=(120, 200, 128, 255), layers="both"):
    return render_metatile(raw_prim, row * 8 + col, tiles_prim, None, pals_prim, bg_rgba=bg, layers=layers)

def sm(sec, row, col, bg=(120, 200, 128, 255), layers="both"):
    t, r, p = sec
    return render_metatile(r, row * 8 + col, tiles_prim, t, p, bg_rgba=bg, layers=layers)

# Collect authentic FRLG grass colors from primary grass metatile (row 0, col 1)
base_grass_tile = pm(0, 1)
grass_colors = set()
for p in (base_grass_tile.get_flattened_data() if hasattr(base_grass_tile, "get_flattened_data") else base_grass_tile.getdata()):
    if p[3] > 0:
        grass_colors.add((p[0], p[1], p[2]))
# Also add solid background fill color
grass_colors.add((120, 200, 128))
grass_rgb = base_grass_tile.getpixel((0, 0))[:3]
print("FRLG base grass RGB:", grass_rgb, "palette colors:", len(grass_colors))
GRASS_BG = (grass_rgb[0], grass_rgb[1], grass_rgb[2], 255)

# ==============================================================================
# 1. BUILD public/assets/frlg/overworld.png (40 cols x 32 rows = 640x512)
# ==============================================================================
ow = Image.new("RGBA", (40 * 16, 32 * 16), (0, 0, 0, 0))
def put_ow(col, row, img):
    ow.paste(img, (col * 16, row * 16))

# Grass variants (authentic FRLG mint-green grass with tiny tufts)
g0 = pm(0, 1, GRASS_BG)
g1 = pm(1, 0, GRASS_BG)
g2 = pm(1, 1, GRASS_BG)
g3 = pm(0, 0, GRASS_BG)
g4 = pm(2, 0, GRASS_BG)
put_ow(0, 0, g0)
put_ow(0, 9, g1)
put_ow(1, 9, g2)
put_ow(0, 10, g3)
put_ow(1, 10, g4)

# Flowers (authentic FRLG red flowers on grass!)
fl0 = pm(0, 4, GRASS_BG)
# Create slight sway/flip variations for natural look
fl1 = fl0.transpose(Image.FLIP_LEFT_RIGHT)
put_ow(0, 8, fl0)
put_ow(1, 8, fl1)
put_ow(2, 11, fl0)
put_ow(3, 11, fl1)

# Water frames (authentic FRLG clear azure water + deep ocean waves, 4-frame smooth horizontal scroll)
w_base = pm(52, 0, (64, 152, 232, 255)) # prim_1 row 12 col 0 -> flat shore water (wait: row 40+12=52)
w_wave = pm(58, 0, (48, 128, 216, 255)) # prim_1 row 18 col 0 -> deep wave water (40+18=58)
w_mid  = pm(53, 1, (64, 152, 232, 255)) # prim_1 row 13 col 1 -> clean bright FRLG water center!

def shift_x(im, dx):
    out = Image.new("RGBA", im.size)
    w, h = im.size
    for x in range(w):
        for y in range(h):
            out.putpixel(((x + dx) % w, y), im.getpixel((x, y)))
    return out

for f in range(4):
    put_ow(f, 1, shift_x(w_mid, f * 4))
    put_ow(f, 2, shift_x(w_wave, f * 4))

# Pond / Shore 3x3 autotile (prim_1 rows 12..14 cols 0..2 -> primary rows 52..54 cols 0..2)
for dr in range(3):
    for dc in range(3):
        put_ow(2 + dc, 6 + dr, pm(52 + dr, dc, GRASS_BG))

# Paths & Paving
# Dirt path (prim_0 rows 26..28 cols 0..2 -> center (27,1) + pebble corners)
put_ow(14, 15, pm(27, 1, GRASS_BG))
put_ow(15, 15, pm(27, 1, GRASS_BG).transpose(Image.FLIP_LEFT_RIGHT))
put_ow(14, 16, pm(31, 6, GRASS_BG))
put_ow(15, 16, pm(31, 7, GRASS_BG))

# Beach sand (prim_0 row 27 col 4)
sand_c = pm(27, 4, GRASS_BG)
put_ow(12, 17, sand_c)
put_ow(15, 17, sand_c.transpose(Image.FLIP_LEFT_RIGHT))

# Stone Plaza (Camp Aurora clean light-gray stone plaza! prim_1 row 05 col 6 -> primary row 45 col 6)
stone_plaza = pm(45, 6, GRASS_BG)
stone_herring = pm(56, 1, GRASS_BG) # prim_1 row 16 col 1
ruin_stone = pm(55, 0, GRASS_BG)    # prim_1 row 15 col 0
put_ow(14, 12, stone_plaza)
put_ow(16, 12, stone_herring)
put_ow(23, 1, ruin_stone)

# Wooden Bridges / Pier (prim_1 rows 15..16 cols 5..7 -> primary rows 55..56 cols 5..7)
br_t = pm(55, 6, GRASS_BG)
br_b = pm(56, 6, GRASS_BG)
br_tl = pm(55, 5, GRASS_BG)
br_tr = pm(55, 7, GRASS_BG)
br_bl = pm(56, 5, GRASS_BG)
br_br = pm(56, 7, GRASS_BG)
put_ow(6, 6, br_tl)
put_ow(7, 6, br_tr)
put_ow(6, 7, br_bl)
put_ow(7, 7, br_br)
put_ow(8, 6, br_tl)
put_ow(9, 6, br_t)
put_ow(10, 6, br_tr)
put_ow(8, 7, br_bl)
put_ow(9, 7, br_b)
put_ow(10, 7, br_br)

# Fences (authentic FRLG wooden fence prim_0 rows 29..31 cols 0..2, stripped grass bg)
put_ow(2, 17, strip_grass_bg(pm(29, 0, GRASS_BG), grass_colors))
put_ow(3, 17, strip_grass_bg(pm(29, 1, GRASS_BG), grass_colors))
put_ow(4, 17, strip_grass_bg(pm(29, 2, GRASS_BG), grass_colors))
put_ow(2, 18, strip_grass_bg(pm(30, 0, GRASS_BG), grass_colors))

# Signpost (prim_0 row 00 col 3)
put_ow(34, 2, strip_grass_bg(pm(0, 3, GRASS_BG), grass_colors))

# Bush (prim_0 row 00 col 5)
put_ow(0, 6, strip_grass_bg(pm(0, 5, GRASS_BG), grass_colors))

# Rocks / Stump / Bench / Crate / Barrel / Ruin Pillar / Banner (FRLG palette)
rock_tile = strip_grass_bg(pm(19, 7, GRASS_BG), grass_colors)
put_ow(31, 4, rock_tile) # Stump / Rock prop
# Bench (2-tile FRLG wood plank bench)
def make_bench():
    im = Image.new("RGBA", (32, 16), (0,0,0,0))
    d = ImageDraw.Draw(im)
    d.rectangle([2, 4, 29, 12], fill=(64, 48, 36, 255))
    d.rectangle([3, 5, 28, 7], fill=(208, 152, 88, 255))
    d.rectangle([3, 8, 28, 10], fill=(176, 118, 60, 255))
    d.rectangle([5, 11, 7, 14], fill=(96, 64, 40, 255))
    d.rectangle([24, 11, 26, 14], fill=(96, 64, 40, 255))
    return im.crop((0,0,16,16)), im.crop((16,0,32,16))
bl, br = make_bench()
put_ow(28, 4, bl)
put_ow(29, 4, br)

# Wooden crate & barrel in FRLG palette
def make_crate():
    im = Image.new("RGBA", (16, 16), (0,0,0,0))
    d = ImageDraw.Draw(im)
    d.rectangle([2, 2, 13, 14], fill=(64, 44, 28, 255))
    d.rectangle([3, 3, 12, 13], fill=(196, 144, 80, 255))
    d.rectangle([4, 4, 11, 12], fill=(168, 112, 56, 255))
    d.line([4, 4, 11, 12], fill=(216, 168, 104, 255), width=1)
    d.rectangle([3, 3, 12, 4], fill=(224, 180, 116, 255))
    return im
put_ow(30, 0, make_crate())
put_ow(33, 0, make_crate())

# Ruin Pillar (FRLG stone column)
pillar = strip_grass_bg(pm(50, 5, GRASS_BG), grass_colors) # prim_1 row 10 col 5
put_ow(22, 0, pillar)
put_ow(22, 2, pillar)
put_ow(22, 4, pillar)

# Banner (FRLG Poke-sign / flag)
sign_gym = strip_grass_bg(pm(44, 0, GRASS_BG), grass_colors)
sign_gym_b = strip_grass_bg(pm(45, 0, GRASS_BG), grass_colors)
put_ow(3, 29, sign_gym)
put_ow(3, 30, sign_gym_b)

ow.save(os.path.join(OUT_DIR, "overworld.png"))
print("Saved public/assets/frlg/overworld.png")

# ==============================================================================
# 2. BUILD public/assets/frlg/poke_extras.png (16 cols x 7 rows = 256x112)
# ==============================================================================
ex = Image.new("RGBA", (16 * 16, 7 * 16), (0, 0, 0, 0))
def put_ex(col, row, img):
    ex.paste(img, (col * 16, row * 16))

# Classic FRLG Tall Grass (prim_0 row 01 col 2)
tg0 = pm(1, 2, GRASS_BG)
tg1 = tg0.transpose(Image.FLIP_LEFT_RIGHT)
put_ex(0, 0, tg0)
put_ex(1, 0, tg1)
# Foreground tall grass blades (bottom 9px of tall grass with transparent top so player feet tuck behind!)
tg_fg0 = Image.new("RGBA", (16, 16), (0,0,0,0))
tg_fg0.paste(tg0.crop((0, 7, 16, 16)), (0, 7))
tg_fg0 = strip_grass_bg(tg_fg0, grass_colors)
tg_fg1 = tg_fg0.transpose(Image.FLIP_LEFT_RIGHT)
put_ex(2, 0, tg_fg0)
put_ex(3, 0, tg_fg1)

# Ledges (authentic FRLG brown one-way ledges: prim_0 row 22 col 0)
ledge_s = strip_grass_bg(pm(22, 0, GRASS_BG), grass_colors)
ledge_e = ledge_s.rotate(90)
ledge_w = ledge_s.rotate(-90)
put_ex(4, 0, ledge_s)
put_ex(5, 0, ledge_e)
put_ex(6, 0, ledge_w)

# Supply Poké-Crate (FRLG palette gold/red Pokéball loot box)
def make_pokecrate(opened=False):
    im = Image.new("RGBA", (16, 16), (0,0,0,0))
    d = ImageDraw.Draw(im)
    # Shadow
    d.ellipse([2, 12, 13, 15], fill=(20, 48, 28, 120))
    # Box body
    d.rectangle([2, 4, 13, 13], fill=(48, 40, 36, 255))
    if not opened:
        d.rectangle([3, 5, 12, 8], fill=(224, 72, 64, 255))   # Pokeball red lid
        d.rectangle([3, 9, 12, 12], fill=(248, 240, 224, 255)) # Cream base
        d.rectangle([3, 8, 12, 9], fill=(56, 56, 64, 255))
        d.rectangle([6, 7, 9, 10], fill=(255, 255, 255, 255))
        d.rectangle([7, 8, 8, 9], fill=(232, 184, 56, 255))
    else:
        d.rectangle([3, 6, 12, 12], fill=(168, 144, 112, 255))
        d.rectangle([4, 7, 11, 10], fill=(96, 80, 64, 255))
    return im
put_ex(7, 0, make_pokecrate(False))
put_ex(8, 0, make_pokecrate(True))

# Surf / Fly posts (FRLG signposts)
put_ex(9, 0, strip_grass_bg(pm(0, 2, GRASS_BG), grass_colors))
put_ex(10, 0, strip_grass_bg(pm(0, 3, GRASS_BG), grass_colors))

# Pavings (Camp Aurora stone plaza & wood boardwalk)
put_ex(11, 0, stone_plaza)
put_ex(12, 0, br_t)

# Lamp (FRLG celadon lamp post), Flowerbed (FRLG red flowers), Campfire
lamp = strip_grass_bg(sm(sec_celadon, 21, 4, GRASS_BG), grass_colors)
put_ex(13, 0, lamp)
put_ex(14, 0, fl0)
# Campfire (FRLG warm hearth)
cf = Image.new("RGBA", (16, 16), (0,0,0,0))
d = ImageDraw.Draw(cf)
d.ellipse([2, 10, 13, 15], fill=(96, 88, 80, 255))
d.rectangle([4, 11, 11, 13], fill=(128, 72, 36, 255))
d.polygon([(8, 3), (12, 11), (4, 11)], fill=(248, 120, 40, 255))
d.polygon([(8, 6), (10, 11), (6, 11)], fill=(255, 224, 96, 255))
put_ex(15, 0, cf)

# CONICAL FRLG PINE TREE (2x2 tiles from prim_0 rows 02..04 cols 4..5!)
# Compose full 32x48 pine tree (rows 02, 03, 04 cols 4..5), strip exterior grass, then fit cleanly into 32x32 (2x2)!
# Wait: in FRLG, row 02 cols 4..5 is canopy top, row 03 cols 4..5 is mid foliage, row 04 cols 4..5 is lower foliage+trunk+shadow!
# If we take row 02 cols 4..5 (top 16px) and row 04 cols 4..5 (bottom 16px) — let's check if row 02+03+04 scaled or row 02+04 looks best!
# Better: take full 32x48 tree (rows 2,3,4 cols 4..5), strip grass, and crop the best 32x32 (or keep 2x2 canopy + trunk seamlessly)!
# Use prim_0 rows 02, 03, 04 cols 4..5 top layer (transparent background natively!)
tree_full = Image.new("RGBA", (32, 48), (0, 0, 0, 0))
for r_off in range(3):
    for c_off in range(2):
        # Render bottom+top on transparent, then strip exact grass_colors from border
        t = pm(2 + r_off, 4 + c_off, (0, 0, 0, 0), layers="both")
        tree_full.alpha_composite(t, (c_off * 16, r_off * 16))
tree_clean = strip_grass_bg(tree_full, grass_colors)
# Build crisp 32x32 conical FRLG pine tree: bottom trunk+shadow (y=32..48) + mid/top canopy (y=12..32)
tree_32 = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
tree_32.alpha_composite(tree_clean.crop((0, 32, 32, 48)), (0, 16))
tree_32.alpha_composite(tree_clean.crop((0, 12, 32, 32)), (0, 2))
# Trim any stray top-row artifacts above the cone peak
px_t = tree_32.load()
for y in range(6):
    for x in range(32):
        if x < 10 or x > 21:
            px_t[x, y] = (0, 0, 0, 0)

put_ex(0, 1, tree_32.crop((0, 0, 16, 16)))
put_ex(1, 1, tree_32.crop((16, 0, 32, 16)))
put_ex(0, 2, tree_32.crop((0, 16, 16, 32)))
put_ex(1, 2, tree_32.crop((16, 16, 32, 32)))

# Berry pine tree (same authentic FRLG pine tree + red berries!)
berry_32 = tree_32.copy()
bd = ImageDraw.Draw(berry_32)
for bx, by in [(10, 11), (20, 13), (14, 18), (22, 19)]:
    bd.rectangle([bx, by, bx+1, by+1], fill=(232, 64, 56, 255))
    bd.point((bx, by), fill=(255, 160, 144, 255))
put_ex(2, 1, berry_32.crop((0, 0, 16, 16)))
put_ex(3, 1, berry_32.crop((16, 0, 32, 16)))
put_ex(2, 2, berry_32.crop((0, 16, 16, 32)))
put_ex(3, 2, berry_32.crop((16, 16, 32, 32)))

# Extraction Pad (2x2 FRLG stone warp pad with Pokeball ring)
ext_pad = Image.new("RGBA", (32, 32), (0,0,0,0))
for r_off in range(2):
    for c_off in range(2):
        ext_pad.paste(stone_plaza, (c_off * 16, r_off * 16))
ed = ImageDraw.Draw(ext_pad)
ed.ellipse([3, 3, 28, 28], outline=(48, 88, 144, 255), width=2)
ed.ellipse([6, 6, 25, 25], fill=(88, 184, 232, 180), outline=(248, 244, 232, 255), width=1)
ed.rectangle([13, 13, 18, 18], fill=(248, 216, 72, 255))
put_ex(4, 1, ext_pad.crop((0, 0, 16, 16)))
put_ex(5, 1, ext_pad.crop((16, 0, 32, 16)))
put_ex(4, 2, ext_pad.crop((0, 16, 16, 32)))
put_ex(5, 2, ext_pad.crop((16, 16, 32, 32)))

# 4 Legendary Altars (2x2 each at rows 3..4, cols 0..7)
altar_colors = [
    ((96, 192, 248, 255), (216, 244, 255, 255)),  # Frost / Articuno
    ((248, 208, 64, 255), (255, 248, 184, 255)),  # Thunder / Zapdos
    ((240, 96, 56, 255), (255, 216, 128, 255)),   # Flame / Moltres
    ((184, 104, 232, 255), (240, 208, 255, 255)), # Psychic / Mewtwo
]
for idx_a, (c_main, c_hi) in enumerate(altar_colors):
    al = Image.new("RGBA", (32, 32), (0,0,0,0))
    for r_off in range(2):
        for c_off in range(2):
            al.paste(stone_herring, (c_off * 16, r_off * 16))
    ad = ImageDraw.Draw(al)
    ad.rectangle([2, 2, 29, 29], outline=(72, 80, 96, 255), width=2)
    ad.ellipse([6, 6, 25, 25], fill=c_main, outline=c_hi, width=2)
    ad.ellipse([12, 12, 19, 19], fill=c_hi)
    put_ex(idx_a * 2, 3, al.crop((0, 0, 16, 16)))
    put_ex(idx_a * 2 + 1, 3, al.crop((16, 0, 32, 16)))
    put_ex(idx_a * 2, 4, al.crop((0, 16, 16, 32)))
    put_ex(idx_a * 2 + 1, 4, al.crop((16, 16, 32, 32)))

# 4 Legendary Statues (1x2 each at rows 5..6, cols 0..3)
for idx_s, (c_main, c_hi) in enumerate(altar_colors):
    st = Image.new("RGBA", (16, 32), (0,0,0,0))
    sd = ImageDraw.Draw(st)
    # Stone pedestal
    sd.rectangle([2, 20, 13, 30], fill=(80, 88, 104, 255))
    sd.rectangle([3, 21, 12, 29], fill=(184, 192, 204, 255))
    sd.rectangle([4, 23, 11, 27], fill=c_main)
    # Statue crest
    sd.polygon([(8, 4), (13, 18), (3, 18)], fill=(72, 80, 96, 255))
    sd.polygon([(8, 6), (11, 17), (5, 17)], fill=c_hi)
    put_ex(idx_s, 5, st.crop((0, 0, 16, 16)))
    put_ex(idx_s, 6, st.crop((0, 16, 16, 32)))

ex.save(os.path.join(OUT_DIR, "poke_extras.png"))
print("Saved public/assets/frlg/poke_extras.png")

# ==============================================================================
# 3. BUILD public/assets/frlg/hideout_buildings.png (10 frames x 64x64 = 640x64)
#    100% AUTHENTIC GBA FireRed/LeafGreen Buildings from pret/pokefirered!
# ==============================================================================
bld_sheet = Image.new("RGBA", (10 * 64, 64), (0, 0, 0, 0))

def stitch_grid(getter, rows, cols):
    im = Image.new("RGBA", (len(cols) * 16, len(rows) * 16), GRASS_BG)
    for ri, r in enumerate(rows):
        for ci, c in enumerate(cols):
            im.paste(getter(r, c), (ci * 16, ri * 16))
    return strip_grass_bg(im, grass_colors)

def place_building(frame_idx, img):
    """Place building bottom-centered in 64x64 frame with zero non-integer scaling."""
    w, h = img.size
    # If wider than 64 (e.g. 80px), crop symmetrically to 64px or center-fit cleanly
    if w > 64:
        # Keep door/center intact
        left = (w - 64) // 2
        img = img.crop((left, max(0, h - 64), left + 64, h))
        w, h = img.size
    if h > 64:
        img = img.crop((0, h - 64, w, h))
        w, h = img.size
    ox = (64 - w) // 2
    oy = 64 - h
    bld_sheet.alpha_composite(img, (frame_idx * 64 + ox, oy))

# Frame 0: pokemon_center -> Authentic FRLG Red-Roofed P.C (prim_0 rows 09..12 cols 0..3, 64x64 exact!)
pc_img = stitch_grid(lambda r, c: pm(r, c, GRASS_BG), [9, 10, 11, 12], [0, 1, 2, 3])
place_building(0, pc_img)

# Frame 1: ranch_pc -> Authentic FRLG Oak's Lab Research Building (pallet_town gray roof + yellow brick porthole wall!)
# Build clean 4x4 (64x64) from pallet_town: roof cols [0,1,4,5] rows [5,6,7], wall cols [0,1,4,5] rows [8,9]
# Even cleaner: row 6-7 roof + row 8-9 wall (cols 0, 1, 4, 5)
lab_im = Image.new("RGBA", (64, 64), GRASS_BG)
lab_tiles = [
    [(6,0), (6,1), (6,3), (6,4)],
    [(7,0), (7,1), (7,3), (7,4)],
    [(8,0), (8,3), (8,4), (8,5)],
    [(9,0), (9,3), (9,4), (9,5)],
]
for ri in range(4):
    for ci in range(4):
        rr, cc = lab_tiles[ri][ci]
        lab_im.paste(sm(sec_pallet, rr, cc, GRASS_BG), (ci * 16, ri * 16))
place_building(1, strip_grass_bg(lab_im, grass_colors))

# Frame 2: workshop -> Authentic FRLG Cerulean Green-Roofed Workshop (clean roof with cliff pixels stripped)
ws_im = stitch_grid(lambda r, c: sm(sec_cerulean, r, c, GRASS_BG), [9, 10, 11, 12], [0, 1, 3, 4])
# Clean top-left and top-right cliff background pixels above the sloped green roof
ws_px = ws_im.load()
for y in range(14):
    for x in range(64):
        r, g, b, a = ws_px[x, y]
        if a > 0 and r > g and r > b and (x < 16 or x > 50):
            ws_px[x, y] = (0, 0, 0, 0)
place_building(2, ws_im)

# Frame 3: training_ground -> Authentic FRLG Pokémon Gym (clean symmetrical gray roof + GYM entrance)
gym_im = Image.new("RGBA", (64, 64), GRASS_BG)
gym_rows = [
    [(8,4), (8,5), (8,5), (8,6)],     # gray flat roof top
    [(9,4), (9,5), (9,5), (9,6)],     # gray flat roof bottom
    [(42,1), (42,3), (42,4), (42,5)], # GYM upper facade + Pokeball emblem
    [(43,1), (43,3), (43,4), (43,5)], # GYM lower facade + double doors
]
for ri in range(4):
    for ci in range(4):
        rr, cc = gym_rows[ri][ci]
        gym_im.paste(pm(rr, cc, GRASS_BG), (ci * 16, ri * 16))
place_building(3, strip_grass_bg(gym_im, grass_colors))

# Frame 4: locker (仓库) -> Authentic FRLG Red-Roofed Pallet House (clean symmetrical red roof!)
house_red = Image.new("RGBA", (64, 64), GRASS_BG)
hr_rows = [
    [(1,1), (1,2), (1,2), (1,3)],
    [(2,1), (2,2), (2,2), (2,4)],
    [(3,1), (3,2), (3,3), (3,4)],
    [(4,1), (4,2), (4,3), (4,4)],
]
for ri in range(4):
    for ci in range(4):
        rr, cc = hr_rows[ri][ci]
        house_red.paste(sm(sec_pallet, rr, cc, GRASS_BG), (ci * 16, ri * 16))
place_building(4, strip_grass_bg(house_red, grass_colors))

# Frame 5: intel_desk (情报台) -> Authentic FRLG Celadon Research Tower (symmetrical purple/gold tower!)
tower_im = Image.new("RGBA", (64, 64), GRASS_BG)
tw_rows = [
    [(1,1), (1,2), (1,3), (1,3)],
    [(3,1), (3,2), (3,3), (3,4)],
    [(4,1), (4,2), (4,3), (4,4)],
    [(5,1), (5,2), (5,3), (5,4)],
]
for ri in range(4):
    for ci in range(4):
        rr, cc = tw_rows[ri][ci]
        t = sm(sec_celadon, rr, cc, GRASS_BG)
        if ri == 0 and ci == 3:
            t = sm(sec_celadon, 1, 1, GRASS_BG).transpose(Image.FLIP_LEFT_RIGHT)
        tower_im.paste(t, (ci * 16, ri * 16))
place_building(5, strip_grass_bg(tower_im, grass_colors))

# Frame 6: merchant_akai (市场) -> Authentic FRLG Blue-Roofed MART Shop (prim_0 rows 05..08 cols 0..3, 64x64 exact!)
mart_img = stitch_grid(lambda r, c: pm(r, c, GRASS_BG), [5, 6, 7, 8], [0, 1, 2, 3])
place_building(6, mart_img)

# Frame 7: merchant_mei (树果药剂摊) -> Authentic FRLG Green-Roofed Viridian Flowerbox House (viridian_city rows 00..03 cols 0,1,3,4)
house_green = stitch_grid(lambda r, c: sm(sec_viridian, r, c, GRASS_BG), [0, 1, 2, 3], [0, 1, 3, 4])
place_building(7, house_green)

# Frame 8: merchant_tieshan (建材工匠摊) -> Authentic FRLG Blue-Roofed Cottage (solid blue roof, no cutout!)
cottage_blue = Image.new("RGBA", (64, 48), GRASS_BG)
cb_rows = [
    [(5,4), (5,5), (5,5), (5,7)],
    [(6,4), (6,5), (6,6), (6,7)],
    [(7,4), (7,5), (7,6), (7,7)],
]
for ri in range(3):
    for ci in range(4):
        rr, cc = cb_rows[ri][ci]
        cottage_blue.paste(pm(rr, cc, GRASS_BG), (ci * 16, ri * 16))
place_building(8, strip_grass_bg(cottage_blue, grass_colors))

# Frame 9: merchant_lin (黑市) -> Authentic FRLG Slate-Roofed Cerulean House (cerulean_city rows 05..08 cols 0,1,2,2 -> 3-wide 48x64!)
house_slate = stitch_grid(lambda r, c: sm(sec_cerulean, r, c, GRASS_BG), [5, 6, 7, 8], [0, 1, 2])
place_building(9, house_slate)

bld_sheet.save(os.path.join(OUT_DIR, "hideout_buildings.png"))
print("Saved public/assets/frlg/hideout_buildings.png")

# Save 2x preview of buildings & poke_extras on FRLG grass background for immediate visual QA!
prev_b = Image.new("RGBA", (640, 80), GRASS_BG)
prev_b.alpha_composite(bld_sheet, (0, 8))
prev_b.resize((1280, 160), Image.NEAREST).save("/tmp/qa_frlg_buildings.png")

prev_e = Image.new("RGBA", (256, 112), GRASS_BG)
prev_e.alpha_composite(ex, (0, 0))
prev_e.resize((512, 224), Image.NEAREST).save("/tmp/qa_frlg_extras.png")
