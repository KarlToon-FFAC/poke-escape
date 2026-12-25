from PIL import Image, ImageEnhance
import colorsys
import os

ROOT = "/workspace/poke-escape-wt-visual-polish"
NINJA = os.path.join(ROOT, "public/assets/tilesets/ninja")
OUT = os.path.join(ROOT, "public/assets/tilesets")

t_house = Image.open(os.path.join(NINJA, "TilesetHouse.png")).convert("RGBA")
t_int = Image.open(os.path.join(NINJA, "TilesetInterior.png")).convert("RGBA")
t_ifloor = Image.open(os.path.join(NINJA, "TilesetInteriorFloor.png")).convert("RGBA")
t_elem = Image.open(os.path.join(NINJA, "TilesetElement.png")).convert("RGBA")
t_nat = Image.open(os.path.join(NINJA, "TilesetNature.png")).convert("RGBA")
t_floor = Image.open(os.path.join(NINJA, "TilesetFloor.png")).convert("RGBA")
t_fdet = Image.open(os.path.join(NINJA, "TilesetFloorDetail.png")).convert("RGBA")
t_water = Image.open(os.path.join(NINJA, "TilesetWater.png")).convert("RGBA")

def crop_tile(sheet, col, row, w=1, h=1):
    return sheet.crop((col * 16, row * 16, (col + w) * 16, (row + h) * 16))

def calibrate_forest_green(im, sat=0.72, val=0.68, hue_shift=0.045):
    """Calibrate bright lime grass into serene pokecamps.com deep moss/pine forest green."""
    out = im.copy()
    px = out.load()
    w, h = out.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            hh, ss, vv = colorsys.rgb_to_hsv(r / 255.0, g / 255.0, b / 255.0)
            # Only shift greenish hues (0.14..0.46)
            if 0.14 <= hh <= 0.46:
                hh = min(0.44, hh + hue_shift)
                ss = ss * sat
                vv = vv * val
            else:
                vv = vv * 0.90
            nr, ng, nb = colorsys.hsv_to_rgb(hh, ss, vv)
            px[x, y] = (int(nr * 255), int(ng * 255), int(nb * 255), a)
    return out

def calibrate_deep_water(im, val=0.72, sat=0.88, hue_shift=0.04):
    """Shift bright cyan water into rich deep forest lake blue."""
    out = im.copy()
    px = out.load()
    w, h = out.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            hh, ss, vv = colorsys.rgb_to_hsv(r / 255.0, g / 255.0, b / 255.0)
            if 0.45 <= hh <= 0.65:
                hh = min(0.62, hh + hue_shift)
                ss = min(1.0, ss * sat)
                vv = vv * val
            elif 0.14 <= hh <= 0.45:
                hh = min(0.44, hh + 0.045)
                ss = ss * 0.72
                vv = vv * 0.68
            nr, ng, nb = colorsys.hsv_to_rgb(hh, ss, vv)
            px[x, y] = (int(nr * 255), int(ng * 255), int(nb * 255), a)
    return out

def paste_alpha(dst, src, xy):
    dst.alpha_composite(src, xy)

# =========================================================================
# 1. Compose hideout_buildings.png (240x96 = 5x2 frames of 48x48)
#    100% Pixel-boy Ninja Adventure open-cutaway rooms & wooden stalls
# =========================================================================
hb = Image.new("RGBA", (240, 96), (0, 0, 0, 0))

def build_cutaway_room(wall_style="wood", floor_tile=None):
    """Build a 48x48 (3x3 tiles) open-cutaway room with visible floor & top/side walls + open south doorway."""
    cell = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
    # Fill 3x3 interior floor (leave 2px margin for soft outer silhouette)
    for gy in range(3):
        for gx in range(3):
            paste_alpha(cell, floor_tile, (gx * 16, gy * 16))
    # Wall autotile frame from TilesetInterior.png:
    # wood_warm: origin (8, 0), wood_cream: (0, 0), stone_brown: (0, 10), stone_moss: (8, 10)
    ox, oy = {
        "wood": (8, 0),
        "cream": (0, 0),
        "stone": (0, 10),
        "moss": (8, 10),
    }[wall_style]
    # Top wall (3 tiles across)
    paste_alpha(cell, crop_tile(t_int, ox + 1, oy + 0), (0, 0))
    paste_alpha(cell, crop_tile(t_int, ox + 4, oy + 0), (16, 0))
    paste_alpha(cell, crop_tile(t_int, ox + 6, oy + 0), (32, 0))
    # Left & Right side walls (row 1 & row 2)
    paste_alpha(cell, crop_tile(t_int, ox + 1, oy + 3), (0, 16))
    paste_alpha(cell, crop_tile(t_int, ox + 6, oy + 3), (32, 16))
    paste_alpha(cell, crop_tile(t_int, ox + 1, oy + 6), (0, 32))
    paste_alpha(cell, crop_tile(t_int, ox + 6, oy + 6), (32, 32))
    return cell

