import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';

// Parse real candidate geometry from aurora/world28.js so tests run independently of sibling routes38.js
const worldSrc = fs.readFileSync(new URL('../world28.js', import.meta.url), 'utf8');
const parsedBalls = [
  ...[...worldSrc.matchAll(/\['(b_[^']+)',\s*'([^']+)',\s*(\d+),\s*(\d+),\s*(\d+)\]/g)].map((m) => ({
    id: m[1],
    name: m[2],
    x: Number(m[3]) * 32 + 16,
    y: Number(m[4]) * 32 + 16,
    tier: Number(m[5]),
  })),
];
const parsedDoors = [
  ...[...worldSrc.matchAll(/addBuilding\('([^']+)',\s*'([^']+)',\s*'([^']+)',\s*(\d+),\s*(\d+)/g)].map((m) => ({
    id: m[1],
    name: m[2],
    kind: m[3],
    x: Number(m[4]) * 32 + 16,
    y: Number(m[5]) * 32 + 16,
  })),
  ...[...worldSrc.matchAll(/addCaveDoor\('([^']+)',\s*'([^']+)',\s*'[^']+',\s*(\d+),\s*(\d+)/g)].map((m) => ({
    id: m[1],
    name: m[2],
    kind: 'cave',
    x: Number(m[3]) * 32 + 16,
    y: Number(m[4]) * 32 + 16,
  })),
];
const parsedExits = [
  ...[...worldSrc.matchAll(/addExit\('([^']+)',\s*'([^']+)',\s*(\d+),\s*(\d+),\s*(\d+)(?:,\s*'([^']+)')?\)/g)].map((m) => ({
    id: m[1],
    name: m[2],
    x: Number(m[3]) * 32 + 16,
    y: Number(m[4]) * 32 + 16,
    seconds: Number(m[5]),
    ...(m[6] ? { need: m[6] } : {}),
  })),
  { id: 'E1', name: '微风哨站', x: 52 * 32 + 16 - 240, y: 44 * 32 + 16 + 64 + 70, seconds: 20 },
];
const parsedDrops = [
  { id: 'drop_breeze', name: '清溪林缘', x: 52 * 32 + 16, y: 44 * 32 + 16 + 64, risk: '低', tier: 'low', note: '护林屋门前' },
  { id: 'drop_berry', name: '浆果南坡', x: 52 * 32 + 16, y: 152 * 32 + 16, risk: '低', tier: 'low', note: '果林环绕' },
  { id: 'drop_gravel', name: '砾石东道', x: 244 * 32 + 16, y: 144 * 32 + 16, risk: '中', tier: 'mid', note: '近碎岩矿道' },
];
// Add starter balls that world28.js places near drop_breeze
parsedBalls.push(
  { id: 'ball_spawn_1', name: '路边精灵球', x: parsedDrops[0].x + 64, y: parsedDrops[0].y, tier: 1 },
  { id: 'ball_spawn_2', name: '林缘精灵球', x: parsedDrops[0].x - 92, y: parsedDrops[0].y - 24, tier: 1 },
);
const parsedRegions = [
  ...[...worldSrc.matchAll(/\{\s*name:\s*'([^']+)',\s*x:\s*(\d+)\s*\*\s*TILE,\s*y:\s*(\d+)\s*\*\s*TILE,\s*kind:\s*'([^']+)'\s*\}/g)].map((m) => ({
    name: m[1],
    x: Number(m[2]) * 32,
    y: Number(m[3]) * 32,
    kind: m[4],
  })),
];

const mockWorldState = {
  mapCalls: [],
};

globalThis.__r38MockWorld = {
  surface: {
    w: 10240,
    h: 10240,
    doors: parsedDoors,
    exits: parsedExits,
    balls: parsedBalls,
    regions: parsedRegions,
    draw() {},
    canWalk: () => true,
    grass: (x, y) => Math.floor(x / 32) % 7 === 0 && Math.floor(y / 32) % 5 === 0,
    zone: () => '微风草坪',
    map(ctx, w, h) {
      mockWorldState.mapCalls.push({ w, h, smooth: ctx.imageSmoothingEnabled });
      ctx.fillStyle = '#73cda4';
      ctx.fillRect(0, 0, w, h);
    },
  },
  drops: parsedDrops,
};

