#!/usr/bin/env node
/**
 * sync_pmd_assets.mjs — batch-localize PMD SpriteCollab overworld walking sprites.
 *
 * Zero external dependencies (Node >= 18, global fetch + node:zlib PNG decoder).
 *
 * Usage:
 *   node scripts/sync_pmd_assets.mjs                          # Gen 1: --from 1 --to 151
 *   node scripts/sync_pmd_assets.mjs --from 1 --to 151
 *   node scripts/sync_pmd_assets.mjs --from 152 --to 251       # Gen 2 (Johto)
 *   node scripts/sync_pmd_assets.mjs --ids 152,155,158         # arbitrary national dex IDs
 *   node scripts/sync_pmd_assets.mjs --ids 152-160,249,250     # --ids also accepts ranges
 *   node scripts/sync_pmd_assets.mjs --force                  # re-download existing non-empty files
 *   node scripts/sync_pmd_assets.mjs --concurrency 8          # parallel downloads (default 8)
 *   node scripts/sync_pmd_assets.mjs --no-manifest            # download only, do not rewrite the manifest
 *   node scripts/sync_pmd_assets.mjs --manifest-only          # re-measure local files and rewrite the manifest
 *
 * Output:
 *   public/assets/pmd/gen<1-9>/<4-digit-id>/Walk-Anim.png
 *   public/assets/pmd/gen<1-9>/<4-digit-id>/AnimData.xml
 *   src/game/assets/pmdManifest.ts   (generated; imported by src/game/assets/pmdRegistry.ts)
 *
 * Source: https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master/sprite/<4-digit-id>/
 * Idempotent: existing non-empty files are skipped unless --force is given.
 * Failed downloads are retried 3 times (4 attempts total) with backoff.
 *
 * Manifest rules:
 *   - Frame size / frame count come from the <Walk> block of AnimData.xml.
 *   - footBottomRow is measured from the PNG pixels (alpha > 16) of the down-facing Walk row:
 *       * default: the lowest opaque row across the down-facing frames (planted feet);
 *       * if that lowest row dips >= 3px below the median frame bottom (a lunging tail, a
 *         wingtip, a hop), the median frame bottom is used instead (typical planted pose).
 *   - Species already registered keep their curated cnName / isBoss / displayScale /
 *     footBottomRow (e.g. the hand-checked body bottoms of Articuno 0144 & Moltres 0146),
 *     unless --recompute-feet is passed.
 */
import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(SCRIPT_DIR, '..');
const OUT_DIR = path.join(ROOT, 'public', 'assets', 'pmd');
const MANIFEST = path.join(ROOT, 'src', 'game', 'assets', 'pmdManifest.ts');
const REGISTRY = path.join(ROOT, 'src', 'game', 'assets', 'pmdRegistry.ts');
const SOURCE = 'https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master/sprite';
const RETRIES = 3;
const ALPHA_THRESHOLD = 16;
const DIP_TOLERANCE = 3;

