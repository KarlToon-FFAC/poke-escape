// R38South: Reworked southern mining town, harbor town, and southern archipelago.
// Contract: export function buildSouth(ctx) using only ctx APIs and existing repo FRLG tiles.
// Original layouts informed by spatial patterns studied across classic port/mining towns
// (Vermilion / Slateport harbor basin & pier hierarchy; Oreburgh / Pewter foothill terracing).

const ZONE_NAMES = Object.freeze([
  '微风草坪',
  '浆果坡地',
  '清溪渡口',
  '青苔湿地',
  '风铃高地',
  '砾石小径',
  '青苔小遗迹',
  '晴空岬角',
]);

export function buildSouth(ctx) {
  const {
    T_GRASS, T_DIRT, T_STONE, T_STONE_TILE, T_SAND, T_SHALLOW, T_DEEP,
    T_BRIDGE, T_TREE, T_CLIFF, T_ROCK, T_BUILDING, T_WATER_SHORE,
    T_BOARDWALK, T_GRAVEL,
    P_NONE, P_FLOWER0, P_FLOWER1, P_BUSH, P_ROCK, P_CRATE, P_CRATE_BALL,
    P_SIGN, P_BENCH_L, P_BENCH_R, P_FENCE_L, P_FENCE_M, P_FENCE_R,
    P_TREE_NORM, P_TREE_BERRY, P_GYM_SIGN, P_FLOWER_BED, P_CRATE_ALT,
    F_PROTECT, TILE, BLD,
    idx, inBounds, getTile, setTile, setProp, fillRect, fillCircle,
    carveRoadLine, addBuilding, placeHorizBridge, placeVertBridge,
    coastLineY, tileGrid, propGrid, flagGrid, zoneGrid, buildings, exits,
    doorById, hash2,
  } = ctx;

  // --- Small local helpers (no external dependencies) ---
  const paintNonBld = (x0, y0, x1, y1, t, protect = true) => {
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (!inBounds(tx, ty)) continue;
        if (getTile(tx, ty) === T_BUILDING) continue;
        setTile(tx, ty, t, protect);
        propGrid[idx(tx, ty)] = P_NONE;
      }
    }
  };

  const clearProps = (x0, y0, x1, y1) => {
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (!inBounds(tx, ty)) continue;
        propGrid[idx(tx, ty)] = P_NONE;
      }
    }
  };

  const paintSoftPath = (x0, y0, x1, y1, t, protect = true) => {
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (!inBounds(tx, ty)) continue;
        const c = getTile(tx, ty);
        if (c === T_BUILDING || c === T_DEEP || c === T_BRIDGE) continue;
        setTile(tx, ty, t, protect);
        propGrid[idx(tx, ty)] = P_NONE;
      }
    }
  };

  const protectZone = (x0, y0, x1, y1) => {
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (!inBounds(tx, ty)) continue;
        flagGrid[idx(tx, ty)] |= F_PROTECT;
      }
    }
  };

  const placeTree = (tx, ty, isBerry = false) => {
    if (!inBounds(tx, ty)) return;
    if (getTile(tx, ty) === T_BUILDING) return;
    setTile(tx, ty, T_TREE, true);
    setProp(tx, ty, isBerry ? P_TREE_BERRY : P_TREE_NORM);
  };

  const placeRock = (tx, ty, showProp = true) => {
    if (!inBounds(tx, ty)) return;
    if (getTile(tx, ty) === T_BUILDING) return;
    setTile(tx, ty, T_ROCK, true);
    propGrid[idx(tx, ty)] = showProp ? P_ROCK : P_NONE;
  };

  const placeCliff = (tx, ty) => {
    if (!inBounds(tx, ty)) return;
    if (getTile(tx, ty) === T_BUILDING) return;
    setTile(tx, ty, T_CLIFF, true);
    propGrid[idx(tx, ty)] = P_NONE;
  };

  const placeFlowerOnGrass = (tx, ty, propId) => {
    if (!inBounds(tx, ty)) return;
    if (getTile(tx, ty) !== T_GRASS) return;
    setProp(tx, ty, propId);
  };

  const placeBench = (tx, ty) => {
    if (!inBounds(tx, ty) || !inBounds(tx + 1, ty)) return;
    const tl = getTile(tx, ty);
    const tr = getTile(tx + 1, ty);
    if (tl === T_BUILDING || tl === T_DEEP || tl === T_ROCK || tl === T_CLIFF || tl === T_TREE) return;
    if (tr === T_BUILDING || tr === T_DEEP || tr === T_ROCK || tr === T_CLIFF || tr === T_TREE) return;
    setProp(tx, ty, P_BENCH_L);
    setProp(tx + 1, ty, P_BENCH_R);
  };

  const placeFenceRow = (x0, x1, ty) => {
    if (x1 - x0 < 2) return;
    for (let tx = x0; tx <= x1; tx++) {
      if (!inBounds(tx, ty)) continue;
      if (getTile(tx, ty) === T_BUILDING || getTile(tx, ty) === T_DEEP) continue;
      const p = tx === x0 ? P_FENCE_L : (tx === x1 ? P_FENCE_R : P_FENCE_M);
      setProp(tx, ty, p);
    }
  };

  const setDoormat = (id, tileType) => {
    const d = doorById.get(id);
    if (!d) return;
    const dtx = Math.floor(d.x / TILE);
    const dty = Math.floor(d.y / TILE);
    if (!inBounds(dtx, dty)) return;
    if (getTile(dtx, dty) === T_BUILDING) return;
    setTile(dtx, dty, tileType, true);
    propGrid[idx(dtx, dty)] = P_NONE;
  };

  const ensureDoorSafe = (idPrefix, fallbackWalkTile) => {
    for (const b of buildings) {
      if (!b.id.startsWith(idPrefix)) continue;
      const dtx = Math.floor(b.doorX / TILE);
      const dty = Math.floor(b.doorY / TILE);
      const cur = getTile(dtx, dty);
      if (cur === T_BUILDING || cur === T_DEEP || cur === T_ROCK || cur === T_CLIFF || cur === T_TREE) {
        setTile(dtx, dty, fallbackWalkTile, true);
      }
      propGrid[idx(dtx, dty)] = P_NONE;
      const south = getTile(dtx, dty + 1);
      if (south === T_BUILDING || south === T_DEEP || south === T_ROCK || south === T_CLIFF || south === T_TREE) {
        setTile(dtx, dty + 1, fallbackWalkTile, true);
      }
      propGrid[idx(dtx, dty + 1)] = P_NONE;
    }
  };

  const ensureExit = (id, name, tx, ty, seconds, need = null) => {
    if (exits.some((e) => e.id === id)) return;
    fillRect(tx - 1, ty - 1, tx + 1, ty + 1, T_BOARDWALK, true);
    const zId = zoneGrid[idx(tx, ty)];
    const rec = {
      id,
      name,
      x: tx * TILE + 16,
      y: ty * TILE + 16,
      seconds,
      zone: ZONE_NAMES[zId] || '晴空岬角',
    };
    if (need) rec.need = need;
    exits.push(rec);
  };

  const carveOrganicDirt = (pts, halfW = 1) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      carveRoadLine(x0, y0, x1, y1, halfW, T_DIRT);
    }
  };

  const vnoise = (x, y, scale, seed) => {
    const sx = x / scale;
    const sy = y / scale;
    const ix = Math.floor(sx);
    const iy = Math.floor(sy);
    const fx = sx - ix;
    const fy = sy - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash2(ix, iy, seed);
    const b = hash2(ix + 1, iy, seed);
    const c = hash2(ix, iy + 1, seed);
    const d = hash2(ix + 1, iy + 1, seed);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  };

  const stampNaturalIsland = (cx, cy, rx, ry, seed, rimT, coreT) => {
    for (let ty = Math.floor(cy - ry - 4); ty <= Math.ceil(cy + ry + 4); ty++) {
      for (let tx = Math.floor(cx - rx - 4); tx <= Math.ceil(cx + rx + 4); tx++) {
        if (!inBounds(tx, ty)) continue;
        const cur = getTile(tx, ty);
        if (cur === T_BUILDING) continue;
        const nx = (tx - cx) / rx;
        const ny = (ty - cy) / ry;
        const ang = Math.atan2(ny, nx);
        const lobe = Math.sin(ang * 3 + seed * 0.7) * 0.14 + Math.cos(ang * 2 - seed * 0.4) * 0.09;
        const d = Math.hypot(nx, ny) + (vnoise(tx, ty, 3.4, seed) - 0.5) * 0.34 + lobe;
        if (d <= 0.66) setTile(tx, ty, coreT, true);
        else if (d <= 1.0) setTile(tx, ty, rimT, true);
      }
    }
  };

  const clearWaterBox = (x0, y0, x1, y1) => {
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (!inBounds(tx, ty)) continue;
        const k = idx(tx, ty);
        if (tileGrid[k] === T_BUILDING) continue;
        tileGrid[k] = T_DEEP;
        flagGrid[k] = F_PROTECT;
        propGrid[k] = P_NONE;
      }
    }
  };

  // Clear stray prior bridge flags inside a bounding area before laying new harbor piers
  const clearBridgeFlags = (x0, y0, x1, y1) => {
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (!inBounds(tx, ty)) continue;
        const k = idx(tx, ty);
        if (tileGrid[k] === T_BRIDGE) {
          tileGrid[k] = T_DEEP;
        }
        flagGrid[k] = (flagGrid[k] & ~3) | F_PROTECT;
        propGrid[k] = P_NONE;
      }
    }
  };

  // =========================================================================
  // 1. 砾石小径 · 阶地矿镇 (Mining Town, x: 218..274, y: 121..164)
  //    3 terraced tiers cradled in a foothill rock amphitheater:
  //    - North upper terrace (y 128..135): industrial ore works & assay lab
  //    - Mid civic & sorting court (y 138..146): clinic, shed, sorting plaza (drop_gravel 244,144), shop, checkpoint
  //    - South green residential terrace (y 150..160): two staggered miner cottages with gardens
  // =========================================================================
  paintNonBld(218, 121, 274, 164, T_GRAVEL, true);

  // Subtle earthen dirt outer aprons merging seamlessly into Routes terrain outside 218..274
  paintSoftPath(218, 121, 221, 164, T_GRAVEL, true);
  paintSoftPath(271, 121, 274, 164, T_GRAVEL, true);

  // Green pocket lawns reserved for the quieter southern residential terrace & clinic side yard
  fillRect(228, 149, 241, 160, T_GRASS, true);
  fillRect(249, 150, 263, 161, T_GRASS, true);
  fillRect(222, 138, 229, 145, T_GRASS, true);

  // Place all 9 mining town buildings (preserving exact IDs, names, kinds)
  // Tier 1: North industrial ore-processing terrace (staggered Y under rock cliff amphitheater)
  addBuilding('d_gravel_mine_1',   '砾石矿屋甲', 'mine',   230, 134, 0, BLD.WORK,    T_GRAVEL);
  addBuilding('d_gravel_mine_3',   '东坡选矿厂', 'mine',   246, 132, 0, BLD.WORK,    T_GRAVEL);
  addBuilding('d_gravel_lab_1',    '地矿化验所', 'lab',    260, 134, 0, BLD.HOUSE_N, T_GRAVEL);
  // Tier 2: Mid civic, supply & sorting yard (open plaza at 240..249, 137..146 around drop_gravel 244,144)
  addBuilding('d_gravel_clinic_1', '矿镇医务室', 'clinic', 226, 142, 0, BLD.PC,      T_GRASS);
  addBuilding('d_gravel_mine_2',   '碎石工棚',   'mine',   235, 143, 1, BLD.HOUSE_R, T_GRAVEL);
  addBuilding('d_gravel_shop_1',   '矿道补给站', 'shop',   254, 144, 0, BLD.MART,    T_GRAVEL);
  addBuilding('d_gravel_police_1', '东路检查站', 'police', 265, 143, 1, BLD.GYM,     T_GRAVEL);
  // Tier 3: South residential terrace (staggered Y, grass courtyards!)
  addBuilding('d_gravel_home_1',   '矿工宿舍甲', 'home',   236, 155, 3, BLD.HOUSE_G, T_GRASS);
  addBuilding('d_gravel_home_2',   '矿工宿舍乙', 'home',   255, 156, 2, BLD.HOUSE_B, T_GRASS);

  // Cleanly re-sculpt the residential lawns after addBuilding yard overwrites
  paintNonBld(227, 150, 241, 160, T_GRASS, true);
  paintNonBld(249, 151, 263, 161, T_GRASS, true);
  // Upper-back rock terrace cliff bands behind buildings (non-blocking decorative elevation!)
  for (let tx = 220; tx <= 251; tx++) {
    placeRock(tx, 121, true);
    if (hash2(tx, 122, 911) > 0.25 || tx < 235) placeRock(tx, 122, hash2(tx, 122, 913) > 0.5);
  }
  for (let tx = 221; tx <= 238; tx++) placeCliff(tx, 123);
  for (let tx = 259; tx <= 273; tx++) {
    placeRock(tx, 121, true);
    placeRock(tx, 122, hash2(tx, 122, 917) > 0.45);
    if (tx >= 261 && tx <= 272) placeCliff(tx, 123);
  }
  // West & East canyon bowl flanking spurs framing town entrance/exit passes cleanly
  for (let ty = 123; ty <= 139; ty++) {
    placeRock(218, ty, false);
    if (ty <= 136) placeRock(219, ty, ty % 2 === 0);
    if (ty <= 134) placeCliff(220, ty);
    if (ty <= 129 && ty >= 124) { placeRock(221, ty, false); placeRock(222, ty, true); }
  }
  for (let ty = 124; ty <= 139; ty++) {
    placeRock(274, ty, false);
    if (ty <= 138) placeRock(273, ty, ty % 2 === 1);
    if (ty <= 136) placeCliff(272, ty);
    if (ty <= 129 && ty >= 125) { placeRock(270, ty, false); placeRock(271, ty, true); }
  }
  // Dramatic stepped cliff retaining ledges dividing Tier 1 (ore works) from north hill rim
  for (let tx = 225; tx <= 233; tx++) placeCliff(tx, 128);
  for (let tx = 241; tx <= 250; tx++) placeCliff(tx, 126);
  for (let tx = 259; tx <= 267; tx++) placeCliff(tx, 128);
  // Subtle lower foothill rock enclosures framing the SW and SE residential flanks
  for (let ty = 150; ty <= 163; ty++) {
    if (ty >= 151) placeRock(218, ty, false);
    if (ty >= 153 && ty <= 162) placeRock(219, ty, ty % 2 === 0);
    if (ty >= 157 && ty <= 163) { placeRock(220, ty, false); placeCliff(221, ty); }
  }
  for (let tx = 222; tx <= 231; tx++) {
    placeRock(tx, 163, tx % 3 === 0);
    if (tx <= 228) placeRock(tx, 162, false);
  }
  for (let ty = 152; ty <= 163; ty++) {
    placeRock(274, ty, false);
    if (ty >= 154) placeRock(273, ty, ty % 2 === 1);
    if (ty >= 158) placeCliff(271, ty);
  }
  for (let tx = 258; tx <= 272; tx++) {
    if (tx >= 261) placeRock(tx, 163, tx % 2 === 0);
    if (tx >= 264) placeRock(tx, 162, false);
  }

  // Decorative terraced gravel-and-stone ledge divider between mid industrial street & south residential park
  for (let tx = 226; tx <= 240; tx++) {
    if (tx >= 230 && tx <= 233) continue; // open stair path to west cottage!
    placeCliff(tx, 148);
  }
  for (let tx = 250; tx <= 266; tx++) {
    if (tx >= 254 && tx <= 257) continue; // open stair path to east cottage!
    placeCliff(tx, 148);
  }

  // --- Continuous stone road network & mineral sorting yard (zero broken roads!) ---
  // North cave arrival pass from d_cave_a2 (256, 116) -> lab/ore terrace
  paintNonBld(253, 121, 257, 134, T_DIRT, true);
  paintNonBld(253, 129, 257, 134, T_STONE, true);
  // Tier 1 upper stone service terrace linking mine_1 <-> mine_3 <-> lab_1
  paintNonBld(228, 134, 240, 136, T_STONE, true);
  paintNonBld(240, 132, 250, 134, T_STONE, true); // raised stepped terrace before mine_3!
  paintNonBld(250, 134, 263, 136, T_STONE, true);
  paintNonBld(240, 133, 242, 136, T_STONE_TILE, true); // west stair ramp
  paintNonBld(248, 133, 250, 136, T_STONE_TILE, true); // east stair ramp

  // Central mineral sorting plaza (drop_gravel at 244,144 — wide clear stone apron!)
  paintNonBld(240, 136, 249, 146, T_STONE, true);
  paintNonBld(241, 137, 248, 145, T_STONE_TILE, true);

  // Mid arterial street connecting West entry (218,142..145) -> clinic -> mine_2 -> plaza -> shop -> police -> East exit (274,145..148)
  paintNonBld(221, 142, 240, 145, T_STONE, true);
  paintNonBld(249, 143, 268, 146, T_STONE, true);
  // West approach dirt transition (connects smoothly to Routes anchor ~220,144)
  paintNonBld(218, 142, 222, 145, T_DIRT, true);
  carveRoadLine(218, 143, 222, 143, 1, T_DIRT);
  // East approach stone-to-dirt transition toward E6 smash gorge mouth (282,148)
  paintNonBld(266, 145, 271, 148, T_STONE, true);
  paintNonBld(271, 145, 274, 148, T_DIRT, true);
  carveRoadLine(270, 146, 274, 147, 1, T_DIRT);

  // North-side connectors flanking Tier 1 -> Tier 2 so players can loop naturally (NO dead ends!)
  paintNonBld(238, 134, 241, 142, T_STONE, true);
  paintNonBld(250, 134, 253, 143, T_STONE, true);
  paintNonBld(228, 134, 229, 142, T_STONE, true);

  // South residential access lanes & central trail exit toward 青苔小遗迹 (252,174)
  paintNonBld(243, 146, 246, 159, T_STONE, true);       // main descending central spine
  paintNonBld(230, 145, 233, 156, T_STONE, true);       // west stair lane past clinic -> home_1
  paintNonBld(232, 155, 244, 157, T_STONE, true);       // west cottage street
  paintNonBld(254, 146, 257, 156, T_STONE, true);       // east stair lane past shop -> home_2
  paintNonBld(245, 156, 258, 158, T_STONE, true);       // east cottage street (staggered 1 tile south!)
  paintNonBld(243, 158, 248, 161, T_STONE, true);       // bend south-east toward trail anchor
  paintNonBld(245, 160, 249, 164, T_DIRT, true);        // clean dirt exit to Routes anchor
  carveRoadLine(246, 159, 248, 164, 1, T_DIRT);

  // Stone curb accents at stair entrances and town exits
  setTile(231, 148, T_STONE_TILE, true);
  setTile(232, 148, T_STONE_TILE, true);
  setTile(255, 148, T_STONE_TILE, true);
  setTile(256, 148, T_STONE_TILE, true);
  setTile(244, 147, T_STONE_TILE, true);
  setTile(245, 147, T_STONE_TILE, true);
  paintNonBld(270, 145, 270, 148, T_STONE_TILE, true);
  paintNonBld(222, 142, 222, 145, T_STONE_TILE, true);
  paintNonBld(253, 129, 257, 129, T_STONE_TILE, true);

  // Guarantee all 9 mining town doorsteps are clean, flat, walkable stone (zero clipping)
  ensureDoorSafe('d_gravel_', T_STONE);
  setDoormat('d_gravel_mine_3', T_STONE_TILE);
  setDoormat('d_gravel_police_1', T_STONE_TILE);

  // --- Grouped, wall-hugging, color-matched props for Mining Town ---
  // Work zone ore crates, boulder piles & tools strictly flush to walls (away from walking lanes!)
  setProp(227, 134, P_ROCK); setProp(232, 134, P_CRATE_ALT);
  setProp(243, 132, P_CRATE); setProp(249, 132, P_CRATE_ALT);
  setProp(257, 134, P_CRATE_BALL); setProp(262, 134, P_CRATE);
  setProp(252, 128, P_SIGN); // cave pass entrance signpost
  // Mid yard industrial cargo & checkpoint gym pillar
  setProp(237, 142, P_CRATE_ALT); setProp(238, 142, P_ROCK);
  setProp(251, 144, P_CRATE_BALL); setProp(256, 144, P_CRATE);
  setProp(261, 143, P_GYM_SIGN); // 2-tile tall pillar flanking police/checkpoint facade (261,142 clear!)
  setProp(268, 144, P_SIGN);     // warning sign facing east canyon exit toward E6
  setProp(223, 141, P_SIGN);     // west town welcome sign beside clinic
  // Sorting plaza perimeter paired benches (leaving center drop_gravel 244,144 completely open!)
  placeBench(242, 138);
  placeBench(246, 138);
  // Subtle mineral accent pebbles at cliff corners
  setProp(224, 135, P_ROCK);
  setProp(264, 136, P_ROCK);

  // South residential green pockets: flowers strictly ON grass, shade trees on corners, continuous fence rails!
  placeTree(228, 152, false);
  placeTree(261, 152, true);
  placeTree(229, 159, true);
  placeTree(260, 159, false);
  placeFenceRow(233, 239, 159);
  placeFenceRow(251, 257, 160);
  placeFlowerOnGrass(234, 158, P_FLOWER0);
  placeFlowerOnGrass(235, 158, P_FLOWER1);
  placeFlowerOnGrass(239, 155, P_FLOWER_BED);
  placeFlowerOnGrass(251, 157, P_FLOWER_BED);
  placeFlowerOnGrass(258, 157, P_FLOWER0);
  placeFlowerOnGrass(259, 157, P_FLOWER1);
  setProp(229, 155, P_BUSH);
  setProp(259, 154, P_BUSH);
  placeBench(239, 156);
  placeBench(249, 155);

  // Guarantee drop_gravel spawn tile (244,144) and neighbors are clear
  clearProps(243, 143, 245, 145);

  // Protect entire mining town grid so later ecology pass drops zero random grass/trees into town
  protectZone(218, 121, 274, 164);

  // =========================================================================
  // 2. 晴空港 · 海湾港镇 (Harbor Town, x: 42..111, y: 224..269)
  //    Inspired by Vermilion indented harbor basin & Slateport staggered plaza:
  //    - 3 staggered neighborhoods (West Mariner, Central Market/Pier Axis, East Tidewater)
  //    - Recessed twin harbor basins (T_DEEP) lapping against dockside timber quay
  //    - L/T dock-style wooden jetties with pilings (placeVertBridge) & stone curb transitions
  // =========================================================================
  // First clear prior props/bridges across port + immediate pier zone
  clearBridgeFlags(48, 249, 108, 297);
  clearProps(42, 226, 111, 269);

  // Base coastal sand & green inland buffer along port box
  for (let ty = 224; ty <= 269; ty++) {
    for (let tx = 42; tx <= 111; tx++) {
      if (!inBounds(tx, ty)) continue;
      if (getTile(tx, ty) === T_BUILDING) continue;
      const cy = coastLineY(tx);
      if (ty >= cy + 1) {
        setTile(tx, ty, T_DEEP, true);
      } else if (ty >= cy - 11) {
        setTile(tx, ty, T_SAND, true);
      } else if (ty >= 229) {
        setTile(tx, ty, T_GRASS, true);
      }
      propGrid[idx(tx, ty)] = P_NONE;
    }
  }

  // Sculpt natural stepped crescent coast & twin recessed Harbor Basins (港池)!
  // West shoreline headland framing West Pier (x=51..53)
  paintNonBld(42, 246, 49, 255, T_SAND, true);
  paintNonBld(46, 250, 54, 255, T_SAND, true);
  // Sculpt recessed West Boat Slip (x: 56..68, y: 253..269)
  clearWaterBox(56, 253, 68, 269);
  // Projected Central-West Breakwater Wharf Peninsula (x: 69..73, y: 251..255)
  paintNonBld(69, 250, 74, 254, T_SAND, true);
  // Recessed Inner-Center Slip (x: 75..81, y: 254..269)
  clearWaterBox(75, 254, 81, 269);
  // Recessed East Tidewater Basin (x: 87..99, y: 253..269)
  clearWaterBox(87, 253, 99, 269);
  // East rocky coastal headland curving back to meet natural coastLineY (~255..257 at x=108..111)
  for (let tx = 100; tx <= 111; tx++) {
    const shoreY = Math.round(251 + (tx - 100) * 0.45 + Math.sin(tx * 0.5) * 0.8);
    paintNonBld(tx, 242, tx, shoreY, T_SAND, true);
    clearWaterBox(tx, shoreY + 1, tx, 269);
  }
  // West outer natural shoreline rounding back to meet coastLineY(42) = 258
  for (let tx = 42; tx <= 49; tx++) {
    const shoreY = Math.round(258 - (tx - 42) * 0.42 + Math.cos(tx * 0.5) * 0.7);
    paintNonBld(tx, 246, tx, shoreY, T_SAND, true);
    clearWaterBox(tx, shoreY + 1, tx, 269);
  }

  // Green upper parklands behind & between the staggered port neighborhoods
  paintNonBld(44, 229, 107, 246, T_GRASS, true);
  paintNonBld(45, 247, 54, 250, T_SAND, true);
  paintNonBld(55, 247, 68, 250, T_GRASS, true);
  paintNonBld(87, 246, 106, 249, T_GRASS, true);

  // Place all 10 Harbor Town buildings (staggered Y & X across 3 neighborhoods; exact IDs/names/kinds!)
  // A. West Mariner's Terrace
  addBuilding('d_port_home_1',   '水手公寓甲', 'home',   49, 239, 0, BLD.HOUSE_R, T_GRASS);
  addBuilding('d_cape_clinic_1', '海角医疗亭', 'clinic', 57, 237, 0, BLD.PC,      T_GRASS);
  addBuilding('d_port_home_2',   '水手公寓乙', 'home',   48, 248, 2, BLD.HOUSE_G, T_SAND);
  // B. Central Civic & Fish Market Square (crowning Grand Pier Axis x=83..85!)
  addBuilding('d_port_police_1', '港务稽查署', 'police', 66, 236, 0, BLD.GYM,     T_GRASS);
  addBuilding('d_port_shop_2',   '海味拍卖行', 'shop',   75, 239, 0, BLD.MART,    T_GRASS);
  addBuilding('d_port_home_3',   '船长别院',   'home',   61, 247, 3, BLD.HOUSE_R, T_GRASS);
  addBuilding('d_port_school_1', '航海学院',   'school', 84, 235, 0, BLD.HOUSE_N, T_GRASS);
  // C. East Tidewater Quarter
  addBuilding('d_port_lab_1',    '潮汐观测所', 'lab',    93, 238, 0, BLD.WORK,    T_GRASS);
  addBuilding('d_port_ranger_1', '海防巡逻站', 'ranger', 94, 247, 0, BLD.HOUSE_B, T_GRASS);
  addBuilding('d_cape_shop_1',   '码头杂货铺', 'shop',  102, 241, 0, BLD.MART,    T_SAND);

  // Restore clean coastal pocket greens & sand aprons overwritten by addBuilding yards
  paintNonBld(51, 241, 57, 245, T_GRASS, true);
  paintNonBld(64, 239, 71, 245, T_GRASS, true);
  paintNonBld(66, 246, 72, 249, T_GRASS, true); // cohesive central pocket lawn above quay
  paintNonBld(77, 246, 80, 249, T_GRASS, true); // cohesive east market lawn flanking pier plaza
  paintNonBld(88, 241, 91, 246, T_GRASS, true);
  paintNonBld(100, 244, 108, 249, T_SAND, true);

  // --- Stepped Coastal Avenue with Rhythm & Bends (zero ruler-straight twin rows!) ---
  // NW road entry from 浆果坡地 [48,234] -> port west street & SW camp link [42,240]
  paintNonBld(47, 224, 49, 235, T_DIRT, true);
  carveOrganicDirt([[48, 224], [48, 234], [48, 239]], 1);
  carveOrganicDirt([[42, 240], [45, 240]], 0);
  // Upper coastal stone street weaving naturally across all 7 northern buildings
  paintNonBld(44, 239, 54, 241, T_STONE, true);  // past home_1 (49,239)
  paintNonBld(53, 237, 61, 240, T_STONE, true);  // jog north to clinic_1 (57,237)
  paintNonBld(61, 236, 70, 239, T_STONE, true);  // rise slightly to police_1 (66,236)
  paintNonBld(70, 239, 80, 241, T_STONE, true);  // step down to shop_2 auction court (75,239)
  paintNonBld(79, 235, 88, 240, T_STONE, true);  // central school_1 landmark plaza (84,235)
  paintNonBld(88, 238, 97, 240, T_STONE, true);  // jog slightly down to lab_1 (93,238)
  paintNonBld(97, 240, 106, 243, T_STONE, true); // curve down to shop_1 (102,241)
  // Tapered east coastal road exit toward [112,241]->[116,240]
  paintNonBld(106, 241, 111, 243, T_DIRT, true);
  carveRoadLine(105, 242, 111, 241, 1, T_DIRT);

  // Market & Grand Central Pier Promenade Axis (straight vista: 航海学院 -> 广场 -> E11 -> 白浪沙洲岛!)
  paintNonBld(81, 240, 87, 252, T_STONE, true);
  paintNonBld(83, 236, 85, 253, T_STONE_TILE, true); // crisp herringbone pier spine!

  // Mid cross-links connecting upper street down to lower waterfront buildings & quays
  paintNonBld(50, 241, 52, 249, T_STONE, true);  // west mariner lane past home_1 -> home_2
  paintNonBld(45, 248, 54, 250, T_STONE, true);  // home_2 (48,248) doorstep promenade
  paintNonBld(58, 247, 65, 249, T_STONE, true);  // captain's lane (home_3 61,247)
  paintNonBld(65, 247, 66, 250, T_STONE, true);
  paintNonBld(73, 241, 76, 251, T_STONE, true);  // fish market auction alley -> wharf jetty!
  paintNonBld(96, 243, 98, 248, T_STONE, true);  // east lane connecting shop_1 & lab_1 -> ranger_1
  paintNonBld(90, 247, 99, 249, T_STONE, true);  // ranger_1 (94,247) coastal deck street

  // --- Dockside Timber Quays (滨水木栈折线) + Seamless Stone-to-Wood Curbs (T_STONE_TILE)! ---
  // Waterfront L/U Timber Quay hugging the twin harbor basins (real planks cantilevering over T_DEEP!)
  paintNonBld(49, 251, 55, 255, T_BOARDWALK, true);   // West dockhead turn -> West Chain Pier
  paintNonBld(55, 251, 69, 252, T_BOARDWALK, true);   // North West-Basin quay promenade
  paintNonBld(69, 251, 76, 254, T_BOARDWALK, true);   // Central-West wharf deck
  paintNonBld(87, 250, 102, 252, T_BOARDWALK, true);  // East tidewater boardwalk bend (1 tile stepped north!)
  // Connect East waterfront promenade cleanly out to Routes coastal boardwalk [116,250]
  paintNonBld(102, 250, 111, 251, T_BOARDWALK, true);

  // Stone-to-wood transition curb thresholds (applied AFTER avenues & quays — ZERO direct stone/wood seams!)
  paintNonBld(49, 250, 55, 250, T_STONE_TILE, true);
  paintNonBld(55, 250, 68, 250, T_STONE_TILE, true);
  paintNonBld(69, 250, 76, 250, T_STONE_TILE, true);
  paintNonBld(81, 252, 87, 253, T_STONE_TILE, true);
  paintNonBld(86, 249, 86, 252, T_STONE_TILE, true);
  paintNonBld(87, 249, 102, 249, T_STONE_TILE, true);

  // --- Dock-Style Wooden Piers & Loading Jetties (authentic FRLG railings over animated waves!) ---
  placeVertBridge(52, 256, 287, 1);  // West Harbor Chain Pier -> 西帆渔村岛
  placeVertBridge(62, 253, 259, 0);  // Short West Boat-Slip mooring jetty (with rails!)
  placeVertBridge(72, 255, 261, 1);  // Breakwater cargo loading wharf extending into harbor basin
  placeVertBridge(84, 254, 296, 1);  // Grand Central Pier -> E11 (84,271) -> 白浪沙洲岛!
  placeVertBridge(96, 253, 259, 1);  // East fishing jetty projecting into tidewater basin

  // Re-establish clean stone abutment mats at both ends of Grand Pier & West Pier head
  paintNonBld(82, 252, 86, 253, T_STONE_TILE, true);
  paintNonBld(51, 251, 53, 251, T_STONE_TILE, true);
  paintNonBld(71, 251, 73, 251, T_STONE_TILE, true);

  // Guarantee all 10 port doors are clean and unobstructed
  ensureDoorSafe('d_port_', T_STONE);
  ensureDoorSafe('d_cape_', T_STONE);
  setDoormat('d_port_school_1', T_STONE_TILE);
  setDoormat('d_port_police_1', T_STONE_TILE);

  // --- Grouped Port Props (zero lone benches, zero stray flowers off grass, zero stubs!) ---
  // Civic landmarks & intersections
  setProp(63, 236, P_GYM_SIGN); // flanking 港务稽查署 (BLD.GYM at 66,236; 63,235 clear!)
  setProp(45, 238, P_SIGN);     // NW port welcome sign (clear of home_1 wall!)
  setProp(81, 249, P_SIGN);     // Grand Pier direction sign
  setProp(87, 248, P_SIGN);
  setProp(105, 240, P_SIGN);    // east gate sign
  // Green pocket garden hedges, shade trees & baked-mint flowers strictly ON T_GRASS
  placeTree(53, 243, false);
  placeTree(67, 242, true);
  placeTree(89, 243, false);
  placeFlowerOnGrass(55, 242, P_FLOWER_BED);
  placeFlowerOnGrass(56, 242, P_FLOWER0);
  placeFlowerOnGrass(68, 240, P_FLOWER_BED);
  placeFlowerOnGrass(70, 243, P_FLOWER1);
  placeFlowerOnGrass(90, 244, P_FLOWER_BED);
  setProp(54, 241, P_BUSH);
  setProp(66, 244, P_BUSH);
  setProp(79, 244, P_BUSH);
  placeFenceRow(54, 58, 245); // continuous fence flush to home_3 west wall!
  placeFenceRow(65, 69, 245); // continuous fence bordering mid park east edge
  // Quay cargo pallets grouped cleanly along wharves & shop edges (never blocking walk spines!)
  setProp(50, 253, P_CRATE); setProp(50, 254, P_CRATE_ALT);
  setProp(55, 252, P_CRATE_BALL);
  setProp(70, 252, P_CRATE); setProp(71, 252, P_CRATE_ALT);
  setProp(74, 252, P_CRATE_BALL);
  setProp(77, 239, P_CRATE); setProp(78, 239, P_CRATE_ALT); // auction house deliveries
  setProp(99, 251, P_CRATE); setProp(100, 251, P_CRATE_BALL);
  setProp(95, 257, P_CRATE_ALT); // fishing jetty cargo
  // Waterfront viewing benches (always paired!)
  placeBench(58, 251);
  placeBench(65, 251);
  placeBench(89, 250);
  placeBench(92, 250);
  // Natural coastal boulders anchoring the rocky outer headlands
  placeRock(44, 256, true);
  placeRock(45, 257, true);
  placeRock(107, 253, true);
  placeRock(108, 254, true);

  // Protect entire harbor town grid from random ecology clutter
  protectZone(42, 226, 111, 269);

  // =========================================================================
  // 3. 南部群岛 (Southern Archipelago: 7 islands, 3 buildings, E5/E13/E14)
  //    Fixes:
  //    - 西帆渔村岛: continuous boardwalk under BOTH doors (zero stone holes!) + staggered harbor cove
  //    - 白浪沙洲岛: continuous chain-bridge landing + fixed paired bench (was lone P_BENCH_L!)
  //    - 南岬灯塔礁岛: organic reef shoreline, welcoming pier entrance & plaza, relocated ranger house
  //    - E5 (116,292) & E14 (248,289) stay strictly surf-only!
  // =========================================================================

  // --- 3A. 西帆渔村岛 (West Sail Fishing Village Island, cx≈52, cy≈294) ---
  clearProps(38, 286, 63, 304);
  stampNaturalIsland(52, 294, 11.8, 8.6, 701, T_SAND, T_SAND);
  stampNaturalIsland(43, 298, 6.2, 5.0, 705, T_SAND, T_GRASS);
  stampNaturalIsland(58, 295, 5.2, 4.4, 707, T_SAND, T_SAND);
  // Ensure clean deep-water channel north of island under chain pier
  paintNonBld(49, 286, 55, 289, T_SAND, true);
  // Staggered coastal village buildings (shop slightly north by dock, cottage south-west by cove)
  addBuilding('d_isle_fish_home', '西帆渔舍',   'home', 47, 293, 2, BLD.HOUSE_B, T_SAND);
  addBuilding('d_isle_fish_shop', '渔港干货铺', 'shop', 56, 291, 0, BLD.MART,    T_SAND);
  // L-shaped timber dock promenade unifying pier landing -> shop -> cottage -> E13 -> east sandbar bridge!
  paintNonBld(50, 287, 54, 289, T_BOARDWALK, true);
  paintNonBld(50, 289, 53, 294, T_BOARDWALK, true);
  paintNonBld(53, 291, 59, 293, T_BOARDWALK, true);
  paintNonBld(45, 293, 53, 295, T_BOARDWALK, true);
  paintNonBld(53, 294, 62, 295, T_BOARDWALK, true);
  paintNonBld(47, 295, 50, 299, T_BOARDWALK, true); // walk straight onto E13 (48,299)!
  // Fix 西帆岛门垫: seamless timber boardwalk flush right under BOTH doors (NO white/stone patches!)
  setDoormat('d_isle_fish_home', T_BOARDWALK);
  setDoormat('d_isle_fish_shop', T_BOARDWALK);
  ensureDoorSafe('d_isle_fish_', T_BOARDWALK);
  // Stone abutment threshold directly where vertical West Chain Pier meets island quay
  paintNonBld(51, 288, 53, 288, T_STONE_TILE, true);
  // East chain bridge -> 白浪沙洲岛
  placeHorizBridge(62, 74, 294, 0);
  paintNonBld(61, 294, 61, 294, T_STONE_TILE, true);
  // Grouped fishing-dock props
  setProp(50, 288, P_SIGN); // pier arrival sign (clear of shop building wall!)
  setProp(58, 292, P_CRATE); setProp(59, 292, P_CRATE_ALT);
  setProp(55, 293, P_CRATE_BALL);
  placeBench(50, 296);
  placeTree(42, 296, true);
  placeFlowerOnGrass(43, 299, P_FLOWER0);
  placeFlowerOnGrass(44, 300, P_FLOWER1);
  setProp(45, 296, P_BUSH);
  setProp(60, 292, P_BUSH);
  ensureExit('E13', '西帆渔港', 48, 299, 18);

  // --- 3B. 白浪沙洲岛 (White Wave Crescent Sandbar, cx≈84, cy≈302) ---
  clearProps(73, 292, 95, 308);
  stampNaturalIsland(84, 301, 11.4, 5.8, 709, T_SAND, T_SAND);
  stampNaturalIsland(76, 296, 5.2, 4.0, 713, T_SAND, T_SAND);
  fillCircle(88, 297, 3.2, T_SAND, true);
  fillCircle(85, 304, 2.0, T_SHALLOW, true);
  // Ensure continuous deck/path linking west island bridge (74,294) -> symmetrical 3-tile Grand Pier landing (83..85,297)!
  paintNonBld(74, 293, 76, 295, T_BOARDWALK, true);
  paintNonBld(75, 294, 82, 296, T_BOARDWALK, true);
  paintNonBld(82, 297, 86, 298, T_BOARDWALK, true);
  paintNonBld(83, 297, 85, 297, T_STONE_TILE, true); // symmetrical Grand Pier abutment mat!
  setProp(74, 293, P_SIGN);
  setProp(79, 299, P_CRATE); setProp(80, 299, P_CRATE_ALT);
  placeBench(81, 301); // Fixed lone P_BENCH_L bug -> proper paired bench!
  setProp(89, 299, P_BUSH);
  setProp(90, 301, P_ROCK);

  // --- 3C. 南岬灯塔礁岛 (South Cape Lighthouse Reef Island, cx≈210, cy≈290) ---
  // NOTE: preserve existing lighthouse tower T_BUILDING at (210..213, 289..291) & landmark at (212,292)!
  clearProps(196, 282, 226, 304);
  // Trim excess northern gravel so pier spans open ocean cleanly into the cove entrance
  clearWaterBox(196, 281, 224, 285);
  // Organic sculpted island contour (extends west to protect relocated ranger house cleanly!)
  stampNaturalIsland(208, 292, 13.0, 6.4, 733, T_GRAVEL, T_GRASS);
  stampNaturalIsland(217, 297, 6.4, 4.6, 737, T_SAND, T_GRAVEL);
  stampNaturalIsland(199, 293, 4.4, 4.0, 741, T_GRAVEL, T_GRASS);
  // Ensure lighthouse plinth remains grounded on natural gravel terrace without altering its T_BUILDING
  paintNonBld(209, 288, 215, 293, T_GRAVEL, true);
  // Mainland cape abutment & welcoming diagonal-offset bridge entrance at x=206 (clears lighthouse & ranger!)
  clearBridgeFlags(204, 263, 210, 289);
  const capeLandY = Math.round(coastLineY(206));
  paintNonBld(204, capeLandY - 4, 208, capeLandY - 1, T_SAND, true);
  paintNonBld(205, capeLandY - 2, 207, capeLandY - 1, T_STONE_TILE, true);
  placeVertBridge(206, capeLandY - 1, 286, 1);

  // Relocated lighthouse ranger station on grassy western bluff (wide breathing room from pier & lighthouse!)
  addBuilding('d_isle_light_ranger', '礁岛灯塔哨', 'ranger', 202, 294, 0, BLD.HOUSE_G, T_GRASS);

  // Symmetrical 3-tile pier arrival boardwalk -> stone threshold curb -> lighthouse forecourt apron!
  paintNonBld(205, 287, 207, 289, T_BOARDWALK, true);
  paintNonBld(205, 290, 207, 290, T_STONE_TILE, true);
  paintNonBld(205, 291, 208, 294, T_STONE, true);
  paintNonBld(201, 294, 214, 295, T_STONE, true);      // sweeping coastal promenade joining ranger & tower
  paintNonBld(209, 292, 214, 294, T_STONE_TILE, true); // cohesive lighthouse south forecourt plaza!
  ensureDoorSafe('d_isle_light_ranger', T_STONE);
  setDoormat('d_isle_light_ranger', T_STONE_TILE);

  // Clean coastal lighthouse-island props
  setProp(204, 287, P_SIGN);
  placeBench(208, 295);
  setProp(214, 292, P_CRATE); setProp(215, 292, P_CRATE_BALL);
  placeRock(216, 289, true);
  placeRock(219, 298, true);
  placeRock(221, 296, true);
  placeTree(198, 290, false);
  placeFlowerOnGrass(199, 296, P_FLOWER_BED);
  placeFlowerOnGrass(200, 296, P_FLOWER0);
  placeFlowerOnGrass(215, 286, P_FLOWER1);
  setProp(203, 296, P_BUSH);
  setProp(216, 295, P_BUSH);

  // --- 3D. E14 珊瑚远岛 (strictly surf-only!) & E5 清泉水洞岛 sanity protection ---
  // Protect outer surf-only islands from later random grass/trees blocking exit pads or altars
  ensureExit('E14', '珊瑚远岛', 248, 289, 10, 'surf');
  protectZone(106, 282, 128, 302); // E5 清泉水洞岛
  protectZone(232, 284, 268, 314); // 翡翠礁环岛 (E14 + P_ALTAR_ICE)
  protectZone(8, 278, 35, 308);    // 落日双子岛
  protectZone(272, 272, 308, 304); // 玄武石脊岛 (P_ALTAR_FIRE)

  // Double-check deep-water moat surrounds surf-only E5 (116,292) & E14 (248,289) north channel
  for (let tx = 109; tx <= 125; tx++) {
    for (let ty = 278; ty <= 283; ty++) {
      if (inBounds(tx, ty) && getTile(tx, ty) === T_BRIDGE) setTile(tx, ty, T_DEEP, true);
    }
  }
  for (let tx = 236; tx <= 264; tx++) {
    for (let ty = 276; ty <= 283; ty++) {
      if (inBounds(tx, ty) && getTile(tx, ty) === T_BRIDGE) setTile(tx, ty, T_DEEP, true);
    }
  }
}
