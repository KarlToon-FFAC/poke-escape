// 宝可梦素材总映射表（PE-008 / PE-005R 补齐）
// 仅静态导入仓库内现成静态 PNG（user-art 46×3=138 + PMD Walk 46[18 public + 28 user-art] = 184 个 PNG），
// 不导入无关 GIF（21.22 MB）以保持 Vite 构建轻量；不下载外部素材，不生成图片，不引入代码或音乐。
// 槽位 0..3 对齐主演示顺序：0=小火龙(4)、1=杰尼龟(7)、2=妙蛙种子(1)、3=波波(16)。
// 其余 42 个槽位覆盖剩余 40 只 MVP 物种及 2 只额外 PMD 物种（54 可达鸭、133 伊布），合计 46 只均已补齐正/背/图标/行走图。
// 另：e87275e 新增提取的其余 105 只初代 battle-sprites 仅保存在 aurora/user-art/battle-sprites/，暂不占用槽位。

// --- user-art 静态战斗正/背图与小图标（46 只槽位物种：42 MVP + 4 原 PMD 额外，138 个 PNG） ---
import front1 from '../user-art/battle-sprites/front-static/1.png';
import back1 from '../user-art/battle-sprites/back-static/1.png';
import icon1 from '../user-art/battle-sprites/icon/1.png';
import front3 from '../user-art/battle-sprites/front-static/3.png';
import back3 from '../user-art/battle-sprites/back-static/3.png';
import icon3 from '../user-art/battle-sprites/icon/3.png';
import front4 from '../user-art/battle-sprites/front-static/4.png';
import back4 from '../user-art/battle-sprites/back-static/4.png';
import icon4 from '../user-art/battle-sprites/icon/4.png';
import front7 from '../user-art/battle-sprites/front-static/7.png';
import back7 from '../user-art/battle-sprites/back-static/7.png';
import icon7 from '../user-art/battle-sprites/icon/7.png';
import front10 from '../user-art/battle-sprites/front-static/10.png';
import back10 from '../user-art/battle-sprites/back-static/10.png';
import icon10 from '../user-art/battle-sprites/icon/10.png';
import front12 from '../user-art/battle-sprites/front-static/12.png';
import back12 from '../user-art/battle-sprites/back-static/12.png';
import icon12 from '../user-art/battle-sprites/icon/12.png';
import front13 from '../user-art/battle-sprites/front-static/13.png';
import back13 from '../user-art/battle-sprites/back-static/13.png';
import icon13 from '../user-art/battle-sprites/icon/13.png';
import front15 from '../user-art/battle-sprites/front-static/15.png';
import back15 from '../user-art/battle-sprites/back-static/15.png';
import icon15 from '../user-art/battle-sprites/icon/15.png';
import front16 from '../user-art/battle-sprites/front-static/16.png';
import back16 from '../user-art/battle-sprites/back-static/16.png';
import icon16 from '../user-art/battle-sprites/icon/16.png';
import front18 from '../user-art/battle-sprites/front-static/18.png';
import back18 from '../user-art/battle-sprites/back-static/18.png';
import icon18 from '../user-art/battle-sprites/icon/18.png';
import front19 from '../user-art/battle-sprites/front-static/19.png';
import back19 from '../user-art/battle-sprites/back-static/19.png';
import icon19 from '../user-art/battle-sprites/icon/19.png';
import front20 from '../user-art/battle-sprites/front-static/20.png';
import back20 from '../user-art/battle-sprites/back-static/20.png';
import icon20 from '../user-art/battle-sprites/icon/20.png';
import front25 from '../user-art/battle-sprites/front-static/25.png';
import back25 from '../user-art/battle-sprites/back-static/25.png';
import icon25 from '../user-art/battle-sprites/icon/25.png';
import front26 from '../user-art/battle-sprites/front-static/26.png';
import back26 from '../user-art/battle-sprites/back-static/26.png';
import icon26 from '../user-art/battle-sprites/icon/26.png';
import front43 from '../user-art/battle-sprites/front-static/43.png';
import back43 from '../user-art/battle-sprites/back-static/43.png';
import icon43 from '../user-art/battle-sprites/icon/43.png';
import front45 from '../user-art/battle-sprites/front-static/45.png';
import back45 from '../user-art/battle-sprites/back-static/45.png';
import icon45 from '../user-art/battle-sprites/icon/45.png';
import front47 from '../user-art/battle-sprites/front-static/47.png';
import back47 from '../user-art/battle-sprites/back-static/47.png';
import icon47 from '../user-art/battle-sprites/icon/47.png';
import front54 from '../user-art/battle-sprites/front-static/54.png';
import back54 from '../user-art/battle-sprites/back-static/54.png';
import icon54 from '../user-art/battle-sprites/icon/54.png';
import front55 from '../user-art/battle-sprites/front-static/55.png';
import back55 from '../user-art/battle-sprites/back-static/55.png';
import icon55 from '../user-art/battle-sprites/icon/55.png';
import front57 from '../user-art/battle-sprites/front-static/57.png';
import back57 from '../user-art/battle-sprites/back-static/57.png';
import icon57 from '../user-art/battle-sprites/icon/57.png';
import front58 from '../user-art/battle-sprites/front-static/58.png';
import back58 from '../user-art/battle-sprites/back-static/58.png';
import icon58 from '../user-art/battle-sprites/icon/58.png';
import front59 from '../user-art/battle-sprites/front-static/59.png';
import back59 from '../user-art/battle-sprites/back-static/59.png';
import icon59 from '../user-art/battle-sprites/icon/59.png';
import front60 from '../user-art/battle-sprites/front-static/60.png';
import back60 from '../user-art/battle-sprites/back-static/60.png';
import icon60 from '../user-art/battle-sprites/icon/60.png';
import front62 from '../user-art/battle-sprites/front-static/62.png';
import back62 from '../user-art/battle-sprites/back-static/62.png';
import icon62 from '../user-art/battle-sprites/icon/62.png';
import front63 from '../user-art/battle-sprites/front-static/63.png';
import back63 from '../user-art/battle-sprites/back-static/63.png';
import icon63 from '../user-art/battle-sprites/icon/63.png';
import front64 from '../user-art/battle-sprites/front-static/64.png';
import back64 from '../user-art/battle-sprites/back-static/64.png';
import icon64 from '../user-art/battle-sprites/icon/64.png';
import front65 from '../user-art/battle-sprites/front-static/65.png';
import back65 from '../user-art/battle-sprites/back-static/65.png';
import icon65 from '../user-art/battle-sprites/icon/65.png';
import front67 from '../user-art/battle-sprites/front-static/67.png';
import back67 from '../user-art/battle-sprites/back-static/67.png';
import icon67 from '../user-art/battle-sprites/icon/67.png';
import front68 from '../user-art/battle-sprites/front-static/68.png';
import back68 from '../user-art/battle-sprites/back-static/68.png';
import icon68 from '../user-art/battle-sprites/icon/68.png';
import front74 from '../user-art/battle-sprites/front-static/74.png';
import back74 from '../user-art/battle-sprites/back-static/74.png';
import icon74 from '../user-art/battle-sprites/icon/74.png';
import front76 from '../user-art/battle-sprites/front-static/76.png';
import back76 from '../user-art/battle-sprites/back-static/76.png';
import icon76 from '../user-art/battle-sprites/icon/76.png';
import front92 from '../user-art/battle-sprites/front-static/92.png';
import back92 from '../user-art/battle-sprites/back-static/92.png';
import icon92 from '../user-art/battle-sprites/icon/92.png';
import front93 from '../user-art/battle-sprites/front-static/93.png';
import back93 from '../user-art/battle-sprites/back-static/93.png';
import icon93 from '../user-art/battle-sprites/icon/93.png';
import front94 from '../user-art/battle-sprites/front-static/94.png';
import back94 from '../user-art/battle-sprites/back-static/94.png';
import icon94 from '../user-art/battle-sprites/icon/94.png';
import front123 from '../user-art/battle-sprites/front-static/123.png';
import back123 from '../user-art/battle-sprites/back-static/123.png';
import icon123 from '../user-art/battle-sprites/icon/123.png';
import front127 from '../user-art/battle-sprites/front-static/127.png';
import back127 from '../user-art/battle-sprites/back-static/127.png';
import icon127 from '../user-art/battle-sprites/icon/127.png';
import front129 from '../user-art/battle-sprites/front-static/129.png';
import back129 from '../user-art/battle-sprites/back-static/129.png';
import icon129 from '../user-art/battle-sprites/icon/129.png';
import front130 from '../user-art/battle-sprites/front-static/130.png';
import back130 from '../user-art/battle-sprites/back-static/130.png';
import icon130 from '../user-art/battle-sprites/icon/130.png';
import front131 from '../user-art/battle-sprites/front-static/131.png';
import back131 from '../user-art/battle-sprites/back-static/131.png';
import icon131 from '../user-art/battle-sprites/icon/131.png';
import front133 from '../user-art/battle-sprites/front-static/133.png';
import back133 from '../user-art/battle-sprites/back-static/133.png';
import icon133 from '../user-art/battle-sprites/icon/133.png';
import front143 from '../user-art/battle-sprites/front-static/143.png';
import back143 from '../user-art/battle-sprites/back-static/143.png';
import icon143 from '../user-art/battle-sprites/icon/143.png';
import front144 from '../user-art/battle-sprites/front-static/144.png';
import back144 from '../user-art/battle-sprites/back-static/144.png';
import icon144 from '../user-art/battle-sprites/icon/144.png';
import front145 from '../user-art/battle-sprites/front-static/145.png';
import back145 from '../user-art/battle-sprites/back-static/145.png';
import icon145 from '../user-art/battle-sprites/icon/145.png';
import front146 from '../user-art/battle-sprites/front-static/146.png';
import back146 from '../user-art/battle-sprites/back-static/146.png';
import icon146 from '../user-art/battle-sprites/icon/146.png';
import front149 from '../user-art/battle-sprites/front-static/149.png';
import back149 from '../user-art/battle-sprites/back-static/149.png';
import icon149 from '../user-art/battle-sprites/icon/149.png';
import front150 from '../user-art/battle-sprites/front-static/150.png';
import back150 from '../user-art/battle-sprites/back-static/150.png';
import icon150 from '../user-art/battle-sprites/icon/150.png';

