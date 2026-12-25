
import math

# ============================================================
# 1. Gen 1 MVP Roster (42 Pokemon: 20 Low + 11 Mid + 7 High + 4 Legendary)
# Low       : BST <= 425 (Base Fertility 4)
# Mid       : 426 <= BST <= 505 (Base Fertility 3)
# High      : BST >= 510 (Base Fertility 2)
# Legendary : Gen 1 Mythical/Legendary Bosses (Base Fertility 0, Non-breedable)
# ============================================================
ROSTER = [
    # --- Low (20) ---
    (1,   "妙蛙种子", ("草", "毒"),     (45, 49, 49, 65, 65, 45),   "Low",  [],                  4, 45),
    (10,  "绿毛虫",   ("虫",),          (45, 30, 35, 20, 20, 45),   "Low",  [],                  4, 255),
    (12,  "巴大蝶",   ("虫", "飞行"),   (60, 45, 50, 90, 80, 70),   "Low",  [],                  4, 45),
    (13,  "独角虫",   ("虫", "毒"),     (40, 35, 30, 20, 20, 50),   "Low",  [],                  4, 255),
    (15,  "大针蜂",   ("虫", "毒"),     (65, 90, 40, 45, 80, 75),   "Low",  [],                  4, 45),
    (16,  "波波",     ("一般", "飞行"), (40, 45, 40, 35, 35, 56),   "Low",  [],                  4, 255),
    (19,  "小拉达",   ("一般",),        (30, 56, 35, 25, 35, 72),   "Low",  [],                  4, 255),
    (20,  "拉达",     ("一般",),        (55, 81, 60, 50, 70, 97),   "Low",  [],                  4, 127),
    (25,  "皮卡丘",   ("电",),          (35, 55, 40, 50, 50, 90),   "Low",  [],                  4, 190),
    (43,  "走路草",   ("草", "毒"),     (45, 50, 55, 75, 65, 30),   "Low",  [],                  4, 255),
    (47,  "派拉斯特", ("虫", "草"),     (60, 95, 80, 60, 80, 30),   "Low",  [],                  4, 75),
    (58,  "卡蒂狗",   ("火",),          (55, 70, 45, 70, 50, 60),   "Low",  [],                  4, 190),
    (60,  "蚊香蝌蚪", ("水",),          (40, 50, 40, 40, 40, 90),   "Low",  ["Surf"],            4, 255),
    (67,  "豪力",     ("格斗",),        (80, 100, 70, 50, 60, 45),  "Low",  ["RockSmash"],       4, 90),
    (74,  "小拳石",   ("岩石", "地面"), (40, 80, 100, 30, 30, 20),  "Low",  ["RockSmash"],       4, 255),
    (92,  "鬼斯",     ("幽灵", "毒"),   (30, 35, 30, 100, 35, 80),  "Low",  [],                  4, 190),
    (93,  "鬼斯通",   ("幽灵", "毒"),   (45, 50, 45, 115, 55, 95),  "Low",  [],                  4, 90),
    (129, "鲤鱼王",   ("水",),          (20, 10, 55, 15, 20, 80),   "Low",  [],                  4, 255),
    (63,  "凯西",     ("超能力",),      (25, 20, 15, 105, 55, 90),  "Low",  [],                  4, 200),
    (64,  "勇基拉",   ("超能力",),      (40, 35, 30, 120, 70, 105), "Low",  [],                  4, 100),

    # --- Mid (11) ---
    (18,  "大比鸟",   ("一般", "飞行"), (83, 80, 75, 70, 70, 101),  "Mid",  ["Fly"],             3, 45),
    (26,  "雷丘",     ("电",),          (60, 90, 55, 90, 80, 110),  "Mid",  [],                  3, 75),
    (45,  "霸王花",   ("草", "毒"),     (75, 80, 85, 110, 90, 50),  "Mid",  [],                  3, 45),
    (55,  "哥达鸭",   ("水",),          (80, 82, 78, 95, 80, 85),   "Mid",  ["Surf"],            3, 75),
    (57,  "火爆猴",   ("格斗",),        (65, 105, 60, 60, 70, 95),  "Mid",  ["RockSmash"],       3, 75),
    (68,  "怪力",     ("格斗",),        (90, 130, 80, 65, 85, 55),  "Mid",  ["RockSmash"],       3, 45),
    (76,  "隆隆岩",   ("岩石", "地面"), (80, 120, 130, 55, 65, 45), "Mid",  ["RockSmash"],       3, 45),
    (94,  "耿鬼",     ("幽灵", "毒"),   (60, 65, 60, 130, 75, 110), "Mid",  [],                  3, 45),
    (65,  "胡地",     ("超能力",),      (55, 50, 45, 135, 95, 120), "Mid",  [],                  3, 50),
    (123, "飞天螳螂", ("虫", "飞行"),   (70, 110, 80, 55, 80, 105), "Mid",  ["Fly"],             3, 45),
    (127, "凯罗斯",   ("虫",),          (65, 125, 100, 55, 70, 85), "Mid",  ["RockSmash"],       3, 45),

    # --- High (7) ---
    (3,   "妙蛙花",   ("草", "毒"),     (80, 82, 83, 100, 100, 80), "High", [],                  2, 45),
    (59,  "风速狗",   ("火",),          (90, 110, 80, 100, 80, 95), "High", [],                  2, 75),
    (62,  "蚊香泳士", ("水", "格斗"),   (90, 95, 95, 70, 90, 70),   "High", ["Surf","RockSmash"],2, 45),
    (130, "暴鲤龙",   ("水", "飞行"),   (95, 125, 79, 60, 100, 81), "High", ["Surf"],            2, 45),
    (131, "拉普拉斯", ("水", "冰"),     (130, 85, 80, 85, 95, 60),  "High", ["Surf"],            2, 45),
    (143, "卡比兽",   ("一般",),        (160, 110, 65, 65, 110, 30),"High", ["RockSmash"],       2, 25),
    (149, "快龙",     ("龙", "飞行"),   (91, 134, 95, 100, 100, 80),"High", ["Fly", "Surf"],     2, 45),

    # --- Legendary (4) ---
    (144, "急冻鸟",   ("冰", "飞行"),   (90, 85, 100, 95, 125, 85), "Legendary", ["Fly"],        0, 15),
    (145, "闪电鸟",   ("电", "飞行"),   (90, 90, 85, 125, 90, 100), "Legendary", ["Fly"],        0, 15),
    (146, "火焰鸟",   ("火", "飞行"),   (90, 100, 90, 125, 85, 90), "Legendary", ["Fly"],        0, 15),
    (150, "超梦",     ("超能力",),      (106, 110, 90, 154, 90, 130),"Legendary", [],            0, 10),
]

