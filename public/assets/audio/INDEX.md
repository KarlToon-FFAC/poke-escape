# 音频素材清单 (public/assets/audio/INDEX.md)

本目录收录游戏所需的全部本地音频：背景音乐 / 短曲（`bgm/`）、交互与战斗音效（`sfx/`）、以及 Gen 1 全部 151 只宝可梦叫声（`cries/`）。全部文件随仓库发布，运行时通过 BASE_URL 下的 assets/audio/ 路径读取，不依赖外链。

> 当前播放逻辑只接入了下表中标注「已接入」的 4 首 BGM 与 33 个 SFX。其余新增曲目、音效与叫声**已入库备用**，尚未接入；接入时按文件名引用即可。

## 总览

| 目录 | 文件数 | 构成 | 格式 | 体积 |
|---|---|---|---|---|
| `bgm/` | 22 | 原有 4 + 新增 18 | MP3 · 44.1 kHz · 立体声 · 96 kbps | 12.00 MB（12,588,007 字节） |
| `sfx/` | 59 | 原有 33 + 新增 26 | MP3 · 44.1 kHz · 单声道 · 64 kbps | 0.44 MB（464,765 字节） |
| `cries/` | 151 | Gen 1 `0001.ogg`–`0151.ogg` | OGG Vorbis（原始文件，未转码） | 1.95 MB（2,048,015 字节） |
| **音频合计** | **232** | | | **14.40 MB**（不含本清单） |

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

同步脚本：`node scripts/sync_pokemon_cries.mjs --ids 1-151 --concurrency 12`。后续扩充 Gen 2–9 示例：`node scripts/sync_pokemon_cries.mjs --ids 152-251`；也支持 `--ids 152,155,158`、`--force`、`--dry-run`。

本次 151 个文件中，150 个来自 `latest/`；`0025.ogg`（皮卡丘）对应的 `latest/25.ogg` 实际是 MP3 数据（文件头 FF FB，不是 OggS），因此自动回退使用 `legacy/25.ogg`。全部 151 个文件均通过 OggS 文件头校验，且 ffprobe 识别为 Vorbis。

