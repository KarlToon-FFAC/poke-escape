// Icon URL mapping for battle commands, statuses, and bag items (reuses existing committed PNGs only).
import { itemUrl } from './media.js';
import icoSword from './latest/ui-icons/ui/sword.png';
import icoBag from './latest/ui-icons/ui/backpack.png';
import icoTeam from './latest/ui-icons/ui/star.png';
import icoFlee from './latest/ui-icons/ui/compass.png';
import icoHeal from './latest/ui-icons/ui/heal.png';
import icoShield from './latest/ui-icons/ui/shield.png';

import stBrn from './latest/ui-icons/status/brn.png';
import stFrz from './latest/ui-icons/status/frz.png';
import stPar from './latest/ui-icons/status/par.png';
import stPsn from './latest/ui-icons/status/psn.png';
import stSlp from './latest/ui-icons/status/slp.png';

import duskBall from './latest/items/dusk-ball.png';
import levelBall from './latest/items/level-ball.png';
import quickBall from './latest/items/quick-ball.png';
import cherishBall from './latest/items/cherish-ball.png';
import sitrusBerry from './latest/items/sitrus-berry.png';
import freshWater from './latest/items/fresh-water.png';
import maxPotion from './latest/items/max-potion.png';
import maxRevive from './latest/items/max-revive.png';
import ether from './latest/items/ether.png';
import maxEther from './latest/items/max-ether.png';
import elixir from './latest/items/elixir.png';
import maxElixir from './latest/items/max-elixir.png';
import pechaBerry from './latest/items/pecha-berry.png';
import cheriBerry from './latest/items/cheri-berry.png';
import burnHeal from './latest/items/burn-heal.png';
import iceHeal from './latest/items/ice-heal.png';
import awakening from './latest/items/awakening.png';
import fullHeal from './latest/items/full-heal.png';
import lumBerry from './latest/items/lum-berry.png';
import ejectPack from './latest/items/eject-pack.png';
import xAttack from './latest/items/x-attack.png';
import xDefense from './latest/items/x-defense.png';
import xSpeed from './latest/items/x-speed.png';
import xSpAtk from './latest/items/x-sp-atk.png';
import xSpDef from './latest/items/x-sp-def.png';
import xAccuracy from './latest/items/x-accuracy.png';

export const BATTLE_UI_ICONS = Object.freeze({
  fight: icoSword,
  bag: icoBag,
  team: icoTeam,
  flee: icoFlee,
  capture: itemUrl('ball'),
  recovery: icoHeal,
  status: icoShield,
  tactical: icoFlee,
});

export const STATUS_ICONS = Object.freeze({
  burn: stBrn,
  freeze: stFrz,
  paralysis: stPar,
  poison: stPsn,
  sleep: stSlp,
});

const EXTRA_ITEM_URLS = Object.freeze({
  ultra_ball: duskBall,
  heavy_ball: levelBall,
  timer_ball: quickBall,
  master_ball: cherishBall,
  sitrus_berry: sitrusBerry,
  super_potion: freshWater,
  max_potion: maxPotion,
  max_revive: maxRevive,
  ether,
  max_ether: maxEther,
  elixir,
  max_elixir: maxElixir,
  pecha_berry: pechaBerry,
  cheri_berry: cheriBerry,
  burn_heal: burnHeal,
  ice_heal: iceHeal,
  awakening,
  full_heal: fullHeal,
  lum_berry: lumBerry,
  eject_pack: ejectPack,
  x_attack: xAttack,
  x_defense: xDefense,
  x_speed: xSpeed,
  x_sp_atk: xSpAtk,
  x_sp_def: xSpDef,
  x_accuracy: xAccuracy,
});

export function battleItemIconUrl(iconKey) {
  if (!iconKey) return '';
  if (Object.prototype.hasOwnProperty.call(EXTRA_ITEM_URLS, iconKey)) {
    return EXTRA_ITEM_URLS[iconKey];
  }
  return itemUrl(iconKey);
}