// --- public/assets/pmd 行走精灵（18 只既有 PMD 物种） ---
import pmdWalk0001 from '../../public/assets/pmd/0001/Walk-Anim.png';
import pmdWalk0004 from '../../public/assets/pmd/0004/Walk-Anim.png';
import pmdWalk0007 from '../../public/assets/pmd/0007/Walk-Anim.png';
import pmdWalk0016 from '../../public/assets/pmd/0016/Walk-Anim.png';
import pmdWalk0025 from '../../public/assets/pmd/0025/Walk-Anim.png';
import pmdWalk0043 from '../../public/assets/pmd/0043/Walk-Anim.png';
import pmdWalk0054 from '../../public/assets/pmd/0054/Walk-Anim.png';
import pmdWalk0058 from '../../public/assets/pmd/0058/Walk-Anim.png';
import pmdWalk0063 from '../../public/assets/pmd/0063/Walk-Anim.png';
import pmdWalk0064 from '../../public/assets/pmd/0064/Walk-Anim.png';
import pmdWalk0065 from '../../public/assets/pmd/0065/Walk-Anim.png';
import pmdWalk0129 from '../../public/assets/pmd/0129/Walk-Anim.png';
import pmdWalk0133 from '../../public/assets/pmd/0133/Walk-Anim.png';
import pmdWalk0143 from '../../public/assets/pmd/0143/Walk-Anim.png';
import pmdWalk0144 from '../../public/assets/pmd/0144/Walk-Anim.png';
import pmdWalk0145 from '../../public/assets/pmd/0145/Walk-Anim.png';
import pmdWalk0146 from '../../public/assets/pmd/0146/Walk-Anim.png';
import pmdWalk0150 from '../../public/assets/pmd/0150/Walk-Anim.png';