for dex, name, types, stats, tier, hm, fert, cr in ROSTER:
    bst = sum(stats)
    if tier == "Low": assert bst <= 425 and fert == 4
    elif tier == "Mid": assert 426 <= bst <= 505 and fert == 3
    elif tier == "High": assert bst >= 510 and fert == 2
    elif tier == "Legendary": assert bst >= 580 and fert == 0
print(f"Verified {len(ROSTER)} Gen 1 Pokemon (Low:20, Mid:11, High:7, Legendary:4)")

# ============================================================
# 2. Core Stat Formula
# ============================================================
def iv_multiplier(iv: int) -> float:
    if iv <= 15: return round(0.82 + iv * 0.008, 4)
    elif iv <= 25: return round(0.95 + (iv - 16) * (0.12 / 9.0), 4)
    elif iv <= 30: return round(1.09 + (iv - 26) * 0.0225, 4)
    else: return 1.25

def compressed_base(base: int) -> float:
    return 25.0 + 1.15 * (base ** 0.82)

RES_MAP = {0: 0.00, 1: 0.00, 2: 0.02, 3: 0.04, 4: 0.06, 5: 0.08, 6: 0.10}

def calc_stats(base_stats, ivs, level=50, evs=(0,0,0,0,0,0), nature=(1,1,1,1,1,1)):
    v_count = sum(1 for x in ivs if x == 31)
    res_mult = 1.0 + RES_MAP[v_count]
    out = []
    for i, (b, iv, ev, nat) in enumerate(zip(base_stats, ivs, evs, nature)):
        cb = compressed_base(b)
        m = iv_multiplier(iv)
        if i == 0:
            raw = ((2.0 * cb * m + ev / 4.0) * level / 100.0) + level + 15.0
        else:
            raw = (((2.0 * cb * m + ev / 4.0) * level / 100.0) + 10.0) * nat
        out.append(math.floor(raw * res_mult))
    return out, sum(out), v_count

