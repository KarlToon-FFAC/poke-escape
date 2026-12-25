// CC0 audio (Ninja Adventure / Kenney) and curated item icon media entry for aurora/.
// Uses Vite static ES imports so only referenced assets under aurora/latest/ are bundled.
// Sources & license notices: see ./latest/SOURCES.md, ./latest/audio/INDEX.md, ./latest/ui-icons/INDEX.md.

import campBgmUrl from './latest/audio/bgm/town_camp.mp3';
import fieldBgmUrl from './latest/audio/bgm/route_peaceful.mp3';
import battleBgmUrl from './latest/audio/bgm/boss_alpha.mp3';

import openCueUrl from './latest/audio/sfx/door_open.mp3';
import pickCueUrl from './latest/audio/sfx/loot_rare_chime.mp3';
import winCueUrl from './latest/audio/bgm/jingle_victory.mp3';

import ballIconUrl from './latest/items/sport-ball.png';
import greatIconUrl from './latest/items/lure-ball.png';
import potionIconUrl from './latest/items/hyper-potion.png';
import herbIconUrl from './latest/items/revival-herb.png';
import berryIconUrl from './latest/items/cheri-berry.png';
import gemIconUrl from './latest/items/comet-shard.png';
import relicIconUrl from './latest/items/relic-vase.png';
import escapeRopeIconUrl from './latest/ui-icons/status/status.png';

const BGM_VOLUME = 0.22;
const CUE_VOLUME = 0.3;

const SCENE_URLS = Object.freeze({
  camp: campBgmUrl,
  field: fieldBgmUrl,
  battle: battleBgmUrl,
});

const CUE_URLS = Object.freeze({
  open: openCueUrl,
  pick: pickCueUrl,
  win: winCueUrl,
});

const ITEM_URLS = Object.freeze({
  ball: ballIconUrl,
  great: greatIconUrl,
  potion: potionIconUrl,
  herb: herbIconUrl,
  berry: berryIconUrl,
  gem: gemIconUrl,
  relic: relicIconUrl,
  escape_rope: escapeRopeIconUrl,
});

const hasOwn = (obj, key) =>
  typeof key === 'string' && Object.prototype.hasOwnProperty.call(obj, key);

const sceneAudio = new Map();
const cueAudio = new Map();
let activeMode = 'off';

function stopAudio(audio) {
  if (!audio) return;
  try {
    audio.pause();
    audio.currentTime = 0;
  } catch {
    // ignore media state errors
  }
}

function getOrCreateAudio(cache, key, url, { loop, volume }) {
  let audio = cache.get(key);
  if (!audio) {
    if (typeof Audio === 'undefined') return null;
    audio = new Audio(url);
    audio.preload = 'none';
    cache.set(key, audio);
  }
  audio.loop = loop;
  audio.volume = volume;
  return audio;
}

function safePlay(audio) {
  if (!audio || typeof audio.play !== 'function') return;
  try {
    const res = audio.play();
    if (res && typeof res.catch === 'function') {
      res.catch(() => {});
    }
  } catch {
    // ignore autoplay or media errors
  }
}

/**
 * Switch looping scene BGM mutually exclusively at low volume.
 * Passing 'off' stops all scene tracks and cues and disables playCue().
 *
 * @param {'camp' | 'field' | 'battle' | 'off'} mode
 * @returns {boolean}
 */
export function playScene(mode) {
  if (mode === 'off') {
    activeMode = 'off';
    for (const audio of sceneAudio.values()) stopAudio(audio);
    for (const audio of cueAudio.values()) stopAudio(audio);
    return true;
  }

  if (!hasOwn(SCENE_URLS, mode)) return false;

  const sameMode = activeMode === mode;
  activeMode = mode;

  for (const [key, audio] of sceneAudio.entries()) {
    if (key !== mode) stopAudio(audio);
  }

  const audio = getOrCreateAudio(sceneAudio, mode, SCENE_URLS[mode], {
    loop: true,
    volume: BGM_VOLUME,
  });
  if (!audio) return false;

  if (!sameMode) {
    try {
      audio.currentTime = 0;
    } catch {
      // ignore if metadata not loaded yet
    }
  }

  if (audio.paused) {
    safePlay(audio);
  }
  return true;
}

/**
 * Play a one-shot sound cue only while a scene mode is enabled (not 'off').
 *
 * @param {'open' | 'pick' | 'win'} key
 * @returns {boolean}
 */
export function playCue(key) {
  if (activeMode === 'off' || !hasOwn(CUE_URLS, key)) return false;

  const audio = getOrCreateAudio(cueAudio, key, CUE_URLS[key], {
    loop: false,
    volume: CUE_VOLUME,
  });
  if (!audio) return false;

  try {
    audio.currentTime = 0;
  } catch {
    // ignore if metadata not loaded yet
  }
  safePlay(audio);
  return true;
}

/**
 * Return the Vite-bundled URL for a curated item icon key, or '' if unknown.
 *
 * @param {'ball' | 'great' | 'potion' | 'herb' | 'berry' | 'gem' | 'relic' | 'escape_rope'} key
 * @returns {string}
 */
export function itemUrl(key) {
  return hasOwn(ITEM_URLS, key) ? ITEM_URLS[key] : '';
}