// --- aurora/user-art/pmd 行走精灵（PE-005R 自 main 6141e12..e87275e 提取的 28 只新增 PMD 物种） ---
import pmdWalk0003 from '../user-art/pmd/0003/Walk-Anim.png';
import pmdWalk0010 from '../user-art/pmd/0010/Walk-Anim.png';
import pmdWalk0012 from '../user-art/pmd/0012/Walk-Anim.png';
import pmdWalk0013 from '../user-art/pmd/0013/Walk-Anim.png';
import pmdWalk0015 from '../user-art/pmd/0015/Walk-Anim.png';
import pmdWalk0018 from '../user-art/pmd/0018/Walk-Anim.png';
import pmdWalk0019 from '../user-art/pmd/0019/Walk-Anim.png';
import pmdWalk0020 from '../user-art/pmd/0020/Walk-Anim.png';
import pmdWalk0026 from '../user-art/pmd/0026/Walk-Anim.png';
import pmdWalk0045 from '../user-art/pmd/0045/Walk-Anim.png';
import pmdWalk0047 from '../user-art/pmd/0047/Walk-Anim.png';
import pmdWalk0055 from '../user-art/pmd/0055/Walk-Anim.png';
import pmdWalk0057 from '../user-art/pmd/0057/Walk-Anim.png';
import pmdWalk0059 from '../user-art/pmd/0059/Walk-Anim.png';
import pmdWalk0060 from '../user-art/pmd/0060/Walk-Anim.png';
import pmdWalk0062 from '../user-art/pmd/0062/Walk-Anim.png';
import pmdWalk0067 from '../user-art/pmd/0067/Walk-Anim.png';
import pmdWalk0068 from '../user-art/pmd/0068/Walk-Anim.png';
import pmdWalk0074 from '../user-art/pmd/0074/Walk-Anim.png';
import pmdWalk0076 from '../user-art/pmd/0076/Walk-Anim.png';
import pmdWalk0092 from '../user-art/pmd/0092/Walk-Anim.png';
import pmdWalk0093 from '../user-art/pmd/0093/Walk-Anim.png';
import pmdWalk0094 from '../user-art/pmd/0094/Walk-Anim.png';
import pmdWalk0123 from '../user-art/pmd/0123/Walk-Anim.png';
import pmdWalk0127 from '../user-art/pmd/0127/Walk-Anim.png';
import pmdWalk0130 from '../user-art/pmd/0130/Walk-Anim.png';
import pmdWalk0131 from '../user-art/pmd/0131/Walk-Anim.png';
import pmdWalk0149 from '../user-art/pmd/0149/Walk-Anim.png';