def calc_damage(level, power, atk, target_def, stab=1.5, type_eff=1.0, atk31=False, def31=False, item_mult=1.0, shield_active=False):
    eff_def = target_def * (0.90 if atk31 else 1.0)
    base_dmg = (((2 * level / 5 + 2) * power * (atk / eff_def)) / 50.0) + 2.0
    trait_mult = (1.05 if atk31 else 1.0) * (0.92 if def31 else 1.0)
    shield_mult = 0.50 if shield_active else 1.0
    return math.floor(base_dmg * stab * type_eff * trait_mult * item_mult * shield_mult * 0.96)

# ============================================================
# 3. Legendary Boss Hard-Gate Model & Battle Simulation
# ============================================================
# Legendary Boss Template (Solo 1-player benchmark; multiplayer scales HP by 1 + 0.65*(N-1)):
# - Three Legendary Birds: Lv.52, All 31 IV, Boss HP Mult = 3.2x, Boss Atk/Def Pressure = 1.15x
# - Mewtwo (Hidden Boss):  Lv.55, All 31 IV, Boss HP Mult = 3.8x, Boss Atk/Def Pressure = 1.20x
# - Phase Shields at 70% HP and 35% HP:
#   - Bird Shield = 180 Break Points (Super Effective 2.0x deals 2.0x break dmg; neutral deals 1.0x; while active, HP dmg taken is 0.50x)
#   - Mewtwo Shield = 240 Break Points
# - Boss Rotation:
#   - Turn 1, 2: Single-target STAB move (Power 90)
#   - Turn 3, 6, 9...: Signature AOE Move (Blizzard 110 / Thunder-Discharge 105 / Heat Wave 95 / Psystrike 100 vs Phys Def)
#     AOE hits ALL active player slots! (In solo 1v1, deals full AOE power; in co-op, hits every active player Pokemon at 0.85x)

def make_boss_stats(base_stats, level, hp_mult, stat_pressure, players=1):
    st, _, _ = calc_stats(base_stats, (31,)*6, level=level)
    coop_hp = 1.0 + 0.65 * (players - 1)
    boss_hp = math.floor(st[0] * hp_mult * coop_hp)
    boss_st = [
        boss_hp,
        math.floor(st[1] * stat_pressure),
        math.floor(st[2] * stat_pressure),
        math.floor(st[3] * stat_pressure),
        math.floor(st[4] * stat_pressure),
        st[5],
    ]
    return boss_st

zapdos_boss = make_boss_stats((90, 90, 85, 125, 90, 100), level=52, hp_mult=3.2, stat_pressure=1.15, players=1)
articuno_boss = make_boss_stats((90, 85, 100, 95, 125, 85), level=52, hp_mult=3.2, stat_pressure=1.15, players=1)
moltres_boss = make_boss_stats((90, 100, 90, 125, 85, 90), level=52, hp_mult=3.2, stat_pressure=1.15, players=1)
mewtwo_boss = make_boss_stats((106, 110, 90, 154, 90, 130), level=55, hp_mult=3.8, stat_pressure=1.20, players=1)