/** Simplified Chinese names (PokeAPI language id 12, zh-Hans), national dex 1-1025. */
const CN_NAMES = {
  1: '妙蛙种子', 2: '妙蛙草', 3: '妙蛙花', 4: '小火龙', 5: '火恐龙', 6: '喷火龙', 7: '杰尼龟', 8: '卡咪龟', 9: '水箭龟', 10: '绿毛虫', 11: '铁甲蛹', 12: '巴大蝶', 13: '独角虫', 14: '铁壳蛹', 15: '大针蜂', 16: '波波', 17: '比比鸟', 18: '大比鸟', 19: '小拉达', 20: '拉达', 21: '烈雀', 22: '大嘴雀', 23: '阿柏蛇', 24: '阿柏怪', 25: '皮卡丘', 26: '雷丘', 27: '穿山鼠', 28: '穿山王', 29: '尼多兰', 30: '尼多娜', 31: '尼多后', 32: '尼多朗', 33: '尼多力诺', 34: '尼多王', 35: '皮皮', 36: '皮可西', 37: '六尾', 38: '九尾', 39: '胖丁', 40: '胖可丁', 41: '超音蝠', 42: '大嘴蝠', 43: '走路草', 44: '臭臭花', 45: '霸王花', 46: '派拉斯', 47: '派拉斯特', 48: '毛球', 49: '摩鲁蛾', 50: '地鼠', 51: '三地鼠', 52: '喵喵', 53: '猫老大', 54: '可达鸭', 55: '哥达鸭', 56: '猴怪', 57: '火暴猴', 58: '卡蒂狗', 59: '风速狗', 60: '蚊香蝌蚪', 61: '蚊香君', 62: '蚊香泳士', 63: '凯西', 64: '勇基拉', 65: '胡地', 66: '腕力', 67: '豪力', 68: '怪力', 69: '喇叭芽', 70: '口呆花', 71: '大食花', 72: '玛瑙水母', 73: '毒刺水母', 74: '小拳石', 75: '隆隆石', 76: '隆隆岩', 77: '小火马', 78: '烈焰马', 79: '呆呆兽', 80: '呆壳兽', 81: '小磁怪', 82: '三合一磁怪', 83: '大葱鸭', 84: '嘟嘟', 85: '嘟嘟利', 86: '小海狮', 87: '白海狮', 88: '臭泥', 89: '臭臭泥', 90: '大舌贝', 91: '刺甲贝', 92: '鬼斯', 93: '鬼斯通', 94: '耿鬼', 95: '大岩蛇', 96: '催眠貘', 97: '引梦貘人', 98: '大钳蟹', 99: '巨钳蟹', 100: '霹雳电球', 101: '顽皮雷弹', 102: '蛋蛋', 103: '椰蛋树', 104: '卡拉卡拉', 105: '嘎啦嘎啦', 106: '飞腿郎', 107: '快拳郎', 108: '大舌头', 109: '瓦斯弹', 110: '双弹瓦斯', 111: '独角犀牛', 112: '钻角犀兽', 113: '吉利蛋', 114: '蔓藤怪', 115: '袋兽', 116: '墨海马', 117: '海刺龙', 118: '角金鱼', 119: '金鱼王', 120: '海星星', 121: '宝石海星', 122: '魔墙人偶', 123: '飞天螳螂', 124: '迷唇姐', 125: '电击兽', 126: '鸭嘴火兽', 127: '凯罗斯', 128: '肯泰罗', 129: '鲤鱼王', 130: '暴鲤龙', 131: '拉普拉斯', 132: '百变怪', 133: '伊布', 134: '水伊布', 135: '雷伊布', 136: '火伊布', 137: '多边兽', 138: '菊石兽', 139: '多刺菊石兽', 140: '化石盔', 141: '镰刀盔', 142: '化石翼龙', 143: '卡比兽', 144: '急冻鸟', 145: '闪电鸟', 146: '火焰鸟', 147: '迷你龙', 148: '哈克龙', 149: '快龙', 150: '超梦', 151: '梦幻', 152: '菊草叶', 153: '月桂叶', 154: '大竺葵', 155: '火球鼠', 156: '火岩鼠', 157: '火暴兽', 158: '小锯鳄', 159: '蓝鳄', 160: '大力鳄', 161: '尾立', 162: '大尾立', 163: '咕咕', 164: '猫头夜鹰', 165: '芭瓢虫', 166: '安瓢虫', 167: '圆丝蛛', 168: '阿利多斯', 169: '叉字蝠', 170: '灯笼鱼', 171: '电灯怪', 172: '皮丘', 173: '皮宝宝', 174: '宝宝丁', 175: '波克比', 176: '波克基古', 177: '天然雀', 178: '天然鸟', 179: '咩利羊', 180: '茸茸羊', 181: '电龙', 182: '美丽花', 183: '玛力露', 184: '玛力露丽', 185: '树才怪', 186: '蚊香蛙皇', 187: '毽子草', 188: '毽子花', 189: '毽子棉', 190: '长尾怪手', 191: '向日种子', 192: '向日花怪', 193: '蜻蜻蜓', 194: '乌波', 195: '沼王', 196: '太阳伊布', 197: '月亮伊布', 198: '黑暗鸦', 199: '呆呆王', 200: '梦妖', 201: '未知图腾', 202: '果然翁', 203: '麒麟奇', 204: '榛果球', 205: '佛烈托斯', 206: '土龙弟弟', 207: '天蝎', 208: '大钢蛇', 209: '布鲁', 210: '布鲁皇', 211: '千针鱼', 212: '巨钳螳螂', 213: '壶壶', 214: '赫拉克罗斯', 215: '狃拉', 216: '熊宝宝', 217: '圈圈熊', 218: '熔岩虫', 219: '熔岩蜗牛', 220: '小山猪', 221: '长毛猪', 222: '太阳珊瑚', 223: '铁炮鱼', 224: '章鱼桶', 225: '信使鸟', 226: '巨翅飞鱼', 227: '盔甲鸟', 228: '戴鲁比', 229: '黑鲁加', 230: '刺龙王', 231: '小小象', 232: '顿甲', 233: '多边兽２型', 234: '惊角鹿', 235: '图图犬', 236: '无畏小子', 237: '战舞郎', 238: '迷唇娃', 239: '电击怪', 240: '鸭嘴宝宝', 241: '大奶罐', 242: '幸福蛋', 243: '雷公', 244: '炎帝', 245: '水君', 246: '幼基拉斯', 247: '沙基拉斯', 248: '班基拉斯', 249: '洛奇亚', 250: '凤王', 251: '时拉比', 252: '木守宫', 253: '森林蜥蜴', 254: '蜥蜴王', 255: '火稚鸡', 256: '力壮鸡', 257: '火焰鸡', 258: '水跃鱼', 259: '沼跃鱼', 260: '巨沼怪', 261: '土狼犬', 262: '大狼犬', 263: '蛇纹熊', 264: '直冲熊', 265: '刺尾虫', 266: '甲壳茧', 267: '狩猎凤蝶', 268: '盾甲茧', 269: '毒粉蛾', 270: '莲叶童子', 271: '莲帽小童', 272: '乐天河童', 273: '橡实果', 274: '长鼻叶', 275: '狡猾天狗', 276: '傲骨燕', 277: '大王燕', 278: '长翅鸥', 279: '大嘴鸥', 280: '拉鲁拉丝', 281: '奇鲁莉安', 282: '沙奈朵', 283: '溜溜糖球', 284: '雨翅蛾', 285: '蘑蘑菇', 286: '斗笠菇', 287: '懒人獭', 288: '过动猿', 289: '请假王', 290: '土居忍士', 291: '铁面忍者', 292: '脱壳忍者', 293: '咕妞妞', 294: '吼爆弹', 295: '爆音怪', 296: '幕下力士', 297: '铁掌力士', 298: '露力丽', 299: '朝北鼻', 300: '向尾喵', 301: '优雅猫', 302: '勾魂眼', 303: '大嘴娃', 304: '可可多拉', 305: '可多拉', 306: '波士可多拉', 307: '玛沙那', 308: '恰雷姆', 309: '落雷兽', 310: '雷电兽', 311: '正电拍拍', 312: '负电拍拍', 313: '电萤虫', 314: '甜甜萤', 315: '毒蔷薇', 316: '溶食兽', 317: '吞食兽', 318: '利牙鱼', 319: '巨牙鲨', 320: '吼吼鲸', 321: '吼鲸王', 322: '呆火驼', 323: '喷火驼', 324: '煤炭龟', 325: '跳跳猪', 326: '噗噗猪', 327: '晃晃斑', 328: '大颚蚁', 329: '超音波幼虫', 330: '沙漠蜻蜓', 331: '刺球仙人掌', 332: '梦歌仙人掌', 333: '青绵鸟', 334: '七夕青鸟', 335: '猫鼬斩', 336: '饭匙蛇', 337: '月石', 338: '太阳岩', 339: '泥泥鳅', 340: '鲶鱼王', 341: '龙虾小兵', 342: '铁螯龙虾', 343: '天秤偶', 344: '念力土偶', 345: '触手百合', 346: '摇篮百合', 347: '太古羽虫', 348: '太古盔甲', 349: '丑丑鱼', 350: '美纳斯', 351: '飘浮泡泡', 352: '变隐龙', 353: '怨影娃娃', 354: '诅咒娃娃', 355: '夜巡灵', 356: '彷徨夜灵', 357: '热带龙', 358: '风铃铃', 359: '阿勃梭鲁', 360: '小果然', 361: '雪童子', 362: '冰鬼护', 363: '海豹球', 364: '海魔狮', 365: '帝牙海狮', 366: '珍珠贝', 367: '猎斑鱼', 368: '樱花鱼', 369: '古空棘鱼', 370: '爱心鱼', 371: '宝贝龙', 372: '甲壳龙', 373: '暴飞龙', 374: '铁哑铃', 375: '金属怪', 376: '巨金怪', 377: '雷吉洛克', 378: '雷吉艾斯', 379: '雷吉斯奇鲁', 380: '拉帝亚斯', 381: '拉帝欧斯', 382: '盖欧卡', 383: '固拉多', 384: '烈空坐', 385: '基拉祈', 386: '代欧奇希斯', 387: '草苗龟', 388: '树林龟', 389: '土台龟', 390: '小火焰猴', 391: '猛火猴', 392: '烈焰猴', 393: '波加曼', 394: '波皇子', 395: '帝王拿波', 396: '姆克儿', 397: '姆克鸟', 398: '姆克鹰', 399: '大牙狸', 400: '大尾狸', 401: '圆法师', 402: '音箱蟀', 403: '小猫怪', 404: '勒克猫', 405: '伦琴猫', 406: '含羞苞', 407: '罗丝雷朵', 408: '头盖龙', 409: '战槌龙', 410: '盾甲龙', 411: '护城龙', 412: '结草儿', 413: '结草贵妇', 414: '绅士蛾', 415: '三蜜蜂', 416: '蜂女王', 417: '帕奇利兹', 418: '泳圈鼬', 419: '浮潜鼬', 420: '樱花宝', 421: '樱花儿', 422: '无壳海兔', 423: '海兔兽', 424: '双尾怪手', 425: '飘飘球', 426: '随风球', 427: '卷卷耳', 428: '长耳兔', 429: '梦妖魔', 430: '乌鸦头头', 431: '魅力喵', 432: '东施喵', 433: '铃铛响', 434: '臭鼬噗', 435: '坦克臭鼬', 436: '铜镜怪', 437: '青铜钟', 438: '盆才怪', 439: '魔尼尼', 440: '小福蛋', 441: '聒噪鸟', 442: '花岩怪', 443: '圆陆鲨', 444: '尖牙陆鲨', 445: '烈咬陆鲨', 446: '小卡比兽', 447: '利欧路', 448: '路卡利欧', 449: '沙河马', 450: '河马兽', 451: '钳尾蝎', 452: '龙王蝎', 453: '不良蛙', 454: '毒骷蛙', 455: '尖牙笼', 456: '荧光鱼', 457: '霓虹鱼', 458: '小球飞鱼', 459: '雪笠怪', 460: '暴雪王', 461: '玛狃拉', 462: '自爆磁怪', 463: '大舌舔', 464: '超甲狂犀', 465: '巨蔓藤', 466: '电击魔兽', 467: '鸭嘴炎兽', 468: '波克基斯', 469: '远古巨蜓', 470: '叶伊布', 471: '冰伊布', 472: '天蝎王', 473: '象牙猪', 474: '多边兽乙型', 475: '艾路雷朵', 476: '大朝北鼻', 477: '黑夜魔灵', 478: '雪妖女', 479: '洛托姆', 480: '由克希', 481: '艾姆利多', 482: '亚克诺姆', 483: '帝牙卢卡', 484: '帕路奇亚', 485: '席多蓝恩', 486: '雷吉奇卡斯', 487: '骑拉帝纳', 488: '克雷色利亚', 489: '霏欧纳', 490: '玛纳霏', 491: '达克莱伊', 492: '谢米', 493: '阿尔宙斯', 494: '比克提尼', 495: '藤藤蛇', 496: '青藤蛇', 497: '君主蛇', 498: '暖暖猪', 499: '炒炒猪', 500: '炎武王', 501: '水水獭', 502: '双刃丸', 503: '大剑鬼', 504: '探探鼠', 505: '步哨鼠', 506: '小约克', 507: '哈约克', 508: '长毛狗', 509: '扒手猫', 510: '酷豹', 511: '花椰猴', 512: '花椰猿', 513: '爆香猴', 514: '爆香猿', 515: '冷水猴', 516: '冷水猿', 517: '食梦梦', 518: '梦梦蚀', 519: '豆豆鸽', 520: '咕咕鸽', 521: '高傲雉鸡', 522: '斑斑马', 523: '雷电斑马', 524: '石丸子', 525: '地幔岩', 526: '庞岩怪', 527: '滚滚蝙蝠', 528: '心蝙蝠', 529: '螺钉地鼠', 530: '龙头地鼠', 531: '差不多娃娃', 532: '搬运小匠', 533: '铁骨土人', 534: '修建老匠', 535: '圆蝌蚪', 536: '蓝蟾蜍', 537: '蟾蜍王', 538: '投摔鬼', 539: '打击鬼', 540: '虫宝包', 541: '宝包茧', 542: '保姆虫', 543: '百足蜈蚣', 544: '车轮球', 545: '蜈蚣王', 546: '木棉球', 547: '风妖精', 548: '百合根娃娃', 549: '裙儿小姐', 550: '野蛮鲈鱼', 551: '黑眼鳄', 552: '混混鳄', 553: '流氓鳄', 554: '火红不倒翁', 555: '达摩狒狒', 556: '沙铃仙人掌', 557: '石居蟹', 558: '岩殿居蟹', 559: '滑滑小子', 560: '头巾混混', 561: '象征鸟', 562: '哭哭面具', 563: '迭失棺', 564: '原盖海龟', 565: '肋骨海龟', 566: '始祖小鸟', 567: '始祖大鸟', 568: '破破袋', 569: '灰尘山', 570: '索罗亚', 571: '索罗亚克', 572: '泡沫栗鼠', 573: '奇诺栗鼠', 574: '哥德宝宝', 575: '哥德小童', 576: '哥德小姐', 577: '单卵细胞球', 578: '双卵细胞球', 579: '人造细胞卵', 580: '鸭宝宝', 581: '舞天鹅', 582: '迷你冰', 583: '多多冰', 584: '双倍多多冰', 585: '四季鹿', 586: '萌芽鹿', 587: '电飞鼠', 588: '盖盖虫', 589: '骑士蜗牛', 590: '哎呀球菇', 591: '败露球菇', 592: '轻飘飘', 593: '胖嘟嘟', 594: '保姆曼波', 595: '电电虫', 596: '电蜘蛛', 597: '种子铁球', 598: '坚果哑铃', 599: '齿轮儿', 600: '齿轮组', 601: '齿轮怪', 602: '麻麻小鱼', 603: '麻麻鳗', 604: '麻麻鳗鱼王', 605: '小灰怪', 606: '大宇怪', 607: '烛光灵', 608: '灯火幽灵', 609: '水晶灯火灵', 610: '牙牙', 611: '斧牙龙', 612: '双斧战龙', 613: '喷嚏熊', 614: '冻原熊', 615: '几何雪花', 616: '小嘴蜗', 617: '敏捷虫', 618: '泥巴鱼', 619: '功夫鼬', 620: '师父鼬', 621: '赤面龙', 622: '泥偶小人', 623: '泥偶巨人', 624: '驹刀小兵', 625: '劈斩司令', 626: '爆炸头水牛', 627: '毛头小鹰', 628: '勇士雄鹰', 629: '秃鹰丫头', 630: '秃鹰娜', 631: '熔蚁兽', 632: '铁蚁', 633: '单首龙', 634: '双首暴龙', 635: '三首恶龙', 636: '燃烧虫', 637: '火神蛾', 638: '勾帕路翁', 639: '代拉基翁', 640: '毕力吉翁', 641: '龙卷云', 642: '雷电云', 643: '莱希拉姆', 644: '捷克罗姆', 645: '土地云', 646: '酋雷姆', 647: '凯路迪欧', 648: '美洛耶塔', 649: '盖诺赛克特', 650: '哈力栗', 651: '胖胖哈力', 652: '布里卡隆', 653: '火狐狸', 654: '长尾火狐', 655: '妖火红狐', 656: '呱呱泡蛙', 657: '呱头蛙', 658: '甲贺忍蛙', 659: '掘掘兔', 660: '掘地兔', 661: '小箭雀', 662: '火箭雀', 663: '烈箭鹰', 664: '粉蝶虫', 665: '粉蝶蛹', 666: '彩粉蝶', 667: '小狮狮', 668: '火炎狮', 669: '花蓓蓓', 670: '花叶蒂', 671: '花洁夫人', 672: '坐骑小羊', 673: '坐骑山羊', 674: '顽皮熊猫', 675: '霸道熊猫', 676: '多丽米亚', 677: '妙喵', 678: '超能妙喵', 679: '独剑鞘', 680: '双剑鞘', 681: '坚盾剑怪', 682: '粉香香', 683: '芳香精', 684: '绵绵泡芙', 685: '胖甜妮', 686: '好啦鱿', 687: '乌贼王', 688: '龟脚脚', 689: '龟足巨铠', 690: '垃垃藻', 691: '毒藻龙', 692: '铁臂枪虾', 693: '钢炮臂虾', 694: '伞电蜥', 695: '光电伞蜥', 696: '宝宝暴龙', 697: '怪颚龙', 698: '冰雪龙', 699: '冰雪巨龙', 700: '仙子伊布', 701: '摔角鹰人', 702: '咚咚鼠', 703: '小碎钻', 704: '黏黏宝', 705: '黏美儿', 706: '黏美龙', 707: '钥圈儿', 708: '小木灵', 709: '朽木妖', 710: '南瓜精', 711: '南瓜怪人', 712: '冰宝', 713: '冰岩怪', 714: '嗡蝠', 715: '音波龙', 716: '哲尔尼亚斯', 717: '伊裴尔塔尔', 718: '基格尔德', 719: '蒂安希', 720: '胡帕', 721: '波尔凯尼恩', 722: '木木枭', 723: '投羽枭', 724: '狙射树枭', 725: '火斑喵', 726: '炎热喵', 727: '炽焰咆哮虎', 728: '球球海狮', 729: '花漾海狮', 730: '西狮海壬', 731: '小笃儿', 732: '喇叭啄鸟', 733: '铳嘴大鸟', 734: '猫鼬少', 735: '猫鼬探长', 736: '强颚鸡母虫', 737: '虫电宝', 738: '锹农炮虫', 739: '好胜蟹', 740: '好胜毛蟹', 741: '花舞鸟', 742: '萌虻', 743: '蝶结萌虻', 744: '岩狗狗', 745: '鬃岩狼人', 746: '弱丁鱼', 747: '好坏星', 748: '超坏星', 749: '泥驴仔', 750: '重泥挽马', 751: '滴蛛', 752: '滴蛛霸', 753: '伪螳草', 754: '兰螳花', 755: '睡睡菇', 756: '灯罩夜菇', 757: '夜盗火蜥', 758: '焰后蜥', 759: '童偶熊', 760: '穿着熊', 761: '甜竹竹', 762: '甜舞妮', 763: '甜冷美后', 764: '花疗环环', 765: '智挥猩', 766: '投掷猴', 767: '胆小虫', 768: '具甲武者', 769: '沙丘娃', 770: '噬沙堡爷', 771: '拳海参', 772: '属性：空', 773: '银伴战兽', 774: '小陨星', 775: '树枕尾熊', 776: '爆焰龟兽', 777: '托戈德玛尔', 778: '谜拟丘', 779: '磨牙彩皮鱼', 780: '老翁龙', 781: '破破舵轮', 782: '心鳞宝', 783: '鳞甲龙', 784: '杖尾鳞甲龙', 785: '卡璞・鸣鸣', 786: '卡璞・蝶蝶', 787: '卡璞・哞哞', 788: '卡璞・鳍鳍', 789: '科斯莫古', 790: '科斯莫姆', 791: '索尔迦雷欧', 792: '露奈雅拉', 793: '虚吾伊德', 794: '爆肌蚊', 795: '费洛美螂', 796: '电束木', 797: '铁火辉夜', 798: '纸御剑', 799: '恶食大王', 800: '奈克洛兹玛', 801: '玛机雅娜', 802: '玛夏多', 803: '毒贝比', 804: '四颚针龙', 805: '垒磊石', 806: '砰头小丑', 807: '捷拉奥拉', 808: '美录坦', 809: '美录梅塔', 810: '敲音猴', 811: '啪咚猴', 812: '轰擂金刚猩', 813: '炎兔儿', 814: '腾蹴小将', 815: '闪焰王牌', 816: '泪眼蜥', 817: '变涩蜥', 818: '千面避役', 819: '贪心栗鼠', 820: '藏饱栗鼠', 821: '稚山雀', 822: '蓝鸦', 823: '钢铠鸦', 824: '索侦虫', 825: '天罩虫', 826: '以欧路普', 827: '狡小狐', 828: '猾大狐', 829: '幼棉棉', 830: '白蓬蓬', 831: '毛辫羊', 832: '毛毛角羊', 833: '咬咬龟', 834: '暴噬龟', 835: '来电汪', 836: '逐电犬', 837: '小炭仔', 838: '大炭车', 839: '巨炭山', 840: '啃果虫', 841: '苹裹龙', 842: '丰蜜龙', 843: '沙包蛇', 844: '沙螺蟒', 845: '古月鸟', 846: '刺梭鱼', 847: '戽斗尖梭', 848: '电音婴', 849: '颤弦蝾螈', 850: '烧火蚣', 851: '焚焰蚣', 852: '拳拳蛸', 853: '八爪武师', 854: '来悲茶', 855: '怖思壶', 856: '迷布莉姆', 857: '提布莉姆', 858: '布莉姆温', 859: '捣蛋小妖', 860: '诈唬魔', 861: '长毛巨魔', 862: '堵拦熊', 863: '喵头目', 864: '魔灵珊瑚', 865: '葱游兵', 866: '踏冰人偶', 867: '迭失板', 868: '小仙奶', 869: '霜奶仙', 870: '列阵兵', 871: '啪嚓海胆', 872: '雪吞虫', 873: '雪绒蛾', 874: '巨石丁', 875: '冰砌鹅', 876: '爱管侍', 877: '莫鲁贝可', 878: '铜象', 879: '大王铜象', 880: '雷鸟龙', 881: '雷鸟海兽', 882: '鳃鱼龙', 883: '鳃鱼海兽', 884: '铝钢龙', 885: '多龙梅西亚', 886: '多龙奇', 887: '多龙巴鲁托', 888: '苍响', 889: '藏玛然特', 890: '无极汰那', 891: '熊徒弟', 892: '武道熊师', 893: '萨戮德', 894: '雷吉艾勒奇', 895: '雷吉铎拉戈', 896: '雪暴马', 897: '灵幽马', 898: '蕾冠王', 899: '诡角鹿', 900: '劈斧螳螂', 901: '月月熊', 902: '幽尾玄鱼', 903: '大狃拉', 904: '万针鱼', 905: '眷恋云', 906: '新叶喵', 907: '蒂蕾喵', 908: '魔幻假面喵', 909: '呆火鳄', 910: '炙烫鳄', 911: '骨纹巨声鳄', 912: '润水鸭', 913: '涌跃鸭', 914: '狂欢浪舞鸭', 915: '爱吃豚', 916: '飘香豚', 917: '团珠蛛', 918: '操陷蛛', 919: '豆蟋蟀', 920: '烈腿蝗', 921: '布拨', 922: '布土拨', 923: '巴布土拨', 924: '一对鼠', 925: '一家鼠', 926: '狗仔包', 927: '麻花犬', 928: '迷你芙', 929: '奥利纽', 930: '奥利瓦', 931: '怒鹦哥', 932: '盐石宝', 933: '盐石垒', 934: '盐石巨灵', 935: '炭小侍', 936: '红莲铠骑', 937: '苍炎刃鬼', 938: '光蚪仔', 939: '电肚蛙', 940: '电海燕', 941: '大电海燕', 942: '偶叫獒', 943: '獒教父', 944: '滋汁鼹', 945: '涂标客', 946: '纳噬草', 947: '怖纳噬草', 948: '原野水母', 949: '陆地水母', 950: '毛崖蟹', 951: '热辣娃', 952: '狠辣椒', 953: '虫滚泥', 954: '虫甲圣', 955: '飘飘雏', 956: '超能艳鸵', 957: '小锻匠', 958: '巧锻匠', 959: '巨锻匠', 960: '海地鼠', 961: '三海地鼠', 962: '下石鸟', 963: '波普海豚', 964: '海豚侠', 965: '噗隆隆', 966: '普隆隆姆', 967: '摩托蜥', 968: '拖拖蚓', 969: '晶光芽', 970: '晶光花', 971: '墓仔狗', 972: '墓扬犬', 973: '缠红鹤', 974: '走鲸', 975: '浩大鲸', 976: '轻身鳕', 977: '吃吼霸', 978: '米立龙', 979: '弃世猴', 980: '土王', 981: '奇麒麟', 982: '土龙节节', 983: '仆刀将军', 984: '雄伟牙', 985: '吼叫尾', 986: '猛恶菇', 987: '振翼发', 988: '爬地翅', 989: '沙铁皮', 990: '铁辙迹', 991: '铁包袱', 992: '铁臂膀', 993: '铁脖颈', 994: '铁毒蛾', 995: '铁荆棘', 996: '凉脊龙', 997: '冻脊龙', 998: '戟脊龙', 999: '索财灵', 1000: '赛富豪', 1001: '古简蜗', 1002: '古剑豹', 1003: '古鼎鹿', 1004: '古玉鱼', 1005: '轰鸣月', 1006: '铁武者', 1007: '故勒顿', 1008: '密勒顿', 1009: '波荡水', 1010: '铁斑叶', 1011: '裹蜜虫', 1012: '斯魔茶', 1013: '来悲粗茶', 1014: '够赞狗', 1015: '愿增猿', 1016: '吉雉鸡', 1017: '厄诡椪', 1018: '铝钢桥龙', 1019: '蜜集大蛇', 1020: '破空焰', 1021: '猛雷鼓', 1022: '铁磐岩', 1023: '铁头壳', 1024: '太乐巴戈斯', 1025: '桃歹郎'
};
// Keep the spelling already used by this project's registry.
CN_NAMES[57] = '火爆猴';

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------
function parseArgs(argv) {
  const opts = {
    ids: null,
    from: null,
    to: null,
    force: false,
    concurrency: 8,
    manifest: true,
    manifestOnly: false,
    recomputeFeet: false,
    help: false,
  };
  const ids = new Set();
  const addRange = (a, b) => {
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 1 || b < a) throw new Error(`Invalid range ${a}-${b}`);
    for (let i = a; i <= b; i++) ids.add(i);
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const next = () => {
      const v = argv[++i];
      if (v === undefined) throw new Error(`Missing value for ${arg}`);
      return v;
    };
    if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg === '--force') opts.force = true;
    else if (arg === '--no-manifest') opts.manifest = false;
    else if (arg === '--manifest-only') opts.manifestOnly = true;
    else if (arg === '--recompute-feet') opts.recomputeFeet = true;
    else if (arg === '--concurrency') opts.concurrency = Math.max(1, Number(next()) || 8);
    else if (arg === '--from') opts.from = Number(next());
    else if (arg === '--to') opts.to = Number(next());
    else if (arg === '--ids') {
      for (const part of next().split(',').map((s) => s.trim()).filter(Boolean)) {
        const m = part.match(/^(\d+)-(\d+)$/);
        if (m) addRange(Number(m[1]), Number(m[2]));
        else if (/^\d+$/.test(part)) ids.add(Number(part));
        else throw new Error(`Invalid --ids entry: ${part}`);
      }
    } else throw new Error(`Unknown argument: ${arg}`);
  }
  if (opts.from !== null || opts.to !== null) {
    const from = opts.from ?? 1;
    const to = opts.to ?? from;
    addRange(from, to);
  }
  if (ids.size === 0) addRange(1, 151);
  opts.ids = [...ids].sort((a, b) => a - b);
  return opts;
}