wood_plank = crop_tile(t_ifloor, 5, 7)
cream_plank = crop_tile(t_ifloor, 5, 1)
dark_cobble = crop_tile(t_ifloor, 12, 13)
moss_stone = crop_tile(t_ifloor, 16, 7)
warm_stone = crop_tile(t_ifloor, 12, 1)
sand_cobble = crop_tile(t_ifloor, 5, 13)

# Frame 0: Pokemon Center (warm open-cutaway lodge with healing bed, counter, plant & red banner)
f0 = build_cutaway_room("cream", cream_plank)
paste_alpha(f0, crop_tile(t_elem, 1, 5, 1, 2), (6, 10))    # Cozy recovery bed
paste_alpha(f0, crop_tile(t_elem, 6, 7, 1, 1), (26, 12))   # Healing monitor/drawer
paste_alpha(f0, crop_tile(t_elem, 0, 7, 1, 2), (30, 18))   # Potted plant
paste_alpha(f0, crop_tile(t_elem, 9, 9, 2, 1), (12, 2))    # Red healing valance
paste_alpha(f0, crop_tile(t_elem, 1, 0, 1, 1), (6, 32))    # Supply pot
hb.alpha_composite(f0, (0, 0))

# Frame 1: Ranch PC (warm timber cutaway barn with terminal, hay bales, potted sprout & crates)
f1 = build_cutaway_room("wood", wood_plank)
paste_alpha(f1, crop_tile(t_elem, 12, 4, 1, 2), (5, 12))   # Hay bale
paste_alpha(f1, crop_tile(t_elem, 4, 7, 1, 2), (24, 8))    # PC/record shelf
paste_alpha(f1, crop_tile(t_elem, 2, 6, 1, 1), (26, 26))   # Terminal crate
paste_alpha(f1, crop_tile(t_elem, 0, 0, 1, 1), (7, 30))    # Wood box
hb.alpha_composite(f1, (48, 0))

# Frame 2: Workshop (stone-brick cutaway smithy with glowing furnace, anvil workbench & crates)
f2 = build_cutaway_room("stone", dark_cobble)
paste_alpha(f2, crop_tile(t_house, 31, 12, 2, 2).resize((24, 24), Image.NEAREST), (4, 6))   # Stone furnace/kiln
paste_alpha(f2, crop_tile(t_house, 29, 8, 2, 2).resize((22, 22), Image.NEAREST), (23, 18))  # Anvil & tool workbench
paste_alpha(f2, crop_tile(t_elem, 6, 0, 1, 1), (6, 30))    # Material chest
hb.alpha_composite(f2, (96, 0))

# Frame 3: Training Ground (sandstone dojo courtyard with DOJO sign, 2 training dummies & weapon rack)
f3 = build_cutaway_room("wood", sand_cobble)
paste_alpha(f3, crop_tile(t_house, 4, 4, 2, 1), (8, 1))    # DOJO sign
paste_alpha(f3, crop_tile(t_house, 14, 14, 1, 2).resize((14, 24), Image.NEAREST), (8, 16))  # Training dummy 1
paste_alpha(f3, crop_tile(t_house, 15, 14, 1, 2).resize((14, 24), Image.NEAREST), (27, 16)) # Training dummy 2
hb.alpha_composite(f3, (144, 0))

# Frame 4: Tactical Locker (timber & iron warehouse with chests, storage shelves & supply crates)
f4 = build_cutaway_room("stone", warm_stone)
paste_alpha(f4, crop_tile(t_elem, 8, 7, 2, 2).resize((26, 24), Image.NEAREST), (11, 6))     # Storage rack
paste_alpha(f4, crop_tile(t_elem, 6, 0, 1, 1), (6, 28))    # Tactical chest 1
paste_alpha(f4, crop_tile(t_elem, 7, 0, 1, 1), (26, 28))   # Tactical chest 2
hb.alpha_composite(f4, (192, 0))

