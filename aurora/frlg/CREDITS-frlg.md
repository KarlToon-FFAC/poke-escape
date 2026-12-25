# GBA FireRed / LeafGreen (FRLG) 本地合集来源与版权说明

本目录仅提取自本仓库 `main@78f622aeada74bc8cb4e2d6b85657eaf370029c9` 的 `public/assets/frlg/` 图片数据与下列说明摘录；未提取或运行任何构建脚本代码。

## 原文摘录 — `main:CREDITS.md`

> ## GBA FireRed / LeafGreen (FRLG) Local Overworld & Building Tilesets (`public/assets/frlg/`)
> - **Source**: [pret/pokefirered](https://github.com/pret/pokefirered) (`data/tilesets/primary/general/` and `data/tilesets/secondary/{pallet_town,viridian_city,cerulean_city,celadon_city}/`)
> - **Assets**: `overworld.png`, `poke_extras.png`, `hideout_buildings.png` (64×64 authentic P.C., MART, Kanto houses, Oak's Lab, Gym, Workshop & Tower), built deterministically via `scripts/build_frlg_assets.py`.
> - **Usage**: 100% local repository assets loaded via `import.meta.env.BASE_URL`, zero external image hotlinks. Non-commercial fan project; original Pokémon sprites, tiles, and trademarks belong to Nintendo / Game Freak / Creatures Inc.

## 原文摘录 — `main:docs/TECH_ARCH_AND_ASSETS.md`

> 1. **GBA《火红/叶绿》本地图集（`public/assets/frlg/`）**：
>    - 来源：`https://github.com/pret/pokefirered`（`data/tilesets/primary/general/` 及 `pallet_town` / `viridian_city` / `cerulean_city` / `celadon_city` 原生 4bpp tiles + JASC-PAL 调色板 + `metatiles.bin`），由 `scripts/build_frlg_assets.py` 无损合成 `overworld.png`（16×16 地表/水岸/石板广场/沙路/花草）、`poke_extras.png`（16×16 经典高草/尖顶松树/跳崖/宝箱/撤离阵/祭坛）与 `hideout_buildings.png`（10 座 64×64 正统红顶 P.C、蓝顶 MART、民居、研究所、道馆、工坊与高楼）。

## 非营利合规红线

- 本项目仅限个人免费游玩，严格保持免费非营利，禁止收费、内购、捐助、广告或商业化衍生。
- Pokémon / 宝可梦及相关形象、原版图块与商标版权归 Nintendo / Creatures Inc. / GAME FREAK inc. / The Pokémon Company 所有；如权利方提出要求，须立即下架。

## R38 区块独立建筑外观图集（`aurora/frlg/districts/`）

以下 15 张原始 PNG 均通过 `git show main:...` 从本仓库 `main@d065ce355bd0ffc70162f0279a736da26621785e` 逐字节二进制保真提取，未裁切、未重编码、未拉伸、未生成或截图取材。

### 关都《火红/叶绿》（`main:public/assets/maps/gen3-kanto-frlg/buildings/`，来源 [pret/pokefirered](https://github.com/pret/pokefirered)）

| 本地文件 | 原路径 | 尺寸 | 字节 | 用途 |
|---|---|---:|---:|---|
| `districts/frlg_pokemon_center.png` | `buildings/pokemon_center.png` | 80×80 | 1,744 | 红顶 P.C. 医疗中心（`clinic`） |
| `districts/frlg_poke_mart.png` | `buildings/poke_mart.png` | 64×64 | 1,491 | 蓝顶 MART 友好商店（`shop`） |
| `districts/frlg_oaks_lab.png` | `buildings/oaks_lab.png` | 112×80 | 1,556 | 砖墙舷窗研究所 / 温室 / 化验所 |
| `districts/frlg_game_corner.png` | `buildings/game_corner.png` | 112×80 | 1,609 | 拱门商厦 / 市集 / 海味拍卖行 / 别院 |
| `districts/frlg_celadon_mansion.png` | `buildings/celadon_mansion.png` | 112×128 | 1,945 | 四层屋顶花坛公寓 / 学校 / 航海学院 |
| `districts/frlg_pokemon_tower.png` | `buildings/pokemon_tower.png` | 112×112 | 1,270 | 石塔地标 / 观测学舍 / 矿屋 / 灯塔哨 |
| `districts/frlg_pallet_house_red.png` | `buildings/pallet_house_red.png` | 80×80 | 910 | 红橙斜顶二层民居（左门） |
| `districts/frlg_viridian_house_garden.png` | `buildings/viridian_house_garden.png` | 80×64 | 1,236 | 绿顶花坛小屋 / 护林屋 / 花圃坊 |
| `districts/frlg_lavender_house_purple.png` | `buildings/lavender_house_purple.png` | 80×64 | 665 | 紫顶双门民居 / 宿舍 |
| `districts/frlg_wooden_lodge.png` | `buildings/wooden_lodge.png` | 80×48 | 853 | 蓝顶木屋 / 护林站 / 渔港干货铺 |

### 丰缘《绿宝石》（`main:public/assets/maps/gen3-hoenn-emerald/buildings/`，来源 [pret/pokeemerald](https://github.com/pret/pokeemerald)）

| 本地文件 | 原路径 | 尺寸 | 字节 | 用途 |
|---|---|---:|---:|---|
| `districts/em_birch_lab.png` | `buildings/birch_lab.png` | 112×80 | 1,677 | 圆顶观测 / 采样站 / 考古站 / 选矿厂 |
| `districts/em_dewford_gym.png` | `buildings/dewford_gym.png` | 96×80 | 1,407 | 金顶钢蓝道馆 / 警局 / 稽查署 / 检查站 |
| `districts/em_littleroot_house_player.png` | `buildings/littleroot_house_player.png` | 80×80 | 1,647 | 棕瓦木构二层民居 / 工棚 / 水手公寓（右门） |
| `districts/em_littleroot_house_rival.png` | `buildings/littleroot_house_rival.png` | 80×80 | 1,663 | 棕瓦木构二层民居（左门） |
| `districts/em_oldale_house_a.png` | `buildings/oldale_house_a.png` | 64×64 | 814 | 紧凑原木石砌小屋 / 矿工宿舍 / 渔舍 |

### 审查淘汰项（未拷入）

- **宽超 128px / 混杂地面背景或非独立立面**：`department_store.png`（144×160）、`silph_co.png`（144×240）、`cerulean_house_blue.png`（含草地栅栏背景）、`gatehouse_city.png` / `gatehouse_forest.png`（含沙路与树篱背景）、`slateport_oceanic_museum.png`（208×112 含河道草地）、`slateport_shipyard.png`（192×176 纯货摊地面）、`sootopolis_gym.png`（176×160 含水域岩岸）、`sootopolis_white_house.png`（96×96 含岩壁且实为商店）、`mossdeep_space_center.png`（160×96 含大面积沙地）、`lavaridge_hot_springs.png`（温泉地面切片）、`fortree_gym.png` / `fortree_treehouse_a.png` / `fortree_treehouse_b.png`（含林木与相邻屋顶切片）。
- **透明底异常 / 残缺 / 无正门 / 重复**：`viridian_house_green.png`（顶部含不透明浅灰底边）、`frlg/gym.png`（顶部 1px 灰条且底部含绿草簇）、`bike_shop.png`（底部双暗口门沿模糊）、`celadon_house.png` / `saffron_house_yellow.png`（无正门）、`em/pokemart.png`（右上角含树叶切片）、`em/pokemon_center.png`（边缘含绿色杂点）、`em/dewford_hall.png`（几乎全透明残缺）、`em/oldale_house_b.png`（与 `oldale_house_a.png` SHA-256 完全相同）。

## R38Art2 人类训练家行走精灵（`aurora/frlg/trainers/`，PE-044）

以下 4 张四向行走图均通过 `git show main:...` 从本仓库 `main@d065ce355bd0ffc70162f0279a736da26621785e` 逐字节二进制保真提取自 `public/assets/maps/gen3-kanto-frlg/trainers/`（来源 [pret/pokefirered](https://github.com/pret/pokefirered)），未裁切改绘、未重编码；运行时由 `aurora/trainer38.js` 按逐帧实测紧包围盒贴脚绘制（整数 2× 缩放，零上下漂浮）。

| 本地文件 | 原路径 | 尺寸 | 字节 | `variant` / 用途 |
|---|---|---:|---:|---|
| `trainers/red.png` | `trainers/red.png` | 48×128 | 2,503 | `0` 默认主角：赤红（Red） |
| `trainers/leaf.png` | `trainers/leaf.png` | 48×128 | 2,089 | `1` 主角 / 队友：碧蓝 / 叶子（Leaf） |
| `trainers/cooltrainer_m.png` | `trainers/cooltrainer_m.png` | 48×128 | 2,358 | `2` 队友：精英训练家男（Cooltrainer M） |
| `trainers/cooltrainer_f.png` | `trainers/cooltrainer_f.png` | 48×128 | 2,356 | `3` 队友：精英训练家女（Cooltrainer F） |
