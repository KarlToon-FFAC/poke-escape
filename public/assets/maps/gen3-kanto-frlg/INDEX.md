# GBA《火红/叶绿》(FRLG) 全量本地 PNG 资产库目录清单

本目录由 `scripts/export_frlg_library.py` 从开源反编译仓库 [pret/pokefirered](https://github.com/pret/pokefirered) 确定性导出，全部使用 GBA 官方原生调色板与 4bpp 瓦片规则拼合，透明通道规范、开箱即用，供后续扩建关都地图、城镇、建筑、室内与 NPC 直接取用。

## 总览统计

- **`tilesets/`**：64 张（761.2 KB）— 涵盖全部 `primary`（`general`、`building`）与全部有效 `secondary` 关都城镇/野外/洞窟/室内/七岛瓦片集
- **`buildings/`**：22 张（33.1 KB）— 关都标志性独立建筑透明切图与室外道具合集
- **`trainers/`**：33 张（68.7 KB）— 主角赤红/碧蓝及 30+ 常用关都 NPC 完整四向精灵图（严格按 `object_event_graphics_info.h` 官方调色板着色）
- **PNG 资产总计**：**119 个 PNG 文件**，总磁盘占用 **862.9 KB (0.84 MB)**

## 1. 瓦片集图集 `tilesets/`（64 张）

| 文件路径 | 像素尺寸 | 体积 | `pokefirered` 来源 | 说明与用途 |
|---|---:|---:|---|---|
| `tilesets/primary_general.png` | 256×640 | 50.3 KB | `data/tilesets/primary/general/` | 主瓦片集（general，640 个 16×16 metatile，16 列排布） |
| `tilesets/primary_building.png` | 256×624 | 27.2 KB | `data/tilesets/primary/building/` | 主瓦片集（building，640 个 16×16 metatile，16 列排布） |
| `tilesets/secondary_berry_forest.png` | 256×48 | 5.5 KB | `data/tilesets/secondary/berry_forest/` | 次要瓦片集（配对 primary/general，41 个有效 16×16 metatile） |
| `tilesets/secondary_bike_shop.png` | 256×48 | 3.8 KB | `data/tilesets/secondary/bike_shop/` | 次要瓦片集（配对 primary/building，41 个有效 16×16 metatile） |
| `tilesets/secondary_burgled_house.png` | 256×64 | 4.7 KB | `data/tilesets/secondary/burgled_house/` | 次要瓦片集（配对 primary/building，47 个有效 16×16 metatile） |
| `tilesets/secondary_cable_club.png` | 256×256 | 13.1 KB | `data/tilesets/secondary/cable_club/` | 次要瓦片集（配对 primary/building，253 个有效 16×16 metatile） |
| `tilesets/secondary_cave.png` | 256×176 | 19.3 KB | `data/tilesets/secondary/cave/` | 次要瓦片集（配对 primary/general，160 个有效 16×16 metatile） |
| `tilesets/secondary_celadon_city.png` | 256×240 | 14.8 KB | `data/tilesets/secondary/celadon_city/` | 次要瓦片集（配对 primary/general，235 个有效 16×16 metatile） |
| `tilesets/secondary_celadon_gym.png` | 256×64 | 5.0 KB | `data/tilesets/secondary/celadon_gym/` | 次要瓦片集（配对 primary/building，60 个有效 16×16 metatile） |
| `tilesets/secondary_cerulean_cave.png` | 256×144 | 15.0 KB | `data/tilesets/secondary/cerulean_cave/` | 次要瓦片集（配对 primary/general，132 个有效 16×16 metatile） |
| `tilesets/secondary_cerulean_city.png` | 256×144 | 8.9 KB | `data/tilesets/secondary/cerulean_city/` | 次要瓦片集（配对 primary/general，130 个有效 16×16 metatile） |
| `tilesets/secondary_cerulean_gym.png` | 256×96 | 3.4 KB | `data/tilesets/secondary/cerulean_gym/` | 次要瓦片集（配对 primary/building，80 个有效 16×16 metatile） |
| `tilesets/secondary_cinnabar_gym.png` | 256×96 | 5.6 KB | `data/tilesets/secondary/cinnabar_gym/` | 次要瓦片集（配对 primary/building，90 个有效 16×16 metatile） |
| `tilesets/secondary_cinnabar_island.png` | 256×64 | 4.5 KB | `data/tilesets/secondary/cinnabar_island/` | 次要瓦片集（配对 primary/general，64 个有效 16×16 metatile） |
| `tilesets/secondary_condominiums.png` | 256×224 | 11.3 KB | `data/tilesets/secondary/condominiums/` | 次要瓦片集（配对 primary/building，210 个有效 16×16 metatile） |
| `tilesets/secondary_department_store.png` | 256×256 | 13.7 KB | `data/tilesets/secondary/department_store/` | 次要瓦片集（配对 primary/building，240 个有效 16×16 metatile） |
| `tilesets/secondary_digletts_cave.png` | 256×160 | 18.6 KB | `data/tilesets/secondary/digletts_cave/` | 次要瓦片集（配对 primary/general，156 个有效 16×16 metatile） |
| `tilesets/secondary_fan_club_daycare.png` | 256×176 | 9.4 KB | `data/tilesets/secondary/fan_club_daycare/` | 次要瓦片集（配对 primary/building，166 个有效 16×16 metatile） |
| `tilesets/secondary_fuchsia_city.png` | 256×192 | 14.7 KB | `data/tilesets/secondary/fuchsia_city/` | 次要瓦片集（配对 primary/general，188 个有效 16×16 metatile） |
| `tilesets/secondary_fuchsia_gym.png` | 256×48 | 2.6 KB | `data/tilesets/secondary/fuchsia_gym/` | 次要瓦片集（配对 primary/building，31 个有效 16×16 metatile） |
| `tilesets/secondary_game_corner.png` | 256×160 | 11.3 KB | `data/tilesets/secondary/game_corner/` | 次要瓦片集（配对 primary/building，151 个有效 16×16 metatile） |
| `tilesets/secondary_generic_building_1.png` | 256×32 | 2.1 KB | `data/tilesets/secondary/generic_building_1/` | 次要瓦片集（配对 primary/building，22 个有效 16×16 metatile） |
| `tilesets/secondary_generic_building_2.png` | 256×192 | 9.4 KB | `data/tilesets/secondary/generic_building_2/` | 次要瓦片集（配对 primary/building，183 个有效 16×16 metatile） |
| `tilesets/secondary_hall_of_fame.png` | 256×128 | 5.6 KB | `data/tilesets/secondary/hall_of_fame/` | 次要瓦片集（配对 primary/building，113 个有效 16×16 metatile） |
| `tilesets/secondary_hoenn_building.png` | 256×512 | 41.4 KB | `data/tilesets/secondary/hoenn_building/` | 次要瓦片集（配对 primary/building，505 个有效 16×16 metatile） |
| `tilesets/secondary_indigo_plateau.png` | 256×176 | 13.1 KB | `data/tilesets/secondary/indigo_plateau/` | 次要瓦片集（配对 primary/general，175 个有效 16×16 metatile） |
| `tilesets/secondary_island_harbor.png` | 256×80 | 4.8 KB | `data/tilesets/secondary/island_harbor/` | 次要瓦片集（配对 primary/general，76 个有效 16×16 metatile） |
| `tilesets/secondary_lab.png` | 256×176 | 13.2 KB | `data/tilesets/secondary/lab/` | 次要瓦片集（配对 primary/building，172 个有效 16×16 metatile） |
| `tilesets/secondary_lavender_town.png` | 256×224 | 14.9 KB | `data/tilesets/secondary/lavender_town/` | 次要瓦片集（配对 primary/general，216 个有效 16×16 metatile） |
| `tilesets/secondary_mart.png` | 256×80 | 5.1 KB | `data/tilesets/secondary/mart/` | 次要瓦片集（配对 primary/building，66 个有效 16×16 metatile） |
| `tilesets/secondary_mt_ember.png` | 256×240 | 27.6 KB | `data/tilesets/secondary/mt_ember/` | 次要瓦片集（配对 primary/general，225 个有效 16×16 metatile） |
| `tilesets/secondary_museum.png` | 256×144 | 9.1 KB | `data/tilesets/secondary/museum/` | 次要瓦片集（配对 primary/building，130 个有效 16×16 metatile） |
| `tilesets/secondary_navel_rock.png` | 256×224 | 23.7 KB | `data/tilesets/secondary/navel_rock/` | 次要瓦片集（配对 primary/general，218 个有效 16×16 metatile） |
| `tilesets/secondary_pallet_town.png` | 256×96 | 6.2 KB | `data/tilesets/secondary/pallet_town/` | 次要瓦片集（配对 primary/general，82 个有效 16×16 metatile） |
| `tilesets/secondary_pewter_city.png` | 256×80 | 3.8 KB | `data/tilesets/secondary/pewter_city/` | 次要瓦片集（配对 primary/general，59 个有效 16×16 metatile） |
| `tilesets/secondary_pewter_gym.png` | 256×112 | 5.8 KB | `data/tilesets/secondary/pewter_gym/` | 次要瓦片集（配对 primary/building，94 个有效 16×16 metatile） |
| `tilesets/secondary_pokemon_center.png` | 256×256 | 18.1 KB | `data/tilesets/secondary/pokemon_center/` | 次要瓦片集（配对 primary/building，253 个有效 16×16 metatile） |
| `tilesets/secondary_pokemon_league.png` | 256×384 | 19.3 KB | `data/tilesets/secondary/pokemon_league/` | 次要瓦片集（配对 primary/building，332 个有效 16×16 metatile） |
| `tilesets/secondary_pokemon_mansion.png` | 256×272 | 16.6 KB | `data/tilesets/secondary/pokemon_mansion/` | 次要瓦片集（配对 primary/building，254 个有效 16×16 metatile） |
| `tilesets/secondary_pokemon_tower.png` | 256×112 | 7.6 KB | `data/tilesets/secondary/pokemon_tower/` | 次要瓦片集（配对 primary/building，100 个有效 16×16 metatile） |
| `tilesets/secondary_power_plant.png` | 256×160 | 7.0 KB | `data/tilesets/secondary/power_plant/` | 次要瓦片集（配对 primary/building，131 个有效 16×16 metatile） |
| `tilesets/secondary_restaurant_hotel.png` | 256×112 | 6.8 KB | `data/tilesets/secondary/restaurant_hotel/` | 次要瓦片集（配对 primary/building，97 个有效 16×16 metatile） |
| `tilesets/secondary_rock_tunnel.png` | 256×160 | 15.4 KB | `data/tilesets/secondary/rock_tunnel/` | 次要瓦片集（配对 primary/general，140 个有效 16×16 metatile） |
| `tilesets/secondary_safari_zone_building.png` | 256×128 | 7.7 KB | `data/tilesets/secondary/safari_zone_building/` | 次要瓦片集（配对 primary/building，126 个有效 16×16 metatile） |
| `tilesets/secondary_saffron_city.png` | 256×208 | 14.5 KB | `data/tilesets/secondary/saffron_city/` | 次要瓦片集（配对 primary/general，199 个有效 16×16 metatile） |
| `tilesets/secondary_saffron_gym.png` | 256×48 | 2.9 KB | `data/tilesets/secondary/saffron_gym/` | 次要瓦片集（配对 primary/building，43 个有效 16×16 metatile） |
| `tilesets/secondary_school.png` | 256×48 | 3.3 KB | `data/tilesets/secondary/school/` | 次要瓦片集（配对 primary/building，45 个有效 16×16 metatile） |
| `tilesets/secondary_sea_cottage.png` | 256×64 | 5.3 KB | `data/tilesets/secondary/sea_cottage/` | 次要瓦片集（配对 primary/building，57 个有效 16×16 metatile） |
| `tilesets/secondary_seafoam_islands.png` | 256×256 | 29.0 KB | `data/tilesets/secondary/seafoam_islands/` | 次要瓦片集（配对 primary/general，247 个有效 16×16 metatile） |
| `tilesets/secondary_sevii_islands_123.png` | 256×288 | 24.8 KB | `data/tilesets/secondary/sevii_islands_123/` | 次要瓦片集（配对 primary/general，284 个有效 16×16 metatile） |
| `tilesets/secondary_sevii_islands_45.png` | 256×160 | 11.6 KB | `data/tilesets/secondary/sevii_islands_45/` | 次要瓦片集（配对 primary/general，151 个有效 16×16 metatile） |
| `tilesets/secondary_sevii_islands_67.png` | 256×240 | 21.3 KB | `data/tilesets/secondary/sevii_islands_67/` | 次要瓦片集（配对 primary/general，238 个有效 16×16 metatile） |
| `tilesets/secondary_silph_co.png` | 256×384 | 21.2 KB | `data/tilesets/secondary/silph_co/ (tiles/palettes: condominiums)` | 次要瓦片集（配对 primary/building，377 个有效 16×16 metatile） |
| `tilesets/secondary_ss_anne.png` | 256×336 | 18.0 KB | `data/tilesets/secondary/ss_anne/` | 次要瓦片集（配对 primary/general，330 个有效 16×16 metatile） |
| `tilesets/secondary_tanoby_ruins.png` | 256×96 | 4.9 KB | `data/tilesets/secondary/tanoby_ruins/` | 次要瓦片集（配对 primary/building，93 个有效 16×16 metatile） |
| `tilesets/secondary_trainer_tower.png` | 256×288 | 13.4 KB | `data/tilesets/secondary/trainer_tower/` | 次要瓦片集（配对 primary/building，273 个有效 16×16 metatile） |
| `tilesets/secondary_underground_path.png` | 256×80 | 2.8 KB | `data/tilesets/secondary/underground_path/` | 次要瓦片集（配对 primary/building，70 个有效 16×16 metatile） |
| `tilesets/secondary_unused_gatehouse_1.png` | 256×128 | 3.0 KB | `data/tilesets/secondary/unused_gatehouse_1/` | 次要瓦片集（配对 primary/building，105 个有效 16×16 metatile） |
| `tilesets/secondary_unused_gatehouse_2.png` | 256×128 | 3.0 KB | `data/tilesets/secondary/unused_gatehouse_2/` | 次要瓦片集（配对 primary/building，105 个有效 16×16 metatile） |
| `tilesets/secondary_vermilion_city.png` | 256×176 | 13.8 KB | `data/tilesets/secondary/vermilion_city/` | 次要瓦片集（配对 primary/general，168 个有效 16×16 metatile） |
| `tilesets/secondary_vermilion_gym.png` | 256×80 | 4.6 KB | `data/tilesets/secondary/vermilion_gym/` | 次要瓦片集（配对 primary/building，74 个有效 16×16 metatile） |
| `tilesets/secondary_viridian_city.png` | 256×96 | 7.5 KB | `data/tilesets/secondary/viridian_city/` | 次要瓦片集（配对 primary/general，92 个有效 16×16 metatile） |
| `tilesets/secondary_viridian_forest.png` | 256×48 | 5.0 KB | `data/tilesets/secondary/viridian_forest/` | 次要瓦片集（配对 primary/general，39 个有效 16×16 metatile） |
| `tilesets/secondary_viridian_gym.png` | 256×96 | 3.8 KB | `data/tilesets/secondary/viridian_gym/` | 次要瓦片集（配对 primary/building，82 个有效 16×16 metatile） |

## 2. 关都标志性建筑与室外道具 `buildings/`（22 张）

| 文件路径 | 像素尺寸 | 体积 | `pokefirered` 来源 | 说明与用途 |
|---|---:|---:|---|---|
| `buildings/pokemon_center.png` | 80×80 | 1.7 KB | `data/layouts/ViridianCity/map.bin + secondary/viridian_city` | 红顶 P.C 宝可梦中心 |
| `buildings/poke_mart.png` | 64×64 | 1.5 KB | `data/layouts/ViridianCity/map.bin + secondary/viridian_city` | 蓝顶 MART 友好商店 |
| `buildings/pallet_house_red.png` | 80×80 | 910 B | `data/layouts/PalletTown/map.bin + secondary/pallet_town` | 真新镇红顶民居 |
| `buildings/oaks_lab.png` | 112×80 | 1.5 KB | `data/layouts/PalletTown/map.bin + secondary/pallet_town` | 真新镇大木研究所 |
| `buildings/viridian_house_green.png` | 80×64 | 943 B | `data/layouts/ViridianCity/map.bin + secondary/viridian_city` | 常磐市绿顶民居 |
| `buildings/viridian_house_garden.png` | 80×64 | 1.2 KB | `data/layouts/ViridianCity/map.bin + secondary/viridian_city` | 常磐市花坛绿顶民居 |
| `buildings/gym.png` | 96×80 | 1.7 KB | `data/layouts/ViridianCity/map.bin + secondary/viridian_city` | 关都标准道馆（金顶 GYM） |
| `buildings/cerulean_house_blue.png` | 112×64 | 1.2 KB | `data/layouts/CeruleanCity/map.bin + secondary/cerulean_city` | 华蓝市蓝顶民居 |
| `buildings/bike_shop.png` | 64×96 | 854 B | `data/layouts/CeruleanCity/map.bin + secondary/cerulean_city` | 华蓝市奇迹自行车店 |
| `buildings/lavender_house_purple.png` | 80×64 | 665 B | `data/layouts/LavenderTown/map.bin + secondary/lavender_town` | 紫苑镇紫顶民居 |
| `buildings/pokemon_tower.png` | 112×112 | 1.2 KB | `data/layouts/LavenderTown/map.bin + secondary/lavender_town` | 紫苑镇宝可梦塔 |
| `buildings/department_store.png` | 144×160 | 2.9 KB | `data/layouts/CeladonCity/map.bin + secondary/celadon_city` | 玉虹市百货大楼 |
| `buildings/celadon_mansion.png` | 112×128 | 1.9 KB | `data/layouts/CeladonCity/map.bin + secondary/celadon_city` | 玉虹大厦公寓楼 |
| `buildings/game_corner.png` | 112×80 | 1.6 KB | `data/layouts/CeladonCity/map.bin + secondary/celadon_city` | 玉虹市火箭队游戏城 |
| `buildings/celadon_house.png` | 64×80 | 850 B | `data/layouts/CeladonCity/map.bin + secondary/celadon_city` | 玉虹市平顶民居 |
| `buildings/silph_co.png` | 144×240 | 3.4 KB | `data/layouts/SaffronCity/map.bin + secondary/saffron_city` | 金黄市西尔佛公司大楼 |
| `buildings/saffron_house_yellow.png` | 80×96 | 988 B | `data/layouts/SaffronCity/map.bin + secondary/saffron_city` | 金黄市黄墙绿顶民居 |
| `buildings/gatehouse_city.png` | 96×96 | 1.1 KB | `data/layouts/SaffronCity/map.bin + secondary/saffron_city` | 关都城市游廊 / 闸口 |
| `buildings/gatehouse_forest.png` | 96×96 | 1.2 KB | `data/layouts/Route2/map.bin + secondary/viridian_city` | 常磐森林通道闸口 |
| `buildings/wooden_lodge.png` | 80×48 | 853 B | `data/layouts/Route2/map.bin + secondary/viridian_city` | 2号道路森林蓝顶小屋 |
| `buildings/truck.png` | 48×32 | 568 B | `data/layouts/SSAnne_Exterior/map.bin + secondary/vermilion_city` | 圣安奴号码头传说卡车 |
| `buildings/outdoor_props.png` | 256×96 | 4.4 KB | `data/layouts/* + graphics/object_events/pics/misc/` | 关都室外道具与装饰合集（8×3 格，每格 32×32：路牌、信箱、栅栏、花丛、码头货箱、自行车、喷泉、道具球、居合斩树、碎岩、怪力巨石、图鉴等） |

## 3. 主角与关都 NPC 四向精灵图 `trainers/`（33 张）

| 文件路径 | 像素尺寸 | 体积 | `pokefirered` 来源 | 说明与用途 |
|---|---:|---:|---|---|
| `trainers/red.png` | 48×128 | 2.4 KB | `graphics/object_events/pics/people/red_normal.png + palettes/player.pal` | 主角：赤红（Red）四向行走精灵图（4行×3列（下/上/左/右 × 站立/左步/右步，单帧 16×32）） |
| `trainers/leaf.png` | 48×128 | 2.0 KB | `graphics/object_events/pics/people/green_normal.png + palettes/player.pal` | 主角：碧蓝/叶子（Leaf）四向行走精灵图（4行×3列（下/上/左/右 × 站立/左步/右步，单帧 16×32）） |
| `trainers/blue.png` | 48×128 | 2.2 KB | `graphics/object_events/pics/people/blue.png + palettes/npc_green.pal` | 劲敌：青绿（Blue）四向行走精灵图（4行×3列（下/上/左/右 × 站立/左步/右步，单帧 16×32）） |
| `trainers/prof_oak.png` | 48×128 | 2.4 KB | `graphics/object_events/pics/people/prof_oak.png + palettes/npc_white.pal` | 大木博士（Prof. Oak）四向行走精灵图（4行×3列（下/上/左/右 × 站立/左步/右步，单帧 16×32）） |
| `trainers/mom.png` | 16×128 | 1.2 KB | `graphics/object_events/pics/people/mom.png + palettes/npc_blue.pal` | 主角妈妈（Mom）四向站立精灵图（4行×1列（下/上/左/右，单帧 16×32）） |
| `trainers/nurse.png` | 32×128 | 1.6 KB | `graphics/object_events/pics/people/nurse.png + palettes/npc_pink.pal` | 宝可梦中心乔伊小姐（Nurse Joy）四向精灵图（4行×2列（下/上/左/右，单帧 16×32）） |
| `trainers/policeman.png` | 48×128 | 2.1 KB | `graphics/object_events/pics/people/policeman.png + palettes/npc_blue.pal` | 关都警察 / 君莎（Policeman）四向行走精灵图（4行×3列（下/上/左/右 × 站立/左步/右步，单帧 16×32）） |
| `trainers/rocket_m.png` | 48×128 | 1.9 KB | `graphics/object_events/pics/people/rocket_m.png + palettes/npc_white.pal` | 火箭队男队员（Team Rocket Grunt M）四向行走精灵图（4行×3列（下/上/左/右 × 站立/左步/右步，单帧 16×32）） |
| `trainers/rocket_f.png` | 48×128 | 2.1 KB | `graphics/object_events/pics/people/rocket_f.png + palettes/npc_white.pal` | 火箭队女队员（Team Rocket Grunt F）四向行走精灵图（4行×3列（下/上/左/右 × 站立/左步/右步，单帧 16×32）） |
| `trainers/clerk.png` | 48×128 | 2.3 KB | `graphics/object_events/pics/people/clerk.png + palettes/npc_white.pal` | 友好商店店员（Poké Mart Clerk）四向行走精灵图（4行×3列（下/上/左/右 × 站立/左步/右步，单帧 16×32）） |
| `trainers/fisher.png` | 48×128 | 2.4 KB | `graphics/object_events/pics/people/fisher.png + palettes/npc_white.pal` | 钓鱼佬（Fisher）四向行走精灵图（4行×3列（下/上/左/右 × 站立/左步/右步，单帧 16×32）） |
| `trainers/youngster.png` | 48×128 | 2.3 KB | `graphics/object_events/pics/people/youngster.png + palettes/npc_blue.pal` | 短裤小子（Youngster）四向行走精灵图（4行×3列（下/上/左/右 × 站立/左步/右步，单帧 16×32）） |
| `trainers/hiker.png` | 48×128 | 2.2 KB | `graphics/object_events/pics/people/hiker.png + palettes/npc_white.pal` | 登山男（Hiker）四向行走精灵图（4行×3列（下/上/左/右 × 站立/左步/右步，单帧 16×32）） |
| `trainers/lass.png` | 48×128 | 2.0 KB | `graphics/object_events/pics/people/lass.png + palettes/npc_blue.pal` | 迷你裙少女（Lass）四向行走精灵图（4行×3列（下/上/左/右 × 站立/左步/右步，单帧 16×32）） |
| `trainers/camper.png` | 48×128 | 2.0 KB | `graphics/object_events/pics/people/camper.png + palettes/npc_green.pal` | 露营少年（Camper）四向行走精灵图（4行×3列（下/上/左/右 × 站立/左步/右步，单帧 16×32）） |
| `trainers/picnicker.png` | 48×128 | 2.0 KB | `graphics/object_events/pics/people/picnicker.png + palettes/npc_green.pal` | 野餐少女（Picnicker）四向行走精灵图（4行×3列（下/上/左/右 × 站立/左步/右步，单帧 16×32）） |
| `trainers/scientist.png` | 48×128 | 2.3 KB | `graphics/object_events/pics/people/scientist.png + palettes/npc_white.pal` | 研究员 / 科学家（Scientist）四向行走精灵图（4行×3列（下/上/左/右 × 站立/左步/右步，单帧 16×32）） |
| `trainers/biker.png` | 96×128 | 2.1 KB | `graphics/object_events/pics/people/biker.png + palettes/npc_pink.pal` | 暴走族（Biker，32×32 帧）四向行走精灵图（4行×3列（下/上/左/右 × 站立/左步/右步，单帧 32×32）） |
| `trainers/gentleman.png` | 48×128 | 2.4 KB | `graphics/object_events/pics/people/gentleman.png + palettes/npc_white.pal` | 绅士（Gentleman）四向行走精灵图（4行×3列（下/上/左/右 × 站立/左步/右步，单帧 16×32）） |
| `trainers/beauty.png` | 48×128 | 2.2 KB | `graphics/object_events/pics/people/beauty.png + palettes/npc_blue.pal` | 大姐姐 / 美女（Beauty）四向行走精灵图（4行×3列（下/上/左/右 × 站立/左步/右步，单帧 16×32）） |
| `trainers/old_man.png` | 48×128 | 2.1 KB | `graphics/object_events/pics/people/old_man_1.png + palettes/npc_pink.pal` | 关都老爷爷（Old Man）四向行走精灵图（4行×3列（下/上/左/右 × 站立/左步/右步，单帧 16×32）） |
| `trainers/old_woman.png` | 48×128 | 2.2 KB | `graphics/object_events/pics/people/old_woman.png + palettes/npc_pink.pal` | 关都老奶奶（Old Woman）四向行走精灵图（4行×3列（下/上/左/右 × 站立/左步/右步，单帧 16×32）） |
| `trainers/swimmer_m.png` | 48×128 | 1.9 KB | `graphics/object_events/pics/people/swimmer_m_land.png + palettes/npc_white.pal` | 泳裤小伙（Swimmer M）四向行走精灵图（4行×3列（下/上/左/右 × 站立/左步/右步，单帧 16×32）） |
| `trainers/swimmer_f.png` | 48×128 | 2.0 KB | `graphics/object_events/pics/people/swimmer_f_land.png + palettes/npc_blue.pal` | 泳装少女（Swimmer F）四向行走精灵图（4行×3列（下/上/左/右 × 站立/左步/右步，单帧 16×32）） |
| `trainers/bug_catcher.png` | 48×128 | 1.9 KB | `graphics/object_events/pics/people/bug_catcher.png + palettes/npc_green.pal` | 捕虫少年（Bug Catcher）四向行走精灵图（4行×3列（下/上/左/右 × 站立/左步/右步，单帧 16×32）） |
| `trainers/sailor.png` | 48×128 | 2.4 KB | `graphics/object_events/pics/people/sailor.png + palettes/npc_pink.pal` | 水手（Sailor）四向行走精灵图（4行×3列（下/上/左/右 × 站立/左步/右步，单帧 16×32）） |
| `trainers/black_belt.png` | 48×128 | 2.5 KB | `graphics/object_events/pics/people/black_belt.png + palettes/npc_white.pal` | 空手道王（Black Belt）四向行走精灵图（4行×3列（下/上/左/右 × 站立/左步/右步，单帧 16×32）） |
| `trainers/cooltrainer_m.png` | 48×128 | 2.3 KB | `graphics/object_events/pics/people/cooltrainer_m.png + palettes/npc_blue.pal` | 精英训练家男（Cooltrainer M）四向行走精灵图（4行×3列（下/上/左/右 × 站立/左步/右步，单帧 16×32）） |
| `trainers/cooltrainer_f.png` | 48×128 | 2.3 KB | `graphics/object_events/pics/people/cooltrainer_f.png + palettes/npc_blue.pal` | 精英训练家女（Cooltrainer F）四向行走精灵图（4行×3列（下/上/左/右 × 站立/左步/右步，单帧 16×32）） |
| `trainers/gym_guy.png` | 48×128 | 2.1 KB | `graphics/object_events/pics/people/gym_guy.png + palettes/npc_pink.pal` | 道馆向导大叔（Gym Guide）四向行走精灵图（4行×3列（下/上/左/右 × 站立/左步/右步，单帧 16×32）） |
| `trainers/brock.png` | 16×128 | 1009 B | `graphics/object_events/pics/people/brock.png + palettes/npc_green.pal` | 尼比道馆馆主：小刚（Brock）四向站立精灵图（4行×1列（下/上/左/右，单帧 16×32）） |
| `trainers/misty.png` | 16×128 | 1.3 KB | `graphics/object_events/pics/people/misty.png + palettes/npc_blue.pal` | 华蓝道馆馆主：小霞（Misty）四向站立精灵图（4行×1列（下/上/左/右，单帧 16×32）） |
| `trainers/giovanni.png` | 48×128 | 2.1 KB | `graphics/object_events/pics/people/giovanni.png + palettes/npc_white.pal` | 火箭队老大：坂木（Giovanni）四向行走精灵图（4行×3列（下/上/左/右 × 站立/左步/右步，单帧 16×32）） |