| 文件 | 全国图鉴号 | 体积 |
|---|---|---|
| `cries/0001.ogg` | 1 | 13.4 KB |
| `cries/0002.ogg` | 2 | 12.0 KB |
| `cries/0003.ogg` | 3 | 13.6 KB |
| `cries/0004.ogg` | 4 | 11.0 KB |
| `cries/0005.ogg` | 5 | 12.7 KB |
| `cries/0006.ogg` | 6 | 12.8 KB |
| `cries/0007.ogg` | 7 | 11.9 KB |
| `cries/0008.ogg` | 8 | 13.5 KB |
| `cries/0009.ogg` | 9 | 13.7 KB |
| `cries/0010.ogg` | 10 | 9.7 KB |
| `cries/0011.ogg` | 11 | 15.5 KB |
| `cries/0012.ogg` | 12 | 12.0 KB |
| `cries/0013.ogg` | 13 | 12.6 KB |
| `cries/0014.ogg` | 14 | 13.3 KB |
| `cries/0015.ogg` | 15 | 14.0 KB |
| `cries/0016.ogg` | 16 | 7.7 KB |
| `cries/0017.ogg` | 17 | 12.0 KB |
| `cries/0018.ogg` | 18 | 14.1 KB |
| `cries/0019.ogg` | 19 | 8.5 KB |
| `cries/0020.ogg` | 20 | 8.7 KB |
| `cries/0021.ogg` | 21 | 13.3 KB |
| `cries/0022.ogg` | 22 | 12.8 KB |
| `cries/0023.ogg` | 23 | 14.8 KB |
| `cries/0024.ogg` | 24 | 13.0 KB |
| `cries/0025.ogg` | 25 | 5.9 KB |
| `cries/0026.ogg` | 26 | 14.7 KB |
| `cries/0027.ogg` | 27 | 9.4 KB |
| `cries/0028.ogg` | 28 | 10.5 KB |
| `cries/0029.ogg` | 29 | 9.4 KB |
| `cries/0030.ogg` | 30 | 10.6 KB |
| `cries/0031.ogg` | 31 | 12.0 KB |
| `cries/0032.ogg` | 32 | 9.6 KB |
| `cries/0033.ogg` | 33 | 11.9 KB |
| `cries/0034.ogg` | 34 | 16.2 KB |
| `cries/0035.ogg` | 35 | 9.6 KB |
| `cries/0036.ogg` | 36 | 10.8 KB |
| `cries/0037.ogg` | 37 | 15.6 KB |
| `cries/0038.ogg` | 38 | 15.2 KB |
| `cries/0039.ogg` | 39 | 7.7 KB |
| `cries/0040.ogg` | 40 | 8.4 KB |
| `cries/0041.ogg` | 41 | 13.0 KB |
| `cries/0042.ogg` | 42 | 13.4 KB |
| `cries/0043.ogg` | 43 | 12.1 KB |
| `cries/0044.ogg` | 44 | 10.1 KB |
| `cries/0045.ogg` | 45 | 16.3 KB |
| `cries/0046.ogg` | 46 | 17.5 KB |
| `cries/0047.ogg` | 47 | 19.3 KB |
| `cries/0048.ogg` | 48 | 14.9 KB |
| `cries/0049.ogg` | 49 | 14.0 KB |
| `cries/0050.ogg` | 50 | 14.3 KB |
| `cries/0051.ogg` | 51 | 16.8 KB |
| `cries/0052.ogg` | 52 | 10.6 KB |
| `cries/0053.ogg` | 53 | 13.7 KB |
| `cries/0054.ogg` | 54 | 11.6 KB |
| `cries/0055.ogg` | 55 | 10.2 KB |
| `cries/0056.ogg` | 56 | 12.3 KB |
| `cries/0057.ogg` | 57 | 12.6 KB |
| `cries/0058.ogg` | 58 | 10.8 KB |
| `cries/0059.ogg` | 59 | 12.5 KB |
| `cries/0060.ogg` | 60 | 10.8 KB |
| `cries/0061.ogg` | 61 | 8.4 KB |
| `cries/0062.ogg` | 62 | 11.2 KB |
| `cries/0063.ogg` | 63 | 14.8 KB |
| `cries/0064.ogg` | 64 | 14.5 KB |
| `cries/0065.ogg` | 65 | 18.1 KB |
| `cries/0066.ogg` | 66 | 11.5 KB |
| `cries/0067.ogg` | 67 | 10.9 KB |
| `cries/0068.ogg` | 68 | 12.1 KB |
| `cries/0069.ogg` | 69 | 8.6 KB |
| `cries/0070.ogg` | 70 | 11.8 KB |
| `cries/0071.ogg` | 71 | 13.8 KB |
| `cries/0072.ogg` | 72 | 13.6 KB |
| `cries/0073.ogg` | 73 | 16.3 KB |
| `cries/0074.ogg` | 74 | 16.4 KB |
| `cries/0075.ogg` | 75 | 18.2 KB |
| `cries/0076.ogg` | 76 | 15.1 KB |
| `cries/0077.ogg` | 77 | 17.5 KB |
| `cries/0078.ogg` | 78 | 15.3 KB |
| `cries/0079.ogg` | 79 | 8.7 KB |
| `cries/0080.ogg` | 80 | 11.0 KB |
| `cries/0081.ogg` | 81 | 13.4 KB |
| `cries/0082.ogg` | 82 | 17.3 KB |
| `cries/0083.ogg` | 83 | 10.3 KB |
| `cries/0084.ogg` | 84 | 14.2 KB |
| `cries/0085.ogg` | 85 | 14.9 KB |
| `cries/0086.ogg` | 86 | 12.6 KB |
| `cries/0087.ogg` | 87 | 13.7 KB |
| `cries/0088.ogg` | 88 | 10.1 KB |
| `cries/0089.ogg` | 89 | 11.8 KB |
| `cries/0090.ogg` | 90 | 12.0 KB |
| `cries/0091.ogg` | 91 | 13.8 KB |
| `cries/0092.ogg` | 92 | 17.3 KB |
| `cries/0093.ogg` | 93 | 16.4 KB |
| `cries/0094.ogg` | 94 | 11.5 KB |
| `cries/0095.ogg` | 95 | 16.2 KB |
| `cries/0096.ogg` | 96 | 18.5 KB |
| `cries/0097.ogg` | 97 | 18.0 KB |
| `cries/0098.ogg` | 98 | 17.4 KB |
| `cries/0099.ogg` | 99 | 15.7 KB |
| `cries/0100.ogg` | 100 | 17.1 KB |
| `cries/0101.ogg` | 101 | 17.3 KB |
| `cries/0102.ogg` | 102 | 14.9 KB |
| `cries/0103.ogg` | 103 | 18.8 KB |
| `cries/0104.ogg` | 104 | 11.0 KB |
| `cries/0105.ogg` | 105 | 11.6 KB |
| `cries/0106.ogg` | 106 | 13.5 KB |
| `cries/0107.ogg` | 107 | 12.8 KB |
| `cries/0108.ogg` | 108 | 11.1 KB |
| `cries/0109.ogg` | 109 | 13.1 KB |
| `cries/0110.ogg` | 110 | 14.0 KB |
| `cries/0111.ogg` | 111 | 14.0 KB |
| `cries/0112.ogg` | 112 | 15.9 KB |
| `cries/0113.ogg` | 113 | 12.3 KB |
| `cries/0114.ogg` | 114 | 12.6 KB |
| `cries/0115.ogg` | 115 | 12.8 KB |
| `cries/0116.ogg` | 116 | 10.8 KB |
| `cries/0117.ogg` | 117 | 10.6 KB |
| `cries/0118.ogg` | 118 | 9.8 KB |
| `cries/0119.ogg` | 119 | 13.0 KB |
| `cries/0120.ogg` | 120 | 13.5 KB |
| `cries/0121.ogg` | 121 | 15.6 KB |
| `cries/0122.ogg` | 122 | 13.0 KB |
| `cries/0123.ogg` | 123 | 11.1 KB |
| `cries/0124.ogg` | 124 | 19.6 KB |
| `cries/0125.ogg` | 125 | 18.7 KB |
| `cries/0126.ogg` | 126 | 13.9 KB |
| `cries/0127.ogg` | 127 | 10.6 KB |
| `cries/0128.ogg` | 128 | 13.4 KB |
| `cries/0129.ogg` | 129 | 15.4 KB |
| `cries/0130.ogg` | 130 | 13.7 KB |
| `cries/0131.ogg` | 131 | 11.8 KB |
| `cries/0132.ogg` | 132 | 10.7 KB |
| `cries/0133.ogg` | 133 | 11.4 KB |
| `cries/0134.ogg` | 134 | 20.4 KB |
| `cries/0135.ogg` | 135 | 12.1 KB |
| `cries/0136.ogg` | 136 | 15.6 KB |
| `cries/0137.ogg` | 137 | 16.0 KB |
| `cries/0138.ogg` | 138 | 11.9 KB |
| `cries/0139.ogg` | 139 | 11.6 KB |
| `cries/0140.ogg` | 140 | 11.0 KB |
| `cries/0141.ogg` | 141 | 11.6 KB |
| `cries/0142.ogg` | 142 | 18.4 KB |
| `cries/0143.ogg` | 143 | 8.3 KB |
| `cries/0144.ogg` | 144 | 16.7 KB |
| `cries/0145.ogg` | 145 | 12.6 KB |
| `cries/0146.ogg` | 146 | 16.0 KB |
| `cries/0147.ogg` | 147 | 10.7 KB |
| `cries/0148.ogg` | 148 | 12.9 KB |
| `cries/0149.ogg` | 149 | 13.7 KB |
| `cries/0150.ogg` | 150 | 18.7 KB |
| `cries/0151.ogg` | 151 | 19.1 KB |

## 4. 来源与许可

详见仓库根目录 CREDITS.md 的「音频素材」与「音频库扩充」章节。Ninja Adventure（Pixel-boy & AAA）与 Kenney 的音频均为 CC0 1.0。