print("\n=== Legendary Boss Solo (1P) Stat Templates ===")
for bname, lv, bst_arr in [
    ("急冻鸟 Boss (Lv.52)", 52, articuno_boss),
    ("闪电鸟 Boss (Lv.52)", 52, zapdos_boss),
    ("火焰鸟 Boss (Lv.52)", 52, moltres_boss),
    ("超梦 Boss (Lv.55)",   55, mewtwo_boss),
]:
    print(f"{bname:<20} | HP={bst_arr[0]:>4} Atk={bst_arr[1]:>3} Def={bst_arr[2]:>3} SpA={bst_arr[3]:>3} SpD={bst_arr[4]:>3} Spe={bst_arr[5]:>3}")

# Simulate a 3-Pokemon Solo Party vs Zapdos Boss (Lv.52, Electric/Flying, SpA=149, Def=117, SpD=120, HP=556, Shields at 70% & 35% of 180 pts)
# Rules for fair deterministic simulation:
# - Player has 3 Pokemon in sequence (when one faints, next enters). No infinite revive cheese; each mon has 1x Good Potion (+80 HP) or Held Item (Leftovers/Choice/Life Orb).
# - Boss uses STAB 90 SpA on turns 1,2,4,5... and AOE 110 SpA on turns 3,6,9...
# - Player uses best realistic move (Power 90-100 STAB or coverage, with realistic TypeEff vs Electric/Flying: Ice/Rock = 2.0x, Neutral = 1.0x).

def simulate_vs_boss(team_name, party, boss_name, boss_lv, boss_st, boss_aoe_pow, shield_hp, boss_vs_phys_def=False):
    # party: list of (name, stats, is_31v, move_pow, move_cat, stab, eff_vs_boss, boss_eff_vs_mon, item_dmg_mult)
    b_hp = boss_st[0]
    b_max = boss_st[0]
    thresholds = [0.70, 0.35]
    shield_rem = 0
    shields_broken = 0

    idx = 0
    cur_hp = party[0][1][0]
    hp31_used = False
    turn = 0
    total_dmg_dealt = 0

    while b_hp > 0 and idx < len(party) and turn < 30:
        turn += 1
        mon = party[idx]
        m_name, m_st, is_31v, m_pow, m_cat, m_stab, m_eff, b_eff, item_m = mon

        # Player attacks boss
        p_atk = m_st[1] if m_cat == "phys" else m_st[3]
        b_def = boss_st[2] if m_cat == "phys" else boss_st[4]
        dmg_to_boss = calc_damage(50, m_pow, p_atk, b_def, stab=m_stab, type_eff=m_eff, atk31=is_31v, def31=True, item_mult=item_m, shield_active=(shield_rem > 0))
        b_hp = max(0, b_hp - dmg_to_boss)
        total_dmg_dealt += dmg_to_boss

        if shield_rem > 0:
            break_power = math.floor(dmg_to_boss * (2.0 if m_eff >= 2.0 else 1.0) * 1.6)
            shield_rem = max(0, shield_rem - break_power)
            if shield_rem == 0:
                shields_broken += 1

        # Trigger phase shield if crossed
        while thresholds and (b_hp / b_max) <= thresholds[0] and b_hp > 0:
            thresholds.pop(0)
            shield_rem = shield_hp

        if b_hp <= 0:
            break

        # Boss attacks player
        b_pow = boss_aoe_pow if (turn % 3 == 0) else 90
        p_def = m_st[2] if boss_vs_phys_def else m_st[4]
        dmg_to_player = calc_damage(boss_lv, b_pow, boss_st[3], p_def, stab=1.5, type_eff=b_eff, atk31=True, def31=is_31v)

        # HP31 trait: survive lethal once if >= 40% HP
        if is_31v and not hp31_used and cur_hp >= m_st[0] * 0.40 and dmg_to_player >= cur_hp:
            cur_hp = 1 + math.floor(m_st[0] * 0.10)
            hp31_used = True
        else:
            cur_hp -= dmg_to_player

        if cur_hp <= 0:
            idx += 1
            if idx < len(party):
                cur_hp = party[idx][1][0]
                hp31_used = False

    outcome = "VICTORY (击杀/可捕获)" if b_hp <= 0 else f"WIPEOUT (团灭, Boss剩余 {b_hp}/{b_max} HP = {b_hp/b_max*100:.1f}%)"
    print(f"[{boss_name}] {team_name:<28} | 回合:{turn:2d} | 破盾:{shields_broken}/2 | 存活:{len(party)-idx}/{len(party)} | {outcome}")