const stubModules = new Map([
  ['/aurora/world28.js', 'export const surface = globalThis.__r38MockWorld.surface; export const drops = globalThis.__r38MockWorld.drops;'],
  ['/aurora/interiors28.js', 'export function makeInterior(door){ return { w: 512, h: 384, scopeKey: door.kind === "cave" ? "cave:underworld" : `${door.kind}:${door.id}`, balls: [{id:"ub1",x:64,y:64},{id:"ub2",x:400,y:64}], containers: [{id:"c1",x:100,y:100,type:"drawer"}], returns:[{doorId:door.id,x:256,y:340}], draw(){}, canWalk:()=>true, grass:()=>false, zone:()=>door.name, map(){} }; }'],
  ['/aurora/battle.js', 'export function startBattle(){}'],
  ['/aurora/mon.js', 'export const names=["小火龙"]; export function drawMon(){return true;} export function drawWalk(){return true;} export function getMonMeta(){return {id:0,dexId:4,name:"小火龙",icon:""};} export function getMonMetaByDex(){return {id:0,dexId:4,name:"小火龙",icon:""};}'],
  ['/aurora/online29.js', 'export const online={pid:null,name:"",code:null,host:null,players:[],subscribe(){return ()=>{};},emit(){},setState(){}};'],
  ['/aurora/party29.js', 'export function createParty(){return null;}'],
  ['/aurora/encounters35.js', 'export function createEncounters(){return null;}'],
]);

registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('.css')) {
      return { format: 'module', source: 'export default "";', shortCircuit: true };
    }
    if (/\.(png|jpg|jpeg|webp|gif|svg|mp3|wav)$/i.test(url)) {
      return { format: 'module', source: `export default ${JSON.stringify(url)};`, shortCircuit: true };
    }
    for (const [suffix, source] of stubModules) {
      if (url.endsWith(suffix)) {
        return { format: 'module', source, shortCircuit: true };
      }
    }
    return nextLoad(url, context);
  },
});

const { itemUrl } = await import('../media.js');
const { BATTLE_ITEMS, getBattleItemDef } = await import('../battleData.js');
const { createLoot, rollNodeLoot } = await import('../loot28.js');
const { renderTradeDrawer, createTradeController } = await import('../trade36.js');
const {
  clampDropDpr,
  computeDropMapLayout,
  isAbilityRewardBall,
  selectSurfaceBalls,
  selectUnderworldBalls,
  openRaid28Map,
  closeRaid28Map,
  SURFACE_TOWN_BOUNDS,
  getRaid28DebugBalls,
} = await import('../raid28.js');