const pad = (id) => String(id).padStart(4, '0');

export function getGenerationDir(dexId) {
  if (dexId <= 151) return 'gen1';
  if (dexId <= 251) return 'gen2';
  if (dexId <= 386) return 'gen3';
  if (dexId <= 493) return 'gen4';
  if (dexId <= 649) return 'gen5';
  if (dexId <= 721) return 'gen6';
  if (dexId <= 809) return 'gen7';
  if (dexId <= 905) return 'gen8';
  return 'gen9';
}

const speciesDir = (id) => path.join(OUT_DIR, getGenerationDir(id), pad(id));

async function fileSize(p) {
  try {
    return (await stat(p)).size;
  } catch {
    return -1;
  }
}

// ---------------------------------------------------------------------------
// Download
// ---------------------------------------------------------------------------
async function fetchBuffer(url) {
  let lastErr;
  for (let attempt = 0; attempt <= RETRIES; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'poke-escape-pmd-sync' } });
      if (res.status === 404) return { status: 404, buf: null };
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length === 0) throw new Error('empty body');
      return { status: res.status, buf };
    } catch (err) {
      lastErr = err;
      if (attempt < RETRIES) await new Promise((r) => setTimeout(r, 400 * 2 ** attempt));
    }
  }
  throw new Error(`${url}: ${lastErr?.message ?? lastErr}`);
}