export const PMD_DIRECTIONS = Object.freeze([
  'down',
  'down-right',
  'right',
  'up-right',
  'up',
  'up-left',
  'left',
  'down-left',
]);

// 不属于 src/core/data/species.ts MVP 42 清单、但原仓库已有 PMD 的 4 只额外物种（现已补齐 user-art 正/背/图标）
const EXTRA_PMD_DEX_IDS = new Set([4, 7, 54, 133]);

const USER_ART_STATIC = Object.freeze({
  1: { front: front1, back: back1, icon: icon1 },
  3: { front: front3, back: back3, icon: icon3 },
  4: { front: front4, back: back4, icon: icon4 },
  7: { front: front7, back: back7, icon: icon7 },
  10: { front: front10, back: back10, icon: icon10 },
  12: { front: front12, back: back12, icon: icon12 },
  13: { front: front13, back: back13, icon: icon13 },
  15: { front: front15, back: back15, icon: icon15 },
  16: { front: front16, back: back16, icon: icon16 },
  18: { front: front18, back: back18, icon: icon18 },
  19: { front: front19, back: back19, icon: icon19 },
  20: { front: front20, back: back20, icon: icon20 },
  25: { front: front25, back: back25, icon: icon25 },
  26: { front: front26, back: back26, icon: icon26 },
  43: { front: front43, back: back43, icon: icon43 },
  45: { front: front45, back: back45, icon: icon45 },
  47: { front: front47, back: back47, icon: icon47 },
  54: { front: front54, back: back54, icon: icon54 },
  55: { front: front55, back: back55, icon: icon55 },
  57: { front: front57, back: back57, icon: icon57 },
  58: { front: front58, back: back58, icon: icon58 },
  59: { front: front59, back: back59, icon: icon59 },
  60: { front: front60, back: back60, icon: icon60 },
  62: { front: front62, back: back62, icon: icon62 },
  63: { front: front63, back: back63, icon: icon63 },
  64: { front: front64, back: back64, icon: icon64 },
  65: { front: front65, back: back65, icon: icon65 },
  67: { front: front67, back: back67, icon: icon67 },
  68: { front: front68, back: back68, icon: icon68 },
  74: { front: front74, back: back74, icon: icon74 },
  76: { front: front76, back: back76, icon: icon76 },
  92: { front: front92, back: back92, icon: icon92 },
  93: { front: front93, back: back93, icon: icon93 },
  94: { front: front94, back: back94, icon: icon94 },
  123: { front: front123, back: back123, icon: icon123 },
  127: { front: front127, back: back127, icon: icon127 },
  129: { front: front129, back: back129, icon: icon129 },
  130: { front: front130, back: back130, icon: icon130 },
  131: { front: front131, back: back131, icon: icon131 },
  133: { front: front133, back: back133, icon: icon133 },
  143: { front: front143, back: back143, icon: icon143 },
  144: { front: front144, back: back144, icon: icon144 },
  145: { front: front145, back: back145, icon: icon145 },
  146: { front: front146, back: back146, icon: icon146 },
  149: { front: front149, back: back149, icon: icon149 },
  150: { front: front150, back: back150, icon: icon150 },
});

