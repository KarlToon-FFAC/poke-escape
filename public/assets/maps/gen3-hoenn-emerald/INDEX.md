# GBA《宝可梦 绿宝石》(Gen 3 丰缘) 全量本地 PNG 资产库目录清单

本目录由 `scripts/export_emerald_library.py` 从开源反编译仓库 [pret/pokeemerald](https://github.com/pret/pokeemerald) 确定性导出。严格按照 `include/fieldmap.h` 实证常量（`NUM_TILES_IN_PRIMARY=512`、`NUM_METATILES_IN_PRIMARY=512`、`NUM_PALS_IN_PRIMARY=6`）与官方原生调色板拼合。

## 总览统计

- **`tilesets/`**：73 张（1353.0 KB）— 涵盖全部 3 套 `primary`（`general`、`building`、`secret_base`）与全部有效 `secondary` 丰缘城镇/海滩/雨林/火山灰/沙漠/水下/洞窟/秘密基地/对战开拓区/室内瓦片集
- **`buildings/`**：19 张（52.8 KB）— 丰缘标志性独立建筑透明切图与室外道具合集
- **`trainers/`**：42 张（57.9 KB）— 祐树/小遥、小田卷博士、水舰队/熔岩队、8 位丰缘道馆馆主、四天王、大吾/米可利及常用丰缘 NPC 官方调色板四向精灵图
- **PNG 资产总计**：**134 个 PNG 文件**，总净体积 **1463.7 KB (1.43 MB)**

## 1. 瓦片集图集 `tilesets/`（73 张）

| 文件路径 | 像素尺寸 | 体积 | `pokeemerald` 来源 | 说明与用途 |
|---|---:|---:|---|---|
| `tilesets/primary_general.png` | 256×512 | 51.6 KB | `data/tilesets/primary/general/` | 主瓦片集（general，512 个 16×16 metatile，16 列排布） |
| `tilesets/primary_building.png` | 256×16 | 623 B | `data/tilesets/primary/building/` | 主瓦片集（building，8 个 16×16 metatile，16 列排布） |
| `tilesets/primary_secret_base.png` | 256×16 | 233 B | `data/tilesets/primary/secret_base/` | 主瓦片集（secret_base，2 个 16×16 metatile，16 列排布） |
| `tilesets/secondary_battle_arena.png` | 256×192 | 9.4 KB | `data/tilesets/secondary/battle_arena/` | 次要瓦片集（配对 primary/building，170 个有效 16×16 metatile） |
| `tilesets/secondary_battle_dome.png` | 256×432 | 21.1 KB | `data/tilesets/secondary/battle_dome/` | 次要瓦片集（配对 primary/building，337 个有效 16×16 metatile） |
| `tilesets/secondary_battle_factory.png` | 256×368 | 16.1 KB | `data/tilesets/secondary/battle_factory/` | 次要瓦片集（配对 primary/building，351 个有效 16×16 metatile） |
| `tilesets/secondary_battle_frontier.png` | 256×512 | 23.4 KB | `data/tilesets/secondary/battle_frontier/` | 次要瓦片集（配对 primary/building，416 个有效 16×16 metatile） |
| `tilesets/secondary_battle_frontier_outside_east.png` | 256×512 | 32.4 KB | `data/tilesets/secondary/battle_frontier_outside_east/` | 次要瓦片集（配对 primary/general，478 个有效 16×16 metatile） |
| `tilesets/secondary_battle_frontier_outside_west.png` | 256×512 | 29.6 KB | `data/tilesets/secondary/battle_frontier_outside_west/` | 次要瓦片集（配对 primary/general，470 个有效 16×16 metatile） |
| `tilesets/secondary_battle_frontier_ranking_hall.png` | 256×96 | 6.8 KB | `data/tilesets/secondary/battle_frontier_ranking_hall/` | 次要瓦片集（配对 primary/building，80 个有效 16×16 metatile） |
| `tilesets/secondary_battle_palace.png` | 256×176 | 11.0 KB | `data/tilesets/secondary/battle_palace/` | 次要瓦片集（配对 primary/building，160 个有效 16×16 metatile） |
| `tilesets/secondary_battle_pike.png` | 256×352 | 18.3 KB | `data/tilesets/secondary/battle_pike/` | 次要瓦片集（配对 primary/building，219 个有效 16×16 metatile） |
| `tilesets/secondary_battle_pyramid.png` | 256×224 | 8.5 KB | `data/tilesets/secondary/battle_pyramid/` | 次要瓦片集（配对 primary/building，145 个有效 16×16 metatile） |
| `tilesets/secondary_battle_tent.png` | 256×272 | 7.6 KB | `data/tilesets/secondary/battle_tent/` | 次要瓦片集（配对 primary/building，182 个有效 16×16 metatile） |
| `tilesets/secondary_bike_shop.png` | 256×256 | 14.0 KB | `data/tilesets/secondary/bike_shop/` | 次要瓦片集（配对 primary/building，233 个有效 16×16 metatile） |
| `tilesets/secondary_brendans_mays_house.png` | 256×208 | 9.3 KB | `data/tilesets/secondary/brendans_mays_house/` | 次要瓦片集（配对 primary/building，176 个有效 16×16 metatile） |
| `tilesets/secondary_cable_club.png` | 256×256 | 13.3 KB | `data/tilesets/secondary/cable_club/` | 次要瓦片集（配对 primary/building，252 个有效 16×16 metatile） |
| `tilesets/secondary_cave.png` | 256×416 | 45.5 KB | `data/tilesets/secondary/cave/` | 次要瓦片集（配对 primary/general，408 个有效 16×16 metatile） |
| `tilesets/secondary_contest.png` | 256×240 | 10.3 KB | `data/tilesets/secondary/contest/` | 次要瓦片集（配对 primary/building，204 个有效 16×16 metatile） |
| `tilesets/secondary_dewford.png` | 256×384 | 30.7 KB | `data/tilesets/secondary/dewford/` | 次要瓦片集（配对 primary/general，329 个有效 16×16 metatile） |
| `tilesets/secondary_dewford_gym.png` | 256×80 | 3.2 KB | `data/tilesets/secondary/dewford_gym/` | 次要瓦片集（配对 primary/building，62 个有效 16×16 metatile） |
| `tilesets/secondary_elite_four.png` | 256×336 | 19.4 KB | `data/tilesets/secondary/elite_four/` | 次要瓦片集（配对 primary/building，331 个有效 16×16 metatile） |
| `tilesets/secondary_ever_grande.png` | 256×176 | 12.4 KB | `data/tilesets/secondary/ever_grande/` | 次要瓦片集（配对 primary/general，158 个有效 16×16 metatile） |
| `tilesets/secondary_facility.png` | 256×512 | 34.7 KB | `data/tilesets/secondary/facility/` | 次要瓦片集（配对 primary/building，508 个有效 16×16 metatile） |
| `tilesets/secondary_fallarbor.png` | 256×368 | 44.3 KB | `data/tilesets/secondary/fallarbor/` | 次要瓦片集（配对 primary/general，351 个有效 16×16 metatile） |
| `tilesets/secondary_fortree.png` | 256×288 | 29.2 KB | `data/tilesets/secondary/fortree/` | 次要瓦片集（配对 primary/general，267 个有效 16×16 metatile） |
| `tilesets/secondary_fortree_gym.png` | 256×80 | 4.3 KB | `data/tilesets/secondary/fortree_gym/` | 次要瓦片集（配对 primary/building，71 个有效 16×16 metatile） |
| `tilesets/secondary_generic_building.png` | 256×512 | 34.3 KB | `data/tilesets/secondary/generic_building/` | 次要瓦片集（配对 primary/building，511 个有效 16×16 metatile） |
| `tilesets/secondary_inside_of_truck.png` | 256×48 | 1.4 KB | `data/tilesets/secondary/inside_of_truck/` | 次要瓦片集（配对 primary/building，30 个有效 16×16 metatile） |
| `tilesets/secondary_inside_ship.png` | 256×256 | 15.0 KB | `data/tilesets/secondary/inside_ship/` | 次要瓦片集（配对 primary/building，250 个有效 16×16 metatile） |
| `tilesets/secondary_island_harbor.png` | 256×480 | 6.4 KB | `data/tilesets/secondary/island_harbor/` | 次要瓦片集（配对 primary/general，79 个有效 16×16 metatile） |
| `tilesets/secondary_lab.png` | 256×160 | 10.9 KB | `data/tilesets/secondary/lab/` | 次要瓦片集（配对 primary/building，155 个有效 16×16 metatile） |
| `tilesets/secondary_lavaridge.png` | 256×448 | 46.2 KB | `data/tilesets/secondary/lavaridge/` | 次要瓦片集（配对 primary/general，418 个有效 16×16 metatile） |
| `tilesets/secondary_lavaridge_gym.png` | 256×64 | 3.4 KB | `data/tilesets/secondary/lavaridge_gym/` | 次要瓦片集（配对 primary/building，58 个有效 16×16 metatile） |
| `tilesets/secondary_lilycove.png` | 256×352 | 26.8 KB | `data/tilesets/secondary/lilycove/` | 次要瓦片集（配对 primary/general，343 个有效 16×16 metatile） |
| `tilesets/secondary_lilycove_museum.png` | 256×144 | 9.5 KB | `data/tilesets/secondary/lilycove_museum/` | 次要瓦片集（配对 primary/building，141 个有效 16×16 metatile） |
| `tilesets/secondary_mauville.png` | 256×512 | 46.8 KB | `data/tilesets/secondary/mauville/` | 次要瓦片集（配对 primary/general，509 个有效 16×16 metatile） |
| `tilesets/secondary_mauville_game_corner.png` | 256×96 | 5.2 KB | `data/tilesets/secondary/mauville_game_corner/` | 次要瓦片集（配对 primary/building，68 个有效 16×16 metatile） |
| `tilesets/secondary_mauville_gym.png` | 256×128 | 6.9 KB | `data/tilesets/secondary/mauville_gym/` | 次要瓦片集（配对 primary/building，86 个有效 16×16 metatile） |
| `tilesets/secondary_meteor_falls.png` | 256×160 | 17.8 KB | `data/tilesets/secondary/meteor_falls/` | 次要瓦片集（配对 primary/general，144 个有效 16×16 metatile） |
| `tilesets/secondary_mirage_tower.png` | 256×416 | 46.2 KB | `data/tilesets/secondary/mirage_tower/` | 次要瓦片集（配对 primary/general，405 个有效 16×16 metatile） |
| `tilesets/secondary_mossdeep.png` | 256×464 | 32.7 KB | `data/tilesets/secondary/mossdeep/` | 次要瓦片集（配对 primary/general，440 个有效 16×16 metatile） |
| `tilesets/secondary_mossdeep_game_corner.png` | 256×64 | 2.7 KB | `data/tilesets/secondary/mossdeep_game_corner/` | 次要瓦片集（配对 primary/building，51 个有效 16×16 metatile） |
| `tilesets/secondary_mossdeep_gym.png` | 256×128 | 4.5 KB | `data/tilesets/secondary/mossdeep_gym/` | 次要瓦片集（配对 primary/building，66 个有效 16×16 metatile） |
| `tilesets/secondary_mystery_events_house.png` | 256×80 | 4.6 KB | `data/tilesets/secondary/mystery_events_house/` | 次要瓦片集（配对 primary/building，56 个有效 16×16 metatile） |
| `tilesets/secondary_navel_rock.png` | 256×464 | 43.7 KB | `data/tilesets/secondary/navel_rock/` | 次要瓦片集（配对 primary/general，404 个有效 16×16 metatile） |
| `tilesets/secondary_oceanic_museum.png` | 256×128 | 8.7 KB | `data/tilesets/secondary/oceanic_museum/` | 次要瓦片集（配对 primary/building，106 个有效 16×16 metatile） |
| `tilesets/secondary_pacifidlog.png` | 256×208 | 19.3 KB | `data/tilesets/secondary/pacifidlog/` | 次要瓦片集（配对 primary/general，192 个有效 16×16 metatile） |
| `tilesets/secondary_petalburg.png` | 256×144 | 12.4 KB | `data/tilesets/secondary/petalburg/` | 次要瓦片集（配对 primary/general，130 个有效 16×16 metatile） |
| `tilesets/secondary_petalburg_gym.png` | 256×224 | 6.1 KB | `data/tilesets/secondary/petalburg_gym/` | 次要瓦片集（配对 primary/building，154 个有效 16×16 metatile） |
| `tilesets/secondary_pokemon_center.png` | 256×240 | 14.2 KB | `data/tilesets/secondary/pokemon_center/` | 次要瓦片集（配对 primary/building，228 个有效 16×16 metatile） |
| `tilesets/secondary_pokemon_day_care.png` | 256×80 | 4.9 KB | `data/tilesets/secondary/pokemon_day_care/` | 次要瓦片集（配对 primary/building，64 个有效 16×16 metatile） |
| `tilesets/secondary_pokemon_fan_club.png` | 256×112 | 4.3 KB | `data/tilesets/secondary/pokemon_fan_club/` | 次要瓦片集（配对 primary/building，80 个有效 16×16 metatile） |
| `tilesets/secondary_pokemon_school.png` | 256×64 | 2.4 KB | `data/tilesets/secondary/pokemon_school/` | 次要瓦片集（配对 primary/building，41 个有效 16×16 metatile） |
| `tilesets/secondary_pretty_petal_flower_shop.png` | 256×80 | 5.7 KB | `data/tilesets/secondary/pretty_petal_flower_shop/` | 次要瓦片集（配对 primary/building，51 个有效 16×16 metatile） |
| `tilesets/secondary_rustboro.png` | 256×352 | 29.8 KB | `data/tilesets/secondary/rustboro/` | 次要瓦片集（配对 primary/general，346 个有效 16×16 metatile） |
| `tilesets/secondary_rustboro_gym.png` | 256×64 | 3.5 KB | `data/tilesets/secondary/rustboro_gym/` | 次要瓦片集（配对 primary/building，54 个有效 16×16 metatile） |
| `tilesets/secondary_rusturf_tunnel.png` | 256×96 | 10.2 KB | `data/tilesets/secondary/rusturf_tunnel/` | 次要瓦片集（配对 primary/building，67 个有效 16×16 metatile） |
| `tilesets/secondary_seashore_house.png` | 256×64 | 4.7 KB | `data/tilesets/secondary/seashore_house/` | 次要瓦片集（配对 primary/building，47 个有效 16×16 metatile） |
| `tilesets/secondary_secret_base_blue_cave.png` | 256×336 | 36.6 KB | `data/tilesets/secondary/secret_base/blue_cave/` | 秘密基地次要瓦片集（blue_cave，配对 primary/secret_base，324 个 metatile） |
| `tilesets/secondary_secret_base_brown_cave.png` | 256×336 | 35.4 KB | `data/tilesets/secondary/secret_base/brown_cave/` | 秘密基地次要瓦片集（brown_cave，配对 primary/secret_base，324 个 metatile） |
| `tilesets/secondary_secret_base_red_cave.png` | 256×336 | 36.7 KB | `data/tilesets/secondary/secret_base/red_cave/` | 秘密基地次要瓦片集（red_cave，配对 primary/secret_base，324 个 metatile） |
| `tilesets/secondary_secret_base_shrub.png` | 256×336 | 34.2 KB | `data/tilesets/secondary/secret_base/shrub/` | 秘密基地次要瓦片集（shrub，配对 primary/secret_base，324 个 metatile） |
| `tilesets/secondary_secret_base_tree.png` | 256×336 | 35.3 KB | `data/tilesets/secondary/secret_base/tree/` | 秘密基地次要瓦片集（tree，配对 primary/secret_base，324 个 metatile） |
| `tilesets/secondary_secret_base_yellow_cave.png` | 256×336 | 34.2 KB | `data/tilesets/secondary/secret_base/yellow_cave/` | 秘密基地次要瓦片集（yellow_cave，配对 primary/secret_base，324 个 metatile） |
| `tilesets/secondary_shop.png` | 256×304 | 20.8 KB | `data/tilesets/secondary/shop/` | 次要瓦片集（配对 primary/building，281 个有效 16×16 metatile） |
| `tilesets/secondary_slateport.png` | 256×416 | 33.7 KB | `data/tilesets/secondary/slateport/` | 次要瓦片集（配对 primary/general，384 个有效 16×16 metatile） |
| `tilesets/secondary_sootopolis.png` | 256×256 | 20.6 KB | `data/tilesets/secondary/sootopolis/` | 次要瓦片集（配对 primary/general，229 个有效 16×16 metatile） |
| `tilesets/secondary_sootopolis_gym.png` | 256×128 | 8.3 KB | `data/tilesets/secondary/sootopolis_gym/` | 次要瓦片集（配对 primary/building，103 个有效 16×16 metatile） |
| `tilesets/secondary_trainer_hill.png` | 256×496 | 21.5 KB | `data/tilesets/secondary/trainer_hill/` | 次要瓦片集（配对 primary/building，466 个有效 16×16 metatile） |
| `tilesets/secondary_trick_house_puzzle.png` | 256×192 | 10.8 KB | `data/tilesets/secondary/trick_house_puzzle/` | 次要瓦片集（配对 primary/building，172 个有效 16×16 metatile） |
| `tilesets/secondary_underwater.png` | 256×240 | 24.2 KB | `data/tilesets/secondary/underwater/` | 次要瓦片集（配对 primary/general，222 个有效 16×16 metatile） |
| `tilesets/secondary_union_room.png` | 256×64 | 2.4 KB | `data/tilesets/secondary/union_room/` | 次要瓦片集（配对 primary/building，36 个有效 16×16 metatile） |

## 2. 丰缘独立建筑与道具 `buildings/`（19 张）

| 文件路径 | 像素尺寸 | 体积 | `pokeemerald` 来源 | 说明与用途 |
|---|---:|---:|---|---|
| `buildings/pokemon_center.png` | 64×64 | 1.5 KB | `data/layouts/OldaleTown/map.bin + secondary/petalburg` | 丰缘红顶宝可梦中心 (P.C) |
| `buildings/pokemart.png` | 64×64 | 1.3 KB | `data/layouts/OldaleTown/map.bin + secondary/petalburg` | 丰缘蓝顶友好商店 (MART) |
| `buildings/oldale_house_a.png` | 64×64 | 814 B | `data/layouts/OldaleTown/map.bin + secondary/petalburg` | 古辰镇红瓦民居 |
| `buildings/oldale_house_b.png` | 64×64 | 814 B | `data/layouts/OldaleTown/map.bin + secondary/petalburg` | 古辰镇蓝瓦民居 |
| `buildings/littleroot_house_player.png` | 80×80 | 1.6 KB | `data/layouts/LittlerootTown/map.bin + secondary/petalburg` | 未白镇主角家红顶民居 |
| `buildings/littleroot_house_rival.png` | 80×80 | 1.6 KB | `data/layouts/LittlerootTown/map.bin + secondary/petalburg` | 未白镇对手家民居 |
| `buildings/birch_lab.png` | 112×80 | 1.6 KB | `data/layouts/LittlerootTown/map.bin + secondary/petalburg` | 未白镇小田卷博士研究所 |
| `buildings/fortree_treehouse_a.png` | 96×80 | 4.1 KB | `data/layouts/FortreeCity/map.bin + secondary/fortree` | 茵郁市特色高架树屋 A |
| `buildings/fortree_treehouse_b.png` | 96×80 | 3.7 KB | `data/layouts/FortreeCity/map.bin + secondary/fortree` | 茵郁市特色高架树屋 B |
| `buildings/fortree_gym.png` | 128×96 | 3.5 KB | `data/layouts/FortreeCity/map.bin + secondary/fortree` | 茵郁市道馆树屋入口 |
| `buildings/dewford_gym.png` | 96×80 | 1.4 KB | `data/layouts/DewfordTown/map.bin + secondary/dewford` | 武斗镇海岛道馆 |
| `buildings/dewford_hall.png` | 80×64 | 595 B | `data/layouts/DewfordTown/map.bin + secondary/dewford` | 武斗镇海岛民居/集会所 |
| `buildings/slateport_oceanic_museum.png` | 208×112 | 4.5 KB | `data/layouts/SlateportCity/map.bin + secondary/slateport` | 凯那市海洋博物馆 |
| `buildings/slateport_shipyard.png` | 192×176 | 8.3 KB | `data/layouts/SlateportCity/map.bin + secondary/slateport` | 凯那市造船厂 |
| `buildings/sootopolis_white_house.png` | 96×96 | 2.8 KB | `data/layouts/SootopolisCity/map.bin + secondary/sootopolis` | 琉璃市白色石砌民居群 |
| `buildings/sootopolis_gym.png` | 176×160 | 3.9 KB | `data/layouts/SootopolisCity/map.bin + secondary/sootopolis` | 琉璃市湖心白色道馆 |
| `buildings/lavaridge_hot_springs.png` | 144×128 | 4.5 KB | `data/layouts/LavaridgeTown/map.bin + secondary/lavaridge` | 釜炎镇露天温泉与道馆区 |
| `buildings/mossdeep_space_center.png` | 160×96 | 3.6 KB | `data/layouts/MossdeepCity/map.bin + secondary/mossdeep` | 绿岭市宇宙中心 / 特色建筑 |
| `buildings/hoenn_outdoor_props.png` | 256×64 | 2.7 KB | `data/tilesets/primary/general/` | 丰缘室外常用地形与道具切片合集（8×2，32×32 格） |

## 3. 丰缘主角与 NPC 行走精灵 `trainers/`（42 张）

| 文件路径 | 像素尺寸 | 体积 | `pokeemerald` 来源 | 说明与用途 |
|---|---:|---:|---|---|
| `trainers/brendan.png` | 144×32 | 1.8 KB | `graphics/object_events/pics/people/brendan/walking.png + graphics/object_events/palettes/brendan.pal` | 丰缘男主角·祐树（行走） |
| `trainers/brendan_running.png` | 144×32 | 1.6 KB | `graphics/object_events/pics/people/brendan/running.png + graphics/object_events/palettes/brendan.pal` | 丰缘男主角·祐树（奔跑） |
| `trainers/may.png` | 144×32 | 1.8 KB | `graphics/object_events/pics/people/may/walking.png + graphics/object_events/palettes/may.pal` | 丰缘女主角·小遥（行走） |
| `trainers/may_running.png` | 144×32 | 2.0 KB | `graphics/object_events/pics/people/may/running.png + graphics/object_events/palettes/may.pal` | 丰缘女主角·小遥（奔跑） |
| `trainers/wally.png` | 144×32 | 1.6 KB | `graphics/object_events/pics/people/wally.png + graphics/object_events/palettes/npc_1.pal` | 劲敌·满充 |
| `trainers/prof_birch.png` | 144×32 | 1.8 KB | `graphics/object_events/pics/people/prof_birch.png + graphics/object_events/palettes/npc_3.pal` | 小田卷博士 |
| `trainers/mom.png` | 144×32 | 1.5 KB | `graphics/object_events/pics/people/mom.png + graphics/object_events/palettes/npc_4.pal` | 主角妈妈 |
| `trainers/scott.png` | 144×32 | 1.8 KB | `graphics/object_events/pics/people/scott.png + graphics/object_events/palettes/npc_1.pal` | 亚希达（对战开拓区老板） |
| `trainers/aqua_m.png` | 144×32 | 1.7 KB | `graphics/object_events/pics/people/team_aqua/aqua_member_m.png + graphics/object_events/palettes/npc_4.pal` | 水舰队手下（男） |
| `trainers/aqua_f.png` | 144×32 | 1.6 KB | `graphics/object_events/pics/people/team_aqua/aqua_member_f.png + graphics/object_events/palettes/npc_4.pal` | 水舰队手下（女） |
| `trainers/archie.png` | 144×32 | 1.3 KB | `graphics/object_events/pics/people/team_aqua/archie.png + graphics/object_events/palettes/npc_1.pal` | 水舰队老大·水梧桐 |
| `trainers/magma_m.png` | 144×32 | 1.4 KB | `graphics/object_events/pics/people/team_magma/magma_member_m.png + graphics/object_events/palettes/npc_2.pal` | 熔岩队手下（男） |
| `trainers/magma_f.png` | 144×32 | 1.6 KB | `graphics/object_events/pics/people/team_magma/magma_member_f.png + graphics/object_events/palettes/npc_2.pal` | 熔岩队手下（女） |
| `trainers/maxie.png` | 144×32 | 1.4 KB | `graphics/object_events/pics/people/team_magma/maxie.png + graphics/object_events/palettes/npc_2.pal` | 熔岩队老大·赤焰松 |
| `trainers/roxanne.png` | 48×32 | 982 B | `graphics/object_events/pics/people/gym_leaders/roxanne.png + graphics/object_events/palettes/npc_1.pal` | 卡那兹道馆馆主·杜鹃 |
| `trainers/brawly.png` | 48×32 | 977 B | `graphics/object_events/pics/people/gym_leaders/brawly.png + graphics/object_events/palettes/npc_3.pal` | 武斗道馆馆主·藤树 |
| `trainers/wattson.png` | 48×32 | 917 B | `graphics/object_events/pics/people/gym_leaders/wattson.png + graphics/object_events/palettes/npc_2.pal` | 紫堇道馆馆主·铁旋 |
| `trainers/flannery.png` | 48×32 | 1008 B | `graphics/object_events/pics/people/gym_leaders/flannery.png + graphics/object_events/palettes/npc_1.pal` | 釜炎道馆馆主·亚莎 |
| `trainers/norman.png` | 144×32 | 1.5 KB | `graphics/object_events/pics/people/gym_leaders/norman.png + graphics/object_events/palettes/npc_4.pal` | 橙华道馆馆主·千里 |
| `trainers/winona.png` | 48×32 | 952 B | `graphics/object_events/pics/people/gym_leaders/winona.png + graphics/object_events/palettes/npc_4.pal` | 茵郁道馆馆主·娜琪 |
| `trainers/tate.png` | 48×32 | 837 B | `graphics/object_events/pics/people/gym_leaders/tate.png + graphics/object_events/palettes/npc_1.pal` | 绿岭道馆馆主·枫 |
| `trainers/liza.png` | 48×32 | 961 B | `graphics/object_events/pics/people/gym_leaders/liza.png + graphics/object_events/palettes/npc_1.pal` | 绿岭道馆馆主·南 |
| `trainers/juan.png` | 144×32 | 1.4 KB | `graphics/object_events/pics/people/gym_leaders/juan.png + graphics/object_events/palettes/npc_4.pal` | 琉璃道馆馆主·亚当 |
| `trainers/sidney.png` | 48×32 | 919 B | `graphics/object_events/pics/people/elite_four/sidney.png + graphics/object_events/palettes/npc_2.pal` | 丰缘四天王·花月 |
| `trainers/phoebe.png` | 48×32 | 907 B | `graphics/object_events/pics/people/elite_four/phoebe.png + graphics/object_events/palettes/npc_1.pal` | 丰缘四天王·芙蓉 |
| `trainers/glacia.png` | 48×32 | 928 B | `graphics/object_events/pics/people/elite_four/glacia.png + graphics/object_events/palettes/npc_2.pal` | 丰缘四天王·波妮 |
| `trainers/drake.png` | 48×32 | 829 B | `graphics/object_events/pics/people/elite_four/drake.png + graphics/object_events/palettes/npc_3.pal` | 丰缘四天王·源治 |
| `trainers/steven.png` | 144×32 | 1.5 KB | `graphics/object_events/pics/people/steven.png + graphics/object_events/palettes/npc_4.pal` | 冠军·大吾 |
| `trainers/wallace.png` | 144×32 | 2.0 KB | `graphics/object_events/pics/people/wallace.png + graphics/object_events/palettes/npc_4.pal` | 冠军·米可利 |
| `trainers/nurse.png` | 64×32 | 1.3 KB | `graphics/object_events/pics/people/nurse.png + graphics/object_events/palettes/npc_1.pal` | 宝可梦中心乔伊小姐 |
| `trainers/mart_employee.png` | 144×32 | 1.8 KB | `graphics/object_events/pics/people/mart_employee.png + graphics/object_events/palettes/npc_1.pal` | 友好商店店员 |
| `trainers/youngster.png` | 144×32 | 1.5 KB | `graphics/object_events/pics/people/youngster.png + graphics/object_events/palettes/npc_1.pal` | 短裤小子 |
| `trainers/lass.png` | 144×32 | 1.5 KB | `graphics/object_events/pics/people/lass.png + graphics/object_events/palettes/npc_4.pal` | 迷你裙 |
| `trainers/hiker.png` | 144×32 | 1.6 KB | `graphics/object_events/pics/people/hiker.png + graphics/object_events/palettes/npc_1.pal` | 登山男 |
| `trainers/fisherman.png` | 144×32 | 1.6 KB | `graphics/object_events/pics/people/fisherman.png + graphics/object_events/palettes/npc_2.pal` | 垂钓者 |
| `trainers/bug_catcher.png` | 144×32 | 1.6 KB | `graphics/object_events/pics/people/bug_catcher.png + graphics/object_events/palettes/npc_1.pal` | 捕虫少年 |
| `trainers/scientist.png` | 144×32 | 1.5 KB | `graphics/object_events/pics/people/scientist_1.png + graphics/object_events/palettes/npc_3.pal` | 研究员 |
| `trainers/hex_maniac.png` | 144×32 | 1.5 KB | `graphics/object_events/pics/people/hex_maniac.png + graphics/object_events/palettes/npc_4.pal` | 灵异迷 |
| `trainers/ninja_boy.png` | 144×16 | 930 B | `graphics/object_events/pics/people/ninja_boy.png + graphics/object_events/palettes/npc_1.pal` | 忍者小子 |
| `trainers/swimmer_m.png` | 144×32 | 1.2 KB | `graphics/object_events/pics/people/swimmer_m.png + graphics/object_events/palettes/npc_1.pal` | 泳裤小伙子 |
| `trainers/swimmer_f.png` | 144×32 | 1.2 KB | `graphics/object_events/pics/people/swimmer_f.png + graphics/object_events/palettes/npc_2.pal` | 比基尼姐姐 |
| `trainers/devon_employee.png` | 144×32 | 1.5 KB | `graphics/object_events/pics/people/devon_employee.png + graphics/object_events/palettes/npc_2.pal` | 德文公司职员 |