async function writeAtomic(dest, buf) {
  const tmp = `${dest}.tmp-${process.pid}`;
  await writeFile(tmp, buf);
  await rename(tmp, dest);
}

function isPng(buf) {
  return buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47 && buf.readUInt32BE(4) === 0x0d0a1a0a;
}

/** Returns the animation names declared in AnimData.xml. */
function animNames(xml) {
  return [...xml.matchAll(/<Anim>\s*<Name>(.*?)<\/Name>/g)].map((m) => m[1].trim());
}

/**
 * Ensure <dir>/Walk-Anim.png exists. Falls back (with a warning) to Idle-Anim.png, then to
 * Hop-Anim.png, then to a Walk-Anim.png inside a form sub-directory.
 */
async function ensureWalk(id, dir, force, log) {
  const dest = path.join(dir, 'Walk-Anim.png');
  const size = await fileSize(dest);
  if (!force && size > 0) return { status: 'skipped', source: 'Walk-Anim.png' };
  const base = `${SOURCE}/${pad(id)}`;
  const walk = await fetchBuffer(`${base}/Walk-Anim.png`);
  if (walk.buf && isPng(walk.buf)) {
    await writeAtomic(dest, walk.buf);
    return { status: 'downloaded', source: 'Walk-Anim.png' };
  }
  log(`WARN ${pad(id)}: Walk-Anim.png not available at top level (HTTP ${walk.status}); checking fallbacks...`);
  const candidates = ['Idle-Anim.png', 'Hop-Anim.png'];
  for (const c of candidates) {
    const r = await fetchBuffer(`${base}/${c}`);
    if (r.buf && isPng(r.buf)) {
      await writeAtomic(dest, r.buf);
      log(`WARN ${pad(id)}: using fallback ${c} saved as Walk-Anim.png (verify frame layout against AnimData.xml)`);
      return { status: 'fallback', source: c };
    }
  }
  // Form sub-directories (e.g. 0000/)
  try {
    const api = await fetchBuffer(`https://api.github.com/repos/PMDCollab/SpriteCollab/contents/sprite/${pad(id)}?ref=master`);
    const entries = api.buf ? JSON.parse(api.buf.toString('utf8')) : [];
    for (const e of Array.isArray(entries) ? entries : []) {
      if (e.type !== 'dir') continue;
      for (const c of ['Walk-Anim.png', 'Idle-Anim.png']) {
        const r = await fetchBuffer(`${base}/${e.name}/${c}`);
        if (r.buf && isPng(r.buf)) {
          await writeAtomic(dest, r.buf);
          log(`WARN ${pad(id)}: using fallback ${e.name}/${c} saved as Walk-Anim.png`);
          return { status: 'fallback', source: `${e.name}/${c}` };
        }
      }
    }
  } catch (err) {
    log(`WARN ${pad(id)}: sub-directory lookup failed: ${err.message}`);
  }
  throw new Error(`${pad(id)}: no usable walking sprite found`);
}