// 帧尺寸与 Duration 均核对自对应目录 AnimData.xml（rows 固定 8 向）
const PMD_WALK_ASSETS = Object.freeze({
  1: { paddedId: '0001', url: pmdWalk0001, sourcePath: 'public/assets/pmd/0001/Walk-Anim.png', frameWidth: 40, frameHeight: 40, durations: Object.freeze([4, 4, 4, 4, 4, 4]) },
  3: { paddedId: '0003', url: pmdWalk0003, sourcePath: 'aurora/user-art/pmd/0003/Walk-Anim.png', frameWidth: 32, frameHeight: 32, durations: Object.freeze([8, 16, 8, 16]) },
  4: { paddedId: '0004', url: pmdWalk0004, sourcePath: 'public/assets/pmd/0004/Walk-Anim.png', frameWidth: 32, frameHeight: 32, durations: Object.freeze([6, 8, 6, 8]) },
  7: { paddedId: '0007', url: pmdWalk0007, sourcePath: 'public/assets/pmd/0007/Walk-Anim.png', frameWidth: 32, frameHeight: 32, durations: Object.freeze([12, 8, 12, 8]) },
  10: { paddedId: '0010', url: pmdWalk0010, sourcePath: 'aurora/user-art/pmd/0010/Walk-Anim.png', frameWidth: 32, frameHeight: 32, durations: Object.freeze([10, 10, 10]) },
  12: { paddedId: '0012', url: pmdWalk0012, sourcePath: 'aurora/user-art/pmd/0012/Walk-Anim.png', frameWidth: 32, frameHeight: 56, durations: Object.freeze([8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8]) },
  13: { paddedId: '0013', url: pmdWalk0013, sourcePath: 'aurora/user-art/pmd/0013/Walk-Anim.png', frameWidth: 32, frameHeight: 40, durations: Object.freeze([8, 10, 8]) },
  15: { paddedId: '0015', url: pmdWalk0015, sourcePath: 'aurora/user-art/pmd/0015/Walk-Anim.png', frameWidth: 32, frameHeight: 48, durations: Object.freeze([4, 4, 4, 4]) },
  16: { paddedId: '0016', url: pmdWalk0016, sourcePath: 'public/assets/pmd/0016/Walk-Anim.png', frameWidth: 32, frameHeight: 32, durations: Object.freeze([6, 4, 4, 4, 4]) },
  18: { paddedId: '0018', url: pmdWalk0018, sourcePath: 'aurora/user-art/pmd/0018/Walk-Anim.png', frameWidth: 32, frameHeight: 40, durations: Object.freeze([8, 12, 8, 12]) },
  19: { paddedId: '0019', url: pmdWalk0019, sourcePath: 'aurora/user-art/pmd/0019/Walk-Anim.png', frameWidth: 48, frameHeight: 40, durations: Object.freeze([6, 4, 4, 4, 4, 4, 4]) },
  20: { paddedId: '0020', url: pmdWalk0020, sourcePath: 'aurora/user-art/pmd/0020/Walk-Anim.png', frameWidth: 40, frameHeight: 48, durations: Object.freeze([4, 6, 4, 4, 4, 4]) },
  25: { paddedId: '0025', url: pmdWalk0025, sourcePath: 'public/assets/pmd/0025/Walk-Anim.png', frameWidth: 32, frameHeight: 40, durations: Object.freeze([8, 10, 8, 10]) },
  26: { paddedId: '0026', url: pmdWalk0026, sourcePath: 'aurora/user-art/pmd/0026/Walk-Anim.png', frameWidth: 40, frameHeight: 48, durations: Object.freeze([8, 10, 8, 10]) },
  43: { paddedId: '0043', url: pmdWalk0043, sourcePath: 'public/assets/pmd/0043/Walk-Anim.png', frameWidth: 24, frameHeight: 40, durations: Object.freeze([8, 4, 8, 6, 8, 4, 8, 6]) },
  45: { paddedId: '0045', url: pmdWalk0045, sourcePath: 'aurora/user-art/pmd/0045/Walk-Anim.png', frameWidth: 32, frameHeight: 32, durations: Object.freeze([8, 10, 8, 10]) },
  47: { paddedId: '0047', url: pmdWalk0047, sourcePath: 'aurora/user-art/pmd/0047/Walk-Anim.png', frameWidth: 32, frameHeight: 32, durations: Object.freeze([8, 10, 8, 10]) },
  54: { paddedId: '0054', url: pmdWalk0054, sourcePath: 'public/assets/pmd/0054/Walk-Anim.png', frameWidth: 24, frameHeight: 40, durations: Object.freeze([8, 12, 8, 12]) },
  55: { paddedId: '0055', url: pmdWalk0055, sourcePath: 'aurora/user-art/pmd/0055/Walk-Anim.png', frameWidth: 32, frameHeight: 40, durations: Object.freeze([8, 12, 8, 12]) },
  57: { paddedId: '0057', url: pmdWalk0057, sourcePath: 'aurora/user-art/pmd/0057/Walk-Anim.png', frameWidth: 32, frameHeight: 40, durations: Object.freeze([6, 8, 6, 8]) },
  58: { paddedId: '0058', url: pmdWalk0058, sourcePath: 'public/assets/pmd/0058/Walk-Anim.png', frameWidth: 32, frameHeight: 40, durations: Object.freeze([6, 8, 6, 8]) },
  59: { paddedId: '0059', url: pmdWalk0059, sourcePath: 'aurora/user-art/pmd/0059/Walk-Anim.png', frameWidth: 32, frameHeight: 48, durations: Object.freeze([8, 10, 8, 10]) },
  60: { paddedId: '0060', url: pmdWalk0060, sourcePath: 'aurora/user-art/pmd/0060/Walk-Anim.png', frameWidth: 32, frameHeight: 40, durations: Object.freeze([8, 6, 6, 6, 6]) },
  62: { paddedId: '0062', url: pmdWalk0062, sourcePath: 'aurora/user-art/pmd/0062/Walk-Anim.png', frameWidth: 40, frameHeight: 40, durations: Object.freeze([8, 10, 8, 10]) },
  63: { paddedId: '0063', url: pmdWalk0063, sourcePath: 'public/assets/pmd/0063/Walk-Anim.png', frameWidth: 32, frameHeight: 48, durations: Object.freeze([8, 10, 8, 10, 8, 10, 8, 10]) },
  64: { paddedId: '0064', url: pmdWalk0064, sourcePath: 'public/assets/pmd/0064/Walk-Anim.png', frameWidth: 40, frameHeight: 40, durations: Object.freeze([8, 12, 8, 12]) },
  65: { paddedId: '0065', url: pmdWalk0065, sourcePath: 'public/assets/pmd/0065/Walk-Anim.png', frameWidth: 32, frameHeight: 40, durations: Object.freeze([8, 12, 8, 12]) },
  67: { paddedId: '0067', url: pmdWalk0067, sourcePath: 'aurora/user-art/pmd/0067/Walk-Anim.png', frameWidth: 32, frameHeight: 48, durations: Object.freeze([8, 10, 8, 10]) },
  68: { paddedId: '0068', url: pmdWalk0068, sourcePath: 'aurora/user-art/pmd/0068/Walk-Anim.png', frameWidth: 32, frameHeight: 48, durations: Object.freeze([8, 10, 8, 10]) },
  74: { paddedId: '0074', url: pmdWalk0074, sourcePath: 'aurora/user-art/pmd/0074/Walk-Anim.png', frameWidth: 32, frameHeight: 32, durations: Object.freeze([8, 10, 8, 10]) },
  76: { paddedId: '0076', url: pmdWalk0076, sourcePath: 'aurora/user-art/pmd/0076/Walk-Anim.png', frameWidth: 32, frameHeight: 40, durations: Object.freeze([8, 12, 8, 12]) },
  92: { paddedId: '0092', url: pmdWalk0092, sourcePath: 'aurora/user-art/pmd/0092/Walk-Anim.png', frameWidth: 48, frameHeight: 64, durations: Object.freeze([6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6]) },
  93: { paddedId: '0093', url: pmdWalk0093, sourcePath: 'aurora/user-art/pmd/0093/Walk-Anim.png', frameWidth: 32, frameHeight: 56, durations: Object.freeze([6, 6, 6, 10, 6, 6, 6, 6, 10, 6]) },
  94: { paddedId: '0094', url: pmdWalk0094, sourcePath: 'aurora/user-art/pmd/0094/Walk-Anim.png', frameWidth: 32, frameHeight: 40, durations: Object.freeze([8, 10, 8, 10]) },
  123: { paddedId: '0123', url: pmdWalk0123, sourcePath: 'aurora/user-art/pmd/0123/Walk-Anim.png', frameWidth: 40, frameHeight: 48, durations: Object.freeze([8, 10, 8, 10]) },
  127: { paddedId: '0127', url: pmdWalk0127, sourcePath: 'aurora/user-art/pmd/0127/Walk-Anim.png', frameWidth: 32, frameHeight: 48, durations: Object.freeze([8, 12, 8, 12]) },
  129: { paddedId: '0129', url: pmdWalk0129, sourcePath: 'public/assets/pmd/0129/Walk-Anim.png', frameWidth: 32, frameHeight: 40, durations: Object.freeze([6, 2, 4, 6, 4, 2, 6]) },
  130: { paddedId: '0130', url: pmdWalk0130, sourcePath: 'aurora/user-art/pmd/0130/Walk-Anim.png', frameWidth: 88, frameHeight: 128, durations: Object.freeze([10, 14, 10, 14]) },
  131: { paddedId: '0131', url: pmdWalk0131, sourcePath: 'aurora/user-art/pmd/0131/Walk-Anim.png', frameWidth: 48, frameHeight: 56, durations: Object.freeze([10, 12, 10, 12]) },
  133: { paddedId: '0133', url: pmdWalk0133, sourcePath: 'public/assets/pmd/0133/Walk-Anim.png', frameWidth: 40, frameHeight: 48, durations: Object.freeze([4, 4, 4, 4, 6, 2, 2]) },
  143: { paddedId: '0143', url: pmdWalk0143, sourcePath: 'public/assets/pmd/0143/Walk-Anim.png', frameWidth: 32, frameHeight: 48, durations: Object.freeze([8, 10, 8, 10]) },
  144: { paddedId: '0144', url: pmdWalk0144, sourcePath: 'public/assets/pmd/0144/Walk-Anim.png', frameWidth: 88, frameHeight: 88, durations: Object.freeze([8, 10, 8, 10]) },
  145: { paddedId: '0145', url: pmdWalk0145, sourcePath: 'public/assets/pmd/0145/Walk-Anim.png', frameWidth: 56, frameHeight: 96, durations: Object.freeze([6, 6, 6, 6]) },
  146: { paddedId: '0146', url: pmdWalk0146, sourcePath: 'public/assets/pmd/0146/Walk-Anim.png', frameWidth: 80, frameHeight: 96, durations: Object.freeze([8, 10, 8, 10]) },
  149: { paddedId: '0149', url: pmdWalk0149, sourcePath: 'aurora/user-art/pmd/0149/Walk-Anim.png', frameWidth: 40, frameHeight: 56, durations: Object.freeze([8, 12, 8, 12]) },
  150: { paddedId: '0150', url: pmdWalk0150, sourcePath: 'public/assets/pmd/0150/Walk-Anim.png', frameWidth: 48, frameHeight: 56, durations: Object.freeze([12, 6, 6, 12, 6, 6]) },
});

