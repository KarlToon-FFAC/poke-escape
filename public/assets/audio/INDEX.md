# 音频素材清单 (public/assets/audio/INDEX.md)

本目录收录游戏所需的全部本地音频：背景音乐 / 短曲（`bgm/`）、交互与战斗音效（`sfx/`）、以及 Gen 1–5 全部 649 只宝可梦叫声（`cries/gen1/`–`cries/gen5/`，按世代分目录）。全部文件随仓库发布，运行时通过 BASE_URL 下的 assets/audio/ 路径读取，不依赖外链。

> 当前播放逻辑只接入了下表中标注「已接入」的 4 首 BGM 与 33 个 SFX。其余新增曲目、音效与叫声**已入库备用**，尚未接入；接入时按文件名引用即可。

## 总览

| 目录 | 文件数 | 构成 | 格式 | 体积 |
|---|---|---|---|---|
| `bgm/` | 22 | 原有 4 + 新增 18 | MP3 · 44.1 kHz · 立体声 · 96 kbps | 12.00 MB（12,588,007 字节） |
| `sfx/` | 59 | 原有 33 + 新增 26 | MP3 · 44.1 kHz · 单声道 · 64 kbps | 0.44 MB（464,765 字节） |
| `cries/` | 649 | Gen 1–5 #0001–#0649，按世代分目录 `gen1/`–`gen5/` | OGG Vorbis（原始文件，未转码） | 8.64 MiB（9,060,732 字节） |
| **音频合计** | **730** | | | **21.09 MiB**（22,113,504 字节，不含本清单） |

## 1. BGM 与短曲 (`bgm/`)

| 文件 | 状态 | 用途 | 时长 | 体积 | 来源（均为 CC0） |
|---|---|---|---|---|---|
| `hideout.mp3` | 已接入 | 藏身处家园 | 51.7s | 606.5 KB | Ninja Adventure · Audio/Musics/4 - Village.ogg |
| `raid.mp3` | 已接入 | 翠叶林湾大地图探索 | 82.3s | 964.9 KB | Ninja Adventure · Audio/Musics/1 - Adventure Begin.ogg |
| `battle_wild.mp3` | 已接入 | 普通野生战斗 | 32.0s | 375.7 KB | Ninja Adventure · Audio/Musics/17 - Fight.ogg |
| `battle_boss.mp3` | 已接入 | 四神兽 Boss 战 | 63.5s | 744.2 KB | Ninja Adventure · Audio/Musics/24 - Final Area.ogg |
| `town_camp.mp3` | 备用 | 城镇 / 温馨营地 | 72.0s | 844.6 KB | Ninja Adventure · Audio/Musics/33 - Calm Village.ogg |
| `cave_deep.mp3` | 备用 | 洞窟深处 | 44.0s | 516.5 KB | Ninja Adventure · Audio/Musics/2 - The Cave.ogg |
| `cave_ruins.mp3` | 备用 | 古遗迹 / 洞窟遗迹 | 48.0s | 563.3 KB | Ninja Adventure · Audio/Musics/30 - Ruins.ogg |
| `beach_water.mp3` | 备用 | 海滩 / 水域湖畔 | 37.1s | 435.3 KB | Ninja Adventure · Audio/Musics/18 - Aquatic.ogg |
| `night_tension.mp3` | 备用 | 夜晚紧张 / 高危区 | 33.3s | 390.3 KB | Ninja Adventure · Audio/Musics/10 - Dark Castle.ogg |
| `shop_center.mp3` | 备用 | 商店 / 宝可梦中心 | 48.0s | 563.3 KB | Ninja Adventure · Audio/Musics/27 - Chill.ogg |
| `boss_alpha.mp3` | 备用 | 区域头目战 | 96.0s | 1125.7 KB | Ninja Adventure · Audio/Musics/34  - Fight.ogg |
| `extract_countdown.mp3` | 备用 | 撤离倒计时紧张曲 | 26.6s | 312.3 KB | Ninja Adventure · Audio/Musics/28 - Tension.ogg |
| `forest_deep.mp3` | 备用 | 幽深森林 | 153.6s | 1800.7 KB | Ninja Adventure · Audio/Musics/37 - Dark Forest.ogg |
| `sanctum_mystic.mp3` | 备用 | 神兽圣坛 / 神殿 | 53.4s | 625.8 KB | Ninja Adventure · Audio/Musics/12 - Temple.ogg |
| `title_theme.mp3` | 备用 | 标题画面 | 78.6s | 921.2 KB | Ninja Adventure · Audio/Musics/38 - Intro.ogg |
| `route_peaceful.mp3` | 备用 | 平和道路 / 郊外 | 59.1s | 693.1 KB | Ninja Adventure · Audio/Musics/5 - Peaceful.ogg |
| `dungeon_crypt.mp3` | 备用 | 地下城 | 60.0s | 703.8 KB | Ninja Adventure · Audio/Musics/21 - Dungeon.ogg |
| `jingle_victory.mp3` | 备用 | 胜利短曲 | 2.0s | 24.2 KB | Ninja Adventure · Audio/Jingles/Success3.wav |
| `jingle_capture.mp3` | 备用 | 捕获成功短曲 | 2.0s | 24.2 KB | Ninja Adventure · Audio/Jingles/Secret1.wav |
| `jingle_heal.mp3` | 备用 | 治疗回复短曲 | 1.2s | 14.7 KB | Ninja Adventure · Audio/Jingles/Success2.wav |
| `jingle_evolve_levelup.mp3` | 备用 | 升级 / 进化短曲 | 2.0s | 24.2 KB | Ninja Adventure · Audio/Jingles/LevelUp2.wav |
| `jingle_game_over.mp3` | 备用 | 全灭 / 失败短曲 | 1.5s | 18.4 KB | Ninja Adventure · Audio/Jingles/GameOver2.wav |

循环曲目建议由播放器设置 `loop = true`；`jingle_*.mp3` 为 1–2 秒一次性短曲，播放时建议暂停或压低当前 BGM。

## 2. 音效 (`sfx/`)