async function ensureXml(id, dir, force) {
  const dest = path.join(dir, 'AnimData.xml');
  const size = await fileSize(dest);
  if (!force && size > 0) return 'skipped';
  const r = await fetchBuffer(`${SOURCE}/${pad(id)}/AnimData.xml`);
  if (!r.buf) throw new Error(`${pad(id)}: AnimData.xml missing (HTTP ${r.status})`);
  await writeAtomic(dest, r.buf);
  return 'downloaded';
}

async function runPool(items, concurrency, worker) {
  let idx = 0;
  const results = new Array(items.length);
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (idx < items.length) {
      const i = idx++;
      results[i] = await worker(items[i]);
    }
  });
  await Promise.all(runners);
  return results;
}

// ---------------------------------------------------------------------------
// PNG decoding (8-bit, non-interlaced; colour types 0/2/3/4/6)
// ---------------------------------------------------------------------------
export function decodePng(buf) {
  if (!isPng(buf)) throw new Error('not a PNG');
  let off = 8;
  let ihdr = null;
  let palette = null;
  let trns = null;
  const idat = [];
  while (off + 8 <= buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString('latin1', off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') {
      ihdr = {
        width: data.readUInt32BE(0),
        height: data.readUInt32BE(4),
        bitDepth: data[8],
        colorType: data[9],
        interlace: data[12],
      };
    } else if (type === 'PLTE') palette = data;
    else if (type === 'tRNS') trns = data;
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    off += 12 + len;
  }
  if (!ihdr) throw new Error('PNG missing IHDR');
  if (ihdr.bitDepth !== 8) throw new Error(`unsupported PNG bit depth ${ihdr.bitDepth}`);
  if (ihdr.interlace !== 0) throw new Error('interlaced PNG not supported');
  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[ihdr.colorType];
  if (!channels) throw new Error(`unsupported PNG colour type ${ihdr.colorType}`);
  const raw = inflateSync(Buffer.concat(idat));
  const { width, height } = ihdr;
  const stride = width * channels;
  const out = Buffer.alloc(stride * height);
  const paeth = (a, b, c) => {
    const p = a + b - c;
    const pa = Math.abs(p - a);
    const pb = Math.abs(p - b);
    const pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };
  let p = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[p++];
    for (let x = 0; x < stride; x++) {
      const v = raw[p + x];
      const a = x >= channels ? out[y * stride + x - channels] : 0;
      const b = y > 0 ? out[(y - 1) * stride + x] : 0;
      const c = y > 0 && x >= channels ? out[(y - 1) * stride + x - channels] : 0;
      let val;
      switch (filter) {
        case 0: val = v; break;
        case 1: val = v + a; break;
        case 2: val = v + b; break;
        case 3: val = v + ((a + b) >> 1); break;
        case 4: val = v + paeth(a, b, c); break;
        default: throw new Error(`bad PNG filter ${filter}`);
      }
      out[y * stride + x] = val & 0xff;
    }
    p += stride;
  }
  const alphaAt = (x, y) => {
    const i = y * stride + x * channels;
    switch (ihdr.colorType) {
      case 6: return out[i + 3];
      case 4: return out[i + 1];
      case 3: {
        const idx = out[i];
        return trns && idx < trns.length ? trns[idx] : 255;
      }
      case 2: {
        if (trns && trns.length >= 6) {
          const r = trns.readUInt16BE(0), g = trns.readUInt16BE(2), b = trns.readUInt16BE(4);
          if (out[i] === r && out[i + 1] === g && out[i + 2] === b) return 0;
        }
        return 255;
      }
      default: {
        if (trns && trns.length >= 2 && out[i] === trns.readUInt16BE(0)) return 0;
        return 255;
      }
    }
  };
  return { width, height, alphaAt };
}