const SPECIES_NOTES = Object.freeze({
  4: Object.freeze(['非 src/core/data/species.ts MVP 42 清单，PE-005R 已自 main e87275e 补齐 user-art 正/背/图标与动图']),
  7: Object.freeze(['非 src/core/data/species.ts MVP 42 清单，PE-005R 已自 main e87275e 补齐 user-art 正/背/图标与动图']),
  54: Object.freeze([
    '非 src/core/data/species.ts MVP 42 清单，PE-005R 已自 main e87275e 补齐 user-art 正/背/图标与动图',
    'Walk-Anim.png 与 Idle-Anim.png 文件字节完全相同 (sha256: 890be6802682)',
  ]),
  133: Object.freeze(['非 src/core/data/species.ts MVP 42 清单，PE-005R 已自 main e87275e 补齐 user-art 正/背/图标与动图']),
});

// 槽位顺序：0..3 为指定核心槽位；其余 42 个槽位覆盖剩余 40 只 MVP 物种与 2 只额外 PMD 物种（54, 133）
const ORDERED_SPECIES = Object.freeze([
  [4, '小火龙'],
  [7, '杰尼龟'],
  [1, '妙蛙种子'],
  [16, '波波'],
  [3, '妙蛙花'],
  [10, '绿毛虫'],
  [12, '巴大蝶'],
  [13, '独角虫'],
  [15, '大针蜂'],
  [18, '大比鸟'],
  [19, '小拉达'],
  [20, '拉达'],
  [25, '皮卡丘'],
  [26, '雷丘'],
  [43, '走路草'],
  [45, '霸王花'],
  [47, '派拉斯特'],
  [54, '可达鸭'],
  [55, '哥达鸭'],
  [57, '火爆猴'],
  [58, '卡蒂狗'],
  [59, '风速狗'],
  [60, '蚊香蝌蚪'],
  [62, '蚊香泳士'],
  [63, '凯西'],
  [64, '勇基拉'],
  [65, '胡地'],
  [67, '豪力'],
  [68, '怪力'],
  [74, '小拳石'],
  [76, '隆隆岩'],
  [92, '鬼斯'],
  [93, '鬼斯通'],
  [94, '耿鬼'],
  [123, '飞天螳螂'],
  [127, '凯罗斯'],
  [129, '鲤鱼王'],
  [130, '暴鲤龙'],
  [131, '拉普拉斯'],
  [133, '伊布'],
  [143, '卡比兽'],
  [144, '急冻鸟'],
  [145, '闪电鸟'],
  [146, '火焰鸟'],
  [149, '快龙'],
  [150, '超梦'],
]);