# Frame 5: Intel Desk (moss-stone expedition pavilion with map counter & bookshelves)
f5 = build_cutaway_room("moss", moss_stone)
paste_alpha(f5, crop_tile(t_elem, 8, 7, 2, 2).resize((26, 24), Image.NEAREST), (11, 4))     # Archive bookshelf
paste_alpha(f5, crop_tile(t_elem, 2, 10, 3, 1).resize((34, 12), Image.NEAREST), (7, 27))    # Map counter
hb.alpha_composite(f5, (0, 48))

# Frames 6-9: 4 Wooden Market Stalls (100% Ninja Adventure awnings, counters, baskets & banners)
def build_market_stall(banner_col, goods_tiles):
    cell = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
    # Cobblestone market floor underneath
    for gy in range(1, 3):
        for gx in range(3):
            paste_alpha(cell, sand_cobble, (gx * 16, gy * 16))
    # Wooden awning roof from TilesetHouse (col 16..18, row 16..17)
    paste_alpha(cell, crop_tile(t_house, 16, 16, 3, 2), (0, 0))
    # Wooden shop counter (TilesetElement col 2..4, row 10)
    paste_alpha(cell, crop_tile(t_elem, 2, 10, 3, 1), (0, 26))
    # Distinct colored merchant banner on left pillar
    paste_alpha(cell, crop_tile(t_house, banner_col, 20, 1, 2).resize((12, 22), Image.NEAREST), (2, 22))
    # Goods displayed beside/behind counter
    for (tile_img, pos) in goods_tiles:
        paste_alpha(cell, tile_img, pos)
    return cell

# Frame 6: Akai (Ball & Gear Stall - red banner, crates & orb barrels)
f6 = build_market_stall(24, [
    (crop_tile(t_house, 18, 11, 1, 1), (16, 16)),
    (crop_tile(t_house, 18, 13, 1, 1), (31, 16)),
    (crop_tile(t_elem, 0, 0, 1, 1), (30, 32)),
])
hb.alpha_composite(f6, (48, 48))

# Frame 7: Mei (Berry & Medicine Stall - green banner, berry/herb baskets)
f7 = build_market_stall(26, [
    (crop_tile(t_house, 17, 13, 1, 1), (16, 16)),
    (crop_tile(t_house, 19, 14, 1, 1), (31, 16)),
    (crop_tile(t_house, 21, 12, 1, 1), (30, 32)),
])
hb.alpha_composite(f7, (96, 48))

# Frame 8: Tieshan (Craft & Material Stall - gold banner, wood/ore barrels & workbench)
f8 = build_market_stall(28, [
    (crop_tile(t_house, 16, 15, 1, 1), (16, 16)),
    (crop_tile(t_house, 17, 15, 1, 1), (31, 16)),
    (crop_tile(t_elem, 4, 4, 2, 1).resize((20, 12), Image.NEAREST), (26, 34)),
])
hb.alpha_composite(f8, (144, 48))

# Frame 9: Lin (Black Market Intel Stall - purple banner, rare potions & chests)
f9 = build_market_stall(27, [
    (crop_tile(t_house, 21, 13, 1, 1), (16, 16)),
    (crop_tile(t_elem, 6, 0, 1, 1), (31, 16)),
    (crop_tile(t_elem, 3, 0, 1, 1), (30, 32)),
])
hb.alpha_composite(f9, (192, 48))

hb.save(os.path.join(OUT, "hideout_buildings.png"))

# =========================================================================
# 2. Rebuild overworld.png used tiles from 100% Ninja Adventure (CC0)
#    with pokecamps.com deep natural forest palette calibration!
# =========================================================================
ow = Image.open(os.path.join(OUT, "overworld.png")).convert("RGBA")

def set_ow(col, row, tile16):
    ow.paste(tile16, (col * 16, row * 16))

base_grass = calibrate_forest_green(crop_tile(t_floor, 11, 12))
grass_1 = base_grass.copy()
paste_alpha(grass_1, calibrate_forest_green(crop_tile(t_fdet, 3, 2)), (0, 0))
grass_2 = base_grass.copy()
paste_alpha(grass_2, calibrate_forest_green(crop_tile(t_fdet, 1, 2)), (0, 0))
grass_3 = base_grass.copy()
paste_alpha(grass_3, calibrate_forest_green(crop_tile(t_fdet, 0, 2)), (0, 0))
grass_4 = base_grass.copy()
paste_alpha(grass_4, calibrate_forest_green(crop_tile(t_fdet, 0, 1)), (0, 0))  # tiny pebbles