# Build Lv.50 stats (EV=252 on main atk + 252 HP/Spe for endgame high-V team; EV=252 for 6V worker team too so it's fair!)
ev_atk = (252, 252, 0, 0, 0, 0)
ev_spa = (252, 0, 0, 252, 0, 0)

# Team 1: Ordinary 6V Worker Team (Lv.50, 6V, EV trained, no rare high-BST mons)
rada_st, _, _   = calc_stats((55, 81, 60, 50, 70, 97),   (31,)*6, 50, ev_atk)
butter_st, _, _ = calc_stats((60, 45, 50, 90, 80, 70),   (31,)*6, 50, ev_spa)
beedr_st, _, _  = calc_stats((65, 90, 40, 45, 80, 75),   (31,)*6, 50, ev_atk)

team_worker_6v = [
    ("6V拉达",   rada_st,   True, 80, "phys", 1.5, 1.0, 1.0, 1.0),
    ("6V巴大蝶", butter_st, True, 90, "spa",  1.5, 0.5, 2.0, 1.0), # Flying weak to Electric!
    ("6V大针蜂", beedr_st,  True, 80, "phys", 1.5, 0.5, 1.0, 1.0),
]

# Team 2: Low-IV (All 8) Pseudo-Legendary / High-BST Team (Lv.50, EV=0 or 128)
dnite_lo, _, _  = calc_stats((91, 134, 95, 100, 100, 80), (8,)*6, 50, (128,128,0,0,0,0))
snorl_lo, _, _  = calc_stats((160, 110, 65, 65, 110, 30), (8,)*6, 50, (128,128,0,0,0,0))
arcan_lo, _, _  = calc_stats((90, 110, 80, 100, 80, 95),  (8,)*6, 50, (128,128,0,0,0,0))

team_high_lowv = [
    ("低V快龙",   dnite_lo, False, 90, "phys", 1.0, 2.0, 1.0, 1.0), # Ice Punch coverage
    ("低V卡比兽", snorl_lo, False, 85, "phys", 1.5, 1.0, 1.0, 1.0),
    ("低V风速狗", arcan_lo, False, 90, "spa",  1.5, 1.0, 1.0, 1.0),
]

# Team 3: High-V (6V) + High-BST Endgame Team (Lv.50, 6V, EV trained, Life Orb/Type Boost 1.2x, Rock/Ice counters)
lapras_6v, _, _ = calc_stats((130, 85, 80, 85, 95, 60),   (31,)*6, 50, ev_spa)
golem_6v, _, _  = calc_stats((80, 120, 130, 55, 65, 45),  (31,)*6, 50, ev_atk)
snorl_6v, _, _  = calc_stats((160, 110, 65, 65, 110, 30), (31,)*6, 50, ev_atk)
dnite_6v, _, _  = calc_stats((91, 134, 95, 100, 100, 80), (31,)*6, 50, ev_atk)

team_endgame_zapdos = [
    ("6V隆隆岩(岩克制)", golem_6v,  True, 100, "phys", 1.5, 2.0, 0.25, 1.2), # Ground immune/resist elec, Rock 2x Zapdos
    ("6V卡比兽(高特耐)", snorl_6v,  True, 100, "phys", 1.5, 1.0, 1.0,  1.2),
    ("6V快龙(冰拳克制)", dnite_6v,  True, 90,  "phys", 1.0, 2.0, 1.0,  1.2),
]