function buildEntry([dexId, name], slot) {
  const ua = USER_ART_STATIC[dexId] ?? null;
  const pmdWalk = PMD_WALK_ASSETS[dexId] ?? null;

  if (!ua) {
    throw new Error(`Missing user-art static sprites for dexId=${dexId}`);
  }
  if (!pmdWalk) {
    throw new Error(`Missing PMD Walk asset for dexId=${dexId}`);
  }

  const extraPmd = EXTRA_PMD_DEX_IDS.has(dexId);
  const inMvp42 = !extraPmd;
  const battleDegraded = false;
  const iconDegraded = false;
  const walkDegraded = false;
  const degradationReasons = [];

  return Object.freeze({
    slot,
    dexId,
    name,
    inMvp42,
    extraPmd,
    front: ua.front,
    back: ua.back,
    icon: ua.icon,
    walk: pmdWalk.url,
    frontFrame: null,
    backFrame: null,
    iconFrame: null,
    walkFrame: Object.freeze({
      frameWidth: pmdWalk.frameWidth,
      frameHeight: pmdWalk.frameHeight,
      cols: pmdWalk.durations.length,
      rows: PMD_DIRECTIONS.length,
      durations: pmdWalk.durations,
    }),
    battleSource: 'user-art-static',
    iconSource: 'user-art-icon',
    walkSource: 'pmd-walk',
    battleDegraded,
    iconDegraded,
    walkDegraded,
    degraded: false,
    degradationReasons: Object.freeze(degradationReasons),
    notes: SPECIES_NOTES[dexId] ?? Object.freeze([]),
    sourcePaths: Object.freeze({
      front: `aurora/user-art/battle-sprites/front-static/${dexId}.png`,
      back: `aurora/user-art/battle-sprites/back-static/${dexId}.png`,
      icon: `aurora/user-art/battle-sprites/icon/${dexId}.png`,
      walk: pmdWalk.sourcePath,
    }),
    // 仓库内现有动态/闪光 GIF 仅保留路径索引，不静态导入以避免增大打包体积
    animatedAssets: Object.freeze({
      frontGif: `aurora/user-art/battle-sprites/front/${dexId}.gif`,
      backGif: `aurora/user-art/battle-sprites/back/${dexId}.gif`,
      shinyFrontGif: `aurora/user-art/battle-sprites/shiny-front/${dexId}.gif`,
      shinyBackGif: `aurora/user-art/battle-sprites/shiny-back/${dexId}.gif`,
    }),
  });
}