# Flowers on deep forest grass
fl0 = base_grass.copy()
paste_alpha(fl0, crop_tile(t_nat, 2, 11), (0, 0))
fl1 = base_grass.copy()
paste_alpha(fl1, crop_tile(t_nat, 5, 11), (0, 0))
fl2 = base_grass.copy()
paste_alpha(fl2, crop_tile(t_fdet, 5, 2), (0, 0))
fl3 = base_grass.copy()
paste_alpha(fl3, crop_tile(t_nat, 0, 11), (0, 0))

set_ow(0, 0, base_grass)
set_ow(0, 9, grass_1)
set_ow(1, 9, grass_2)
set_ow(0, 10, grass_3)
set_ow(1, 10, grass_4)
set_ow(0, 8, fl0)
set_ow(1, 8, fl1)
set_ow(2, 11, fl2)
set_ow(3, 11, fl3)

# Shimmering deep-blue water (4 subtle animated frames)
w0 = calibrate_deep_water(crop_tile(t_water, 11, 0))
w1 = calibrate_deep_water(crop_tile(t_water, 11, 1))
w2 = calibrate_deep_water(crop_tile(t_water, 11, 2))
w3 = calibrate_deep_water(crop_tile(t_water, 11, 4))
dw0 = ImageEnhance.Brightness(w0).enhance(0.75)
dw1 = ImageEnhance.Brightness(w1).enhance(0.75)
dw2 = ImageEnhance.Brightness(w2).enhance(0.75)
dw3 = ImageEnhance.Brightness(w3).enhance(0.75)
for i, wt in enumerate([w0, w1, w2, w3]):
    set_ow(i, 1, wt)
for i, wt in enumerate([dw0, dw1, dw2, dw3]):
    set_ow(i, 2, wt)

# Shore 3x3 autotile (from TilesetWater grass-water pond col 0..2, row 6..8)
for dy in range(3):
    for dx in range(3):
        set_ow(2 + dx, 6 + dy, calibrate_deep_water(crop_tile(t_water, dx, 6 + dy)))

# Dirt / gravel / cobblestone / sand / stone paths
dirt0 = ImageEnhance.Brightness(crop_tile(t_floor, 12, 8)).enhance(0.88)
dirt1 = ImageEnhance.Brightness(crop_tile(t_floor, 13, 8)).enhance(0.88)
dirt2 = ImageEnhance.Brightness(crop_tile(t_floor, 12, 9)).enhance(0.88)
dirt3 = ImageEnhance.Brightness(crop_tile(t_floor, 13, 9)).enhance(0.88)
set_ow(14, 15, dirt0)
set_ow(15, 15, dirt1)
set_ow(14, 16, dirt2)
set_ow(15, 16, dirt3)

sand0 = ImageEnhance.Brightness(crop_tile(t_floor, 1, 1)).enhance(0.88)
sand1 = ImageEnhance.Brightness(crop_tile(t_floor, 2, 1)).enhance(0.88)
set_ow(12, 17, sand0)
set_ow(15, 17, sand1)

# Cobblestone / stepping stone path (pokecamps.com signature!)
cobble_a = ImageEnhance.Brightness(crop_tile(t_ifloor, 12, 13)).enhance(0.95)
cobble_b = ImageEnhance.Brightness(crop_tile(t_ifloor, 16, 7)).enhance(0.90)
ruin_fl = ImageEnhance.Brightness(crop_tile(t_ifloor, 16, 13)).enhance(0.85)
set_ow(14, 12, cobble_a)
set_ow(16, 12, cobble_b)
set_ow(23, 1, ruin_fl)

# Wooden bridges (from TilesetWater col 1..3, row 12..15)
br_v = crop_tile(t_water, 1, 13)
br_h = crop_tile(t_water, 4, 13)
br_h_b = crop_tile(t_water, 4, 14)
for (c, r) in [(6,6),(7,6),(6,7),(7,7)]:
    set_ow(c, r, br_v)
for (c, r) in [(8,6),(9,6),(10,6)]:
    set_ow(c, r, br_h)
for (c, r) in [(8,7),(9,7),(10,7)]:
    set_ow(c, r, br_h_b)

