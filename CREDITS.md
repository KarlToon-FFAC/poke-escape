# 素材署名与许可声明 (Asset Credits & Licenses)

本项目《宝可梦搜打撤：翠叶林湾》(Poké Escape) 为免费、非营利性质的粉丝同人学习与试玩作品，严禁任何商业变现。如版权方提出要求，将立即配合下架相关素材。

## 1. 地形瓦片与场景角色精灵

| 素材包 | 作者 / 来源 | 许可协议 | 仓库内路径 |
|---|---|---|---|
| **Zelda-like tilesets and sprites** | ArMM1998 ([OpenGameArt](https://opengameart.org/content/zelda-like-tilesets-and-sprites)) | **CC0 1.0 (Public Domain)** | `public/assets/tilesets/overworld.png`, `public/assets/tilesets/objects.png`, `public/assets/sprites/trainer.png`, `public/assets/sprites/merchant_*.png` (调色衍生) |
| **Free Sample 16×16 Pixel Forest Tileset** | inkBubi ([OpenGameArt](https://opengameart.org/content/free-sample-16x16-pixel-forest-tileset-%E2%80%93-top-down-rpg-style)) | **CC0 1.0 (Public Domain)** | `public/assets/tilesets/forest_trees.png` |
| **宝可梦路线补件与藏身处建筑像素图** | 本项目自绘（同色板 16×16 / 48×48 像素艺术） | **MIT (本项目开源)** | `public/assets/tilesets/poke_extras.png`, `public/assets/tilesets/hideout_buildings.png` |

## 2. 宝可梦大地图行走精灵

| 素材包 | 作者 / 来源 | 许可协议 | 覆盖物种 (Gen 1) |
|---|---|---|---|
| **PMD SpriteCollab** | PMDCollab 社区贡献者 ([GitHub](https://github.com/PMDCollab/SpriteCollab) · [图鉴站](https://sprites.pmdcollab.org/)) | **CC BY-NC 4.0** (署名-非商业性使用) | **Gen 1 全部 151 只关都宝可梦**（全国图鉴 `0001` 妙蛙种子 – `0151` 梦幻，含小火龙 `0004`、杰尼龟 `0007` 及全部进化链）的大地图走动精灵 `Walk-Anim.png` + `AnimData.xml`（`public/assets/pmd/<4位编号>/`） |

## 3. 版权与免责声明

Pokémon / 宝可梦及相关角色名称与形象版权归 Nintendo / Creatures Inc. / GAME FREAK inc. / The Pokémon Company 所有。本项目与上述版权方无任何官方关联，仅限非营利技术与玩法演示。

## 4. 新增开源像素图集与官方道具像素图标

| 素材包 | 作者 / 来源 | 许可协议 | 仓库内路径 |
|---|---|---|---|
| **Ninja Adventure Asset Pack** | Pixel-boy & AAA ([Itch.io](https://pixel-boy.itch.io/ninja-adventure-asset-pack) / GitHub CC0 镜像) | **CC0 1.0 (Public Domain)** | `public/assets/tilesets/ninja/*.png` 及统一拼装生成的 `overworld.png`、`poke_extras.png`、`hideout_buildings.png` |
| **PokeAPI Official Item Sprites** | PokeAPI / PokéSprite 社区 ([GitHub PokeAPI/sprites](https://github.com/PokeAPI/sprites)) | **MIT / 社区非营利素材库**（原形象版权归 Pokémon 官方） | `public/assets/items/*.png`（54 种全套精灵球、树果药剂、进化石、素材与封印房卡像素图） |

## 5. 音频素材（BGM 背景音乐与全套交互/战斗 SFX）

所有音频均为实采开源 CC0 素材经 `ffmpeg` 轻量化转码为全端兼容 MP3（兼容桌面浏览器、iOS Safari 与 Android Chrome），总包体约 2.9 MB。

| 素材包 | 作者 / 来源 | 许可协议 | 仓库内路径与用途 |
|---|---|---|---|
| **Ninja Adventure Asset Pack (Musics & Sounds)** | Pixel-boy & AAA ([Itch.io](https://pixel-boy.itch.io/ninja-adventure-asset-pack) · [GitHub](https://github.com/pixel-boy/NinjaAdventure)) | **CC0 1.0 (Public Domain)** | `public/assets/audio/bgm/` 全部 4 首循环 BGM（`hideout.mp3` ← `4 - Village`、`raid.mp3` ← `1 - Adventure Begin`、`battle_wild.mp3` ← `17 - Fight`、`battle_boss.mp3` ← `24 - Final Area`）；`public/assets/audio/sfx/` 遭遇/胜负短曲与战斗/探索/UI 音效（`encounter_stinger`, `victory_fanfare`, `extract_success`, `wipe_defeat`, `ledge_jump`, `item_pickup`, `boss_key_unlock`, `build_demolish`, `craft_complete`, `shop_coin`, `heal_chime`, `ui_confirm`, `ui_cancel`, `move_launch`, `hit_normal`, `hit_super`, `hit_resist`, `hit_crit`, `shield_deploy`, `ball_throw`, `capture_success`） |
| **Kenney Interface Sounds** | Kenney ([Kenney.nl](https://kenney.nl/assets/interface-sounds)) | **CC0 1.0 (Public Domain)** | `public/assets/audio/sfx/` 补给箱、撤离倒计时、背包与精灵球摇晃音效（`crate_open`, `extract_tick`, `bag_open`, `bag_move`, `ball_wobble`） |
| **Kenney Impact Sounds** | Kenney ([Kenney.nl](https://kenney.nl/assets/impact-sounds)) | **CC0 1.0 (Public Domain)** | `public/assets/audio/sfx/` 高草沙沙声、建筑放置与 Boss 护盾碎裂音效（`grass_rustle`, `build_place`, `shield_break`） |
| **Kenney Digital Audio** | Kenney ([Kenney.nl](https://kenney.nl/assets/digital-audio)) | **CC0 1.0 (Public Domain)** | `public/assets/audio/sfx/` 坐骑切换、捕获逃脱、升级与逃跑音效（`mount_switch`, `capture_fail`, `level_up`, `flee`） |

## GBA FireRed / LeafGreen (FRLG) Local Overworld & Building Tilesets (`public/assets/frlg/`)
- **Source**: [pret/pokefirered](https://github.com/pret/pokefirered) (`data/tilesets/primary/general/` and `data/tilesets/secondary/{pallet_town,viridian_city,cerulean_city,celadon_city}/`)
- **Assets**: `overworld.png`, `poke_extras.png`, `hideout_buildings.png` (64×64 authentic P.C., MART, Kanto houses, Oak's Lab, Gym, Workshop & Tower), built deterministically via `scripts/build_frlg_assets.py`.
- **Usage**: 100% local repository assets loaded via `import.meta.env.BASE_URL`, zero external image hotlinks. Non-commercial fan project; original Pokémon sprites, tiles, and trademarks belong to Nintendo / Game Freak / Creatures Inc.

## PMD SpriteCollab Overworld Walking Sprites (`public/assets/pmd/`)
- **Source**: [PMDCollab/SpriteCollab](https://github.com/PMDCollab/SpriteCollab)
- **Assets**: **All 151 Gen 1 (Kanto) species, national dex `0001`–`0151`**, localized in `public/assets/pmd/<4-digit-dexId>/{Walk-Anim.png,AnimData.xml}` with pixel-measured `footBottomRow` & `footOriginY` generated into `src/game/assets/pmdManifest.ts` (imported by `src/game/assets/pmdRegistry.ts`).
- **Sync script**: `node scripts/sync_pmd_assets.mjs --from 1 --to 151` (idempotent, 8 concurrent downloads, 3 retries). Extend to later generations with e.g. `node scripts/sync_pmd_assets.mjs --from 152 --to 251` (Gen 2) or `node scripts/sync_pmd_assets.mjs --ids 152,155,158`; add `--force` to re-download.
- **Loading**: 100% local via `${import.meta.env.BASE_URL}assets/pmd/<4-digit-dexId>/Walk-Anim.png`, zero external hotlinks.