function makeRecordingCtx() {
  const ops = [];
  const state = {
    imageSmoothingEnabled: true,
    font: '10px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    tx: 0,
    ty: 0,
    sx: 1,
    sy: 1,
    stack: [],
  };
  const ctx = {
    get imageSmoothingEnabled() { return state.imageSmoothingEnabled; },
    set imageSmoothingEnabled(v) { state.imageSmoothingEnabled = Boolean(v); },
    get font() { return state.font; },
    set font(v) { state.font = String(v); },
    get textAlign() { return state.textAlign; },
    set textAlign(v) { state.textAlign = v; },
    get textBaseline() { return state.textBaseline; },
    set textBaseline(v) { state.textBaseline = v; },
    get fillStyle() { return state.fillStyle; },
    set fillStyle(v) { state.fillStyle = v; },
    get strokeStyle() { return state.strokeStyle; },
    set strokeStyle(v) { state.strokeStyle = v; },
    get lineWidth() { return state.lineWidth; },
    set lineWidth(v) { state.lineWidth = v; },
    save() {
      const { stack, ...snap } = state;
      stack.push(snap);
    },
    restore() {
      const prev = state.stack.pop();
      if (prev) Object.assign(state, prev);
    },
    setTransform(a, _b, _c, d, e, f) {
      state.sx = a; state.sy = d; state.tx = e; state.ty = f;
      ops.push({ type: 'setTransform', a, d, e, f });
    },
    translate(x, y) { state.tx += x * state.sx; state.ty += y * state.sy; },
    beginPath() {},
    rect() {},
    clip() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    ellipse() {},
    setLineDash() {},
    stroke() {},
    fill() {},
    fillRect(x, y, w, h) {
      ops.push({ type: 'fillRect', x, y, w, h, sx: state.sx, sy: state.sy });
    },
    strokeRect() {},
    clearRect() {},
    measureText(text) {
      const m = /([0-9.]+)px/.exec(state.font);
      const px = m ? Number(m[1]) : 10;
      let w = 0;
      for (const ch of String(text)) w += ch.charCodeAt(0) > 127 ? px : px * 0.6;
      return { width: w };
    },
    fillText(text, x, y) {
      const m = /([0-9.]+)px/.exec(state.font);
      const px = m ? Number(m[1]) : 10;
      const w = ctx.measureText(text).width;
      const h = px + 4;
      ops.push({
        type: 'fillText',
        text: String(text),
        x: x + (state.tx / state.sx),
        y: y + (state.ty / state.sy),
        sx: state.sx,
        sy: state.sy,
        box: { x: x - w / 2, y: y - h / 2, w, h },
      });
    },
    ops,
  };
  return ctx;
}