# Props from Ninja Adventure (Fence, Signpost, Bench, Crate, Barrel, Stump, Bush)
set_ow(2, 17, crop_tile(t_elem, 11, 2))
set_ow(3, 17, crop_tile(t_elem, 12, 2))
set_ow(4, 17, crop_tile(t_elem, 13, 2))
set_ow(2, 18, crop_tile(t_elem, 11, 2))
set_ow(34, 2, crop_tile(t_elem, 0, 2))
set_ow(28, 4, crop_tile(t_elem, 2, 10))
set_ow(29, 4, crop_tile(t_elem, 3, 10))
set_ow(3, 29, crop_tile(t_house, 25, 20))
set_ow(3, 30, crop_tile(t_house, 25, 21))
set_ow(30, 0, crop_tile(t_elem, 0, 0))
set_ow(33, 0, crop_tile(t_elem, 1, 0))
set_ow(31, 4, crop_tile(t_nat, 0, 8))
set_ow(0, 6, calibrate_forest_green(crop_tile(t_nat, 0, 10)))

ow.save(os.path.join(OUT, "overworld.png"))

# =========================================================================
# 3. Upgrade poke_extras.png trees, tall grass, paving, lamp, flowerbed, campfire
#    from 100% Ninja Adventure (CC0)
# =========================================================================
ex = Image.open(os.path.join(OUT, "poke_extras.png")).convert("RGBA")

def set_ex(col, row, tile16):
    ex.paste(tile16, (col * 16, row * 16))

# Deep Forest Pine Tree (2x2 from TilesetNature col 2..3, row 0..1)
pine = calibrate_forest_green(crop_tile(t_nat, 2, 0, 2, 2), sat=0.82, val=0.78, hue_shift=0.03)
set_ex(0, 1, pine.crop((0, 0, 16, 16)))
set_ex(1, 1, pine.crop((16, 0, 32, 16)))
set_ex(0, 2, pine.crop((0, 16, 16, 32)))
set_ex(1, 2, pine.crop((16, 16, 32, 32)))

# Deciduous / Berry Tree (2x2 from TilesetNature col 0..1, row 0..1)
decid = calibrate_forest_green(crop_tile(t_nat, 0, 0, 2, 2), sat=0.85, val=0.82, hue_shift=0.02)
set_ex(2, 1, decid.crop((0, 0, 16, 16)))
set_ex(3, 1, decid.crop((16, 0, 32, 16)))
set_ex(2, 2, decid.crop((0, 16, 16, 32)))
set_ex(3, 2, decid.crop((16, 16, 32, 32)))

# Tall grass (2 sway frames from Ninja Adventure TilesetNature col 4..5, row 10)
tg0 = calibrate_forest_green(crop_tile(t_nat, 4, 10), sat=0.90, val=0.85, hue_shift=0.03)
tg1 = calibrate_forest_green(crop_tile(t_nat, 5, 10), sat=0.90, val=0.85, hue_shift=0.03)
tg_fg0 = calibrate_forest_green(crop_tile(t_nat, 7, 10), sat=0.92, val=0.82, hue_shift=0.03)
tg_fg1 = calibrate_forest_green(crop_tile(t_nat, 8, 10), sat=0.92, val=0.82, hue_shift=0.03)
set_ex(0, 0, tg0)
set_ex(1, 0, tg1)
set_ex(2, 0, tg_fg0)
set_ex(3, 0, tg_fg1)

# Paving stone & wood, lantern, flowerbed, campfire
set_ex(11, 0, cobble_a)
set_ex(12, 0, wood_plank)
set_ex(13, 0, crop_tile(t_elem, 6, 3, 1, 2).resize((16, 16), Image.NEAREST))  # Camp lantern post
set_ex(14, 0, crop_tile(t_nat, 5, 11))                                       # Flowerbed
set_ex(15, 0, crop_tile(t_elem, 12, 0))                                      # Campfire hearth

# Calibrate ledge tiles (cols 4..6, row 0) to match deep forest grass
for lc in (4, 5, 6):
    set_ex(lc, 0, calibrate_forest_green(ex.crop((lc * 16, 0, (lc + 1) * 16, 16))))

ex.save(os.path.join(OUT, "poke_extras.png"))

# Also save enlarged visual previews to /tmp to inspect
hb.resize((480, 192), Image.NEAREST).save("/tmp/ninja_grid/new_buildings.png")
ex.resize((512, 224), Image.NEAREST).save("/tmp/ninja_grid/new_poke_extras.png")
print("COMPOSED ALL NINJA ADVENTURE TILESETS!")
