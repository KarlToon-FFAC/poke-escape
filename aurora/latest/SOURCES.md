# aurora/latest 来源与许可说明（PE-005U）

- **来源分支与范围**：`origin/main` 快进 `78f622a -> 3c0db10`（保留当前分支 `feat/aurora-rebuild@299eacc`，未切换或合并）
- **包含提交**：
  - `5bae4cd`（2026-12-25 18:39:12 +0800）：`feat(assets): sync full curated PokeAPI item icon library and type/status/UI icon library with batch script`
  - `3c0db10`（2026-12-25 18:41:55 +0800）：`feat(audio): add 151 Gen 1 cries, expanded CC0 BGM/SFX library and cries sync script`
- **提取原则**：仅提取仓库内新增美术、明确标注 **CC0 1.0** 的音乐与音效、及来源索引说明；**不执行**任何资源脚本，**未提取**受保护的宝可梦叫声与脚本代码。

## 1. 已提取目录与许可明细（共 336 个文件，10,331,700 字节，不含本文件）

| 目录 / 文件 | 数量 | 字节数 | 种类 | 作者 / 来源 | 许可协议 |
|---|---:|---:|---|---|---|
| `audio/bgm/*.mp3` | 18 | 9832124 | 授权音乐与短曲（MP3, 96 kbps 立体声） | Ninja Adventure Asset Pack（Pixel-boy & AAA） | **CC0 1.0 Universal (Public Domain)** |
| `audio/sfx/*.mp3` | 26 | 308094 | 明确可用音效（MP3, 64 kbps 单声道） | Ninja Adventure（9）+ Kenney RPG/Interface/Impact/Digital（17） | **CC0 1.0 Universal (Public Domain)** |
| `audio/INDEX.md` | 1 | 17679 | 音频清单（注：文内含 `cries/` 条目，但本目录**未提取** `cries/`） | 本仓库文档 | 仓库说明 |
| `ui-icons/status/*.png` | 10 | 13982 | 美术：状态/招式分类图标 | Ninja Adventure Asset Pack（Pixel-boy & AAA） | **CC0 1.0 Universal (Public Domain)** |
| `ui-icons/ui/*.png` | 20 | 24643 | 美术：通用 UI 图标 | Ninja Adventure Asset Pack（Pixel-boy & AAA） | **CC0 1.0 Universal (Public Domain)** |
| `ui-icons/types/*.svg` | 18 | 17477 | 美术：18 属性 SVG 图标 | duiker101/pokemon-type-svg-icons | **许可提醒**：上游仓库无 `LICENSE` 文件，README 写明 "for any use"，请集成方复核 |
| `ui-icons/INDEX.md` | 1 | 5828 | UI 图标库索引 | 本仓库文档 | 仓库说明 |
| `items/*.png` + `items/INDEX.md` | 242（241 PNG + 1 INDEX） | 111873 | 美术：新增道具像素图标（注：`INDEX.md` 为全量 295 项索引，本目录仅含新增 241 个） | PokeAPI/sprites `sprites/items/` | **同人合规提醒**：社区素材库，原形象版权归 Nintendo / Creatures Inc. / GAME FREAK inc. 所有；仅限个人免费非营利同人演示 |

## 2. 明确排除未提取项（共 154 项 diff）

- `public/assets/audio/cries/0001.ogg`–`0151.ogg`（**151 个，2,048,015 B**）：受保护的 Pokémon 官方原始叫声（非 CC0/MIT 授权音乐或音效），按规则排除，未复制进 `aurora/latest/`。
- `scripts/sync_item_assets.mjs`、`scripts/sync_pokemon_cries.mjs`（**2 个，35,330 B**）：可执行资源同步脚本，按规则不提取、不执行。
- `CREDITS.md`（**1 个修改文件**）：不重复放置全仓文档，新增第 7、8 节内容见下方摘录。

## 3. 原仓库 `CREDITS.md` 新增许可说明摘录（`78f622a..3c0db10`）

