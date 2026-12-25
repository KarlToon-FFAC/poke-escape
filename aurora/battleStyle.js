// Cream/navy/red battle stylesheet preserving existing portrait (47%/53%) and landscape layouts.
const STYLE_ID = 'pe-aurora-battle-style';

export const BATTLE_CSS = `
.pb-ov{position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;background:#ede4ce;color:#1d3152;font-family:'PingFang SC','Microsoft YaHei',system-ui,sans-serif;user-select:none;-webkit-user-select:none;touch-action:manipulation;overflow:hidden}
.pb-stage{position:relative;flex:0 0 47%;min-height:0;overflow:hidden;border-bottom:3px solid #1d3152;background:#214b34}
.pb-cvs{width:100%;height:100%;display:block;image-rendering:pixelated;image-rendering:crisp-edges}
.pb-hud{position:absolute;z-index:3;pointer-events:none;width:min(54vw,232px)}
.pb-hud.enemy{top:max(8px,env(safe-area-inset-top));left:8px}
.pb-hud.enemy.multi{width:min(45vw,186px)}
.pb-hud.enemy.multi.slot-1{top:max(54px,calc(env(safe-area-inset-top) + 48px));left:auto;right:8px}
.pb-hud.hero{bottom:8px;right:8px}
.pb-card{transform:skewX(-8deg);background:rgba(253,250,242,.94);border:1.5px solid #1d3152;border-radius:10px;padding:4px 9px 5px;color:#1d3152;box-shadow:inset 0 1px 0 #fff,0 2px 0 rgba(29,49,82,.28)}
.pb-card>*{transform:skewX(8deg)}
.pb-row{display:flex;align-items:center;justify-content:space-between;gap:5px;margin-bottom:2px}
.pb-name-wrap{display:flex;align-items:center;gap:4px;min-width:0}
.pb-name{font-weight:800;font-size:clamp(12px,3.3vw,14px);letter-spacing:.3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#1d3152}
.pb-lv{font-weight:800;font-size:10.5px;color:#435776;flex:0 0 auto}
.pb-status-pill{display:inline-flex;align-items:center;justify-content:center;padding:0 4px;border-radius:4px;font-size:9.5px;font-weight:800;color:#fff;border:1px solid rgba(29,49,82,.45);line-height:1.25;flex:0 0 auto}
.pb-status-ico{width:28px;height:12px;object-fit:contain;image-rendering:pixelated;flex:0 0 auto}
.pb-hptrack{height:7px;background:#d8d2c2;border:1.5px solid #1d3152;border-radius:999px;overflow:hidden;position:relative;transform:skewX(-8deg)}
.pb-hpdly{position:absolute;inset:0 auto 0 0;background:#ffdf7e;transition:width .42s ease-out .12s}
.pb-hpfill{position:absolute;inset:0 auto 0 0;background:#42b855;transition:width .22s ease-out,background .22s ease}
.pb-hud-foot{margin-top:2px;display:flex;align-items:center;justify-content:space-between;gap:6px}
.pb-dots{display:flex;align-items:center;gap:3px}
.pb-dot{width:8px;height:8px;border-radius:50%;border:1.2px solid #1d3152;background:#de3a31;display:inline-block}
.pb-dot.faint{background:#8b95a5}
.pb-dot.empty{background:#e5decb;border-color:#9aa3b2}
.pb-dot.active{box-shadow:0 0 0 1.5px #ffe58a}
.pb-hpnum{text-align:right;font-size:10.5px;font-weight:800;font-variant-numeric:tabular-nums;color:#435776;margin-left:auto}
.pb-dock{flex:1 1 53%;min-height:0;overflow:hidden;background:linear-gradient(180deg,#f8f3e5 0%,#ede4ce 100%);box-shadow:inset 0 2px 0 rgba(255,255,255,.72);padding:clamp(7px,1.2vh,11px) calc(9px + env(safe-area-inset-right)) max(clamp(8px,1.3vh,12px),env(safe-area-inset-bottom)) calc(9px + env(safe-area-inset-left));display:flex;flex-direction:column;gap:clamp(6px,1vh,8px);color:#1d3152}
.pb-msg{flex:0 0 auto;background:#fdfaf2;border:1.5px solid #1d3152;border-left:4px solid #de3a31;border-radius:10px;padding:6px 10px;font-size:clamp(12.5px,3.3vw,14px);font-weight:700;min-height:clamp(46px,7.2vh,64px);max-height:78px;overflow:hidden;display:flex;align-items:center;line-height:1.3;color:#1d3152;box-shadow:inset 0 1px 0 #fff,inset 0 -2px 0 #e6dec8,0 2px 0 rgba(29,49,82,.26)}
.pb-panel{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;gap:clamp(6px,1vh,8px);overflow:hidden}
.pb-scroll{flex:1 1 auto;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;display:flex;flex-direction:column;gap:6px;padding-right:1px;padding-bottom:2px}
.pb-subhead{flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;gap:6px;padding:2px 2px 0;font-size:12px;font-weight:800;color:#435776}
.pb-subhead strong{color:#1d3152;font-size:13px}
.pb-subhead.warn strong{color:#a8241d}
.pb-grid{flex:1 1 auto;min-height:0;display:grid;grid-template-columns:1fr 1fr;gap:clamp(6px,1.1vh,9px);align-content:stretch}
.pb-root-grid{grid-auto-rows:1fr}
.pb-root-btn{background:#fdfaf2;border:1.5px solid #1d3152;border-radius:11px;padding:8px 10px;color:#1d3152;cursor:pointer;font-family:inherit;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;min-height:clamp(64px,11vh,96px);font-size:clamp(15px,4.2vw,18px);font-weight:900;letter-spacing:1.2px;box-shadow:inset 0 1px 0 #fff,inset 0 -2px 0 #e5dcc5,0 2px 0 #1d3152,0 4px 0 rgba(29,49,82,.18);transition:transform .07s ease,background .12s ease}
.pb-root-btn small{font-size:10.5px;font-weight:700;letter-spacing:0;color:#435776}
.pb-root-btn.fight{background:linear-gradient(180deg,#f46353 0%,#de3a31 55%,#cc2b26 100%);border-width:2px;color:#fffdf8;text-shadow:0 1px 0 #8c1e1a;box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 3px 0 #8c1e1a,0 4px 0 rgba(29,49,82,.42)}
.pb-root-btn.fight small{color:#ffe9e4;text-shadow:none}
.pb-root-btn.bag{background:linear-gradient(180deg,#fffdf8 0%,#f8efd9 100%)}
.pb-root-btn.team{background:linear-gradient(180deg,#f4f9ef 0%,#e2f0da 100%)}
.pb-root-btn.flee{background:#f1ebd9;color:#435776}
.pb-root-btn:active:not(:disabled),.pb-btn:active:not(:disabled),.pb-rowbtn:active:not(:disabled),.pb-act:active:not(:disabled),.pb-nav-btn:active:not(:disabled){transform:translateY(2px);box-shadow:inset 0 1px 0 #fff,0 1px 0 #1d3152}
.pb-root-btn:disabled,.pb-btn:disabled,.pb-rowbtn:disabled,.pb-act:disabled,.pb-nav-btn:disabled{opacity:.48;cursor:not-allowed;filter:saturate(.6)}
.pb-ico{width:24px;height:24px;object-fit:contain;image-rendering:pixelated;image-rendering:crisp-edges;flex:0 0 auto}
.pb-ico.sm{width:18px;height:18px}
.pb-btn{position:relative;background:#fdfaf2;border:1.5px solid #1d3152;border-radius:10px;padding:7px 9px;color:#1d3152;cursor:pointer;font-family:inherit;text-align:left;min-height:clamp(54px,8.8vh,78px);display:flex;flex-direction:column;justify-content:center;gap:4px;box-shadow:inset 0 1px 0 #fff,inset 0 -2px 0 #e5dcc5,0 2px 0 #1d3152,0 3px 0 rgba(29,49,82,.16)}
.pb-btn.is-empty{background:#eee7d5;border-style:dashed;color:#7a8599;box-shadow:none;align-items:center}
.pb-btn.is-selected{background:#ffe58a;border-color:#9e5a00;box-shadow:inset 0 1px 0 #fff7d6,0 2px 0 #9e5a00}
.pb-btn.is-struggle{background:#ffeed9;border-color:#9e3c00}
.pb-mtop{display:flex;align-items:center;justify-content:space-between;gap:4px;min-width:0}
.pb-mname{font-size:clamp(13.5px,3.7vw,15.5px);font-weight:800;color:#1d3152;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pb-badge{font-size:9.5px;font-weight:800;padding:1px 4px;border-radius:4px;white-space:nowrap;border:1px solid #1d3152;flex:0 0 auto}
.pb-badge.super{background:#ffe58a;color:#6e3a00;border-color:#9e5a00}
.pb-badge.weak{background:#e5eaf0;color:#435776;border-color:#8fa0b5}
.pb-badge.immune{background:#3a4252;color:#f1f5f9;border-color:#1d2430}
.pb-badge.warn{background:#ffe2de;color:#991b1b;border-color:#b91c1c}
.pb-badge.ok{background:#e1f5e5;color:#1e6b2e;border-color:#3a994d}
.pb-mbot{display:flex;align-items:center;justify-content:space-between;gap:4px;font-size:10.5px;font-weight:700;color:#435776;font-variant-numeric:tabular-nums}
.pb-mmeta{display:flex;align-items:center;gap:4px;min-width:0}
.pb-type{display:inline-flex;align-items:center;justify-content:center;padding:1px 5px;border-radius:4px;font-size:9.5px;font-weight:800;color:#fff;border:1px solid rgba(29,49,82,.5);line-height:1.15;flex:0 0 auto}
.pb-pp{font-weight:800;color:#1d3152}
.pb-pp.low{color:#b45309}
.pb-pp.zero{color:#b91c1c}
.pb-detail-box{flex:0 0 auto;background:#fdfaf2;border:1.5px solid #1d3152;border-radius:9px;padding:5px 9px;font-size:11px;line-height:1.35;color:#1d3152;box-shadow:inset 0 1px 0 #fff}
.pb-detail-top{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;font-weight:800}
.pb-detail-desc{color:#435776;font-weight:600;margin-top:2px}
.pb-nav{flex:0 0 auto;display:flex;align-items:center;gap:6px}
.pb-nav-btn{flex:1 1 0;border:1.5px solid #1d3152;border-radius:9px;padding:6px 10px;min-height:38px;background:#f1ebd9;color:#1d3152;font-family:inherit;font-size:13px;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:5px;box-shadow:inset 0 1px 0 rgba(255,255,255,.75),0 2px 0 rgba(29,49,82,.3)}
.pb-nav-btn.primary{background:#ffe58a;border-color:#9e5a00;color:#6e3a00}
.pb-nav-btn.danger{background:linear-gradient(180deg,#f46353 0%,#de3a31 60%,#cc2b26 100%);color:#fffdf8;border-color:#8c1e1a;text-shadow:0 1px 0 #8c1e1a}
.pb-nav-btn.is-on{background:#ffe58a;border-color:#9e5a00;color:#6e3a00}
.pb-nav-btn.compact{flex:0 0 auto;min-width:68px;padding:4px 10px}
.pb-cat-grid{display:grid;grid-template-columns:1fr 1fr;gap:7px;flex:1 1 auto;align-content:stretch}
.pb-cat-btn{background:#fdfaf2;border:1.5px solid #1d3152;border-radius:10px;padding:8px 10px;cursor:pointer;font-family:inherit;color:#1d3152;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-height:58px;box-shadow:inset 0 1px 0 #fff,inset 0 -2px 0 #e5dcc5,0 2px 0 #1d3152}
.pb-cat-btn strong{font-size:14px;font-weight:900}
.pb-cat-btn small{font-size:10.5px;color:#435776;font-weight:700}
.pb-cat-btn:disabled{opacity:.46;cursor:not-allowed;background:#eee7d5}
.pb-rowbtn{width:100%;background:#fdfaf2;border:1.5px solid #1d3152;border-radius:10px;padding:6px 9px;color:#1d3152;cursor:pointer;font-family:inherit;text-align:left;display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:48px;box-shadow:inset 0 1px 0 #fff,0 2px 0 rgba(29,49,82,.26)}
.pb-rowbtn.is-active{background:#f2f8ec;border-color:#2e6f3b}
.pb-rowbtn.is-faint{background:#eae4d6;color:#6b7485}
.pb-rowbtn.aoe-warn{background:#fff3ec;border-color:#b45309}
.pb-row-left{display:flex;align-items:center;gap:8px;min-width:0;flex:1 1 auto}
.pb-row-info{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1 1 auto}
.pb-row-title{font-size:13px;font-weight:800;display:flex;align-items:center;gap:5px;flex-wrap:wrap;color:#1d3152}
.pb-row-sub{font-size:10.5px;font-weight:700;color:#435776;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pb-row-right{display:flex;align-items:center;gap:6px;flex:0 0 auto;font-size:11.5px;font-weight:800;font-variant-numeric:tabular-nums}
.pb-mon-ico{width:34px;height:28px;object-fit:contain;image-rendering:pixelated;image-rendering:crisp-edges;flex:0 0 auto}
.pb-mini-hp{width:74px;height:6px;background:#d8d2c2;border:1px solid #1d3152;border-radius:999px;overflow:hidden;margin-top:2px}
.pb-mini-hp i{display:block;height:100%;background:#42b855}
.pb-team-grid{display:grid;grid-template-columns:1fr;gap:5px}
.pb-detail-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;margin:4px 0}
.pb-stat-chip{background:#f3ede0;border:1px solid #b5bcc9;border-radius:6px;padding:3px 5px;text-align:center;font-size:10.5px;font-weight:800}
.pb-stat-chip span{color:#536582;font-weight:700;margin-right:3px}
.pb-detail-moves{display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-top:4px}
.pb-dmove{background:#fdfaf2;border:1px solid #1d3152;border-radius:7px;padding:4px 6px;font-size:10.5px;display:flex;flex-direction:column;gap:2px}
.pb-empty{padding:14px 10px;text-align:center;font-size:12.5px;font-weight:700;color:#5b6980;background:#fdfaf2;border:1.5px dashed #a7b1c2;border-radius:10px}
.pb-flash{position:absolute;inset:0;pointer-events:none;background:#fff;opacity:0;z-index:4;transition:opacity .08s linear}
.pb-ov.shake .pb-stage{animation:pbShake .26s ease}
@keyframes pbShake{0%,100%{transform:translate(0,0)}22%{transform:translate(-6px,3px)}50%{transform:translate(6px,-2px)}78%{transform:translate(-3px,2px)}}
@media (orientation:landscape){
.pb-stage{flex:1 1 auto;border-bottom-width:2px}
.pb-hud{width:min(34vw,236px)}
.pb-hud.enemy{left:14px;top:8px}
.pb-hud.enemy.multi{width:min(28vw,196px)}
.pb-hud.enemy.multi.slot-1{left:auto;right:14px;top:8px}
.pb-hud.hero{right:14px;bottom:8px}
.pb-dock{flex:0 0 156px;max-height:43dvh;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.72fr);grid-template-areas:'msg panel';gap:6px 10px;padding:6px calc(10px + env(safe-area-inset-right)) max(6px,env(safe-area-inset-bottom)) calc(10px + env(safe-area-inset-left))}
.pb-msg{grid-area:msg;min-height:0;max-height:none;height:100%;font-size:12.5px;padding:7px 10px;line-height:1.32;align-items:flex-start}
.pb-panel{grid-area:panel;height:100%}
.pb-root-btn{min-height:46px;flex-direction:row;gap:7px;font-size:14.5px;padding:6px 10px}
.pb-root-btn small{display:none}
.pb-btn{min-height:44px;padding:4px 8px;gap:2px}
.pb-mname{font-size:12.5px}
.pb-cat-btn{min-height:44px;flex-direction:row;gap:6px;padding:5px 8px}
.pb-cat-btn small{font-size:10px}
.pb-nav-btn{min-height:32px;padding:4px 8px;font-size:12px}
.pb-team-grid{grid-template-columns:1fr 1fr}
.pb-detail-box{padding:3px 7px;font-size:10.5px}
.pb-detail-desc{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pb-ico{width:19px;height:19px}
.pb-rowbtn{min-height:42px;padding:4px 8px}
.pb-mon-ico{width:28px;height:24px}
}
`;

export function ensureBattleStyle() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = BATTLE_CSS;
  document.head.appendChild(style);
}
