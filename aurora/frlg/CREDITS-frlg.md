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