| 文件 | 状态 | 分类 | 用途 | 时长 | 体积 | 来源（均为 CC0） |
|---|---|---|---|---|---|---|
| `bag_move.mp3` | 已接入 | 原有 | 背包移动物品 | 0.24s | 2.1 KB | Kenney Interface Sounds |
| `bag_open.mp3` | 已接入 | 原有 | 背包打开 | 0.42s | 3.5 KB | Kenney Interface Sounds |
| `ball_throw.mp3` | 已接入 | 原有 | 投球抛物 | 0.26s | 2.3 KB | Ninja Adventure |
| `ball_wobble.mp3` | 已接入 | 原有 | 精灵球摇晃 | 0.18s | 1.7 KB | Kenney Interface Sounds |
| `boss_key_unlock.mp3` | 已接入 | 原有 | Boss 房卡解封 | 1.23s | 9.8 KB | Ninja Adventure |
| `build_demolish.mp3` | 已接入 | 原有 | 拆除建筑 | 0.68s | 5.6 KB | Ninja Adventure |
| `build_place.mp3` | 已接入 | 原有 | 放置建筑 | 0.34s | 2.9 KB | Kenney Impact Sounds |
| `capture_fail.mp3` | 已接入 | 原有 | 捕获逃脱 | 0.81s | 6.6 KB | Kenney Digital Audio |
| `capture_success.mp3` | 已接入 | 原有 | 捕获成功 | 0.52s | 4.3 KB | Ninja Adventure |
| `craft_complete.mp3` | 已接入 | 原有 | 工坊制作完成 | 1.23s | 9.8 KB | Ninja Adventure |
| `crate_open.mp3` | 已接入 | 原有 | 开补给箱 | 0.37s | 3.1 KB | Kenney Interface Sounds |
| `encounter_stinger.mp3` | 已接入 | 原有 | 遭遇战转场 | 0.34s | 2.9 KB | Ninja Adventure |
| `extract_success.mp3` | 已接入 | 原有 | 成功撤离 | 1.62s | 12.9 KB | Ninja Adventure |
| `extract_tick.mp3` | 已接入 | 原有 | 撤离读条提示 | 0.05s | 0.7 KB | Kenney Interface Sounds |
| `flee.mp3` | 已接入 | 原有 | 逃跑 | 0.55s | 4.5 KB | Kenney Digital Audio |
| `grass_rustle.mp3` | 已接入 | 原有 | 踩进高草 | 0.81s | 6.6 KB | Kenney Impact Sounds |
| `heal_chime.mp3` | 已接入 | 原有 | 宝可梦中心恢复 | 0.52s | 4.3 KB | Ninja Adventure |
| `hit_crit.mp3` | 已接入 | 原有 | 暴击命中 | 0.42s | 3.5 KB | Ninja Adventure |
| `hit_normal.mp3` | 已接入 | 原有 | 普通命中 | 0.39s | 3.3 KB | Ninja Adventure |
| `hit_resist.mp3` | 已接入 | 原有 | 效果不好命中 | 0.21s | 1.9 KB | Ninja Adventure |
| `hit_super.mp3` | 已接入 | 原有 | 效果绝佳命中 | 0.37s | 3.1 KB | Ninja Adventure |
| `item_pickup.mp3` | 已接入 | 原有 | 拾取道具 | 0.57s | 4.7 KB | Ninja Adventure |
| `ledge_jump.mp3` | 已接入 | 原有 | 单向跳崖 | 0.31s | 2.7 KB | Ninja Adventure |
| `level_up.mp3` | 已接入 | 原有 | 升级 | 0.55s | 4.5 KB | Kenney Digital Audio |
| `mount_switch.mp3` | 已接入 | 原有 | 冲浪/飞行坐骑切换 | 0.47s | 3.9 KB | Kenney Digital Audio |
| `move_launch.mp3` | 已接入 | 原有 | 出招 | 0.39s | 3.3 KB | Ninja Adventure |
| `shield_break.mp3` | 已接入 | 原有 | Boss 护盾碎裂 | 0.29s | 2.5 KB | Kenney Impact Sounds |
| `shield_deploy.mp3` | 已接入 | 原有 | Boss 护盾展开 | 0.34s | 2.9 KB | Ninja Adventure |
| `shop_coin.mp3` | 已接入 | 原有 | 商人买卖金币 | 0.47s | 3.9 KB | Ninja Adventure |
| `ui_cancel.mp3` | 已接入 | 原有 | 按钮取消 | 0.52s | 4.3 KB | Ninja Adventure |
| `ui_confirm.mp3` | 已接入 | 原有 | 按钮确认 | 0.65s | 5.3 KB | Ninja Adventure |
| `victory_fanfare.mp3` | 已接入 | 原有 | 胜利短音 | 0.50s | 4.1 KB | Ninja Adventure |
| `wipe_defeat.mp3` | 已接入 | 原有 | 全灭迷失 | 1.93s | 15.3 KB | Ninja Adventure |
| `step_grass.mp3` | 备用 | 脚步 | 草地脚步 | 0.73s | 6.0 KB | Kenney Impact Sounds · footstep_grass_002.ogg |
| `step_sand.mp3` | 备用 | 脚步 | 沙地脚步（Kenney 无专用沙地步，取颗粒感相近的 snow 脚步） | 0.42s | 3.5 KB | Kenney Impact Sounds · footstep_snow_000.ogg |
| `step_stone.mp3` | 备用 | 脚步 | 石板脚步 | 0.13s | 1.3 KB | Kenney Impact Sounds · footstep_concrete_000.ogg |
| `step_wood_bridge.mp3` | 备用 | 脚步 | 木桥脚步 | 0.31s | 2.7 KB | Kenney Impact Sounds · footstep_wood_000.ogg |
| `door_open.mp3` | 备用 | 场景交互 | 开门 | 0.97s | 7.8 KB | Kenney RPG Audio · doorOpen_1.ogg |
| `door_close.mp3` | 备用 | 场景交互 | 关门 | 0.71s | 5.8 KB | Kenney RPG Audio · doorClose_1.ogg |
| `pc_boot.mp3` | 备用 | 场景交互 | PC 电脑启动 | 0.50s | 4.1 KB | Kenney Digital Audio · powerUp5.ogg |
| `pc_click.mp3` | 备用 | 场景交互 | PC 电脑点击 | 0.13s | 1.3 KB | Kenney Interface Sounds · click_001.ogg |
| `loot_rare_chime.mp3` | 备用 | 场景交互 | 稀有战利品提示 | 1.54s | 12.3 KB | Ninja Adventure · Audio/Sounds/Bonus/Bonus.wav |
| `keycard_swipe.mp3` | 备用 | 场景交互 | 刷房卡解锁 | 0.65s | 5.3 KB | Kenney Interface Sounds · switch_002.ogg |
| `workshop_forge.mp3` | 备用 | 场景交互 | 工坊锻造敲击 | 0.84s | 6.8 KB | Kenney Impact Sounds · impactMining_002.ogg |
| `coin_trade.mp3` | 备用 | 场景交互 | 金币交易 | 0.89s | 7.2 KB | Kenney RPG Audio · handleCoins.ogg |
| `extract_beacon.mp3` | 备用 | 场景交互 | 撤离信标 | 1.54s | 12.3 KB | Ninja Adventure · Audio/Sounds/Alert/Alert5.wav |
| `weather_wind.mp3` | 备用 | 环境 | 风声环境音 | 19.23s | 150.4 KB | Ninja Adventure · Audio/Sounds/Ambient/Wind2.wav |
| `stat_up.mp3` | 备用 | 战斗 | 能力提升 | 0.50s | 4.1 KB | Kenney Digital Audio · powerUp2.ogg |
| `stat_down.mp3` | 备用 | 战斗 | 能力下降 | 0.50s | 4.1 KB | Kenney Digital Audio · phaserDown1.ogg |
| `status_poison.mp3` | 备用 | 战斗 | 中毒 | 0.47s | 3.9 KB | Ninja Adventure · Audio/Sounds/Elemental/Bubble2.wav |
| `status_burn.mp3` | 备用 | 战斗 | 灼伤 | 0.94s | 7.6 KB | Ninja Adventure · Audio/Sounds/Elemental/Fire.wav |
| `status_paralyze.mp3` | 备用 | 战斗 | 麻痹 | 1.04s | 8.4 KB | Kenney Digital Audio · zap1.ogg |
| `status_sleep.mp3` | 备用 | 战斗 | 睡眠 | 1.54s | 12.3 KB | Ninja Adventure · Audio/Sounds/Magic & Skill/Spirit.wav |
| `status_freeze.mp3` | 备用 | 战斗 | 冰冻 | 0.24s | 2.1 KB | Kenney Impact Sounds · impactGlass_light_001.ogg |
| `ball_click_lock.mp3` | 备用 | 战斗 | 精灵球闭合咔哒 | 0.50s | 4.1 KB | Kenney RPG Audio · metalClick.ogg |
| `ball_bounce.mp3` | 备用 | 战斗 | 精灵球落地弹跳 | 0.26s | 2.3 KB | Ninja Adventure · Audio/Sounds/Jump & Bounce/Bounce.wav |
| `faint_drop.mp3` | 备用 | 战斗 | 濒死倒下 | 1.07s | 8.6 KB | Kenney Digital Audio · lowThreeTone.ogg |
| `shiny_sparkle.mp3` | 备用 | 战斗 | 闪光登场 | 0.42s | 3.5 KB | Ninja Adventure · Audio/Sounds/Bonus/Bonus3.wav |
| `boss_roar.mp3` | 备用 | 战斗 | 头目 / Boss 吼叫（取包内 Voice 音效） | 1.65s | 13.1 KB | Ninja Adventure · Audio/Sounds/Elemental/Explosion6.wav（降调 0.62× 处理成低吼） |

说明：
- `step_sand.mp3`：Kenney Impact Sounds 没有专门的沙地步，选用颗粒感最接近的 `footstep_snow_000.ogg`。
- `step_grass.mp3`：选用 `footstep_grass_002.ogg`，避免与已有的 `grass_rustle.mp3`（同一素材包的草地声）完全相同。
- `boss_roar.mp3`：取 Ninja Adventure `Elemental/Explosion6.wav`，用 ffmpeg 将采样率降至 0.62 倍做降调，形成低沉吼声。
- `weather_wind.mp3` 约 19 秒，可作为环境循环音。

## 3. 宝可梦叫声 (`cries/`)

