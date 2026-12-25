// R38North: Redesigned 清溪渡口 (16-building dual-bank city) and 浆果坡·梯田集市 (10-building rural terrace village).
// Spatial inspiration (research only, original tile layout):
//   - Celadon City (FRLG/HGSS): multi-tier civic/commercial zoning, pond/hedge buffers, rear alleys.
//   - Goldenrod City (HGSS): landmark-anchored skyline, asymmetric blocks, street hierarchy.
//   - Floaroma Town (DP): organic dirt lanes winding past flower meadows, berry plots & garden yards.
//   - Fortree City (ORAS): layered foreground/midground/background silhouettes framed by trees & bridges.
// Contract: exports buildNorth(ctx) only; preserves all 26 original door IDs & kinds with walkable landings.

export function buildNorth(ctx) {
  const {
    T_GRASS, T_TALL_GRASS, T_DIRT, T_STONE, T_STONE_TILE, T_SAND,
    T_SHALLOW, T_DEEP, T_BRIDGE, T_TREE, T_ROCK, T_BUILDING,
    T_WATER_SHORE, T_BOARDWALK, T_FARMLAND, T_GRAVEL,
    P_NONE, P_FLOWER0, P_FLOWER1, P_BUSH, P_ROCK, P_CRATE,
    P_CRATE_BALL, P_SIGN, P_BENCH_L, P_BENCH_R, P_FENCE_L,
    P_FENCE_M, P_FENCE_R, P_FENCE_V, P_TREE_NORM, P_TREE_BERRY,
    P_GYM_SIGN, P_FLOWER_BED, P_CRATE_ALT,
    F_PROTECT, GRID, TILE, BLD, idx, inBounds,
    getTile, setTile, setProp, fillRect, carveRoadLine, carvePath,
    addBuilding, placeHorizBridge, tileGrid, propGrid, flagGrid,
    buildings, doorById,
  } = ctx;

  const isWater = (t) => t === T_DEEP || t === T_SHALLOW || t === T_WATER_SHORE;
  const isHardFixed = (t) => isWater(t) || t === T_BUILDING || t === T_BRIDGE || t === T_BOARDWALK;

  const isProtectedLandmark = (tx, ty) => {
    // Existing north tower monument footprint (146..149, 29..31)
    return tx >= 146 && tx <= 149 && ty >= 29 && ty <= 31;
  };

  // Clear stale flat-row terrain inside our assigned zone while preserving water, bridges & landmarks.
  const resetDryRect = (x0, y0, x1, y1, baseT, keepFn = null) => {
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (!inBounds(tx, ty)) continue;
        if (keepFn && keepFn(tx, ty)) continue;
        const t = getTile(tx, ty);
        if (isWater(t)) continue;
        if (isProtectedLandmark(tx, ty) && t === T_BUILDING) continue;
        setTile(tx, ty, baseT, true);
        propGrid[idx(tx, ty)] = P_NONE;
      }
    }
  };

  // Paint walkable ground without clobbering buildings, water, bridges or boardwalks.
  const paintSafe = (x0, y0, x1, y1, t, protect = true, clearProps = true) => {
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (!inBounds(tx, ty)) continue;
        const cur = getTile(tx, ty);
        if (cur === T_BUILDING || isWater(cur) || cur === T_BRIDGE || cur === T_BOARDWALK) continue;
        setTile(tx, ty, t, protect);
        if (clearProps) propGrid[idx(tx, ty)] = P_NONE;
      }
    }
  };

  // Track door front tiles so props/trees/fences never block any entrance.
  const doorClearSet = new Set();
  const markDoorClear = (bId) => {
    const d = doorById.get(bId);
    if (!d) return;
    const dtx = Math.floor(d.x / TILE);
    const dty = Math.floor(d.y / TILE);
    const b = buildings.find((rec) => rec.id === bId);
    for (let dy = 0; dy <= 1; dy++) {
      doorClearSet.add(idx(dtx, dty + dy));
      if (b && b.style && b.style.doorOffX === 0) {
        doorClearSet.add(idx(dtx - 1, dty + dy));
      }
    }
  };

  const isDoorClear = (tx, ty) => doorClearSet.has(idx(tx, ty));

  const isWalkableGround = (t) =>
    t === T_GRASS || t === T_DIRT || t === T_STONE || t === T_STONE_TILE ||
    t === T_SAND || t === T_FARMLAND || t === T_GRAVEL || t === T_BOARDWALK || t === T_BRIDGE;

  const canPlaceDecor = (tx, ty) => {
    if (!inBounds(tx, ty) || isDoorClear(tx, ty)) return false;
    const t = getTile(tx, ty);
    if (t === T_BUILDING || isWater(t) || t === T_BRIDGE || t === T_BOARDWALK || t === T_TREE || t === T_ROCK) return false;
    return true;
  };

  const placeFlower = (tx, ty, p = P_FLOWER0) => {
    if (!canPlaceDecor(tx, ty)) return;
    // Flowers carry baked grass backgrounds in FRLG sheets: strictly place on T_GRASS only.
    if (getTile(tx, ty) !== T_GRASS) return;
    setProp(tx, ty, p);
  };

  const placeBush = (tx, ty) => {
    if (!canPlaceDecor(tx, ty)) return;
    const t = getTile(tx, ty);
    if (t === T_STONE || t === T_STONE_TILE || t === T_DIRT) return;
    setProp(tx, ty, P_BUSH);
  };

  const placeTree = (tx, ty, berry = false) => {
    if (!canPlaceDecor(tx, ty)) return;
    const t = getTile(tx, ty);
    if (t !== T_GRASS && t !== T_FARMLAND) return;
    setTile(tx, ty, T_TREE, true);
    setProp(tx, ty, berry ? P_TREE_BERRY : P_TREE_NORM);
  };

  const placeBench = (tx, ty) => {
    if (!canPlaceDecor(tx, ty) || !canPlaceDecor(tx + 1, ty)) return;
    if (!isWalkableGround(getTile(tx, ty)) || !isWalkableGround(getTile(tx + 1, ty))) return;
    setProp(tx, ty, P_BENCH_L);
    setProp(tx + 1, ty, P_BENCH_R);
  };

  const placeFenceH = (x0, x1, ty) => {
    if (x1 <= x0) return;
    for (let tx = x0; tx <= x1; tx++) {
      if (!canPlaceDecor(tx, ty)) return;
    }
    setProp(x0, ty, P_FENCE_L);
    for (let tx = x0 + 1; tx < x1; tx++) setProp(tx, ty, P_FENCE_M);
    setProp(x1, ty, P_FENCE_R);
  };

  const placeFenceV = (tx, y0, y1) => {
    if (y1 <= y0) return;
    for (let ty = y0; ty <= y1; ty++) {
      if (!canPlaceDecor(tx, ty)) return;
    }
    for (let ty = y0; ty <= y1; ty++) setProp(tx, ty, P_FENCE_V);
  };

  const placePropSafe = (tx, ty, p) => {
    if (!canPlaceDecor(tx, ty)) return;
    setProp(tx, ty, p);
  };

  const ensureDoorFloor = (idPrefix, fallbackT) => {
    for (const b of buildings) {
      if (!b.id.startsWith(idPrefix)) continue;
      markDoorClear(b.id);
      const dtx = Math.floor(b.doorX / TILE);
      const dty = Math.floor(b.doorY / TILE);
      const cur = getTile(dtx, dty);
      if (cur !== T_STONE_TILE && cur !== T_BOARDWALK && cur !== T_BRIDGE) {
        setTile(dtx, dty, fallbackT, true);
      }
      propGrid[idx(dtx, dty)] = P_NONE;
      const stepT = getTile(dtx, dty + 1);
      if (stepT === T_GRASS || stepT === T_FARMLAND || stepT === T_TALL_GRASS || stepT === T_TREE || stepT === T_ROCK) {
        setTile(dtx, dty + 1, fallbackT, true);
      }
      propGrid[idx(dtx, dty + 1)] = P_NONE;
      if (b.style && b.style.doorOffX === 0 && inBounds(dtx - 1, dty)) {
        if (getTile(dtx - 1, dty) === T_GRASS || getTile(dtx - 1, dty) === T_FARMLAND) {
          setTile(dtx - 1, dty, fallbackT, true);
        }
        propGrid[idx(dtx - 1, dty)] = P_NONE;
        if (getTile(dtx - 1, dty + 1) === T_GRASS || getTile(dtx - 1, dty + 1) === T_FARMLAND) {
          setTile(dtx - 1, dty + 1, fallbackT, true);
        }
        propGrid[idx(dtx - 1, dty + 1)] = P_NONE;
      }
    }
  };

  const carveProtectedPath = (pts, halfW, t) => {
    carvePath(pts, halfW, t);
    // Guarantee F_PROTECT and clear props along every widened segment.
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) + 1;
      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        const cx = Math.round(x0 + (x1 - x0) * u);
        const cy = Math.round(y0 + (y1 - y0) * u);
        for (let dy = -halfW; dy <= halfW; dy++) {
          for (let dx = -halfW; dx <= halfW; dx++) {
            const tx = cx + dx;
            const ty = cy + dy;
            if (!inBounds(tx, ty)) continue;
            const k = idx(tx, ty);
            if (tileGrid[k] === T_BUILDING || isWater(tileGrid[k])) continue;
            flagGrid[k] |= F_PROTECT;
            propGrid[k] = P_NONE;
          }
        }
      }
    }
  };

  // =====================================================================
  // 1. 清溪渡口 (x: 112..211, y: 28..68) — 16-building dual-bank city
  //    West Bank: Civic/Tower Quarter + Shop/Lab Bridgehead + Fountain Square + South Residential Lanes
  //    East Bank: Botanical Flower Garden + Stone Mason Yard + Terraced Suburban Cottages
  // =====================================================================
  const buildQingxi = () => {
    // Wipe previous flat-row city tiles while keeping river, bridge decks & tower monument intact.
    resetDryRect(112, 28, 211, 68, T_GRASS, (tx, ty) => {
      if (ty >= 46 && ty <= 48 && tx >= 158 && tx <= 173 && getTile(tx, ty) === T_BRIDGE) return true;
      if (ty >= 62 && ty <= 64 && tx >= 158 && tx <= 173 && getTile(tx, ty) === T_BRIDGE) return true;
      return false;
    });

    // Ensure north/south wooden bridges firmly span the real river channel.
    placeHorizBridge(158, 173, 47, 1);
    placeHorizBridge(158, 173, 63, 1);

    // Preserve/frame north tower monument plinth (146..149, 29..31).
    fillRect(146, 29, 149, 31, T_BUILDING, true);

    // --- Place all 16 Qingxi buildings FIRST (addBuilding paints yardTile around each footprint) ---
    // West Bank — staggered Civic / Tower / Commercial / Bridgehead / Residential neighborhoods (9 buildings)
    addBuilding('d_town_clinic', '清溪医院',   'clinic', 126, 40, 0, BLD.PC,      T_GRASS);
    addBuilding('d_town_police', '清溪警局',   'police', 132, 37, 0, BLD.GYM,     T_GRASS);
    addBuilding('d_town_school', '清溪学校',   'school', 139, 36, 0, BLD.HOUSE_N, T_GRASS);
    addBuilding('d_town_shop',   '清溪商店',   'shop',   148, 41, 0, BLD.MART,    T_GRASS);
    addBuilding('d_town_lab',    '清溪研究所', 'lab',    155, 42, 0, BLD.WORK,    T_GRASS);

    addBuilding('d_town_ranger', '清溪护林站', 'ranger', 123, 56, 0, BLD.HOUSE_G, T_GRASS);
    addBuilding('d_town_home_1', '清溪民居1号', 'home',  132, 56, 0, BLD.HOUSE_R, T_GRASS);
    addBuilding('d_town_home_2', '清溪民居2号', 'home',  140, 58, 2, BLD.HOUSE_B, T_GRASS);
    addBuilding('d_town_home_3', '清溪民居3号', 'home',  149, 56, 1, BLD.HOUSE_G, T_GRASS);

    // East Bank — staggered Artisan / Flower Garden / Suburban Terrace neighborhoods (7 buildings)
    addBuilding('d_town_farm',   '清溪花圃坊', 'farm',   181, 41, 0, BLD.HOUSE_B, T_GRASS);
    addBuilding('d_town_mine',   '清溪石工坊', 'mine',   188, 37, 0, BLD.WORK,    T_GRASS);
    addBuilding('d_town_home_4', '清溪民居4号', 'home',  196, 42, 0, BLD.HOUSE_R, T_GRASS);
    addBuilding('d_town_home_5', '清溪民居5号', 'home',  203, 39, 3, BLD.HOUSE_N, T_GRASS);

    addBuilding('d_town_home_6', '清溪民居6号', 'home',  182, 57, 1, BLD.HOUSE_G, T_GRASS);
    addBuilding('d_town_home_7', '清溪民居7号', 'home',  191, 59, 2, BLD.HOUSE_R, T_GRASS);
    addBuilding('d_town_home_8', '清溪民居8号', 'home',  200, 55, 0, BLD.HOUSE_B, T_GRASS);

    // Register door clearances early before carving courtyards and laying props.
    ensureDoorFloor('d_town_', T_STONE);

    // --- West Bank street hierarchy & plazas (2-3 tile wide T_STONE so grass never pinches roads) ---
    // West arrival boulevard (connects west route x=112 y=43 -> Clinic forecourt -> Fountain Square)
    paintSafe(112, 42, 128, 44, T_STONE, true);
    paintSafe(122, 40, 130, 44, T_STONE, true); // Clinic Arrival Plaza
    // Staggered civic terrace linking Police (131,37), School (139,36) & Tower Forecourt (146..149,32..36)
    paintSafe(128, 37, 135, 44, T_STONE, true); // West alley beside Police/Clinic
    paintSafe(135, 36, 144, 38, T_STONE, true); // School walkway
    paintSafe(136, 39, 142, 41, T_GRASS, true); // Enclosed School front courtyard lawn
    paintSafe(142, 32, 152, 36, T_STONE, true); // Tower Forecourt promenade
    paintSafe(144, 32, 151, 35, T_STONE_TILE, true); // Monument stone plinth apron
    paintSafe(142, 36, 145, 44, T_STONE, true); // Vertical avenue tying Tower -> Shop -> Fountain
    paintSafe(145, 41, 158, 44, T_STONE, true); // Shop & Lab commercial row street
    paintSafe(150, 38, 152, 44, T_STONE, true); // Side delivery alley between Shop & Lab
    // North Cave connector trail (exits north at x=123..125, y=28 toward d_cave_c1 at 124,24)
    carveProtectedPath([[124, 41], [124, 35], [124, 28]], 1, T_DIRT);
    paintSafe(123, 35, 125, 41, T_STONE, true); // Paved threshold transitioning smoothly from clinic plaza to cave trail

    // West Bank Central Fountain Square (uses hardcoded FRLG pixel fountain at 141,46!)
    paintSafe(135, 43, 147, 50, T_STONE, true);
    paintSafe(138, 44, 144, 48, T_STONE_TILE, true);
    paintSafe(135, 45, 137, 48, T_GRASS, true); // West pocket lawn framing fountain
    paintSafe(145, 45, 147, 48, T_GRASS, true); // East pocket lawn framing fountain
    setTile(141, 46, T_WATER_SHORE, true);
    propGrid[idx(141, 46)] = P_NONE;
    // Lower civic loop around the fountain square
    paintSafe(128, 43, 136, 44, T_STONE, true);
    paintSafe(128, 49, 154, 50, T_STONE, true); // South flank of Fountain Square
    paintSafe(148, 45, 158, 48, T_STONE, true); // Bridge avenue straight to North Bridgehead (preserves east pocket lawn!)

    // West Riverside Promenade & south lookout terrace
    paintSafe(154, 42, 158, 65, T_STONE, true);
    paintSafe(151, 61, 158, 65, T_STONE, true);      // South riverside lookout terrace

    // West Bank South Residential Lanes (pocket courtyard + looping lanes + south road exit)
    paintSafe(120, 56, 136, 58, T_STONE, true);      // Ranger <-> Home 1 residential street
    paintSafe(126, 44, 128, 56, T_STONE, true);      // West residential connector avenue
    paintSafe(133, 50, 135, 68, T_STONE, true);      // South exit avenue (matches x=134 heading south!)
    paintSafe(135, 58, 144, 60, T_STONE, true);      // Home 2 stepped courtyard lane
    paintSafe(144, 56, 154, 58, T_STONE, true);      // Home 3 lane joining riverside promenade
    paintSafe(144, 50, 146, 58, T_STONE, true);      // Pocket alley linking Fountain Square -> Home 2/3
    paintSafe(133, 61, 154, 63, T_STONE, true);      // Cross-town lane to South Bridge
    paintSafe(136, 51, 143, 53, T_GRASS, true);      // Recessed green pocket courtyard between square & Home 2
    paintSafe(151, 51, 153, 53, T_GRASS, true);      // West riverside pocket planter framing North Bridge vista

    // --- East Bank street hierarchy & artisan gardens ---
    // East Riverside Promenade
    paintSafe(174, 41, 177, 65, T_STONE, true);
    // North-East artisan streets connecting Flower Shop (180,41), Stone Mason (188,37), Home 4 (196,42), Home 5 (203,39)
    paintSafe(174, 41, 184, 43, T_STONE, true);      // Flower Shop entry plaza
    paintSafe(183, 37, 192, 43, T_STONE, true);      // Stone Mason cross-lane
    paintSafe(185, 37, 191, 40, T_GRAVEL, true);     // Distinct quarry-gravel work yard in front of Stone Mason!
    paintSafe(186, 37, 190, 38, T_STONE, true);      // Clean stone footing at Stone Mason door
    paintSafe(192, 42, 211, 44, T_STONE, true);      // East Gate Boulevard exiting toward 风铃高地
    paintSafe(192, 38, 199, 43, T_STONE, true);      // Home 4 front step
    paintSafe(199, 39, 206, 43, T_STONE, true);      // Home 5 stepped terrace lane
    // Botanical Flower Garden courtyard right south of Flower Shop (grass strictly for flowers!)
    paintSafe(177, 44, 185, 48, T_GRASS, true);
    paintSafe(177, 47, 187, 48, T_STONE, true);      // Southern frame walk past Flower Garden
    // East Bank South Residential Lanes & Central Garden Green
    paintSafe(186, 44, 188, 57, T_STONE, true);      // Central north-south spine connecting North & South blocks
    paintSafe(177, 57, 187, 59, T_STONE, true);      // Home 6 avenue
    paintSafe(186, 59, 195, 61, T_STONE, true);      // Home 7 courtyard step
    paintSafe(194, 55, 203, 57, T_STONE, true);      // Home 8 terrace lane
    paintSafe(194, 44, 196, 59, T_STONE, true);      // East residential loop alley
    paintSafe(174, 61, 195, 63, T_STONE, true);      // South bridge loop street
    paintSafe(190, 61, 193, 68, T_STONE, true);      // East-South exit avenue (matches x=191..192!)
    // Stamp crisp stone-tile bridgehead aprons LAST so roads never overwrite them!
    paintSafe(155, 46, 157, 48, T_STONE_TILE, true); // North Bridge west abutment
    paintSafe(174, 46, 176, 48, T_STONE_TILE, true); // North Bridge east abutment
    paintSafe(155, 62, 157, 64, T_STONE_TILE, true); // South Bridge west abutment
    paintSafe(174, 62, 176, 64, T_STONE_TILE, true); // South Bridge east abutment
    // Tapered dirt road thresholds at outer city edges so streets blend cleanly into Routes
    paintSafe(112, 42, 114, 44, T_DIRT, true);
    paintSafe(208, 42, 211, 44, T_DIRT, true);
    paintSafe(133, 67, 135, 68, T_DIRT, true);
    paintSafe(190, 67, 193, 68, T_DIRT, true);

    // Re-verify all 16 doors stay crisp & walkable after paving passes.
    ensureDoorFloor('d_town_', T_STONE);

    // --- Curated, directional, grouped city decor (zero orphaned props, zero flowers on stone!) ---
    // Tower Forecourt framing (symmetric monument vista)
    placeBench(143, 33);
    placeBench(150, 33);
    placeTree(143, 30, false);
    placeTree(151, 30, false);
    placePropSafe(145, 36, P_SIGN);

    // West Arrival Gate & Clinic courtyard
    placeTree(114, 40, false);
    placeTree(116, 40, true);
    placeTree(114, 46, true);
    placeTree(117, 46, false);
    placePropSafe(119, 41, P_SIGN);
    placeFlower(122, 39, P_FLOWER0);
    placeFlower(123, 39, P_FLOWER1);
    placePropSafe(134, 38, P_GYM_SIGN); // Police/Gym landmark sign!

    // School enclosed courtyard lawn (136..141, 39..41) — clear of vertical avenue x=142
    placeFenceH(136, 138, 41);
    placeFenceH(140, 141, 41);
    placeFlower(137, 39, P_FLOWER_BED);
    placeFlower(141, 39, P_FLOWER_BED);
    placeBench(138, 40);
    placeBush(136, 39);
    placeBush(142, 39);

    // Shop delivery alley & Lab side (wall-hugging crates, never blocking doors!)
    placePropSafe(150, 40, P_CRATE);
    placePropSafe(151, 40, P_CRATE_BALL);
    placePropSafe(152, 40, P_CRATE_ALT);

    // Fountain Civic Square (symmetrical benches clear of b_town_2 at 144,46 + hedged pocket lawns)
    placeBench(138, 47);
    placeBench(143, 47);
    placeFlower(136, 45, P_FLOWER_BED);
    placeFlower(136, 47, P_FLOWER0);
    placeBush(135, 48);
    placeFlower(146, 45, P_FLOWER_BED);
    placeFlower(146, 47, P_FLOWER1);
    placeBush(147, 48);
    placeTree(135, 46, false);
    placeTree(147, 46, true);

    // West Riverside Promenade, pocket planter & South Bridgehead
    placePropSafe(155, 45, P_SIGN);
    placeBench(155, 51);
    placeBench(155, 59);
    placeTree(152, 51, false);
    placeFlower(151, 52, P_FLOWER_BED);
    placeFlower(153, 52, P_FLOWER0);
    placePropSafe(152, 64, P_CRATE);
    placePropSafe(153, 64, P_CRATE_BALL);

    // West South Residential Gardens & Recessed Courtyard
    placeFenceH(118, 121, 59);
    placeFlower(118, 55, P_FLOWER_BED);
    placeTree(118, 52, true);
    placeTree(120, 60, false);
    placeTree(126, 61, true);
    placeFlower(137, 52, P_FLOWER_BED);
    placeFlower(141, 52, P_FLOWER_BED);
    placeBench(138, 51);
    placeBush(142, 51);
    placeTree(142, 53, false);
    placeTree(150, 60, true);
    placeBench(130, 59);

    // East Bank Botanical Flower Garden (177..185, 44..48)
    placeFlower(178, 44, P_FLOWER_BED);
    placeFlower(180, 44, P_FLOWER0);
    placeFlower(182, 44, P_FLOWER1);
    placeFlower(184, 44, P_FLOWER_BED);
    placeBush(177, 45);
    placeBush(185, 45);
    placeBench(179, 46);
    placeBench(182, 46);
    placeTree(183, 45, true);

    // Stone Mason Work Yard props (strictly grouped beside Mason north/side walls!)
    placePropSafe(185, 39, P_ROCK);
    placePropSafe(186, 39, P_CRATE_ALT);
    placePropSafe(190, 39, P_CRATE);
    placePropSafe(191, 39, P_ROCK);
    placePropSafe(191, 40, P_SIGN);

    // East Bank Riverside Promenade & East Gate Framing
    placePropSafe(176, 45, P_SIGN);
    placeBench(175, 51);
    placeBench(175, 59);
    placeTree(178, 51, false);
    placeTree(182, 51, true);
    placeTree(206, 40, false);
    placeTree(208, 40, true);
    placeTree(206, 46, true);
    placePropSafe(206, 45, P_SIGN);
    // East suburban cottage yard hedges & berry trees
    placeFenceH(197, 200, 59);
    placeFlower(198, 58, P_FLOWER_BED);
    placeFlower(200, 58, P_FLOWER0);
    placeTree(203, 52, true);
    placeTree(204, 58, false);
    placeTree(180, 65, true);
    placeTree(184, 65, false);
    placeFlower(181, 64, P_FLOWER_BED);
    placeFlower(183, 64, P_FLOWER0);
    placeBench(197, 47);
    placeFlower(198, 48, P_FLOWER1);
    placeFlower(199, 48, P_FLOWER_BED);
    placeTree(201, 47, false);

    // Framing perimeter park trees across north & outer edges (staggered 2-tile rhythm!)
    const outerTrees = [
      [115, 33, false], [118, 32, true], [120, 35, false],
      [129, 31, true], [134, 30, false], [138, 30, true],
      [154, 31, false], [156, 33, true], [176, 32, false],
      [179, 31, true], [183, 30, false], [193, 31, true],
      [197, 32, false], [202, 32, true], [206, 33, false],
      [116, 60, false], [123, 64, true], [128, 65, false],
      [141, 65, true], [146, 65, false], [197, 65, true],
      [202, 64, false],
    ];
    for (const [tx, ty, berry] of outerTrees) placeTree(tx, ty, berry);

    // Ensure river north-west spring/cave lane stays wide open & unobstructed.
    paintSafe(122, 28, 126, 29, T_DIRT, true);
    ensureDoorFloor('d_town_', T_STONE);
  };

  // =====================================================================
  // 2. 浆果坡·梯田集市 (x: 27..78, y: 125..169) — 10-building rural terrace village
  //    Organic Floaroma-inspired layout: terraced farmland + berry orchards + small central market hub
  //    Preserves existing orchard pond (72,164) & boardwalk lookout pier (71..73, 159..161) and drop_berry (52,152)!
  // =====================================================================
  const buildTerrace = () => {
    resetDryRect(27, 125, 78, 169, T_GRASS, (tx, ty) => {
      // Preserve orchard pond & its lookout pier in the southeast corner.
      if (tx >= 66 && tx <= 78 && ty >= 158 && ty <= 169) {
        const t = getTile(tx, ty);
        if (isWater(t) || t === T_BOARDWALK) return true;
      }
      return false;
    });

    // Outer terraced farmland belts (rural agricultural character framing the village clearing!)
    paintSafe(28, 126, 48, 134, T_FARMLAND, true); // NW upper berry terrace
    paintSafe(41, 131, 48, 134, T_GRASS, true);    // Clean grassy terrace cutout for Greenhouse (44,136)
    paintSafe(57, 126, 76, 133, T_FARMLAND, true); // NE orchard terrace
    paintSafe(28, 159, 46, 168, T_FARMLAND, true); // SW hillside crop terrace
    paintSafe(57, 160, 65, 168, T_FARMLAND, true); // S pondside terrace
    // Keep organic grass meadows framing the central village clearing & pond banks.
    paintSafe(31, 134, 69, 158, T_GRASS, true);
    paintSafe(65, 158, 77, 161, T_GRASS, true);
    // Re-establish southeast orchard pond boardwalk lookout pier (in case legacy pass painted farmland over it).
    fillRect(71, 159, 73, 161, T_BOARDWALK, true);

    // --- Place all 10 Berry Village buildings in 3 distinct rural clusters ---
    // Cluster 1: NW Berry Farmstead & Cave-Trail Clinic
    addBuilding('d_berry_farm_1',   '浆果庄园',   'farm',   37, 138, 1, BLD.HOUSE_B, T_GRASS);
    addBuilding('d_berry_farm_2',   '南坡温室',   'farm',   44, 136, 1, BLD.WORK,    T_GRASS);
    addBuilding('d_berry_clinic_1', '梯田救护亭', 'clinic', 36, 149, 0, BLD.PC,      T_GRASS);

    // Cluster 2: Central-West Compact Berry Market Hub (around drop_berry 52,152)
    addBuilding('d_berry_shop_2',   '农产市集摊', 'shop',   50, 145, 0, BLD.MART,    T_GRASS);
    addBuilding('d_berry_school_1', '农技学堂',   'school', 57, 147, 0, BLD.HOUSE_N, T_GRASS);
    addBuilding('d_berry_shop_1',   '树果集市',   'shop',   45, 156, 0, BLD.MART,    T_GRASS);

    // Cluster 3: East Orchard Gatehouse & Scattered Hillside Cottages
    addBuilding('d_berry_ranger_1', '果林看守屋', 'ranger', 65, 138, 0, BLD.HOUSE_G, T_GRASS);
    addBuilding('d_berry_home_1',   '坡地民居甲', 'home',   68, 147, 3, BLD.HOUSE_R, T_GRASS);
    addBuilding('d_berry_home_2',   '果农宅甲',   'home',   61, 156, 0, BLD.HOUSE_G, T_GRASS);
    addBuilding('d_berry_home_3',   '果农宅乙',   'home',   36, 161, 2, BLD.HOUSE_B, T_GRASS);

    ensureDoorFloor('d_berry_', T_DIRT);

    // --- Rural dirt lane network (2-3 tiles wide so grass blends softly without pinching!) ---
    // North entry trail (x=51..53, y=125) winding gently down to Market Hub
    carveProtectedPath([[52, 125], [52, 134], [52, 140], [52, 149]], 1, T_DIRT);
    // NW Farmstead country loop linking Farm 1, Greenhouse 2 & North entry
    paintSafe(34, 138, 46, 140, T_DIRT, true);
    paintSafe(42, 136, 51, 138, T_DIRT, true);
    paintSafe(39, 139, 41, 149, T_DIRT, true); // Orchard lane south to Clinic!
    // West entry trail (x=27, y=148..149 -> aligns directly with d_cave_b1 at 22,148!)
    paintSafe(27, 148, 48, 150, T_DIRT, true);
    // East entry trail (x=78, y=139..141 -> aligns with east bridge road!)
    paintSafe(62, 138, 78, 140, T_DIRT, true);
    paintSafe(53, 139, 65, 141, T_DIRT, true); // Curves smoothly from Ranger into Market lane
    // Market Hub focal courtyard (compact T_STONE_TILE ONLY at the market square — not the whole village!)
    paintSafe(48, 149, 55, 154, T_DIRT, true);
    paintSafe(49, 150, 54, 153, T_STONE_TILE, true); // Centered cleanly under drop_berry (52,152)!
    paintSafe(48, 145, 52, 149, T_DIRT, true);       // Shop 2 front market apron
    // East cottage lane (School 57,147 -> Home 1 68,147)
    paintSafe(55, 147, 70, 149, T_DIRT, true);
    paintSafe(64, 140, 66, 148, T_DIRT, true);       // Links Ranger north road -> Home 1
    // Lower market apron & Orchard Pond promenade (Shop 1 44,156 -> Market -> Home 2 60,156 -> Pier 71..73,159)
    paintSafe(41, 156, 65, 158, T_DIRT, true);
    paintSafe(63, 157, 73, 159, T_DIRT, true);       // Smooth walkway meeting existing lookout pier!
    // SW Farmhouse curving lane (Home 3 35,161 -> Shop 1 & Clinic)
    paintSafe(33, 161, 44, 163, T_DIRT, true);
    paintSafe(41, 156, 43, 162, T_DIRT, true);
    paintSafe(35, 150, 37, 157, T_DIRT, true);       // Quiet garden footpath connecting Clinic <-> Home 3
    // South exit orchard lane (x=51..53, y=154..169 -> matches south route!)
    paintSafe(51, 154, 53, 169, T_DIRT, true);

    ensureDoorFloor('d_berry_', T_DIRT);
    // Keep drop_berry (52,152) unmistakably clean & framed!
    setTile(52, 152, T_STONE_TILE, true);
    propGrid[idx(52, 152)] = P_NONE;

    // --- Rural orchard trees, wooden fences, flower meadows & market stall props ---
    // Berry orchard rows framing farmland terraces (spaced >=2 tiles for airy canopy layering!)
    const berryOrchard = [
      [30, 128], [34, 128], [38, 128], [42, 128], [46, 128],
      [30, 132], [48, 131],
      [58, 128], [62, 128], [66, 128], [70, 128], [74, 128],
      [60, 132], [72, 132], [76, 132],
      [30, 161], [30, 165], [34, 166], [38, 166], [42, 166],
      [47, 161], [47, 165], [56, 161], [56, 165],
      [60, 163], [64, 164],
    ];
    for (const [bx, by] of berryOrchard) placeTree(bx, by, true);
    // Shade oaks & market-framing berry trees for strong 3-layer depth inside drop_berry viewport
    placeTree(29, 144, false);
    placeTree(32, 153, false);
    placeTree(73, 144, false);
    placeTree(75, 152, false);
    placeTree(49, 127, false);
    placeTree(55, 127, false);
    placeTree(47, 151, true);
    placeTree(57, 153, true);

    // Continuous wooden farm fences bordering terraces & lanes (never broken stray posts!)
    placeFenceH(31, 35, 134);
    placeFenceH(58, 63, 134);
    placeFenceH(70, 74, 134);
    placeFenceV(49, 129, 133);
    placeFenceV(55, 129, 133);
    placeFenceH(45, 48, 160);
    placeFenceH(56, 59, 160);
    placeFenceV(29, 152, 156);
    placeFenceH(29, 32, 157);

    // Compact market hub goods, benches & signpost around drop_berry (52,152)
    placePropSafe(48, 148, P_CRATE);
    placePropSafe(47, 148, P_CRATE_ALT);
    placePropSafe(53, 148, P_CRATE_BALL);
    placePropSafe(54, 148, P_SIGN);
    placePropSafe(46, 155, P_CRATE);
    placePropSafe(47, 155, P_CRATE_BALL);
    placeBench(49, 155);
    placeBench(56, 155);
    placePropSafe(46, 135, P_CRATE_ALT); // Greenhouse harvest crate flush against east wall
    placePropSafe(67, 137, P_SIGN);      // East Orchard Gatehouse sign
    placePropSafe(31, 147, P_SIGN);      // West Cave Trail warning sign

    // Lush Floaroma-style flower beds strictly on T_GRASS pocket lawns!
    const meadows = [
      [33, 142, P_FLOWER_BED], [34, 142, P_FLOWER0], [35, 142, P_FLOWER1],
      [37, 142, P_FLOWER_BED], [38, 142, P_FLOWER0],
      [44, 142, P_FLOWER_BED], [45, 142, P_FLOWER1],
      [45, 145, P_FLOWER0], [46, 145, P_FLOWER_BED],
      [55, 143, P_FLOWER_BED], [59, 144, P_FLOWER0], [60, 144, P_FLOWER1],
      [56, 151, P_FLOWER_BED], [57, 151, P_FLOWER0],
      [62, 150, P_FLOWER_BED], [63, 150, P_FLOWER1],
      [67, 151, P_FLOWER_BED], [69, 151, P_FLOWER0], [70, 151, P_FLOWER1],
      [38, 153, P_FLOWER_BED], [39, 153, P_FLOWER1],
      [43, 150, P_FLOWER0], [44, 150, P_FLOWER_BED],
      [70, 155, P_FLOWER_BED], [71, 155, P_FLOWER0],
      [65, 160, P_FLOWER_BED], [67, 160, P_FLOWER1],
    ];
    for (const [fx, fy, fp] of meadows) placeFlower(fx, fy, fp);

    // Hedge accents tucking corners cleanly without cluttering market stone or paths
    placeBush(32, 142);
    placeBush(39, 142);
    placeBush(43, 145);
    placeBush(61, 150);
    placeBush(66, 151);
    placeBush(72, 155);
    placeBench(58, 151);
    placeBench(66, 154);

    // Ensure pondside lookout pier benches remain neat if grass clear
    if (getTile(74, 159) === T_GRASS && getTile(75, 159) === T_GRASS) {
      placeBench(74, 159);
    }

    ensureDoorFloor('d_berry_', T_DIRT);
    setTile(52, 152, T_STONE_TILE, true);
    propGrid[idx(52, 152)] = P_NONE;
  };

  buildQingxi();
  buildTerrace();
}