```diff
diff --git a/CREDITS.md b/CREDITS.md
index 14549c0..a0de48a 100644
--- a/CREDITS.md
+++ b/CREDITS.md
@@ -73,3 +73,29 @@ Pokémon / 宝可梦及相关角色名称与形象版权归 Nintendo / Creatures
 - 署名格式："Serene Village - revamped - RPG Tileset [16x16]" by LimeZu (https://limezu.itch.io/serenevillagerevamped), licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).
 - 页面备注预览图中的角色来自作者的 Modern Interiors 素材包；本次下载的 zip 内不含角色文件。
 - 内容：`Serene_Village_16x16/32x32/48x48.png` 主图集，`Animated stuff/`（篝火、门、水波 GIF+PNG），`Construct 3/` 自动图块，`RPG_MAKER_MV/`、`RPG_MAKER_VX_ACE/`、`RPG_MAKER_XP/` 各引擎格式图集。
+
+## 7. 完整道具图标库与属性 / 状态 / UI 图标库
+
+| 素材 | 作者 / 来源 | 许可协议 | 仓库内路径 |
+|---|---|---|---|
+| **PokeAPI 官方道具像素图标（完整精选目录）** | PokeAPI / PokéSprite 社区（[GitHub PokeAPI/sprites](https://github.com/PokeAPI/sprites) `sprites/items/`） | 社区素材库（原形象版权归 Pokémon 官方所有；本项目为免费非营利同人作品） | `public/assets/items/*.png`：共 **295** 个 PNG（原有 54 个保持不变 + 新增 241 个），涵盖全部精灵球、药品/营养剂、经典树果、进化石与进化道具、携带道具（含 18 属性强化道具）、宝物/化石/碎片、重要物品、18 属性 TM；分类索引见 `public/assets/items/INDEX.md` |
+| **Pokémon Type SVG Icons（18 属性图标）** | duiker101（[GitHub duiker101/pokemon-type-svg-icons](https://github.com/duiker101/pokemon-type-svg-icons)） | 仓库**未附带 LICENSE 文件**，GitHub 未检测到许可；README 写明 “Very simple set of SVG icons for Pokemon types for any use.”（任务说明中记为 MIT，但仓库内无法核实，故按 README 原文记录） | `public/assets/ui-icons/types/*.svg`（18 个） |
+| **Ninja Adventure Asset Pack（状态与 UI 像素图标）** | Pixel-boy & AAA（[itch.io](https://pixel-boy.itch.io/ninja-adventure-asset-pack)） | **CC0 1.0 Universal (Public Domain)**（素材包内 `LICENSE.txt` 原文为 “CC0 1.0 Universal”） | `public/assets/ui-icons/status/*.png`（10 个：psn / tox / brn / par / slp / frz / fnt / physical / special / status）、`public/assets/ui-icons/ui/*.png`（20 个：heart、coin、backpack、chest、key、compass、sword、shield、star、settings、music、sound 等）；索引见 `public/assets/ui-icons/INDEX.md` |
+
+- 同步脚本：`node scripts/sync_item_assets.mjs`（默认精选全目录 + UI 图标，幂等跳过已有文件）；`--all` 拉取 PokeAPI `sprites/items/` 下全部 2,258 个扁平 PNG；`--items a,b` 指定 slug；`--force` 强制重下；`--concurrency 12`；`--dry-run`；`--skip-ui`；`--ninja-pack <zip>` 从官方 itch.io 素材包 zip 重新提取状态/UI 图标。
+- 命名说明：PokeAPI 中极光船票的文件名为 `auroraticket.png`（非 `aurora-ticket`），本地沿用 PokeAPI slug 以保持与现有文件命名一致。
+- 同包替代说明：Ninja Adventure 素材包内没有指南针与齿轮图标，`ui/compass.png` 使用同包“视野之眼”（`Items/Symbol/Vision.png`），`ui/settings.png` 使用同包“修理工具”（`Items/Equipment/Tool/Repair.png`），以保持同一画师、同一像素风格。
+
+## 8. 音频库扩充（Gen 1 叫声 + 扩展 CC0 BGM / SFX 曲库）
+
+本次在保留原有 4 首 BGM 与 33 个 SFX 文件（路径与内容均未改动）的前提下，扩充 `public/assets/audio/`，完整清单见 [`public/assets/audio/INDEX.md`](public/assets/audio/INDEX.md)。新增文件目前作为素材储备入库，尚未接入 `src/audio/audioManager.ts` 的播放逻辑。
+
+| 素材包 | 作者 / 来源 | 许可协议 | 仓库内路径与用途 |
+|---|---|---|---|
+| **PokeAPI/cries** | PokeAPI 社区 ([GitHub PokeAPI/cries](https://github.com/PokeAPI/cries)) | 社区素材库（原始叫声版权归 Nintendo / Creatures Inc. / GAME FREAK inc. 所有） | `public/assets/audio/cries/0001.ogg`–`0151.ogg`：Gen 1 全部 151 只宝可梦叫声（OGG Vorbis 原文件）。由 `scripts/sync_pokemon_cries.mjs` 批量拉取：首选 `cries/pokemon/latest/{id}.ogg`，缺失或非 OGG 时回退 `legacy/{id}.ogg`（`0025.ogg` 皮卡丘因 `latest/25.ogg` 实为 MP3 数据而使用 legacy 版本）。日后扩充 Gen 2–9 可执行如 `node scripts/sync_pokemon_cries.mjs --ids 152-251` |
+| **Ninja Adventure Asset Pack (Musics & Jingles)** | Pixel-boy & AAA ([Itch.io](https://pixel-boy.itch.io/ninja-adventure-asset-pack)) | **CC0 1.0 (Public Domain)** | `public/assets/audio/bgm/` 新增 18 首（ffmpeg 转码为 96 kbps 立体声 MP3）：`town_camp` ← `33 - Calm Village`、`cave_deep` ← `2 - The Cave`、`cave_ruins` ← `30 - Ruins`、`beach_water` ← `18 - Aquatic`、`night_tension` ← `10 - Dark Castle`、`shop_center` ← `27 - Chill`、`boss_alpha` ← `34 - Fight`、`extract_countdown` ← `28 - Tension`、`forest_deep` ← `37 - Dark Forest`、`sanctum_mystic` ← `12 - Temple`、`title_theme` ← `38 - Intro`、`route_peaceful` ← `5 - Peaceful`、`dungeon_crypt` ← `21 - Dungeon`、`jingle_victory` ← `Jingles/Success3`、`jingle_capture` ← `Jingles/Secret1`、`jingle_heal` ← `Jingles/Success2`、`jingle_evolve_levelup` ← `Jingles/LevelUp2`、`jingle_game_over` ← `Jingles/GameOver2` |
+| **Ninja Adventure Asset Pack (Sounds)** | Pixel-boy & AAA ([Itch.io](https://pixel-boy.itch.io/ninja-adventure-asset-pack)) | **CC0 1.0 (Public Domain)** | `public/assets/audio/sfx/` 新增（64 kbps 单声道 MP3）：`loot_rare_chime` ← `Bonus/Bonus`、`extract_beacon` ← `Alert/Alert5`、`weather_wind` ← `Ambient/Wind2`、`status_poison` ← `Elemental/Bubble2`、`status_burn` ← `Elemental/Fire`、`status_sleep` ← `Magic & Skill/Spirit`、`ball_bounce` ← `Jump & Bounce/Bounce`、`shiny_sparkle` ← `Bonus/Bonus3`、`boss_roar` ← `Elemental/Explosion6`（降调 0.62× 处理） |
+| **Kenney RPG Audio** | Kenney ([OpenGameArt 镜像](https://opengameart.org/content/50-rpg-sound-effects) · [Kenney.nl](https://kenney.nl/assets/rpg-audio)) | **CC0 1.0 (Public Domain)** | `public/assets/audio/sfx/`：`door_open` ← `doorOpen_1`、`door_close` ← `doorClose_1`、`coin_trade` ← `handleCoins`、`ball_click_lock` ← `metalClick` |
+| **Kenney Interface Sounds** | Kenney ([Kenney.nl](https://kenney.nl/assets/interface-sounds) · [OpenGameArt 镜像](https://opengameart.org/content/interface-sounds)) | **CC0 1.0 (Public Domain)** | `public/assets/audio/sfx/` 新增：`pc_click` ← `click_001`、`keycard_swipe` ← `switch_002` |
+| **Kenney Impact Sounds** | Kenney ([Kenney.nl](https://kenney.nl/assets/impact-sounds)) | **CC0 1.0 (Public Domain)** | `public/assets/audio/sfx/` 新增：`step_grass` ← `footstep_grass_002`、`step_sand` ← `footstep_snow_000`（包内无专用沙地步，取颗粒感相近者）、`step_stone` ← `footstep_concrete_000`、`step_wood_bridge` ← `footstep_wood_000`、`workshop_forge` ← `impactMining_002`、`status_freeze` ← `impactGlass_light_001` |
+| **Kenney Digital Audio** | Kenney ([Kenney.nl](https://kenney.nl/assets/digital-audio)) | **CC0 1.0 (Public Domain)** | `public/assets/audio/sfx/` 新增：`pc_boot` ← `powerUp5`、`stat_up` ← `powerUp2`、`stat_down` ← `phaserDown1`、`status_paralyze` ← `zap1`、`faint_drop` ← `lowThreeTone` |
```

## 4. 合规红线

- 仅限个人免费、非营利游玩与学习演示；严禁商业化、收费、内购、捐助或广告。
- 若权利方提出要求，涉及 Pokémon IP 的美术素材（如 `items/*.png`）须立即下架。
