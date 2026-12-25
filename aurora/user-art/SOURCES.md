# aurora/user-art 来源说明（PE-005）

本目录仅存放从本仓库 GitHub `origin/main` 最新提交（`6141e12e615f12db467901b6e396273f47f5de47`，2026-12-25 17:58:37 +0800）**本次新增**提取的美术图片与本来源说明。未引入音乐、代码、`node_modules` 或任何第三方仓库。

## 1. 提取内容（`battle-sprites/`）

- **来源提交**：`6141e12e615f12db467901b6e396273f47f5de47`（父基线 `299eaccaefc4c855771bcf0b3394843562be39a7`）
- **原仓库路径**：`public/assets/battle-sprites/`（本目录对应 `aurora/user-art/battle-sprites/`）
- **文件数量与体积**：共 294 个图片文件（168 个 `.gif` + 126 个 `.png`），6,330,868 字节（6.04 MB）；42 只 Gen 1 宝可梦 × 7 个子目录：
  - `back/{id}.gif`（42 个，1,553,994 B）：己方/主角出战宝可梦背面动态精灵
  - `back-static/{id}.png`（42 个，35,791 B）：己方/主角出战宝可梦背面静态像素图（96×96）
  - `shiny-back/{id}.gif`（42 个，1,554,759 B）：闪光背面动态精灵
  - `front/{id}.gif`（42 个，1,564,485 B）：敌方宝可梦正面动态精灵
  - `front-static/{id}.png`（42 个，39,843 B）：敌方宝可梦正面静态像素图（96×96）
  - `shiny-front/{id}.gif`（42 个，1,568,839 B）：闪光正面动态精灵
  - `icon/{id}.png`（42 个，13,157 B）：队伍菜单小图标（40×30）

## 2. 上游来源与许可（据 `main` 提交 `6141e12` 的同步脚本说明及 `battleAssets.ts`）

- **上游仓库**：PokeAPI / sprites（`https://github.com/PokeAPI/sprites`）
- **原始 URL 规律**（`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon`）：
  - `front/`, `back/`, `shiny-front/`, `shiny-back/`：优先 `versions/generation-v/black-white/animated/{back/}{shiny/}{id}.gif`（回退 `other/showdown/{back/}{shiny/}{id}.gif`）
  - `front-static/`, `back-static/`：`{id}.png` / `back/{id}.png`（回退 `{id}.png`）
  - `icon/`：优先 `versions/generation-vii/icons/{id}.png`（回退 `versions/generation-viii/sword-shield/icons/{id}.png`，再回退 `{id}.png`）
- **注**：`main` 上的 `CREDITS.md` 未在 `6141e12` 更新，尚未收录 `battle-sprites/` 目录；本仓库既有 `CREDITS.md` 对 PokeAPI/sprites 标注为社区非营利素材库（MIT / 社区非营利），且原形象版权归 Nintendo / Creatures Inc. / GAME FREAK inc. / The Pokémon Company 所有。
- **合规红线**：仅限个人免费、非营利游玩与学习演示；严禁商业变现；如权利方提出要求须立即下架。
- **本次未提取说明**：提交 `6141e12` 及其前序 `e262a79` / `b43ae1f` / `9f15aec` 未新增任何训练师战斗正背图、大地图行走图或建筑瓦片；这些既有资源已在 `feat/aurora-rebuild@299eacc` 与 `main@6141e12` 中一致存在（见仓库根目录 `CREDITS.md`），因此未重复复制到本目录。

## 3. 覆盖物种（42 只，按全国图鉴号）

1 妙蛙种子, 3 妙蛙花, 10 绿毛虫, 12 巴大蝶, 13 独角虫, 15 大针蜂, 16 波波, 18 大比鸟, 19 小拉达, 20 拉达, 25 皮卡丘, 26 雷丘, 43 走路草, 45 霸王花, 47 派拉斯特, 55 哥达鸭, 57 火爆猴, 58 卡蒂狗, 59 风速狗, 60 蚊香蝌蚪, 62 蚊香泳士, 63 凯西, 64 勇基拉, 65 胡地, 67 豪力, 68 怪力, 74 小拳石, 76 隆隆岩, 92 鬼斯, 93 鬼斯通, 94 耿鬼, 123 飞天螳螂, 127 凯罗斯, 129 鲤鱼王, 130 暴鲤龙, 131 拉普拉斯, 143 卡比兽, 144 急冻鸟, 145 闪电鸟, 146 火焰鸟, 149 快龙, 150 超梦

## 4. 增量提取记录（PE-005R，`6141e12..e87275e`）

- **来源范围**：`git fetch origin main:main` 快进 `6141e12..e87275e`（保留 `feat/aurora-rebuild@299eacc` 未切分支），包含 `fae19af`（合并 `3c67173`）与 `e87275e` 两次提交新增美术资源；未改动既有 42 只 `battle-sprites` 与 18 只 `public/assets/pmd/`。
- **提取总量**：**822 个文件（794 张图片 + 28 份 `AnimData.xml`），16,441,329 字节（15.68 MB）**；未提取任何 `src/`、`scripts/`、`docs/`、`CREDITS.md` 或音频文件。
  1. `aurora/user-art/battle-sprites/`（`main@e87275e`，来源 `PokeAPI/sprites`）：新增 109 只初代宝可梦 × 7 子目录 = **763 个文件**（15,917,406 B）：
     - `front-static/`：+109 PNG（85,583 B），目录总计 151（125,426 B）
     - `back-static/`：+109 PNG（75,595 B），目录总计 151（111,386 B）
     - `icon/`：+109 PNG（32,048 B），目录总计 151（45,205 B）
     - `front/`：+109 GIF（3,967,073 B），目录总计 151（5,531,558 B）
     - `back/`：+109 GIF（3,898,752 B），目录总计 151（5,452,746 B）
     - `shiny-front/`：+109 GIF（3,964,009 B），目录总计 151（5,532,848 B）
     - `shiny-back/`：+109 GIF（3,894,346 B），目录总计 151（5,449,105 B）
     - 合并后 `battle-sprites/` 总计 **1,057 个文件（22,248,274 B / 21.22 MB）**，完整覆盖初代 151 只。
  2. `aurora/user-art/pmd/`（`main@fae19af`，来源 `PMDCollab/SpriteCollab`）：新增 28 只 MVP 物种 × 2 文件（`Walk-Anim.png` + `AnimData.xml`）= **56 个文件**（499,602 B）：`0003, 0010, 0012, 0013, 0015, 0018, 0019, 0020, 0026, 0045, 0047, 0055, 0057, 0059, 0060, 0062, 0067, 0068, 0074, 0076, 0092, 0093, 0094, 0123, 0127, 0130, 0131, 0149`。
  3. `aurora/user-art/frlg/`（`main@fae19af`，来源 `pret/pokefirered`）：新增 3 张 PNG = **24,321 B**：`hideout_buildings.png`（640×64，9,794 B）、`overworld.png`（640×512，8,428 B）、`poke_extras.png`（256×112，6,099 B）。
- **合规红线**：仅限个人免费非营利游玩与学习演示；严禁商业变现；如权利方提出要求须立即下架。
