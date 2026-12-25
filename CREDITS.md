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
| **PMD SpriteCollab** | PMDCollab 社区贡献者 ([GitHub](https://github.com/PMDCollab/SpriteCollab) · [图鉴站](https://sprites.pmdcollab.org/)) | **CC BY-NC 4.0** (署名-非商业性使用) | **Gen 1–Gen 5 共 635 只宝可梦**按世代分目录入库：`public/assets/pmd/gen1/`（`0001–0151`，151/151 完整）、`gen2/`（`0152–0251`，100/100 完整）、`gen3/`（`0252–0386`，135/135 完整）、`gen4/`（`0387–0493`，107/107 完整）、`gen5/`（`0494–0649`，142/156；上游 SpriteCollab 缺失 13 只：`0514, 0516, 0520, 0522, 0523, 0538, 0558, 0564, 0565, 0591, 0592, 0616, 0626`，另 `0618` 仅含 Idle 无 Walk 动画已跳过） |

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

## 6. itch.io 像素地图素材包（仅入库备用，尚未接入现有地图代码）

以下两套素材包于 2026-12-25 通过 itch.io 官方免费 / PWYW（Name your own price，最低 $0）下载流程获取，完整解压入库，仅作素材储备；现有线上 FRLG 地图代码未做任何替换。两个压缩包内均未附带单独的 LICENSE/README 文件，授权条款以下载页面原文与 itch.io「Asset license」字段为准。

| 素材包 | 作者 / 来源 | 许可协议 | 仓库内路径 |
|---|---|---|---|
| **Free 16x16 Puny World Tileset**（`PUNY_WORLD_v1.zip`，109 kB；页面另提供的单独文件 `punyworld-overworld-tileset.png` 与 zip 内同名文件 SHA-256 完全一致，未重复入库） | Kurt Gabriel Sotelo（itch.io 页面署名 Shade / merchant-shade）· [merchant-shade.itch.io/16x16-puny-world](https://merchant-shade.itch.io/16x16-puny-world) | **CC0 1.0 Universal (Public Domain)** | `public/assets/tilesets/puny-world/`（7 个文件，211,173 字节） |
| **Serene Village - revamped - RPG Tileset [16x16]**（`Serene_Village_revamped_v1.9.zip`，622 kB，PWYW 免费下载） | LimeZu · [limezu.itch.io/serenevillagerevamped](https://limezu.itch.io/serenevillagerevamped) | **CC BY 4.0**（须署名，见下） | `public/assets/tilesets/serene-village/`（31 个文件，680,253 字节） |

### Free 16x16 Puny World Tileset — 原版授权条款（页面原文要点）
- itch.io「Asset license」字段：Creative Commons Zero v1.0 Universal；页面小节标题「LICENSE (CC0)」。
- "Feel free to use this for your game (commercially or not)."
- "Feel free to creatively modify these sprites however you like."
- "You are allowed to create Variations/DLCs of this asset pack and even sell it as your own :)"
- "No need to give me credit but I would appreciate it :D"
- 内容：16×16 草地、树木、高差、土路、河流/海水（含动画）、建筑、资源点等；`Tiled/` 内含 Tiled 图块集 `punyworld-overworld-tiles.tsx` 与 5 张示例地图 `samplemap1–5.tmj`。

### Serene Village - revamped - RPG Tileset [16x16] — 原版授权条款
- 页面「License:」处链接至 CC BY 4.0 图标（https://creativecommons.org/licenses/by/4.0/）；itch.io「Asset license」字段：Creative Commons Attribution v4.0 International。
- 页面标注「Totally Free」，下载方式为「Name your own price」，可选择「No thanks, just take me to the downloads」免费获取。
- CC BY 4.0 要求：可自由共享与改编（含商业用途），但必须**署名**（标明作者 LimeZu、来源链接与许可协议链接），若有修改需注明已修改；不得附加额外法律或技术限制。
- 署名格式："Serene Village - revamped - RPG Tileset [16x16]" by LimeZu (https://limezu.itch.io/serenevillagerevamped), licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).
- 页面备注预览图中的角色来自作者的 Modern Interiors 素材包；本次下载的 zip 内不含角色文件。
- 内容：`Serene_Village_16x16/32x32/48x48.png` 主图集，`Animated stuff/`（篝火、门、水波 GIF+PNG），`Construct 3/` 自动图块，`RPG_MAKER_MV/`、`RPG_MAKER_VX_ACE/`、`RPG_MAKER_XP/` 各引擎格式图集。

## 7. 完整道具图标库与属性 / 状态 / UI 图标库

| 素材 | 作者 / 来源 | 许可协议 | 仓库内路径 |
|---|---|---|---|
| **PokeAPI 官方道具像素图标（完整精选目录）** | PokeAPI / PokéSprite 社区（[GitHub PokeAPI/sprites](https://github.com/PokeAPI/sprites) `sprites/items/`） | 社区素材库（原形象版权归 Pokémon 官方所有；本项目为免费非营利同人作品） | `public/assets/items/*.png`：共 **295** 个 PNG（原有 54 个保持不变 + 新增 241 个），涵盖全部精灵球、药品/营养剂、经典树果、进化石与进化道具、携带道具（含 18 属性强化道具）、宝物/化石/碎片、重要物品、18 属性 TM；分类索引见 `public/assets/items/INDEX.md` |
| **Pokémon Type SVG Icons（18 属性图标）** | duiker101（[GitHub duiker101/pokemon-type-svg-icons](https://github.com/duiker101/pokemon-type-svg-icons)） | 仓库**未附带 LICENSE 文件**，GitHub 未检测到许可；README 写明 “Very simple set of SVG icons for Pokemon types for any use.”（任务说明中记为 MIT，但仓库内无法核实，故按 README 原文记录） | `public/assets/ui-icons/types/*.svg`（18 个） |
| **Ninja Adventure Asset Pack（状态与 UI 像素图标）** | Pixel-boy & AAA（[itch.io](https://pixel-boy.itch.io/ninja-adventure-asset-pack)） | **CC0 1.0 Universal (Public Domain)**（素材包内 `LICENSE.txt` 原文为 “CC0 1.0 Universal”） | `public/assets/ui-icons/status/*.png`（10 个：psn / tox / brn / par / slp / frz / fnt / physical / special / status）、`public/assets/ui-icons/ui/*.png`（20 个：heart、coin、backpack、chest、key、compass、sword、shield、star、settings、music、sound 等）；索引见 `public/assets/ui-icons/INDEX.md` |

- 同步脚本：`node scripts/sync_item_assets.mjs`（默认精选全目录 + UI 图标，幂等跳过已有文件）；`--all` 拉取 PokeAPI `sprites/items/` 下全部 2,258 个扁平 PNG；`--items a,b` 指定 slug；`--force` 强制重下；`--concurrency 12`；`--dry-run`；`--skip-ui`；`--ninja-pack <zip>` 从官方 itch.io 素材包 zip 重新提取状态/UI 图标。
- 命名说明：PokeAPI 中极光船票的文件名为 `auroraticket.png`（非 `aurora-ticket`），本地沿用 PokeAPI slug 以保持与现有文件命名一致。
- 同包替代说明：Ninja Adventure 素材包内没有指南针与齿轮图标，`ui/compass.png` 使用同包“视野之眼”（`Items/Symbol/Vision.png`），`ui/settings.png` 使用同包“修理工具”（`Items/Equipment/Tool/Repair.png`），以保持同一画师、同一像素风格。

## 8. 音频库扩充（Gen 1 叫声 + 扩展 CC0 BGM / SFX 曲库）

本次在保留原有 4 首 BGM 与 33 个 SFX 文件（路径与内容均未改动）的前提下，扩充 `public/assets/audio/`，完整清单见 [`public/assets/audio/INDEX.md`](public/assets/audio/INDEX.md)。新增文件目前作为素材储备入库，尚未接入 `src/audio/audioManager.ts` 的播放逻辑。

| 素材包 | 作者 / 来源 | 许可协议 | 仓库内路径与用途 |
|---|---|---|---|
| **PokeAPI/cries** | PokeAPI 社区 ([GitHub PokeAPI/cries](https://github.com/PokeAPI/cries)) | 社区素材库（原始叫声版权归 Nintendo / Creatures Inc. / GAME FREAK inc. 所有） | `public/assets/audio/cries/0001.ogg`–`0151.ogg`：Gen 1 全部 151 只宝可梦叫声（OGG Vorbis 原文件）。由 `scripts/sync_pokemon_cries.mjs` 批量拉取：首选 `cries/pokemon/latest/{id}.ogg`，缺失或非 OGG 时回退 `legacy/{id}.ogg`（`0025.ogg` 皮卡丘因 `latest/25.ogg` 实为 MP3 数据而使用 legacy 版本）。日后扩充 Gen 2–9 可执行如 `node scripts/sync_pokemon_cries.mjs --ids 152-251` |
| **Ninja Adventure Asset Pack (Musics & Jingles)** | Pixel-boy & AAA ([Itch.io](https://pixel-boy.itch.io/ninja-adventure-asset-pack)) | **CC0 1.0 (Public Domain)** | `public/assets/audio/bgm/` 新增 18 首（ffmpeg 转码为 96 kbps 立体声 MP3）：`town_camp` ← `33 - Calm Village`、`cave_deep` ← `2 - The Cave`、`cave_ruins` ← `30 - Ruins`、`beach_water` ← `18 - Aquatic`、`night_tension` ← `10 - Dark Castle`、`shop_center` ← `27 - Chill`、`boss_alpha` ← `34 - Fight`、`extract_countdown` ← `28 - Tension`、`forest_deep` ← `37 - Dark Forest`、`sanctum_mystic` ← `12 - Temple`、`title_theme` ← `38 - Intro`、`route_peaceful` ← `5 - Peaceful`、`dungeon_crypt` ← `21 - Dungeon`、`jingle_victory` ← `Jingles/Success3`、`jingle_capture` ← `Jingles/Secret1`、`jingle_heal` ← `Jingles/Success2`、`jingle_evolve_levelup` ← `Jingles/LevelUp2`、`jingle_game_over` ← `Jingles/GameOver2` |
| **Ninja Adventure Asset Pack (Sounds)** | Pixel-boy & AAA ([Itch.io](https://pixel-boy.itch.io/ninja-adventure-asset-pack)) | **CC0 1.0 (Public Domain)** | `public/assets/audio/sfx/` 新增（64 kbps 单声道 MP3）：`loot_rare_chime` ← `Bonus/Bonus`、`extract_beacon` ← `Alert/Alert5`、`weather_wind` ← `Ambient/Wind2`、`status_poison` ← `Elemental/Bubble2`、`status_burn` ← `Elemental/Fire`、`status_sleep` ← `Magic & Skill/Spirit`、`ball_bounce` ← `Jump & Bounce/Bounce`、`shiny_sparkle` ← `Bonus/Bonus3`、`boss_roar` ← `Elemental/Explosion6`（降调 0.62× 处理） |
| **Kenney RPG Audio** | Kenney ([OpenGameArt 镜像](https://opengameart.org/content/50-rpg-sound-effects) · [Kenney.nl](https://kenney.nl/assets/rpg-audio)) | **CC0 1.0 (Public Domain)** | `public/assets/audio/sfx/`：`door_open` ← `doorOpen_1`、`door_close` ← `doorClose_1`、`coin_trade` ← `handleCoins`、`ball_click_lock` ← `metalClick` |
| **Kenney Interface Sounds** | Kenney ([Kenney.nl](https://kenney.nl/assets/interface-sounds) · [OpenGameArt 镜像](https://opengameart.org/content/interface-sounds)) | **CC0 1.0 (Public Domain)** | `public/assets/audio/sfx/` 新增：`pc_click` ← `click_001`、`keycard_swipe` ← `switch_002` |
| **Kenney Impact Sounds** | Kenney ([Kenney.nl](https://kenney.nl/assets/impact-sounds)) | **CC0 1.0 (Public Domain)** | `public/assets/audio/sfx/` 新增：`step_grass` ← `footstep_grass_002`、`step_sand` ← `footstep_snow_000`（包内无专用沙地步，取颗粒感相近者）、`step_stone` ← `footstep_concrete_000`、`step_wood_bridge` ← `footstep_wood_000`、`workshop_forge` ← `impactMining_002`、`status_freeze` ← `impactGlass_light_001` |
| **Kenney Digital Audio** | Kenney ([Kenney.nl](https://kenney.nl/assets/digital-audio)) | **CC0 1.0 (Public Domain)** | `public/assets/audio/sfx/` 新增：`pc_boot` ← `powerUp5`、`stat_up` ← `powerUp2`、`stat_down` ← `phaserDown1`、`status_paralyze` ← `zap1`、`faint_drop` ← `lowThreeTone` |

## 9. GBA《火红/叶绿》(FRLG) 全量 PNG 资产库（`public/assets/maps/gen3-kanto-frlg/`）

- **来源仓库**：[pret/pokefirered](https://github.com/pret/pokefirered)（开源 GBA《Pokémon FireRed / LeafGreen》反编译工程）
- **确定性导出脚本**：`scripts/export_frlg_library.py`（纯 Python + Pillow，基于 `src/data/tilesets/{headers,graphics,metatiles}.h`、`data/layouts/layouts.json` 与 `src/data/object_events/object_event_graphics_info.h` 解析官方 4bpp 瓦片与 JASC-PAL 调色板）
- **目录构成（共 119 个优化后 PNG + 1 份 `INDEX.md`，总计约 0.84 MB）**：
  - `public/assets/maps/gen3-kanto-frlg/tilesets/`（64 张 PNG）：全部 2 个 `primary` 主图集（`general`、`building`）与全部 62 个有效 `secondary` 关都城镇/野外/洞窟/室内/七岛瓦片集，按官方 primary/secondary 搭配规则与调色板 slot 0–12 拼合；
  - `public/assets/maps/gen3-kanto-frlg/buildings/`（22 张 PNG）：关都标志性独立建筑透明切图（红顶 P.C、蓝顶 MART、各色关都民居、大木研究所、道馆、宝可梦塔、玉虹百货、玉虹大厦、游戏城、西尔佛大楼、城市与森林闸口、2 号道路小屋、圣安奴号码头卡车）与 `outdoor_props.png` 室外道具合集；
  - `public/assets/maps/gen3-kanto-frlg/trainers/`（33 张 PNG）：主角赤红（`red.png`）、碧蓝（`leaf.png`）及 31 位常用关都 NPC（大木博士、青绿、妈妈、乔伊、警察/君莎、火箭队男女、店员、钓鱼佬、短裤小子、登山男、迷你裙少女、露营少年、野餐少女、科学家、暴走族、绅士、大姐姐、老爷爷/老奶奶、泳装男女、捕虫少年、水手、空手道王、精英训练家、道馆向导、小刚、小霞、坂木）官方调色板四向精灵图；
  - `public/assets/maps/gen3-kanto-frlg/INDEX.md`：完整文件清点（尺寸、体积、来源与用途）。
- **版权声明**：本资产库仅限非营利粉丝同人项目学习与地图扩建使用，严禁任何商业用途；Pokémon / 宝可梦原作图像、瓦片与商标版权归 Nintendo / Creatures Inc. / GAME FREAK inc. / The Pokémon Company 所有。


## 10. 多世代素材扩充与按世代 / 类别整理（Gen 1–5 战斗立绘与叫声、PokeAPI 全量道具图标）

本次在不改动任何已有素材内容的前提下（原有文件仅按新目录结构移动位置，字节内容不变），扩充并按「世代 / 类别」重新整理以下素材库：

| 素材 | 作者 / 来源 | 许可协议 | 仓库内路径与构成 |
|---|---|---|---|
| **Gen 5 黑白动态 / 静态战斗立绘与 Gen 7 队伍小图标（Gen 1–5，#001–#649）** | PokeAPI / PokéSprite 社区（[GitHub PokeAPI/sprites](https://github.com/PokeAPI/sprites)） | 社区素材库（原形象版权归 Nintendo / Creatures Inc. / GAME FREAK inc. 所有；本项目为免费非营利同人作品） | `public/assets/battle-sprites/gen{N}/{subdir}/{id}.gif` 或 `.png`：按全国图鉴世代分为 `gen1/`（#001–#151）、`gen2/`（#152–#251）、`gen3/`（#252–#386）、`gen4/`（#387–#493）、`gen5/`（#494–#649）；每个 `gen{N}/` 下含 7 个子目录 `front/`、`back/`、`front-shiny/`、`back-shiny/`、`front-static/`、`back-static/`、`icon/`。共 **649 只 × 7 = 4,543** 个文件（原 Gen 1 的 1,057 个由旧扁平目录迁入 `gen1/`，原 `shiny-front/`、`shiny-back/` 分别更名为 `front-shiny/`、`back-shiny/`；新增 Gen 2–5 共 3,486 个）。旧扁平目录已删除。 |
| **宝可梦叫声（Gen 1–5，#0001–#0649）** | PokeAPI 社区（[GitHub PokeAPI/cries](https://github.com/PokeAPI/cries)） | 社区素材库（原始叫声版权归 Nintendo / Creatures Inc. / GAME FREAK inc. 所有） | `public/assets/audio/cries/gen{N}/{NNNN}.ogg`：`gen1/` 151、`gen2/` 100、`gen3/` 135、`gen4/` 107、`gen5/` 156，共 **649** 个 OGG Vorbis 原文件（新增 Gen 2–5 共 498 个）。648 个来自 `latest/`，仅 `gen1/0025.ogg`（皮卡丘）回退使用 `legacy/`。旧扁平 `cries/*.ogg` 已迁入对应世代目录。 |
| **PokeAPI 全量道具图标** | PokeAPI / PokéSprite 社区（[GitHub PokeAPI/sprites](https://github.com/PokeAPI/sprites) `sprites/items/`）；类别与首次出现世代依据 [PokeAPI/pokeapi](https://github.com/PokeAPI/pokeapi) `data/v2/csv` | 社区素材库（原形象版权归 Pokémon 官方所有） | `public/assets/items/`：共 **2,258** 个 PNG。游戏引用的核心道具保留在根目录 `public/assets/items/{slug}.png`（原有 54 个核心道具 + 战斗道具表引用的 `hyper-potion.png`，共 55 个）；其余 2,203 个按类别放入 `balls/`（31）、`medicine/`（107）、`berries/`（45）、`evolution/`（126）、`held/`（260）、`treasures/`（447）、`key-items/`（268）、`tms/`（358）、`other/`（561）。分类与世代索引见 `public/assets/items/INDEX.md`。 |

- 同步脚本：
  - `node scripts/sync_pokemon_assets.mjs --ids 152-649`：写入 `battle-sprites/gen{N}/{subdir}/`，遇到旧扁平文件会自动迁移；
  - `node scripts/sync_pokemon_cries.mjs --ids 152-649`：写入 `audio/cries/gen{N}/`，遇到旧扁平文件会自动迁移；
  - `node scripts/sync_item_assets.mjs --all --skip-ui`：按 `scripts/item_asset_categories.json`（slug → 类别、首次出现世代）写入根目录或对应类别子目录，并把遗留在根目录的非核心道具迁移到类别目录。
- 运行时代码路径：`dexToGen(dexId)` 与 `battleSpriteRelPath()` 导出在 `src/ui/battle/battleAssets.ts`，`src/ui/battle/`、`src/ui/App.tsx`、`src/ui/HideoutModals.tsx` 与 `src/game/state/coreAdapter.ts` 均通过它们解析 `battle-sprites/gen{N}/...` 路径。叫声目前尚未接入运行时播放逻辑。
- 兜底情况：Gen 2–5 战斗立绘 3,486 个文件全部来自首选源，未使用 Showdown / Gen 8 图标等兜底源，无缺失编号。

## 11. GBA《宝可梦 绿宝石》(Gen 3 丰缘) 全量 PNG 资产库（`public/assets/maps/gen3-hoenn-emerald/`）

- **来源仓库**：[pret/pokeemerald](https://github.com/pret/pokeemerald)（开源 GBA《Pokémon Emerald》反编译工程）
- **确定性导出脚本**：`scripts/export_emerald_library.py`（严格依据 `include/fieldmap.h` 实证常量 `NUM_TILES_IN_PRIMARY=512`、`NUM_METATILES_IN_PRIMARY=512`、`NUM_PALS_IN_PRIMARY=6`，解析 `data/layouts/layouts.json` 与 `src/data/object_events/object_event_graphics_info.h` 拼合官方 4bpp 瓦片与 JASC-PAL 调色板）
- **目录构成（共 134 个优化 PNG + 1 份 `INDEX.md`，净体积约 1.43 MB）**：
  - `public/assets/maps/gen3-hoenn-emerald/tilesets/`（73 张 PNG）：全部 3 套 `primary`（`general`、`building`、`secret_base`）与 70 套有效 `secondary` 丰缘城镇/海滩/雨林/火山灰/沙漠/水下/洞窟/6 色系秘密基地/对战开拓区/室内瓦片集；
  - `public/assets/maps/gen3-hoenn-emerald/buildings/`（19 张 PNG）：丰缘红顶 P.C、蓝顶 MART、未白镇民居与小田卷研究所、古辰镇民居、茵郁市树屋与道馆、武斗镇道馆、凯那市海洋博物馆与造船厂、琉璃市白石民居与道馆、釜炎镇温泉、绿岭市建筑及 `hoenn_outdoor_props.png`；
  - `public/assets/maps/gen3-hoenn-emerald/trainers/`（42 张 PNG）：主角祐树/小遥（行走+奔跑）、满充、小田卷博士、水舰队/熔岩队全员、8 位丰缘道馆馆主、四天王、大吾/米可利、乔伊、店员及常用丰缘 NPC 官方调色板四向行走精灵图；
  - `public/assets/maps/gen3-hoenn-emerald/INDEX.md`：完整文件清点表。
- **版权声明**：仅限非营利粉丝同人项目学习与地图扩建使用，严禁任何商业用途；Pokémon / 宝可梦原作版权归 Nintendo / Creatures Inc. / GAME FREAK inc. / The Pokémon Company 所有。

## 12. 跨世代训练家像素立绘库（`public/assets/trainers-all/`）

- **来源**：[Pokémon Showdown Trainer Sprites](https://play.pokemonshowdown.com/sprites/trainers/)（开源社区非营利训练家像素立绘库）
- **同步脚本**：`scripts/sync_trainer_assets.mjs`
- **目录构成（共 291 个透明 PNG + 1 份按世代分节 `INDEX.md`，净体积约 223.0 KB）**：
  - 按角色首发世代拆分至 `gen1/`（24 张）、`gen2/`（21 张）、`gen3/`（38 张）、`gen4/`（29 张）、`gen5/`（35 张）、`gen6/`（23 张）、`gen7/`（26 张）、`gen8/`（28 张）、`gen9/`（27 张）及 `other/`（41 张经典跨世代职业路人 NPC），涵盖历代主角、博士、馆主、四天王、冠军与火箭队/水舰队/熔岩队/银河队/等离子队/闪焰队/骷髅队/呐喊队/天星队等反派组织。
- **版权声明**：原角色版权归 Nintendo / Creatures Inc. / GAME FREAK inc. / The Pokémon Company 所有，仅限非营利粉丝同人使用。