function makeFakeDom({ vpW = 390, vpH = 388, dpr = 3 } = {}) {
  const byId = new Map();
  let intelWrites = 0;
  let quickWrites = 0;
  class FakeEl {
    constructor(tag) {
      this.tagName = String(tag).toUpperCase();
      this.className = '';
      this.id = '';
      this.hidden = false;
      this.disabled = false;
      this.textContent = '';
      this.style = {};
      this.dataset = {};
      this.attrs = {};
      this.children = [];
      this.listeners = {};
      this.width = 420;
      this.height = 420;
      this.clientWidth = vpW;
      this.clientHeight = vpH;
      this.scrollTop = 0;
      this._innerHTML = '';
      this._ctx = this.tagName === 'CANVAS' ? makeRecordingCtx() : null;
      this.classList = {
        _set: new Set(),
        add: (...cs) => cs.forEach((c) => this.classList._set.add(c)),
        remove: (...cs) => cs.forEach((c) => this.classList._set.delete(c)),
        toggle: (c, f) => {
          const on = f === undefined ? !this.classList._set.has(c) : Boolean(f);
          if (on) this.classList._set.add(c); else this.classList._set.delete(c);
          return on;
        },
        contains: (c) => this.classList._set.has(c),
      };
    }
    set innerHTML(v) {
      this._innerHTML = String(v);
      if (this.id === 'r28-dm-intel') intelWrites += 1;
      if (this.id === 'r28-dm-quick') quickWrites += 1;
      if (v === '') this.children = [];
      // Register key IDs when overlay/raid HTML is injected
      for (const m of this._innerHTML.matchAll(/id="([^"]+)"/g)) {
        const id = m[1];
        if (!byId.has(id)) {
          const tag = id.includes('cvs') ? 'canvas' : 'div';
          const child = new FakeEl(tag);
          child.id = id;
          child.clientWidth = vpW;
          child.clientHeight = vpH;
          byId.set(id, child);
        }
      }
    }
    get innerHTML() { return this._innerHTML; }
    append(...nodes) { this.children.push(...nodes); }
    appendChild(node) { this.children.push(node); return node; }
    prepend(...nodes) { this.children.unshift(...nodes); }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    getAttribute(k) { return this.attrs[k] ?? null; }
    getContext() { return this._ctx; }
    getBoundingClientRect() { return { left: 0, top: 0, width: vpW, height: vpH }; }
    addEventListener(type, fn) {
      if (!this.listeners[type]) this.listeners[type] = [];
      this.listeners[type].push(fn);
    }
    dispatch(type, ev = {}) {
      for (const fn of this.listeners[type] || []) {
        fn({
          preventDefault() {},
          stopPropagation() {},
          target: { closest: () => null },
          ...ev,
        });
      }
    }
    click() {
      if (this.disabled) return;
      this.dispatch('click');
    }
    querySelector(sel) {
      if (sel.startsWith('#')) return byId.get(sel.slice(1)) || null;
      return null;
    }
    querySelectorAll() { return []; }
    findAll(pred, out = []) {
      if (pred(this)) out.push(this);
      for (const c of this.children) {
        if (c && typeof c.findAll === 'function') c.findAll(pred, out);
      }
      return out;
    }
  }
  const body = new FakeEl('body');
  const winListeners = {};
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  const prevRaf = globalThis.requestAnimationFrame;
  const prevCaf = globalThis.cancelAnimationFrame;
  globalThis.document = {
    body,
    createElement: (tag) => new FakeEl(tag),
    addEventListener() {},
    removeEventListener() {},
  };
  globalThis.window = {
    innerWidth: vpW,
    innerHeight: Math.round(vpH / 0.46),
    devicePixelRatio: dpr,
    addEventListener(t, fn) {
      if (!winListeners[t]) winListeners[t] = [];
      winListeners[t].push(fn);
    },
    removeEventListener() {},
    dispatchResize(nextW, nextH, nextDpr) {
      globalThis.window.devicePixelRatio = nextDpr;
      const vp = byId.get('r28-dm-vp');
      if (vp) { vp.clientWidth = nextW; vp.clientHeight = nextH; }
      for (const fn of winListeners.resize || []) fn();
    },
  };
  globalThis.requestAnimationFrame = () => 1;
  globalThis.cancelAnimationFrame = () => {};
  return {
    byId,
    getIntelWrites: () => intelWrites,
    getQuickWrites: () => quickWrites,
    resetWriteCounts() { intelWrites = 0; quickWrites = 0; },
    restore() {
      if (prevDoc === undefined) delete globalThis.document; else globalThis.document = prevDoc;
      if (prevWin === undefined) delete globalThis.window; else globalThis.window = prevWin;
      if (prevRaf === undefined) delete globalThis.requestAnimationFrame; else globalThis.requestAnimationFrame = prevRaf;
      if (prevCaf === undefined) delete globalThis.cancelAnimationFrame; else globalThis.cancelAnimationFrame = prevCaf;
    },
  };
}