来源：[PokeAPI/cries](https://github.com/PokeAPI/cries)（首选 cries/pokemon/latest/{id}.ogg，缺失或不是 OGG 时回退 cries/pokemon/legacy/{id}.ogg）。原始叫声版权归 Pokémon 官方所有，仅用于本非营利同人项目。

**按世代分门别类**：叫声按全国图鉴世代存放在 `cries/gen{N}/` 子目录中，文件名仍为 4 位补零的全国图鉴号；旧的扁平路径 `cries/{NNNN}.ogg` 已全部迁移，不再保留。

同步脚本：`node scripts/sync_pokemon_cries.mjs --ids 1-649 --concurrency 16`（脚本直接写入 `cries/gen{N}/`，遇到旧扁平文件会自动迁移）。也支持 `--ids 152,155,158`、`--force`、`--dry-run`。当前运行时播放逻辑尚未接入叫声。

| 目录 | 世代 | 全国图鉴号 | 文件数 | 体积 |
|---|---|---|---|---|
| `cries/gen1/` | 第一世代 关都 | #001–#151（`0001.ogg`–`0151.ogg`） | 151 | 1.95 MiB（2,048,015 字节） |
| `cries/gen2/` | 第二世代 城都 | #152–#251（`0152.ogg`–`0251.ogg`） | 100 | 1.19 MiB（1,250,952 字节） |
| `cries/gen3/` | 第三世代 丰缘 | #252–#386（`0252.ogg`–`0386.ogg`） | 135 | 1.59 MiB（1,668,369 字节） |
| `cries/gen4/` | 第四世代 神奥 | #387–#493（`0387.ogg`–`0493.ogg`） | 107 | 1.73 MiB（1,811,114 字节） |
| `cries/gen5/` | 第五世代 合众 | #494–#649（`0494.ogg`–`0649.ogg`） | 156 | 2.18 MiB（2,282,282 字节） |
| **合计** | Gen 1–5 | #001–#649 | **649** | **8.64 MiB（9,060,732 字节）** |

来源统计：649 个文件中 648 个来自 `latest/`；`gen1/0025.ogg`（皮卡丘）对应的 `latest/25.ogg` 实际是 MP3 数据（文件头 FF FB，不是 OggS），因此自动回退使用 `legacy/25.ogg`。本次新增的 Gen 2–5（#152–#649，498 个）全部来自 `latest/`，legacy 回退 0 个，失败 0 个。全部 649 个文件均通过 OggS 文件头校验，且 ffprobe 识别为 Vorbis。

### cries/gen1/ — 第一世代 关都（#001–#151，151 个）

| 文件 | 全国图鉴号 | 体积 |
|---|---|---|
| `cries/gen1/0001.ogg` | 1 | 13.4 KB |
| `cries/gen1/0002.ogg` | 2 | 12.0 KB |
| `cries/gen1/0003.ogg` | 3 | 13.6 KB |
| `cries/gen1/0004.ogg` | 4 | 11.0 KB |
| `cries/gen1/0005.ogg` | 5 | 12.7 KB |
| `cries/gen1/0006.ogg` | 6 | 12.8 KB |
| `cries/gen1/0007.ogg` | 7 | 11.9 KB |
| `cries/gen1/0008.ogg` | 8 | 13.5 KB |
| `cries/gen1/0009.ogg` | 9 | 13.7 KB |
| `cries/gen1/0010.ogg` | 10 | 9.7 KB |
| `cries/gen1/0011.ogg` | 11 | 15.5 KB |
| `cries/gen1/0012.ogg` | 12 | 12.0 KB |
| `cries/gen1/0013.ogg` | 13 | 12.6 KB |
| `cries/gen1/0014.ogg` | 14 | 13.3 KB |
| `cries/gen1/0015.ogg` | 15 | 14.0 KB |
| `cries/gen1/0016.ogg` | 16 | 7.7 KB |
| `cries/gen1/0017.ogg` | 17 | 12.0 KB |
| `cries/gen1/0018.ogg` | 18 | 14.1 KB |
| `cries/gen1/0019.ogg` | 19 | 8.5 KB |
| `cries/gen1/0020.ogg` | 20 | 8.7 KB |
| `cries/gen1/0021.ogg` | 21 | 13.3 KB |
| `cries/gen1/0022.ogg` | 22 | 12.8 KB |
| `cries/gen1/0023.ogg` | 23 | 14.8 KB |
| `cries/gen1/0024.ogg` | 24 | 13.0 KB |
| `cries/gen1/0025.ogg` | 25 | 5.9 KB |
| `cries/gen1/0026.ogg` | 26 | 14.7 KB |
| `cries/gen1/0027.ogg` | 27 | 9.4 KB |
| `cries/gen1/0028.ogg` | 28 | 10.5 KB |
| `cries/gen1/0029.ogg` | 29 | 9.4 KB |
| `cries/gen1/0030.ogg` | 30 | 10.6 KB |
| `cries/gen1/0031.ogg` | 31 | 12.0 KB |
| `cries/gen1/0032.ogg` | 32 | 9.6 KB |
| `cries/gen1/0033.ogg` | 33 | 11.9 KB |
| `cries/gen1/0034.ogg` | 34 | 16.2 KB |
| `cries/gen1/0035.ogg` | 35 | 9.6 KB |
| `cries/gen1/0036.ogg` | 36 | 10.8 KB |
| `cries/gen1/0037.ogg` | 37 | 15.6 KB |
| `cries/gen1/0038.ogg` | 38 | 15.2 KB |
| `cries/gen1/0039.ogg` | 39 | 7.7 KB |
| `cries/gen1/0040.ogg` | 40 | 8.4 KB |
| `cries/gen1/0041.ogg` | 41 | 13.0 KB |
| `cries/gen1/0042.ogg` | 42 | 13.4 KB |
| `cries/gen1/0043.ogg` | 43 | 12.1 KB |
| `cries/gen1/0044.ogg` | 44 | 10.1 KB |
| `cries/gen1/0045.ogg` | 45 | 16.3 KB |
| `cries/gen1/0046.ogg` | 46 | 17.5 KB |
| `cries/gen1/0047.ogg` | 47 | 19.3 KB |
| `cries/gen1/0048.ogg` | 48 | 14.9 KB |
| `cries/gen1/0049.ogg` | 49 | 14.0 KB |
| `cries/gen1/0050.ogg` | 50 | 14.3 KB |
| `cries/gen1/0051.ogg` | 51 | 16.8 KB |
| `cries/gen1/0052.ogg` | 52 | 10.6 KB |
| `cries/gen1/0053.ogg` | 53 | 13.7 KB |
| `cries/gen1/0054.ogg` | 54 | 11.6 KB |
| `cries/gen1/0055.ogg` | 55 | 10.2 KB |
| `cries/gen1/0056.ogg` | 56 | 12.3 KB |
| `cries/gen1/0057.ogg` | 57 | 12.6 KB |
| `cries/gen1/0058.ogg` | 58 | 10.8 KB |
| `cries/gen1/0059.ogg` | 59 | 12.5 KB |
| `cries/gen1/0060.ogg` | 60 | 10.8 KB |
| `cries/gen1/0061.ogg` | 61 | 8.4 KB |
| `cries/gen1/0062.ogg` | 62 | 11.2 KB |
| `cries/gen1/0063.ogg` | 63 | 14.8 KB |
| `cries/gen1/0064.ogg` | 64 | 14.5 KB |
| `cries/gen1/0065.ogg` | 65 | 18.1 KB |
| `cries/gen1/0066.ogg` | 66 | 11.5 KB |
| `cries/gen1/0067.ogg` | 67 | 10.9 KB |
| `cries/gen1/0068.ogg` | 68 | 12.1 KB |
| `cries/gen1/0069.ogg` | 69 | 8.6 KB |
| `cries/gen1/0070.ogg` | 70 | 11.8 KB |
| `cries/gen1/0071.ogg` | 71 | 13.8 KB |
| `cries/gen1/0072.ogg` | 72 | 13.6 KB |
| `cries/gen1/0073.ogg` | 73 | 16.3 KB |
| `cries/gen1/0074.ogg` | 74 | 16.4 KB |
| `cries/gen1/0075.ogg` | 75 | 18.2 KB |
| `cries/gen1/0076.ogg` | 76 | 15.1 KB |
| `cries/gen1/0077.ogg` | 77 | 17.5 KB |
| `cries/gen1/0078.ogg` | 78 | 15.3 KB |
| `cries/gen1/0079.ogg` | 79 | 8.7 KB |
| `cries/gen1/0080.ogg` | 80 | 11.0 KB |
| `cries/gen1/0081.ogg` | 81 | 13.4 KB |
| `cries/gen1/0082.ogg` | 82 | 17.3 KB |
| `cries/gen1/0083.ogg` | 83 | 10.3 KB |
| `cries/gen1/0084.ogg` | 84 | 14.2 KB |
| `cries/gen1/0085.ogg` | 85 | 14.9 KB |
| `cries/gen1/0086.ogg` | 86 | 12.6 KB |
| `cries/gen1/0087.ogg` | 87 | 13.7 KB |
| `cries/gen1/0088.ogg` | 88 | 10.1 KB |
| `cries/gen1/0089.ogg` | 89 | 11.8 KB |
| `cries/gen1/0090.ogg` | 90 | 12.0 KB |
| `cries/gen1/0091.ogg` | 91 | 13.8 KB |
| `cries/gen1/0092.ogg` | 92 | 17.3 KB |
| `cries/gen1/0093.ogg` | 93 | 16.4 KB |
| `cries/gen1/0094.ogg` | 94 | 11.5 KB |
| `cries/gen1/0095.ogg` | 95 | 16.2 KB |
| `cries/gen1/0096.ogg` | 96 | 18.5 KB |
| `cries/gen1/0097.ogg` | 97 | 18.0 KB |
| `cries/gen1/0098.ogg` | 98 | 17.4 KB |
| `cries/gen1/0099.ogg` | 99 | 15.7 KB |
| `cries/gen1/0100.ogg` | 100 | 17.1 KB |
| `cries/gen1/0101.ogg` | 101 | 17.3 KB |
| `cries/gen1/0102.ogg` | 102 | 14.9 KB |
| `cries/gen1/0103.ogg` | 103 | 18.8 KB |
| `cries/gen1/0104.ogg` | 104 | 11.0 KB |
| `cries/gen1/0105.ogg` | 105 | 11.6 KB |
| `cries/gen1/0106.ogg` | 106 | 13.5 KB |
| `cries/gen1/0107.ogg` | 107 | 12.8 KB |
| `cries/gen1/0108.ogg` | 108 | 11.1 KB |
| `cries/gen1/0109.ogg` | 109 | 13.1 KB |
| `cries/gen1/0110.ogg` | 110 | 14.0 KB |
| `cries/gen1/0111.ogg` | 111 | 14.0 KB |
| `cries/gen1/0112.ogg` | 112 | 15.9 KB |
| `cries/gen1/0113.ogg` | 113 | 12.3 KB |
| `cries/gen1/0114.ogg` | 114 | 12.6 KB |
| `cries/gen1/0115.ogg` | 115 | 12.8 KB |
| `cries/gen1/0116.ogg` | 116 | 10.8 KB |
| `cries/gen1/0117.ogg` | 117 | 10.6 KB |
| `cries/gen1/0118.ogg` | 118 | 9.8 KB |
| `cries/gen1/0119.ogg` | 119 | 13.0 KB |
| `cries/gen1/0120.ogg` | 120 | 13.5 KB |
| `cries/gen1/0121.ogg` | 121 | 15.6 KB |
| `cries/gen1/0122.ogg` | 122 | 13.0 KB |
| `cries/gen1/0123.ogg` | 123 | 11.1 KB |
| `cries/gen1/0124.ogg` | 124 | 19.6 KB |
| `cries/gen1/0125.ogg` | 125 | 18.7 KB |
| `cries/gen1/0126.ogg` | 126 | 13.9 KB |
| `cries/gen1/0127.ogg` | 127 | 10.6 KB |
| `cries/gen1/0128.ogg` | 128 | 13.4 KB |
| `cries/gen1/0129.ogg` | 129 | 15.4 KB |
| `cries/gen1/0130.ogg` | 130 | 13.7 KB |
| `cries/gen1/0131.ogg` | 131 | 11.8 KB |
| `cries/gen1/0132.ogg` | 132 | 10.7 KB |
| `cries/gen1/0133.ogg` | 133 | 11.4 KB |
| `cries/gen1/0134.ogg` | 134 | 20.4 KB |
| `cries/gen1/0135.ogg` | 135 | 12.1 KB |
| `cries/gen1/0136.ogg` | 136 | 15.6 KB |
| `cries/gen1/0137.ogg` | 137 | 16.0 KB |
| `cries/gen1/0138.ogg` | 138 | 11.9 KB |
| `cries/gen1/0139.ogg` | 139 | 11.6 KB |
| `cries/gen1/0140.ogg` | 140 | 11.0 KB |
| `cries/gen1/0141.ogg` | 141 | 11.6 KB |
| `cries/gen1/0142.ogg` | 142 | 18.4 KB |
| `cries/gen1/0143.ogg` | 143 | 8.3 KB |
| `cries/gen1/0144.ogg` | 144 | 16.7 KB |
| `cries/gen1/0145.ogg` | 145 | 12.6 KB |
| `cries/gen1/0146.ogg` | 146 | 16.0 KB |
| `cries/gen1/0147.ogg` | 147 | 10.7 KB |
| `cries/gen1/0148.ogg` | 148 | 12.9 KB |
| `cries/gen1/0149.ogg` | 149 | 13.7 KB |
| `cries/gen1/0150.ogg` | 150 | 18.7 KB |
| `cries/gen1/0151.ogg` | 151 | 19.1 KB |

### cries/gen2/ — 第二世代 城都（#152–#251，100 个）

| 文件 | 全国图鉴号 | 体积 |
|---|---|---|
| `cries/gen2/0152.ogg` | 152 | 8.6 KB |
| `cries/gen2/0153.ogg` | 153 | 9.7 KB |
| `cries/gen2/0154.ogg` | 154 | 13.2 KB |
| `cries/gen2/0155.ogg` | 155 | 8.5 KB |
| `cries/gen2/0156.ogg` | 156 | 11.4 KB |
| `cries/gen2/0157.ogg` | 157 | 21.4 KB |
| `cries/gen2/0158.ogg` | 158 | 12.8 KB |
| `cries/gen2/0159.ogg` | 159 | 14.8 KB |
| `cries/gen2/0160.ogg` | 160 | 18.3 KB |
| `cries/gen2/0161.ogg` | 161 | 7.4 KB |
| `cries/gen2/0162.ogg` | 162 | 8.0 KB |
| `cries/gen2/0163.ogg` | 163 | 9.9 KB |
| `cries/gen2/0164.ogg` | 164 | 13.7 KB |
| `cries/gen2/0165.ogg` | 165 | 8.4 KB |
| `cries/gen2/0166.ogg` | 166 | 9.1 KB |
| `cries/gen2/0167.ogg` | 167 | 11.5 KB |
| `cries/gen2/0168.ogg` | 168 | 11.3 KB |
| `cries/gen2/0169.ogg` | 169 | 14.8 KB |
| `cries/gen2/0170.ogg` | 170 | 11.8 KB |
| `cries/gen2/0171.ogg` | 171 | 11.1 KB |
| `cries/gen2/0172.ogg` | 172 | 9.1 KB |
| `cries/gen2/0173.ogg` | 173 | 8.1 KB |
| `cries/gen2/0174.ogg` | 174 | 10.2 KB |
| `cries/gen2/0175.ogg` | 175 | 11.2 KB |
| `cries/gen2/0176.ogg` | 176 | 9.7 KB |
| `cries/gen2/0177.ogg` | 177 | 10.3 KB |
| `cries/gen2/0178.ogg` | 178 | 12.0 KB |
| `cries/gen2/0179.ogg` | 179 | 9.4 KB |
| `cries/gen2/0180.ogg` | 180 | 13.0 KB |
| `cries/gen2/0181.ogg` | 181 | 12.1 KB |
| `cries/gen2/0182.ogg` | 182 | 12.8 KB |
| `cries/gen2/0183.ogg` | 183 | 11.8 KB |
| `cries/gen2/0184.ogg` | 184 | 12.6 KB |
| `cries/gen2/0185.ogg` | 185 | 11.6 KB |
| `cries/gen2/0186.ogg` | 186 | 13.5 KB |
| `cries/gen2/0187.ogg` | 187 | 8.6 KB |
| `cries/gen2/0188.ogg` | 188 | 10.8 KB |
| `cries/gen2/0189.ogg` | 189 | 13.1 KB |
| `cries/gen2/0190.ogg` | 190 | 11.2 KB |
| `cries/gen2/0191.ogg` | 191 | 9.8 KB |
| `cries/gen2/0192.ogg` | 192 | 13.6 KB |
| `cries/gen2/0193.ogg` | 193 | 13.6 KB |
| `cries/gen2/0194.ogg` | 194 | 9.7 KB |
| `cries/gen2/0195.ogg` | 195 | 10.8 KB |
| `cries/gen2/0196.ogg` | 196 | 15.6 KB |
| `cries/gen2/0197.ogg` | 197 | 11.6 KB |
| `cries/gen2/0198.ogg` | 198 | 12.2 KB |
| `cries/gen2/0199.ogg` | 199 | 15.2 KB |
| `cries/gen2/0200.ogg` | 200 | 11.0 KB |
| `cries/gen2/0201.ogg` | 201 | 11.8 KB |
| `cries/gen2/0202.ogg` | 202 | 15.3 KB |
| `cries/gen2/0203.ogg` | 203 | 12.7 KB |
| `cries/gen2/0204.ogg` | 204 | 11.0 KB |
| `cries/gen2/0205.ogg` | 205 | 13.0 KB |
| `cries/gen2/0206.ogg` | 206 | 12.2 KB |
| `cries/gen2/0207.ogg` | 207 | 9.5 KB |
| `cries/gen2/0208.ogg` | 208 | 20.4 KB |
| `cries/gen2/0209.ogg` | 209 | 11.3 KB |
| `cries/gen2/0210.ogg` | 210 | 14.5 KB |
| `cries/gen2/0211.ogg` | 211 | 10.4 KB |
| `cries/gen2/0212.ogg` | 212 | 14.5 KB |
| `cries/gen2/0213.ogg` | 213 | 9.7 KB |
| `cries/gen2/0214.ogg` | 214 | 13.0 KB |
| `cries/gen2/0215.ogg` | 215 | 9.5 KB |
| `cries/gen2/0216.ogg` | 216 | 11.9 KB |
| `cries/gen2/0217.ogg` | 217 | 16.5 KB |
| `cries/gen2/0218.ogg` | 218 | 12.4 KB |
| `cries/gen2/0219.ogg` | 219 | 13.7 KB |
| `cries/gen2/0220.ogg` | 220 | 10.6 KB |
| `cries/gen2/0221.ogg` | 221 | 10.3 KB |
| `cries/gen2/0222.ogg` | 222 | 10.8 KB |
| `cries/gen2/0223.ogg` | 223 | 10.4 KB |
| `cries/gen2/0224.ogg` | 224 | 16.3 KB |
| `cries/gen2/0225.ogg` | 225 | 11.1 KB |
| `cries/gen2/0226.ogg` | 226 | 12.3 KB |
| `cries/gen2/0227.ogg` | 227 | 15.4 KB |
| `cries/gen2/0228.ogg` | 228 | 10.8 KB |
| `cries/gen2/0229.ogg` | 229 | 13.7 KB |
| `cries/gen2/0230.ogg` | 230 | 11.8 KB |
| `cries/gen2/0231.ogg` | 231 | 10.4 KB |
| `cries/gen2/0232.ogg` | 232 | 14.3 KB |
| `cries/gen2/0233.ogg` | 233 | 14.4 KB |
| `cries/gen2/0234.ogg` | 234 | 13.7 KB |
| `cries/gen2/0235.ogg` | 235 | 10.8 KB |
| `cries/gen2/0236.ogg` | 236 | 13.1 KB |
| `cries/gen2/0237.ogg` | 237 | 11.2 KB |
| `cries/gen2/0238.ogg` | 238 | 11.2 KB |
| `cries/gen2/0239.ogg` | 239 | 9.8 KB |
| `cries/gen2/0240.ogg` | 240 | 11.9 KB |
| `cries/gen2/0241.ogg` | 241 | 13.8 KB |
| `cries/gen2/0242.ogg` | 242 | 13.2 KB |
| `cries/gen2/0243.ogg` | 243 | 15.0 KB |
| `cries/gen2/0244.ogg` | 244 | 14.9 KB |
| `cries/gen2/0245.ogg` | 245 | 13.3 KB |
| `cries/gen2/0246.ogg` | 246 | 10.9 KB |
| `cries/gen2/0247.ogg` | 247 | 9.2 KB |
| `cries/gen2/0248.ogg` | 248 | 15.7 KB |
| `cries/gen2/0249.ogg` | 249 | 20.5 KB |
| `cries/gen2/0250.ogg` | 250 | 14.4 KB |
| `cries/gen2/0251.ogg` | 251 | 12.9 KB |

### cries/gen3/ — 第三世代 丰缘（#252–#386，135 个）

| 文件 | 全国图鉴号 | 体积 |
|---|---|---|
| `cries/gen3/0252.ogg` | 252 | 11.1 KB |
| `cries/gen3/0253.ogg` | 253 | 13.6 KB |
| `cries/gen3/0254.ogg` | 254 | 15.5 KB |
| `cries/gen3/0255.ogg` | 255 | 10.1 KB |
| `cries/gen3/0256.ogg` | 256 | 16.0 KB |
| `cries/gen3/0257.ogg` | 257 | 21.0 KB |
| `cries/gen3/0258.ogg` | 258 | 8.3 KB |
| `cries/gen3/0259.ogg` | 259 | 12.5 KB |
| `cries/gen3/0260.ogg` | 260 | 14.4 KB |
| `cries/gen3/0261.ogg` | 261 | 9.5 KB |
| `cries/gen3/0262.ogg` | 262 | 13.5 KB |
| `cries/gen3/0263.ogg` | 263 | 9.0 KB |
| `cries/gen3/0264.ogg` | 264 | 17.5 KB |
| `cries/gen3/0265.ogg` | 265 | 8.8 KB |
| `cries/gen3/0266.ogg` | 266 | 11.9 KB |
| `cries/gen3/0267.ogg` | 267 | 10.7 KB |
| `cries/gen3/0268.ogg` | 268 | 11.0 KB |
| `cries/gen3/0269.ogg` | 269 | 10.4 KB |
| `cries/gen3/0270.ogg` | 270 | 6.5 KB |
| `cries/gen3/0271.ogg` | 271 | 11.5 KB |
| `cries/gen3/0272.ogg` | 272 | 12.8 KB |
| `cries/gen3/0273.ogg` | 273 | 10.2 KB |
| `cries/gen3/0274.ogg` | 274 | 12.2 KB |
| `cries/gen3/0275.ogg` | 275 | 13.5 KB |
| `cries/gen3/0276.ogg` | 276 | 7.7 KB |
| `cries/gen3/0277.ogg` | 277 | 9.1 KB |
| `cries/gen3/0278.ogg` | 278 | 9.7 KB |
| `cries/gen3/0279.ogg` | 279 | 10.0 KB |
| `cries/gen3/0280.ogg` | 280 | 8.6 KB |
| `cries/gen3/0281.ogg` | 281 | 9.5 KB |
| `cries/gen3/0282.ogg` | 282 | 16.0 KB |
| `cries/gen3/0283.ogg` | 283 | 9.8 KB |
| `cries/gen3/0284.ogg` | 284 | 13.3 KB |
| `cries/gen3/0285.ogg` | 285 | 9.2 KB |
| `cries/gen3/0286.ogg` | 286 | 10.7 KB |
| `cries/gen3/0287.ogg` | 287 | 9.0 KB |
| `cries/gen3/0288.ogg` | 288 | 11.0 KB |
| `cries/gen3/0289.ogg` | 289 | 9.9 KB |
| `cries/gen3/0290.ogg` | 290 | 8.5 KB |
| `cries/gen3/0291.ogg` | 291 | 12.0 KB |
| `cries/gen3/0292.ogg` | 292 | 8.3 KB |
| `cries/gen3/0293.ogg` | 293 | 8.5 KB |
| `cries/gen3/0294.ogg` | 294 | 11.4 KB |
| `cries/gen3/0295.ogg` | 295 | 17.2 KB |
| `cries/gen3/0296.ogg` | 296 | 8.0 KB |
| `cries/gen3/0297.ogg` | 297 | 11.6 KB |
| `cries/gen3/0298.ogg` | 298 | 10.0 KB |
| `cries/gen3/0299.ogg` | 299 | 11.0 KB |
| `cries/gen3/0300.ogg` | 300 | 9.1 KB |
| `cries/gen3/0301.ogg` | 301 | 15.3 KB |
| `cries/gen3/0302.ogg` | 302 | 10.0 KB |
| `cries/gen3/0303.ogg` | 303 | 10.9 KB |
| `cries/gen3/0304.ogg` | 304 | 8.6 KB |
| `cries/gen3/0305.ogg` | 305 | 14.6 KB |
| `cries/gen3/0306.ogg` | 306 | 16.3 KB |
| `cries/gen3/0307.ogg` | 307 | 9.4 KB |
| `cries/gen3/0308.ogg` | 308 | 12.6 KB |
| `cries/gen3/0309.ogg` | 309 | 10.1 KB |
| `cries/gen3/0310.ogg` | 310 | 15.5 KB |
| `cries/gen3/0311.ogg` | 311 | 10.3 KB |
| `cries/gen3/0312.ogg` | 312 | 13.1 KB |
| `cries/gen3/0313.ogg` | 313 | 11.1 KB |
| `cries/gen3/0314.ogg` | 314 | 13.2 KB |
| `cries/gen3/0315.ogg` | 315 | 8.9 KB |
| `cries/gen3/0316.ogg` | 316 | 8.9 KB |
| `cries/gen3/0317.ogg` | 317 | 12.4 KB |
| `cries/gen3/0318.ogg` | 318 | 9.0 KB |
| `cries/gen3/0319.ogg` | 319 | 14.4 KB |
| `cries/gen3/0320.ogg` | 320 | 17.8 KB |
| `cries/gen3/0321.ogg` | 321 | 21.8 KB |
| `cries/gen3/0322.ogg` | 322 | 8.7 KB |
| `cries/gen3/0323.ogg` | 323 | 14.3 KB |
| `cries/gen3/0324.ogg` | 324 | 9.7 KB |
| `cries/gen3/0325.ogg` | 325 | 8.2 KB |
| `cries/gen3/0326.ogg` | 326 | 10.1 KB |
| `cries/gen3/0327.ogg` | 327 | 11.4 KB |
| `cries/gen3/0328.ogg` | 328 | 10.3 KB |
| `cries/gen3/0329.ogg` | 329 | 13.0 KB |
| `cries/gen3/0330.ogg` | 330 | 16.0 KB |
| `cries/gen3/0331.ogg` | 331 | 9.0 KB |
| `cries/gen3/0332.ogg` | 332 | 13.4 KB |
| `cries/gen3/0333.ogg` | 333 | 7.5 KB |
| `cries/gen3/0334.ogg` | 334 | 10.1 KB |
| `cries/gen3/0335.ogg` | 335 | 10.0 KB |
| `cries/gen3/0336.ogg` | 336 | 10.1 KB |
| `cries/gen3/0337.ogg` | 337 | 14.9 KB |
| `cries/gen3/0338.ogg` | 338 | 12.0 KB |
| `cries/gen3/0339.ogg` | 339 | 9.3 KB |
| `cries/gen3/0340.ogg` | 340 | 13.2 KB |
| `cries/gen3/0341.ogg` | 341 | 11.9 KB |
| `cries/gen3/0342.ogg` | 342 | 14.7 KB |
| `cries/gen3/0343.ogg` | 343 | 11.2 KB |
| `cries/gen3/0344.ogg` | 344 | 12.7 KB |
| `cries/gen3/0345.ogg` | 345 | 8.4 KB |
| `cries/gen3/0346.ogg` | 346 | 16.6 KB |
| `cries/gen3/0347.ogg` | 347 | 9.1 KB |
| `cries/gen3/0348.ogg` | 348 | 13.9 KB |
| `cries/gen3/0349.ogg` | 349 | 8.0 KB |
| `cries/gen3/0350.ogg` | 350 | 21.1 KB |
| `cries/gen3/0351.ogg` | 351 | 10.9 KB |
| `cries/gen3/0352.ogg` | 352 | 8.8 KB |
| `cries/gen3/0353.ogg` | 353 | 10.7 KB |
| `cries/gen3/0354.ogg` | 354 | 12.7 KB |
| `cries/gen3/0355.ogg` | 355 | 12.0 KB |
| `cries/gen3/0356.ogg` | 356 | 12.1 KB |
| `cries/gen3/0357.ogg` | 357 | 17.9 KB |
| `cries/gen3/0358.ogg` | 358 | 11.0 KB |
| `cries/gen3/0359.ogg` | 359 | 9.4 KB |
| `cries/gen3/0360.ogg` | 360 | 11.3 KB |
| `cries/gen3/0361.ogg` | 361 | 12.4 KB |
| `cries/gen3/0362.ogg` | 362 | 14.8 KB |
| `cries/gen3/0363.ogg` | 363 | 7.4 KB |
| `cries/gen3/0364.ogg` | 364 | 9.7 KB |
| `cries/gen3/0365.ogg` | 365 | 19.8 KB |
| `cries/gen3/0366.ogg` | 366 | 12.6 KB |
| `cries/gen3/0367.ogg` | 367 | 11.6 KB |
| `cries/gen3/0368.ogg` | 368 | 14.9 KB |
| `cries/gen3/0369.ogg` | 369 | 12.7 KB |
| `cries/gen3/0370.ogg` | 370 | 7.2 KB |
| `cries/gen3/0371.ogg` | 371 | 8.3 KB |
| `cries/gen3/0372.ogg` | 372 | 13.0 KB |
| `cries/gen3/0373.ogg` | 373 | 15.3 KB |
| `cries/gen3/0374.ogg` | 374 | 9.2 KB |
| `cries/gen3/0375.ogg` | 375 | 12.1 KB |
| `cries/gen3/0376.ogg` | 376 | 20.8 KB |
| `cries/gen3/0377.ogg` | 377 | 18.6 KB |
| `cries/gen3/0378.ogg` | 378 | 18.5 KB |
| `cries/gen3/0379.ogg` | 379 | 14.9 KB |
| `cries/gen3/0380.ogg` | 380 | 10.1 KB |
| `cries/gen3/0381.ogg` | 381 | 13.8 KB |
| `cries/gen3/0382.ogg` | 382 | 19.3 KB |
| `cries/gen3/0383.ogg` | 383 | 19.8 KB |
| `cries/gen3/0384.ogg` | 384 | 17.4 KB |
| `cries/gen3/0385.ogg` | 385 | 10.8 KB |
| `cries/gen3/0386.ogg` | 386 | 13.8 KB |

### cries/gen4/ — 第四世代 神奥（#387–#493，107 个）

| 文件 | 全国图鉴号 | 体积 |
|---|---|---|
| `cries/gen4/0387.ogg` | 387 | 11.0 KB |
| `cries/gen4/0388.ogg` | 388 | 11.0 KB |
| `cries/gen4/0389.ogg` | 389 | 19.7 KB |
| `cries/gen4/0390.ogg` | 390 | 16.8 KB |
| `cries/gen4/0391.ogg` | 391 | 16.1 KB |
| `cries/gen4/0392.ogg` | 392 | 19.1 KB |
| `cries/gen4/0393.ogg` | 393 | 9.7 KB |
| `cries/gen4/0394.ogg` | 394 | 13.1 KB |
| `cries/gen4/0395.ogg` | 395 | 15.8 KB |
| `cries/gen4/0396.ogg` | 396 | 16.2 KB |
| `cries/gen4/0397.ogg` | 397 | 18.2 KB |
| `cries/gen4/0398.ogg` | 398 | 21.6 KB |
| `cries/gen4/0399.ogg` | 399 | 17.9 KB |
| `cries/gen4/0400.ogg` | 400 | 15.6 KB |
| `cries/gen4/0401.ogg` | 401 | 16.3 KB |
| `cries/gen4/0402.ogg` | 402 | 23.7 KB |
| `cries/gen4/0403.ogg` | 403 | 10.2 KB |
| `cries/gen4/0404.ogg` | 404 | 19.5 KB |
| `cries/gen4/0405.ogg` | 405 | 19.7 KB |
| `cries/gen4/0406.ogg` | 406 | 15.2 KB |
| `cries/gen4/0407.ogg` | 407 | 16.3 KB |
| `cries/gen4/0408.ogg` | 408 | 10.8 KB |
| `cries/gen4/0409.ogg` | 409 | 18.6 KB |
| `cries/gen4/0410.ogg` | 410 | 13.3 KB |
| `cries/gen4/0411.ogg` | 411 | 17.2 KB |
| `cries/gen4/0412.ogg` | 412 | 13.0 KB |
| `cries/gen4/0413.ogg` | 413 | 15.4 KB |
| `cries/gen4/0414.ogg` | 414 | 12.0 KB |
| `cries/gen4/0415.ogg` | 415 | 18.0 KB |
| `cries/gen4/0416.ogg` | 416 | 18.1 KB |
| `cries/gen4/0417.ogg` | 417 | 10.4 KB |
| `cries/gen4/0418.ogg` | 418 | 13.8 KB |
| `cries/gen4/0419.ogg` | 419 | 17.0 KB |
| `cries/gen4/0420.ogg` | 420 | 10.2 KB |
| `cries/gen4/0421.ogg` | 421 | 15.6 KB |
| `cries/gen4/0422.ogg` | 422 | 10.4 KB |
| `cries/gen4/0423.ogg` | 423 | 21.1 KB |
| `cries/gen4/0424.ogg` | 424 | 14.1 KB |
| `cries/gen4/0425.ogg` | 425 | 15.0 KB |
| `cries/gen4/0426.ogg` | 426 | 18.6 KB |
| `cries/gen4/0427.ogg` | 427 | 14.4 KB |
| `cries/gen4/0428.ogg` | 428 | 19.2 KB |
| `cries/gen4/0429.ogg` | 429 | 18.2 KB |
| `cries/gen4/0430.ogg` | 430 | 15.3 KB |
| `cries/gen4/0431.ogg` | 431 | 9.7 KB |
| `cries/gen4/0432.ogg` | 432 | 13.4 KB |
| `cries/gen4/0433.ogg` | 433 | 20.4 KB |
| `cries/gen4/0434.ogg` | 434 | 9.2 KB |
| `cries/gen4/0435.ogg` | 435 | 23.1 KB |
| `cries/gen4/0436.ogg` | 436 | 12.1 KB |
| `cries/gen4/0437.ogg` | 437 | 21.8 KB |
| `cries/gen4/0438.ogg` | 438 | 11.3 KB |
| `cries/gen4/0439.ogg` | 439 | 11.7 KB |
| `cries/gen4/0440.ogg` | 440 | 12.3 KB |
| `cries/gen4/0441.ogg` | 441 | 11.2 KB |
| `cries/gen4/0442.ogg` | 442 | 22.0 KB |
| `cries/gen4/0443.ogg` | 443 | 8.8 KB |
| `cries/gen4/0444.ogg` | 444 | 9.9 KB |
| `cries/gen4/0445.ogg` | 445 | 12.3 KB |
| `cries/gen4/0446.ogg` | 446 | 9.9 KB |
| `cries/gen4/0447.ogg` | 447 | 8.8 KB |
| `cries/gen4/0448.ogg` | 448 | 10.2 KB |
| `cries/gen4/0449.ogg` | 449 | 19.4 KB |
| `cries/gen4/0450.ogg` | 450 | 19.2 KB |
| `cries/gen4/0451.ogg` | 451 | 17.9 KB |
| `cries/gen4/0452.ogg` | 452 | 12.6 KB |
| `cries/gen4/0453.ogg` | 453 | 14.4 KB |
| `cries/gen4/0454.ogg` | 454 | 21.3 KB |
| `cries/gen4/0455.ogg` | 455 | 16.5 KB |
| `cries/gen4/0456.ogg` | 456 | 17.4 KB |
| `cries/gen4/0457.ogg` | 457 | 21.8 KB |
| `cries/gen4/0458.ogg` | 458 | 9.5 KB |
| `cries/gen4/0459.ogg` | 459 | 9.8 KB |
| `cries/gen4/0460.ogg` | 460 | 20.8 KB |
| `cries/gen4/0461.ogg` | 461 | 11.6 KB |
| `cries/gen4/0462.ogg` | 462 | 19.4 KB |
| `cries/gen4/0463.ogg` | 463 | 18.1 KB |
| `cries/gen4/0464.ogg` | 464 | 15.8 KB |
| `cries/gen4/0465.ogg` | 465 | 16.6 KB |
| `cries/gen4/0466.ogg` | 466 | 23.4 KB |
| `cries/gen4/0467.ogg` | 467 | 16.3 KB |
| `cries/gen4/0468.ogg` | 468 | 23.9 KB |
| `cries/gen4/0469.ogg` | 469 | 21.2 KB |
| `cries/gen4/0470.ogg` | 470 | 15.4 KB |
| `cries/gen4/0471.ogg` | 471 | 24.4 KB |
| `cries/gen4/0472.ogg` | 472 | 16.9 KB |
| `cries/gen4/0473.ogg` | 473 | 18.9 KB |
| `cries/gen4/0474.ogg` | 474 | 20.5 KB |
| `cries/gen4/0475.ogg` | 475 | 18.8 KB |
| `cries/gen4/0476.ogg` | 476 | 18.8 KB |
| `cries/gen4/0477.ogg` | 477 | 21.4 KB |
| `cries/gen4/0478.ogg` | 478 | 22.4 KB |
| `cries/gen4/0479.ogg` | 479 | 18.2 KB |
| `cries/gen4/0480.ogg` | 480 | 23.3 KB |
| `cries/gen4/0481.ogg` | 481 | 23.1 KB |
| `cries/gen4/0482.ogg` | 482 | 16.0 KB |
| `cries/gen4/0483.ogg` | 483 | 18.3 KB |
| `cries/gen4/0484.ogg` | 484 | 18.4 KB |
| `cries/gen4/0485.ogg` | 485 | 19.5 KB |
| `cries/gen4/0486.ogg` | 486 | 22.3 KB |
| `cries/gen4/0487.ogg` | 487 | 18.4 KB |
| `cries/gen4/0488.ogg` | 488 | 20.0 KB |
| `cries/gen4/0489.ogg` | 489 | 14.6 KB |
| `cries/gen4/0490.ogg` | 490 | 18.9 KB |
| `cries/gen4/0491.ogg` | 491 | 21.0 KB |
| `cries/gen4/0492.ogg` | 492 | 21.4 KB |
| `cries/gen4/0493.ogg` | 493 | 19.9 KB |

### cries/gen5/ — 第五世代 合众（#494–#649，156 个）

| 文件 | 全国图鉴号 | 体积 |
|---|---|---|
| `cries/gen5/0494.ogg` | 494 | 12.5 KB |
| `cries/gen5/0495.ogg` | 495 | 9.8 KB |
| `cries/gen5/0496.ogg` | 496 | 14.4 KB |
| `cries/gen5/0497.ogg` | 497 | 15.9 KB |
| `cries/gen5/0498.ogg` | 498 | 7.9 KB |
| `cries/gen5/0499.ogg` | 499 | 14.6 KB |
| `cries/gen5/0500.ogg` | 500 | 15.4 KB |
| `cries/gen5/0501.ogg` | 501 | 9.2 KB |
| `cries/gen5/0502.ogg` | 502 | 9.7 KB |
| `cries/gen5/0503.ogg` | 503 | 22.2 KB |
| `cries/gen5/0504.ogg` | 504 | 9.7 KB |
| `cries/gen5/0505.ogg` | 505 | 9.0 KB |
| `cries/gen5/0506.ogg` | 506 | 7.7 KB |
| `cries/gen5/0507.ogg` | 507 | 8.1 KB |
| `cries/gen5/0508.ogg` | 508 | 14.7 KB |
| `cries/gen5/0509.ogg` | 509 | 9.2 KB |
| `cries/gen5/0510.ogg` | 510 | 11.7 KB |
| `cries/gen5/0511.ogg` | 511 | 9.2 KB |
| `cries/gen5/0512.ogg` | 512 | 12.0 KB |
| `cries/gen5/0513.ogg` | 513 | 8.9 KB |
| `cries/gen5/0514.ogg` | 514 | 11.9 KB |
| `cries/gen5/0515.ogg` | 515 | 8.6 KB |
| `cries/gen5/0516.ogg` | 516 | 11.1 KB |
| `cries/gen5/0517.ogg` | 517 | 13.4 KB |
| `cries/gen5/0518.ogg` | 518 | 22.0 KB |
| `cries/gen5/0519.ogg` | 519 | 10.8 KB |
| `cries/gen5/0520.ogg` | 520 | 10.8 KB |
| `cries/gen5/0521.ogg` | 521 | 12.4 KB |
| `cries/gen5/0522.ogg` | 522 | 12.2 KB |
| `cries/gen5/0523.ogg` | 523 | 16.7 KB |
| `cries/gen5/0524.ogg` | 524 | 13.1 KB |
| `cries/gen5/0525.ogg` | 525 | 16.7 KB |
| `cries/gen5/0526.ogg` | 526 | 20.7 KB |
| `cries/gen5/0527.ogg` | 527 | 13.4 KB |
| `cries/gen5/0528.ogg` | 528 | 14.8 KB |
| `cries/gen5/0529.ogg` | 529 | 13.9 KB |
| `cries/gen5/0530.ogg` | 530 | 17.2 KB |
| `cries/gen5/0531.ogg` | 531 | 12.5 KB |
| `cries/gen5/0532.ogg` | 532 | 10.9 KB |
| `cries/gen5/0533.ogg` | 533 | 17.3 KB |
| `cries/gen5/0534.ogg` | 534 | 16.3 KB |
| `cries/gen5/0535.ogg` | 535 | 10.7 KB |
| `cries/gen5/0536.ogg` | 536 | 13.8 KB |
| `cries/gen5/0537.ogg` | 537 | 11.6 KB |
| `cries/gen5/0538.ogg` | 538 | 11.2 KB |
| `cries/gen5/0539.ogg` | 539 | 13.3 KB |
| `cries/gen5/0540.ogg` | 540 | 8.4 KB |
| `cries/gen5/0541.ogg` | 541 | 10.7 KB |
| `cries/gen5/0542.ogg` | 542 | 16.7 KB |
| `cries/gen5/0543.ogg` | 543 | 10.2 KB |
| `cries/gen5/0544.ogg` | 544 | 15.5 KB |
| `cries/gen5/0545.ogg` | 545 | 21.7 KB |
| `cries/gen5/0546.ogg` | 546 | 9.9 KB |
| `cries/gen5/0547.ogg` | 547 | 16.6 KB |
| `cries/gen5/0548.ogg` | 548 | 11.7 KB |
| `cries/gen5/0549.ogg` | 549 | 15.6 KB |
| `cries/gen5/0550.ogg` | 550 | 9.1 KB |
| `cries/gen5/0551.ogg` | 551 | 9.4 KB |
| `cries/gen5/0552.ogg` | 552 | 12.9 KB |
| `cries/gen5/0553.ogg` | 553 | 17.8 KB |
| `cries/gen5/0554.ogg` | 554 | 15.5 KB |
| `cries/gen5/0555.ogg` | 555 | 16.9 KB |
| `cries/gen5/0556.ogg` | 556 | 14.1 KB |
| `cries/gen5/0557.ogg` | 557 | 16.9 KB |
| `cries/gen5/0558.ogg` | 558 | 17.1 KB |
| `cries/gen5/0559.ogg` | 559 | 9.6 KB |
| `cries/gen5/0560.ogg` | 560 | 13.9 KB |
| `cries/gen5/0561.ogg` | 561 | 16.4 KB |
| `cries/gen5/0562.ogg` | 562 | 14.3 KB |
| `cries/gen5/0563.ogg` | 563 | 18.1 KB |
| `cries/gen5/0564.ogg` | 564 | 10.3 KB |
| `cries/gen5/0565.ogg` | 565 | 15.5 KB |
| `cries/gen5/0566.ogg` | 566 | 10.4 KB |
| `cries/gen5/0567.ogg` | 567 | 14.2 KB |
| `cries/gen5/0568.ogg` | 568 | 16.5 KB |
| `cries/gen5/0569.ogg` | 569 | 15.0 KB |
| `cries/gen5/0570.ogg` | 570 | 8.2 KB |
| `cries/gen5/0571.ogg` | 571 | 15.5 KB |
| `cries/gen5/0572.ogg` | 572 | 9.8 KB |
| `cries/gen5/0573.ogg` | 573 | 18.7 KB |
| `cries/gen5/0574.ogg` | 574 | 8.6 KB |
| `cries/gen5/0575.ogg` | 575 | 10.8 KB |
| `cries/gen5/0576.ogg` | 576 | 24.8 KB |
| `cries/gen5/0577.ogg` | 577 | 13.4 KB |
| `cries/gen5/0578.ogg` | 578 | 15.4 KB |
| `cries/gen5/0579.ogg` | 579 | 14.7 KB |
| `cries/gen5/0580.ogg` | 580 | 8.3 KB |
| `cries/gen5/0581.ogg` | 581 | 14.0 KB |
| `cries/gen5/0582.ogg` | 582 | 15.6 KB |
| `cries/gen5/0583.ogg` | 583 | 19.1 KB |
| `cries/gen5/0584.ogg` | 584 | 15.9 KB |
| `cries/gen5/0585.ogg` | 585 | 10.9 KB |
| `cries/gen5/0586.ogg` | 586 | 12.6 KB |
| `cries/gen5/0587.ogg` | 587 | 9.4 KB |
| `cries/gen5/0588.ogg` | 588 | 8.7 KB |
| `cries/gen5/0589.ogg` | 589 | 15.1 KB |
| `cries/gen5/0590.ogg` | 590 | 9.4 KB |
| `cries/gen5/0591.ogg` | 591 | 10.5 KB |
| `cries/gen5/0592.ogg` | 592 | 15.2 KB |
| `cries/gen5/0593.ogg` | 593 | 16.7 KB |
| `cries/gen5/0594.ogg` | 594 | 17.3 KB |
| `cries/gen5/0595.ogg` | 595 | 8.4 KB |
| `cries/gen5/0596.ogg` | 596 | 13.6 KB |
| `cries/gen5/0597.ogg` | 597 | 12.0 KB |
| `cries/gen5/0598.ogg` | 598 | 17.1 KB |
| `cries/gen5/0599.ogg` | 599 | 13.5 KB |
| `cries/gen5/0600.ogg` | 600 | 15.9 KB |
| `cries/gen5/0601.ogg` | 601 | 24.5 KB |
| `cries/gen5/0602.ogg` | 602 | 18.7 KB |
| `cries/gen5/0603.ogg` | 603 | 15.8 KB |
| `cries/gen5/0604.ogg` | 604 | 17.6 KB |
| `cries/gen5/0605.ogg` | 605 | 13.1 KB |
| `cries/gen5/0606.ogg` | 606 | 19.4 KB |
| `cries/gen5/0607.ogg` | 607 | 11.6 KB |
| `cries/gen5/0608.ogg` | 608 | 18.1 KB |
| `cries/gen5/0609.ogg` | 609 | 22.0 KB |
| `cries/gen5/0610.ogg` | 610 | 9.4 KB |
| `cries/gen5/0611.ogg` | 611 | 15.1 KB |
| `cries/gen5/0612.ogg` | 612 | 17.9 KB |
| `cries/gen5/0613.ogg` | 613 | 8.4 KB |
| `cries/gen5/0614.ogg` | 614 | 14.6 KB |
| `cries/gen5/0615.ogg` | 615 | 20.3 KB |
| `cries/gen5/0616.ogg` | 616 | 9.7 KB |
| `cries/gen5/0617.ogg` | 617 | 12.1 KB |
| `cries/gen5/0618.ogg` | 618 | 19.6 KB |
| `cries/gen5/0619.ogg` | 619 | 16.0 KB |
| `cries/gen5/0620.ogg` | 620 | 12.8 KB |
| `cries/gen5/0621.ogg` | 621 | 19.5 KB |
| `cries/gen5/0622.ogg` | 622 | 13.2 KB |
| `cries/gen5/0623.ogg` | 623 | 18.0 KB |
| `cries/gen5/0624.ogg` | 624 | 11.7 KB |
| `cries/gen5/0625.ogg` | 625 | 14.6 KB |
| `cries/gen5/0626.ogg` | 626 | 19.5 KB |
| `cries/gen5/0627.ogg` | 627 | 8.5 KB |
| `cries/gen5/0628.ogg` | 628 | 13.0 KB |
| `cries/gen5/0629.ogg` | 629 | 15.7 KB |
| `cries/gen5/0630.ogg` | 630 | 14.6 KB |
| `cries/gen5/0631.ogg` | 631 | 17.6 KB |
| `cries/gen5/0632.ogg` | 632 | 14.8 KB |
| `cries/gen5/0633.ogg` | 633 | 18.4 KB |
| `cries/gen5/0634.ogg` | 634 | 15.7 KB |
| `cries/gen5/0635.ogg` | 635 | 21.5 KB |
| `cries/gen5/0636.ogg` | 636 | 12.8 KB |
| `cries/gen5/0637.ogg` | 637 | 21.2 KB |
| `cries/gen5/0638.ogg` | 638 | 18.3 KB |
| `cries/gen5/0639.ogg` | 639 | 14.2 KB |
| `cries/gen5/0640.ogg` | 640 | 15.3 KB |
| `cries/gen5/0641.ogg` | 641 | 18.9 KB |
| `cries/gen5/0642.ogg` | 642 | 21.6 KB |
| `cries/gen5/0643.ogg` | 643 | 21.7 KB |
| `cries/gen5/0644.ogg` | 644 | 21.8 KB |
| `cries/gen5/0645.ogg` | 645 | 18.4 KB |
| `cries/gen5/0646.ogg` | 646 | 16.3 KB |
| `cries/gen5/0647.ogg` | 647 | 14.4 KB |
| `cries/gen5/0648.ogg` | 648 | 16.5 KB |
| `cries/gen5/0649.ogg` | 649 | 15.1 KB |

## 4. 来源与许可

详见仓库根目录 CREDITS.md 的「音频素材」与「音频库扩充」章节。Ninja Adventure（Pixel-boy & AAA）与 Kenney 的音频均为 CC0 1.0。