// ---------------------------------------------------------------------------
// AnimData.xml
// ---------------------------------------------------------------------------
export function parseWalkAnim(xml) {
  const blocks = xml.match(/<Anim>[\s\S]*?<\/Anim>/g) ?? [];
  for (const block of blocks) {
    const name = block.match(/<Name>(.*?)<\/Name>/)?.[1]?.trim();
    if (name !== 'Walk') continue;
    const fw = Number(block.match(/<FrameWidth>(\d+)<\/FrameWidth>/)?.[1]);
    const fh = Number(block.match(/<FrameHeight>(\d+)<\/FrameHeight>/)?.[1]);
    const durations = [...block.matchAll(/<Duration>(\d+)<\/Duration>/g)].map((m) => Number(m[1]));
    if (!fw || !fh) return null;
    return { frameWidth: fw, frameHeight: fh, durations, frames: durations.length };
  }
  return null;
}

function median(values) {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Measure the planted-feet bottom row of the down-facing (row 0) Walk frames. */
export function measureFoot(png, frameWidth, frameHeight, cols) {
  const bottoms = [];
  for (let c = 0; c < cols; c++) {
    let bottom = -1;
    for (let y = 0; y < frameHeight; y++) {
      for (let x = 0; x < frameWidth; x++) {
        const px = c * frameWidth + x;
        if (px < png.width && y < png.height && png.alphaAt(px, y) > ALPHA_THRESHOLD) bottom = y;
      }
    }
    bottoms.push(bottom);
  }
  const max = Math.max(...bottoms);
  const med = median(bottoms);
  const dipped = max - med >= DIP_TOLERANCE;
  return { bottoms, footBottomRow: dipped ? Math.round(med) : max, dipped };
}

// ---------------------------------------------------------------------------
// Existing registry / manifest (to preserve curated values)
// ---------------------------------------------------------------------------
const ENTRY_RE = /\{\s*dexId:\s*(\d+),\s*paddedId:\s*'(\d+)',\s*cnName:\s*'([^']*)',\s*isBoss:\s*(true|false),\s*displayScale:\s*([\d.]+),\s*walkFrameWidth:\s*(\d+),\s*walkFrameHeight:\s*(\d+),\s*footBottomRow:\s*(\d+),\s*footOriginY:\s*([\d.]+),\s*walkFramesPerRow:\s*(\d+)\s*\}/g;