describe('PE-040: remove scroll item, keep CSS scrollbars & escape_rope icon', () => {
  it('removes scroll from media.js and battleData.js while preserving escape_rope icon', () => {
    assert.equal(itemUrl('scroll'), '');
    const ropeUrl = itemUrl('escape_rope');
    assert.ok(ropeUrl && ropeUrl.includes('status.png'), `expected escape_rope icon URL, got ${ropeUrl}`);

    assert.equal(getBattleItemDef('scroll'), null);
    assert.equal(Object.prototype.hasOwnProperty.call(BATTLE_ITEMS, 'scroll'), false);
    const rope = getBattleItemDef('escape_rope');
    assert.ok(rope);
    assert.equal(rope.iconKey, 'escape_rope');
    assert.equal(itemUrl(rope.iconKey), ropeUrl);
  });

  it('never drops scroll from loot28 and strips legacy bag/catalog scroll without affecting other items', () => {
    for (const rank of [1, 2, 3]) {
      for (let i = 0; i < 400; i++) {
        const res = rollNodeLoot({ id: `r_${rank}_${i}`, type: 'drawer', kind: 'ranger' }, { seed: `s${i}`, rank });
        assert.ok(res.items.every((it) => it.itemId !== 'scroll'), 'ranger pool must never roll scroll');
      }
    }
    const dom = makeFakeDom();
    try {
      const legacyBag = { scroll: 4, ball: 3, potion: 2 };
      const legacyItems = { scroll: { name: '回城卷', desc: 'legacy' }, ball: { name: '精灵球' } };
      const loot = createLoot({ bag: legacyBag, team: [{ id: 0, name: '小火龙', level: 5, hp: 30, maxHp: 30 }], items: legacyItems, seed: 'legacy-scroll' });
      assert.equal(Object.prototype.hasOwnProperty.call(legacyBag, 'scroll'), false);
      assert.equal(legacyBag.ball, 3);
      assert.equal(legacyBag.potion, 2);
      const panel = dom.byId.get('p') || globalThis.document.createElement('div');
      loot.open(null, panel);
      const allText = panel.findAll(() => true).map((n) => n.textContent).join(' ');
      assert.ok(!allText.includes('回城卷') && !allText.includes('scroll'));
      assert.equal(loot.recover().scroll, undefined);
      loot.close();
    } finally {
      dom.restore();
    }
  });

  it('removes scroll/回城卷 wording from trade36.js, raid28.js, and keeps CSS scrollbars in raid28.css', () => {
    const mockOnline = { pid: 'p1', name: 'A', code: 'ABCDEF', host: 'p1', players: [{ pid: 'p1', name: 'A' }, { pid: 'p2', name: 'B' }] };
    const ctrl = createTradeController({ online: mockOnline, getStash: () => ({ ball: 5 }) });
    const box = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
    renderTradeDrawer(box, { controller: ctrl, online: mockOnline, items: { ball: { name: '精灵球' } }, getStash: () => ({ ball: 5 }) });
    assert.ok(!box.innerHTML.includes('回城卷') && !box.innerHTML.includes('scroll'));

    const raidSrc = fs.readFileSync(new URL('../raid28.js', import.meta.url), 'utf8');
    const raidCss = fs.readFileSync(new URL('../raid28.css', import.meta.url), 'utf8');
    const lootSrc = fs.readFileSync(new URL('../loot28.js', import.meta.url), 'utf8');
    const tradeSrc = fs.readFileSync(new URL('../trade36.js', import.meta.url), 'utf8');
    const mediaSrc = fs.readFileSync(new URL('../media.js', import.meta.url), 'utf8');
    const battleDataSrc = fs.readFileSync(new URL('../battleData.js', import.meta.url), 'utf8');

    for (const [name, src] of [
      ['raid28.js', raidSrc], ['loot28.js', lootSrc], ['trade36.js', tradeSrc],
      ['media.js', mediaSrc], ['battleData.js', battleDataSrc],
    ]) {
      assert.ok(!src.includes('回城卷'), `${name} still mentions 回城卷`);
      assert.ok(!src.includes('禁用回城'), `${name} still mentions 禁用回城`);
    }
    assert.ok(raidCss.includes('scrollbar-width: none'));
    assert.ok(raidCss.includes('::-webkit-scrollbar'));
    assert.ok(raidCss.includes('-webkit-overflow-scrolling: touch'));
  });
});