print("\n=== Boss Hard-Gate Simulation: vs 闪电鸟 Boss (Lv.52, Solo 1P) ===")
simulate_vs_boss("普通6V打工队(拉达/巴大蝶/大针蜂)", team_worker_6v, "闪电鸟", 52, zapdos_boss, 110, 180)
simulate_vs_boss("低V(全8)准神队(快龙/卡比/风速狗)", team_high_lowv, "闪电鸟", 52, zapdos_boss, 110, 180)
simulate_vs_boss("高V+高种族主力(隆隆岩/卡比/快龙)", team_endgame_zapdos, "闪电鸟", 52, zapdos_boss, 110, 180)

# Also simulate vs Mewtwo Boss (Lv.55, Psystrike hits Phys Def!)
team_endgame_mewtwo = [
    ("6V卡比兽(咬碎/高耐)", snorl_6v,  True, 80,  "phys", 1.0, 2.0, 1.0, 1.2),
    ("6V快龙(逆鳞/物耐)",   dnite_6v,  True, 110, "phys", 1.5, 1.0, 1.0, 1.2),
    ("6V拉普拉斯(冰光)",    lapras_6v, True, 90,  "spa",  1.5, 1.0, 1.0, 1.2),
    ("6V风速狗(咬碎)",      calc_stats((90,110,80,100,80,95),(31,)*6,50,ev_atk)[0], True, 80, "phys", 1.0, 2.0, 1.0, 1.2),
]
team_worker_4 = team_worker_6v + [("6V大比鸟", calc_stats((83,80,75,70,70,101),(31,)*6,50,ev_atk)[0], True, 90, "phys", 1.5, 1.0, 1.0, 1.0)]
team_lowv_4   = team_high_lowv + [("低V暴鲤龙", calc_stats((95,125,79,60,100,81),(8,)*6,50,(128,128,0,0,0,0))[0], False, 80, "phys", 1.0, 2.0, 1.0, 1.0)]

print("\n=== Boss Hard-Gate Simulation: vs 超梦 Hidden Boss (Lv.55, Solo 1P, 4-Mon Squad) ===")
simulate_vs_boss("普通6V打工4宠队", team_worker_4, "超梦", 55, mewtwo_boss, 100, 240, boss_vs_phys_def=True)
simulate_vs_boss("低V(全8)准神4宠队", team_lowv_4, "超梦", 55, mewtwo_boss, 100, 240, boss_vs_phys_def=True)
simulate_vs_boss("高V+高种族4宠主力队", team_endgame_mewtwo, "超梦", 55, mewtwo_boss, 100, 240, boss_vs_phys_def=True)

# Legendary Catch Rate Sample (with Shield-Broken Weakened Bonus 2.5x)
def catch_prob_legend(base_rate, hp_ratio, ball_mult=2.0, status_mult=2.0, shield_broken=True):
    hp_factor = (3.0 - 2.0 * hp_ratio) / 3.0
    weak_mod = 2.5 if shield_broken else 0.5
    p = hp_factor * (base_rate / 255.0) * ball_mult * status_mult * weak_mod
    return max(0.02, min(0.98, p))

print("\n=== Legendary Capture Rate Samples (HP=10%, Sleep 2.0x) ===")
for name, rate, bm, bname, sb in [
    ("三神鸟(未破盾)", 15, 2.0, "高级球", False),
    ("三神鸟(已破盾)", 15, 2.0, "高级球", True),
    ("三神鸟(已破盾)", 15, 2.5, "计时球", True),
    ("超梦(已破盾)",   10, 2.0, "高级球", True),
    ("超梦(已破盾)",   10, 2.5, "计时球", True),
]:
    print(f"{name:<14} {bname:<6} -> {catch_prob_legend(rate, 0.10, bm, 2.0, sb)*100:5.1f}%")