async function readExisting() {
  const map = new Map();
  for (const file of [MANIFEST, REGISTRY]) {
    if (!existsSync(file)) continue;
    const text = await readFile(file, 'utf8');
    for (const m of text.matchAll(ENTRY_RE)) {
      map.set(Number(m[1]), {
        dexId: Number(m[1]),
        cnName: m[3],
        isBoss: m[4] === 'true',
        displayScale: Number(m[5]),
        footBottomRow: Number(m[8]),
        footOriginY: Number(m[9]),
        walkFrameHeight: Number(m[7]),
      });
    }
  }
  return map;
}

const round4 = (v) => Math.round(v * 10000) / 10000;

function defaultScale(footBottomRow) {
  // Roughly normalise on-screen body height for newly added species (curated species keep theirs).
  const visible = footBottomRow + 1;
  return round4(Math.min(0.92, Math.max(0.45, 24 / visible)) * 100) / 100;
}

async function localIds() {
  const ids = new Set();
  const entries = await readdir(OUT_DIR, { withFileTypes: true });
  for (const e of entries) {
    if (!e.isDirectory()) continue;
    if (/^\d{4}$/.test(e.name)) {
      ids.add(Number(e.name));
    } else if (/^gen\d+$/.test(e.name)) {
      const sub = await readdir(path.join(OUT_DIR, e.name), { withFileTypes: true });
      for (const s of sub) {
        if (s.isDirectory() && /^\d{4}$/.test(s.name)) ids.add(Number(s.name));
      }
    }
  }
  return [...ids].sort((a, b) => a - b);
}