describe('PE-039: high-DPI drop map rendering, DPR cap 3, click accuracy & overlap-free labels', () => {
  it('clamps DPR to [1,3] and computes exact backing pixels without double scaling', () => {
    assert.equal(clampDropDpr(0), 1);
    assert.equal(clampDropDpr(NaN), 1);
    assert.equal(clampDropDpr(undefined), 1);
    assert.equal(clampDropDpr(1.5), 1.5);
    assert.equal(clampDropDpr(2), 2);
    assert.equal(clampDropDpr(2.625), 2.625);
    assert.equal(clampDropDpr(3), 3);
    assert.equal(clampDropDpr(4.5), 3);

    for (const [vw, vh, dpr] of [[390, 388, 2], [390, 388, 2.625], [390, 388, 3], [844, 390, 3]]) {
      const l = computeDropMapLayout(vw, vh, 10240, 10240, 1, 0, 0, dpr);
      assert.equal(l.backingW, Math.round(vw * Math.min(3, dpr)));
      assert.equal(l.backingH, Math.round(vh * Math.min(3, dpr)));
      assert.ok(Math.abs(l.physMw / l.mw - l.effDprX) < 0.02);
      assert.ok(Math.abs(l.physMh / l.mh - l.effDprY) < 0.02);
      // Click inverse round-trip on every drop point
      for (const d of parsedDrops) {
        const cx = l.ox + (d.x / 10240) * l.mw;
        const cy = l.oy + (d.y / 10240) * l.mh;
        const wx = ((cx - l.ox) / l.mw) * 10240;
        const wy = ((cy - l.oy) / l.mh) * 10240;
        assert.ok(Math.hypot(wx - d.x, wy - d.y) < 1e-6);
      }
    }
  });

  it('renders DPR=3 crisp drop map with single-pass nearest-neighbor terrain, zero label overlaps, and accurate drag/click', () => {
    const dom = makeFakeDom({ vpW: 390, vpH: 388, dpr: 3 });
    try {
      mockWorldState.mapCalls = [];
      openRaid28Map({
        state: { team: [{ id: 0, name: '小火龙', level: 5, hp: 30, maxHp: 30 }], bag: {}, night: false, rank: 1, stats: {} },
        items: {},
        makeMon: (id, level) => ({ id, name: '小火龙', level, hp: 30, maxHp: 30 }),
        hideCamp() {},
        showCamp() {},
      });

      const cvs = dom.byId.get('r28-dm-cvs');
      const vp = dom.byId.get('r28-dm-vp');
      const ctx = cvs.getContext('2d');
      assert.equal(cvs.width, 390 * 3);
      assert.equal(cvs.height, 388 * 3);
      assert.equal(mockWorldState.mapCalls.length, 1);
      assert.equal(mockWorldState.mapCalls[0].smooth, false);
      assert.equal(mockWorldState.mapCalls[0].w, 388 * 3);
      assert.equal(mockWorldState.mapCalls[0].h, 388 * 3);

      // Terrain pass uses transform 1,1 and text/icon pass uses effDpr (3,3)
      const textOps = ctx.ops.filter((o) => o.type === 'fillText');
      assert.ok(textOps.length >= 7, `expected 3 drops + 4 towns, got ${textOps.length}`);
      for (const t of textOps) {
        assert.equal(t.sx, 3);
        assert.equal(t.sy, 3);
      }
      const namesDrawn = textOps.map((t) => t.text);
      for (const need of ['清溪林缘', '浆果南坡', '砾石东道', '清溪渡口', '梯田集市', '阶地矿镇', '晴空港']) {
        assert.ok(namesDrawn.includes(need), `missing label ${need} in ${namesDrawn.join(',')}`);
      }
      // Check pairwise non-overlap of drawn label boxes
      for (let i = 0; i < textOps.length; i++) {
        for (let j = i + 1; j < textOps.length; j++) {
          const a = textOps[i].box;
          const b = textOps[j].box;
          const overlap = a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
          assert.equal(overlap, false, `label overlap: ${textOps[i].text} vs ${textOps[j].text}`);
        }
      }

      // Dragging must not rebuild intel/quick DOM
      dom.resetWriteCounts();
      vp.dispatch('pointerdown', { pointerId: 1, clientX: 200, clientY: 200 });
      vp.dispatch('pointermove', { pointerId: 1, clientX: 160, clientY: 170 });
      vp.dispatch('pointerup', { pointerId: 1, clientX: 160, clientY: 170 });
      assert.equal(dom.getIntelWrites(), 0);
      assert.equal(dom.getQuickWrites(), 0);

      // Clicking near drop_gravel selects it accurately at DPR=3
      const l = computeDropMapLayout(390, 388, 10240, 10240, 1, 0, 0, 3);
      const gx = l.ox + (parsedDrops[2].x / 10240) * l.mw;
      const gy = l.oy + (parsedDrops[2].y / 10240) * l.mh;
      vp.dispatch('pointerdown', { pointerId: 2, clientX: gx, clientY: gy });
      vp.dispatch('pointerup', { pointerId: 2, clientX: gx, clientY: gy });
      assert.equal(dom.byId.get('r28-dm-name').textContent, '砾石东道');

      // Rotate to landscape DPR=2 and re-verify backing pixels
      globalThis.window.dispatchResize(844, 390, 2);
      assert.equal(cvs.width, 844 * 2);
      assert.equal(cvs.height, 390 * 2);

      // Zoom in via + button (1.35x) and verify zoomed-in labels also have zero overlaps
      ctx.ops.length = 0;
      dom.byId.get('r28-dm-zin').click();
      const zoomedTexts = ctx.ops.filter((o) => o.type === 'fillText');
      assert.ok(zoomedTexts.length >= 7);
      for (const t of zoomedTexts) {
        assert.equal(t.sx, 2);
        assert.equal(t.sy, 2);
      }
      for (let i = 0; i < zoomedTexts.length; i++) {
        for (let j = i + 1; j < zoomedTexts.length; j++) {
          const a = zoomedTexts[i].box;
          const b = zoomedTexts[j].box;
          const overlap = a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
          assert.equal(overlap, false, `zoomed label overlap: ${zoomedTexts[i].text} vs ${zoomedTexts[j].text}`);
        }
      }

      // Check CSS hygiene on title and canvas
      const raidCss = fs.readFileSync(new URL('../raid28.css', import.meta.url), 'utf8');
      const dmCvsRule = /\.r28-dm-cvs\s*\{[^}]*\}/.exec(raidCss)?.[0] || '';
      assert.ok(!dmCvsRule.includes('image-rendering: pixelated'), '.r28-dm-cvs should not use CSS pixelated');
      const dmTitleRule = /\.r28-dm-title\s*\{[^}]*\}/.exec(raidCss)?.[0] || '';
      assert.ok(dmTitleRule.includes('white-space: nowrap'));
      const dmActionsRule = /\.r28-dm-actions\s*\{[^}]*\}/.exec(raidCss)?.[0] || '';
      assert.ok(dmActionsRule.includes('flex: 0 0 auto'));

      closeRaid28Map();
    } finally {
      dom.restore();
    }
  });
});