export const ROSTER = Object.freeze(ORDERED_SPECIES.map(buildEntry));
export const ROSTER_COUNT = ROSTER.length;

const byDex = {};
for (const entry of ROSTER) {
  byDex[entry.dexId] = entry;
}
export const ROSTER_BY_DEX = Object.freeze(byDex);

export const ROSTER_STATS = Object.freeze({
  total: ROSTER.length,
  mvp42: ROSTER.filter((e) => e.inMvp42).length,
  extraPmd: ROSTER.filter((e) => e.extraPmd).length,
  fullUserArtAndPmd: ROSTER.filter((e) => !e.degraded).length,
  walkFallbackToIcon: ROSTER.filter((e) => e.walkDegraded).length,
  battleFallbackToPmdIdle: ROSTER.filter((e) => e.battleDegraded).length,
  iconFallbackToPmdIdle: ROSTER.filter((e) => e.iconDegraded).length,
  degradedTotal: ROSTER.filter((e) => e.degraded).length,
});

export function resolveRosterSlot(id) {
  const n = Number.isFinite(id) ? Math.floor(id) : 0;
  return ((n % ROSTER.length) + ROSTER.length) % ROSTER.length;
}

export function getRosterEntry(id) {
  return ROSTER[resolveRosterSlot(id)];
}

export function getRosterEntryByDex(dexId) {
  if (!Number.isInteger(dexId)) return null;
  return Object.prototype.hasOwnProperty.call(ROSTER_BY_DEX, dexId) ? ROSTER_BY_DEX[dexId] : null;
}