async function buildManifest(existing, recomputeFeet, log) {
  const ids = await localIds();
  const rows = [];
  const problems = [];
  for (const id of ids) {
    const dir = speciesDir(id);
    const pngPath = path.join(dir, 'Walk-Anim.png');
    const xmlPath = path.join(dir, 'AnimData.xml');
    if ((await fileSize(pngPath)) <= 0 || (await fileSize(xmlPath)) <= 0) {
      problems.push(`${pad(id)}: missing or empty Walk-Anim.png / AnimData.xml`);
      continue;
    }
    const xml = await readFile(xmlPath, 'utf8');
    const walk = parseWalkAnim(xml);
    if (!walk) {
      problems.push(`${pad(id)}: AnimData.xml has no <Walk> block`);
      continue;
    }
    let png;
    try {
      png = decodePng(await readFile(pngPath));
    } catch (err) {
      problems.push(`${pad(id)}: invalid PNG (${err.message})`);
      continue;
    }
    const cols = walk.frames || Math.floor(png.width / walk.frameWidth);
    if (png.width !== walk.frameWidth * cols || png.height % walk.frameHeight !== 0) {
      log(`WARN ${pad(id)}: sheet ${png.width}x${png.height} does not match Walk ${walk.frameWidth}x${walk.frameHeight} x ${cols} frames`);
    }
    const measured = measureFoot(png, walk.frameWidth, walk.frameHeight, cols);
    const prev = existing.get(id);
    const keepCurated = prev && !recomputeFeet;
    const footBottomRow = keepCurated ? prev.footBottomRow : measured.footBottomRow;
    const prevOrigin = keepCurated ? prev.footOriginY : undefined;
    if (measured.dipped && !keepCurated) {
      log(`NOTE ${pad(id)}: down-facing bottoms [${measured.bottoms.join(',')}] dip; using median ${measured.footBottomRow}`);
    }
    rows.push({
      dexId: id,
      paddedId: pad(id),
      cnName: prev?.cnName ?? CN_NAMES[id] ?? `#${pad(id)}`,
      isBoss: prev?.isBoss ?? false,
      displayScale: prev?.displayScale ?? defaultScale(footBottomRow),
      walkFrameWidth: walk.frameWidth,
      walkFrameHeight: walk.frameHeight,
      footBottomRow,
      footOriginY:
        prevOrigin !== undefined && prev.footBottomRow === footBottomRow && prev.walkFrameHeight === walk.frameHeight
          ? prevOrigin
          : round4((footBottomRow + 1) / walk.frameHeight),
      walkFramesPerRow: cols,
    });
  }
  const body = rows
    .map(
      (r) =>
        `  { dexId: ${r.dexId}, paddedId: '${r.paddedId}', cnName: '${r.cnName}', isBoss: ${r.isBoss}, displayScale: ${r.displayScale}, walkFrameWidth: ${r.walkFrameWidth}, walkFrameHeight: ${r.walkFrameHeight}, footBottomRow: ${r.footBottomRow}, footOriginY: ${r.footOriginY}, walkFramesPerRow: ${r.walkFramesPerRow} },`,
    )
    .join('\n');
  const text = `// AUTO-GENERATED by scripts/sync_pmd_assets.mjs — do not edit by hand.
// Every species whose PMD SpriteCollab Walk-Anim.png + AnimData.xml are stored locally in
// public/assets/pmd/gen<N>/<paddedId>/. Frame sizes come from AnimData.xml <Walk>; footBottomRow is
// measured from the PNG alpha (> 16) of the down-facing Walk frames (curated values of
// previously registered species, e.g. Articuno/Moltres body bottoms, are preserved).
import type { PmdSpeciesMeta } from './pmdRegistry';

export const PMD_MANIFEST: readonly PmdSpeciesMeta[] = [
${body}
];
`;
  await writeFile(MANIFEST, text);
  return { rows, problems };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log('Usage: node scripts/sync_pmd_assets.mjs [--from N --to M] [--ids a,b,c-d] [--force] [--concurrency 8] [--no-manifest] [--manifest-only] [--recompute-feet]');
    return;
  }
  const log = (msg) => console.log(msg);
  const existing = await readExisting();
  const failures = [];
  const missingOnRemote = [];
  const stats = { downloaded: 0, skipped: 0, fallback: 0 };

  if (!opts.manifestOnly) {
    console.log('Syncing ' + opts.ids.length + ' PMD species (' + pad(opts.ids[0]) + '..' + pad(opts.ids[opts.ids.length - 1]) + ') with concurrency ' + opts.concurrency + (opts.force ? ' [force]' : ''));
    await runPool(opts.ids, opts.concurrency, async (id) => {
      const dir = speciesDir(id);
      await mkdir(dir, { recursive: true });
      try {
        const w = await ensureWalk(id, dir, opts.force, log);
        const x = await ensureXml(id, dir, opts.force);
        if (w.status === 'fallback') stats.fallback++;
        else if (w.status === 'downloaded' || x === 'downloaded') stats.downloaded++;
        else stats.skipped++;
      } catch (err) {
        const msg = String(err?.message ?? err);
        if (/no usable walking sprite|AnimData\.xml missing \(HTTP 404\)/i.test(msg)) {
          missingOnRemote.push(pad(id));
          await rm(dir, { recursive: true, force: true });
          log('SKIP-404 ' + pad(id) + ': not available on SpriteCollab');
        } else {
          failures.push(pad(id) + ': ' + msg);
          log('ERROR ' + msg);
        }
      }
    });
    console.log('Download summary: downloaded ' + stats.downloaded + ', skipped(existing) ' + stats.skipped + ', fallback ' + stats.fallback + ', missing(404) ' + missingOnRemote.length + ', failed ' + failures.length);
    if (missingOnRemote.length) {
      missingOnRemote.sort();
      console.log('Missing on SpriteCollab (' + missingOnRemote.length + '): ' + missingOnRemote.join(', '));
    }
  }

  if (opts.manifest) {
    const { rows, problems } = await buildManifest(existing, opts.recomputeFeet, log);
    console.log('Manifest written: ' + path.relative(ROOT, MANIFEST) + ' with ' + rows.length + ' species');
    for (const p of problems) console.log('WARN ' + p);
    if (problems.length) failures.push(...problems);
  }

  const missingSet = new Set(missingOnRemote);
  let ok = 0;
  for (const id of opts.ids) {
    if (missingSet.has(pad(id))) continue;
    const png = path.join(speciesDir(id), 'Walk-Anim.png');
    const size = await fileSize(png);
    if (size > 0 && isPng(await readFile(png))) ok++;
    else failures.push(pad(id) + ': Walk-Anim.png missing/invalid after sync');
  }
  console.log('Verified ' + ok + '/' + (opts.ids.length - missingOnRemote.length) + ' available species (' + missingOnRemote.length + ' missing on SpriteCollab)');
  if (failures.length) {
    console.error('FAILED (' + failures.length + '):\n  ' + [...new Set(failures)].join('\n  '));
    process.exitCode = 1;
  }
}
const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  main().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
}