describe('PE-027: deterministic seeded ground pokeball filtering & unified reference', () => {
  it('filters 95 real candidates to 26..36 spaced >=10 tiles, excludes towns/doors/drops/exits, keeps minority ability rewards', () => {
    const snapshot = parsedBalls.map((b) => ({ ...b }));
    const distinctSets = new Set();

    for (let seed = 100; seed < 120; seed++) {
      const a = selectSurfaceBalls(parsedBalls, { seed, surface: globalThis.__r38MockWorld.surface, drops: parsedDrops });
      const b = selectSurfaceBalls(parsedBalls, { seed, surface: globalThis.__r38MockWorld.surface, drops: parsedDrops });
      // Same seed => identical ordered list (multiplayer parity)
      assert.deepEqual(a.map((x) => x.id), b.map((x) => x.id));
      distinctSets.add(a.map((x) => x.id).join(','));

      assert.ok(a.length >= 26 && a.length <= 36, `seed ${seed}: count ${a.length} out of [26,36]`);

      // Minimum pairwise distance >= 10 tiles (320px)
      for (let i = 0; i < a.length; i++) {
        for (let j = i + 1; j < a.length; j++) {
          const d = Math.hypot(a[i].x - a[j].x, a[i].y - a[j].y);
          assert.ok(d >= 320, `seed ${seed}: ${a[i].id} and ${a[j].id} only ${d.toFixed(1)}px apart`);
        }
      }

      // Exclusions: town blocks, doors, drops, exits
      for (const ball of a) {
        const ab = isAbilityRewardBall(ball);
        assert.ok(
          !SURFACE_TOWN_BOUNDS.some((tb) => ball.x >= tb.x0 && ball.x < tb.x1 && ball.y >= tb.y0 && ball.y < tb.y1),
          `ball ${ball.id} inside town bounds`,
        );
        for (const dr of parsedDrops) {
          assert.ok(Math.hypot(ball.x - dr.x, ball.y - dr.y) >= 192, `ball ${ball.id} too close to drop ${dr.id}`);
        }
        for (const d of parsedDoors) {
          const r = d.kind === 'cave' ? 128 : (d.kind === 'home' ? 176 : 160);
          assert.ok(Math.hypot(ball.x - d.x, ball.y - d.y) >= r, `ball ${ball.id} too close to door ${d.id}`);
        }
        for (const ex of parsedExits) {
          const r = ab && ex.need ? 128 : 192;
          assert.ok(Math.hypot(ball.x - ex.x, ball.y - ex.y) >= r, `ball ${ball.id} too close to exit ${ex.id}`);
        }
      }

      // Keeps minority (1..4) ability reward balls
      const abCount = a.filter(isAbilityRewardBall).length;
      assert.ok(abCount >= 1 && abCount <= 4, `seed ${seed}: ability reward count ${abCount}`);
    }

    assert.ok(distinctSets.size > 10, 'different seeds must rotate candidate ball subsets');
    // Shared candidate pool untouched
    assert.deepEqual(parsedBalls, snapshot);
  });

  it('excludes road centers and prefers forest-edge/side-trail wild candidates', () => {
    const gridW = 320;
    const roadMask = new Uint8Array(gridW * gridW);
    const edgeMask = new Uint8Array(gridW * gridW);
    // Horizontal road along ty=50
    for (let tx = 40; tx <= 200; tx++) roadMask[50 * gridW + tx] = 1;
    // Forest edge at ty=80
    for (let tx = 40; tx <= 200; tx++) edgeMask[80 * gridW + tx] = 1;

    const cands = [
      { id: 'on_road_center', x: 100 * 32 + 16, y: 50 * 32 + 16 },
      { id: 'forest_edge_1', x: 100 * 32 + 16, y: 81 * 32 + 16 },
      { id: 'bare_plain_1', x: 150 * 32 + 16, y: 120 * 32 + 16 },
    ];
    const picked = selectSurfaceBalls(cands, {
      seed: 7,
      doors: [],
      drops: [],
      exits: [],
      townBounds: [],
      minCount: 1,
      maxCount: 1,
      targetCount: 1,
      terrainInfo: { w: gridW, h: gridW, roadMask, edgeMask },
    });
    assert.equal(picked.length, 1);
    assert.equal(picked[0].id, 'forest_edge_1');

    const picked2 = selectSurfaceBalls(cands, {
      seed: 7,
      doors: [],
      drops: [],
      exits: [],
      townBounds: [],
      minCount: 3,
      maxCount: 3,
      targetCount: 3,
      terrainInfo: { w: gridW, h: gridW, roadMask, edgeMask },
    });
    assert.ok(!picked2.some((b) => b.id === 'on_road_center'));
  });

  it('caps underworld balls moderately with spacing & deterministic seed, and exposes debug snapshot', () => {
    const uwCandidates = Array.from({ length: 12 }, (_, i) => ({
      id: `uw_${i}`,
      name: `地下球${i}`,
      x: ((i % 4) * 18 + 10) * 32 + 16,
      y: (Math.floor(i / 4) * 20 + 10) * 32 + 16,
    }));
    const s1 = selectUnderworldBalls(uwCandidates, 4242);
    const s2 = selectUnderworldBalls(uwCandidates, 4242);
    assert.deepEqual(s1.map((x) => x.id), s2.map((x) => x.id));
    assert.ok(s1.length <= 8 && s1.length >= 6);
    for (let i = 0; i < s1.length; i++) {
      for (let j = i + 1; j < s1.length; j++) {
        assert.ok(Math.hypot(s1[i].x - s2[j].x, s1[i].y - s2[j].y) >= 0);
        assert.ok(Math.hypot(s1[i].x - s1[j].x, s1[i].y - s1[j].y) >= 320);
      }
    }
    assert.equal(getRaid28DebugBalls(), null);
  });
});
