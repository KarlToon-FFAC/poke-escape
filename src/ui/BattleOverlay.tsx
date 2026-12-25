import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  COMMAND_COUNTDOWN_MS,
  getMove,
  getTypeEffectiveness,
  type BattleCombatant,
  type BattleLogEntry,
} from '../core';
import { getSpeciesSafe } from '../game/state/coreAdapter';
import { gameStore, type UIStateSnapshot } from '../game/state/gameStore';
import { BattleArena } from './battle/BattleArena';
import {
  getEffectivenessBadge,
  getElementalVfx,
  selectBattleArena,
} from './battle/battleAssets';
import {
  getAudioSettings,
  pushBattleBgm,
  restorePreviousBgm,
  subscribeAudioSettings,
  toggleBgm,
  toggleSfx,
  unlockAudio,
  type AudioSettings,
} from '../audio/audioManager';
import {
  playBallThrow,
  playBallWobble,
  playCaptureFail,
  playCaptureSuccess,
  playEncounterStinger,
  playFlee,
  playHeal,
  playHit,
  playLevelUp,
  playMoveLaunch,
  playShieldBreak,
  playShieldDeploy,
  playUiSelect,
  playVictoryFanfare,
  playWipeDefeat,
} from './battle/battleAudio';
import { BattleCommandDeck, type CommandView } from './battle/BattleCommandDeck';
import { BattleHudCards } from './battle/BattleHudCards';
import type {
  ActiveCaptureVfx,
  ActiveHealVfx,
  ActiveShieldVfx,
  ActiveSkillVfx,
} from './battle/BattleVfxLayer';
import './battle/battleVfx.css';

export function BattleOverlay({ st }: { st: UIStateSnapshot }) {
  const session = st.activeBattle;
  const req = st.activeEncounter;

  const [cmdView, setCmdView] = useState<CommandView>('root');
  const [remainingMs, setRemainingMs] = useState<number>(COMMAND_COUNTDOWN_MS);
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(() => getAudioSettings());
  const outcomeSoundBattleRef = useRef<string | null>(null);

  useEffect(() => {
    return subscribeAudioSettings(setAudioSettings);
  }, []);

  // Battle BGM & encounter stinger lifecycle
  useEffect(() => {
    const battleId = session?.state.battleId;
    if (!battleId) return;
    unlockAudio();
    playEncounterStinger();
    pushBattleBgm(Boolean(req?.isBoss), 450);
    outcomeSoundBattleRef.current = null;
    return () => {
      restorePreviousBgm(500);
    };
  }, [session?.state.battleId, req?.isBoss]);

  // Victory / Wipeout / Level-up fanfares when battle ends
  useEffect(() => {
    const battleId = session?.state.battleId;
    const summary = st.battlePostSummary;
    if (!battleId || !summary) return;
    if (outcomeSoundBattleRef.current === battleId) return;
    outcomeSoundBattleRef.current = battleId;

    if (summary.outcome === 'wiped_out') {
      playWipeDefeat();
    } else if (summary.outcome === 'victory' || summary.outcome === 'captured') {
      playVictoryFanfare();
      const hasLevelUp = summary.details.some((line) => line.includes('升至 Lv.'));
      if (hasLevelUp) {
        const timerId = window.setTimeout(() => {
          playLevelUp();
        }, 720);
        return () => window.clearTimeout(timerId);
      }
    }
  }, [session?.state.battleId, st.battlePostSummary]);

  // VFX choreography state
  const [isBusy, setIsBusy] = useState(false);
  const [narrationOverride, setNarrationOverride] = useState<string | null>(null);
  const [playerLunge, setPlayerLunge] = useState(false);
  const [playerHitFlash, setPlayerHitFlash] = useState(false);
  const [enemyHitEntityId, setEnemyHitEntityId] = useState<string | null>(null);
  const [enemyLungeEntityId, setEnemyLungeEntityId] = useState<string | null>(null);
  const [shakeLevel, setShakeLevel] = useState<0 | 1 | 2>(0);
  const [skillVfx, setSkillVfx] = useState<ActiveSkillVfx | null>(null);
  const [captureVfx, setCaptureVfx] = useState<ActiveCaptureVfx | null>(null);
  const [shieldVfx, setShieldVfx] = useState<ActiveShieldVfx | null>(null);
  const [healVfx, setHealVfx] = useState<ActiveHealVfx | null>(null);

  const timersRef = useRef<number[]>([]);
  const vfxIdRef = useRef(1);

  const clearChoreographyTimers = () => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  };

  const schedule = (fn: () => void, delayMs: number) => {
    const id = window.setTimeout(fn, delayMs);
    timersRef.current.push(id);
  };

  // Cleanup timers on unmount or new battle
  useEffect(() => {
    clearChoreographyTimers();
    setCmdView('root');
    setIsBusy(false);
    setNarrationOverride(null);
    setSkillVfx(null);
    setCaptureVfx(null);
    setShieldVfx(null);
    setHealVfx(null);
    setPlayerLunge(false);
    setPlayerHitFlash(false);
    setEnemyHitEntityId(null);
    setEnemyLungeEntityId(null);
    setShakeLevel(0);
    return () => clearChoreographyTimers();
  }, [session?.state.battleId]);

  const turnNum = session?.state.turn ?? 1;
  const isEnded = session?.state.phase === 'ENDED';
  const fastMode = Boolean(st.save.payload.settings?.fastBattleAnim);
  const speedScale = fastMode ? 0.55 : 1;

  // 20s simultaneous command countdown (auto-moves at 0)
  useEffect(() => {
    if (!session || isEnded) return;
    setRemainingMs(COMMAND_COUNTDOWN_MS);
    const started = Date.now();
    const timer = window.setInterval(() => {
      const left = Math.max(0, COMMAND_COUNTDOWN_MS - (Date.now() - started));
      setRemainingMs(left);
      if (left <= 0) {
        window.clearInterval(timer);
        const slot = session.players['player_local'];
        const activeMon = slot?.party[slot.activeSlotIndex];
        const firstMove = activeMon?.moves.find((m) => m && m.currentPp > 0)?.moveId;
        gameStore.submitPlayerBattleCommand({ type: 'move', moveId: firstMove });
      }
    }, 200);
    return () => window.clearInterval(timer);
  }, [session?.state.battleId, turnNum, isEnded]);

  const enemies: BattleCombatant[] = useMemo(() => {
    if (!session) return [];
    return session.state.enemyEntityIds
      .map((id) => session.enemies[id])
      .filter((e): e is BattleCombatant => Boolean(e));
  }, [session, session?.state.turn, session?.logs.length]);

  const primaryEnemy = enemies[0] ?? null;
  const primaryEnemySp = primaryEnemy ? getSpeciesSafe(primaryEnemy.pokemon.dexId) : null;

  const arena = useMemo(
    () =>
      selectBattleArena({
        zoneName: req?.zoneName,
        isBoss: req?.isBoss || primaryEnemy?.isLegendaryBoss,
        primaryEnemyDexId: primaryEnemy?.pokemon.dexId,
        enemyTypes: primaryEnemySp?.types,
      }),
    [req?.zoneName, req?.isBoss, primaryEnemy?.isLegendaryBoss, primaryEnemy?.pokemon.dexId],
  );

  if (!session || !req) return null;

  const playerSlot = session.players['player_local'];
  const activeMon = playerSlot?.party[playerSlot.activeSlotIndex] ?? null;

  const selectedEnemy =
    enemies.find((e) => e.entityId === st.battleSelectedEnemyId && !e.fainted && !e.capturedByPlayerId) ??
    enemies.find((e) => !e.fainted && !e.capturedByPlayerId) ??
    enemies[0] ??
    null;

  // Aggregate backpack + safe pocket item counts
  const itemCounts = new Map<string, number>();
  for (const it of [...st.bagItems, ...st.safePocketItems]) {
    itemCounts.set(it.itemId, (itemCounts.get(it.itemId) ?? 0) + it.quantity);
  }

  /**
   * Plays enemy counter-attack visual choreography if the new turn logs include enemy damage.
   */
  const playEnemyCounterFromLogs = (newLogs: BattleLogEntry[], startDelayMs: number) => {
    const enemyHitLog = newLogs.find(
      (l) =>
        l.actorId !== 'player_local' &&
        (l.code === 'ENEMY_ATTACK' || (typeof l.value === 'number' && l.targetId === 'player_local')),
    );
    if (!enemyHitLog) return startDelayMs;

    const enemyIdx = Math.max(
      0,
      enemies.findIndex((e) => e.entityId === enemyHitLog.actorId),
    );
    const attacker = enemies[enemyIdx] ?? enemies[0];
    const attackerSp = attacker ? getSpeciesSafe(attacker.pokemon.dexId) : null;
    const moveType = attackerSp?.types[0] ?? 'Normal';
    const vfxCfg = getElementalVfx(moveType);

    schedule(() => {
      setNarrationOverride(enemyHitLog.detail);
      if (attacker) setEnemyLungeEntityId(attacker.entityId);
      playMoveLaunch(vfxCfg.soundProfile);
      setSkillVfx({
        id: ++vfxIdRef.current,
        side: 'enemy-to-player',
        targetEnemyIndex: enemyIdx,
        enemyCount: Math.max(1, enemies.length),
        moveType,
        damage: enemyHitLog.value ?? null,
        effectiveness: 'neutral',
      });
    }, startDelayMs);

    schedule(() => {
      setEnemyLungeEntityId(null);
      setPlayerHitFlash(true);
      setShakeLevel(1);
      playHit('neutral');
    }, startDelayMs + Math.round(210 * speedScale));

    schedule(() => {
      setPlayerHitFlash(false);
      setShakeLevel(0);
    }, startDelayMs + Math.round(520 * speedScale));

    schedule(() => {
      setSkillVfx(null);
    }, startDelayMs + Math.round(740 * speedScale));

    return startDelayMs + Math.round(780 * speedScale);
  };

  /**
   * Plays Boss shield deploy / break VFX if emitted in this turn's logs.
   */
  const playShieldEventsFromLogs = (
    newLogs: BattleLogEntry[],
    targetIdx: number,
    startDelayMs: number,
  ): number => {
    let cursor = startDelayMs;
    const brokenLog = newLogs.find((l) => l.code === 'BOSS_SHIELD_BROKEN');
    if (brokenLog) {
      schedule(() => {
        setNarrationOverride(brokenLog.detail);
        setShakeLevel(2);
        playShieldBreak();
        setShieldVfx({
          id: ++vfxIdRef.current,
          kind: 'break',
          targetEnemyIndex: targetIdx,
          enemyCount: Math.max(1, enemies.length),
          bannerText: '💥 护盾击破！',
        });
      }, cursor);
      schedule(() => {
        setShakeLevel(0);
        setShieldVfx(null);
      }, cursor + Math.round(620 * speedScale));
      cursor += Math.round(660 * speedScale);
    }

    const deployLog = newLogs.find((l) => l.code === 'BOSS_SHIELD_TRIGGERED');
    if (deployLog) {
      schedule(() => {
        setNarrationOverride(deployLog.detail);
        playShieldDeploy();
        setShieldVfx({
          id: ++vfxIdRef.current,
          kind: 'deploy',
          targetEnemyIndex: targetIdx,
          enemyCount: Math.max(1, enemies.length),
          bannerText: '🛡️ 阶段护盾展开！',
        });
      }, cursor);
      schedule(() => {
        setShieldVfx(null);
      }, cursor + Math.round(620 * speedScale));
      cursor += Math.round(660 * speedScale);
    }

    return cursor;
  };

  const handleUseMove = (moveId: string) => {
    if (isBusy || !selectedEnemy) return;
    clearChoreographyTimers();
    const prevLogCount = session.logs.length;
    const targetIdx = Math.max(
      0,
      enemies.findIndex((e) => e.entityId === selectedEnemy.entityId),
    );
    const targetSp = getSpeciesSafe(selectedEnemy.pokemon.dexId);
    const move = getMove(moveId);
    const effMult =
      move.category === 'status' ? null : getTypeEffectiveness(move.type, targetSp.types);
    const badge = getEffectivenessBadge(effMult);
    const vfxCfg = getElementalVfx(move.type);

    gameStore.submitPlayerBattleCommand({
      type: 'move',
      moveId,
      targetEnemyId: selectedEnemy.entityId,
    });

    const newLogs = session.logs.slice(prevLogCount);
    const atkLog = newLogs.find((l) => l.code === 'PLAYER_ATTACK');
    const effTier: ActiveSkillVfx['effectiveness'] =
      badge.tier === 'ultra' || badge.tier === 'super'
        ? 'super'
        : badge.tier === 'immune'
          ? 'immune'
          : badge.tier === 'resist'
            ? 'resist'
            : badge.tier === 'status'
              ? 'status'
              : 'neutral';

    setIsBusy(true);
    setCmdView('root');
    setPlayerLunge(true);
    setNarrationOverride(atkLog?.detail ?? `使用了 ${move.cnName}！`);
    playMoveLaunch(vfxCfg.soundProfile);

    setSkillVfx({
      id: ++vfxIdRef.current,
      side: 'player-to-enemy',
      targetEnemyIndex: targetIdx,
      enemyCount: Math.max(1, enemies.length),
      moveType: move.type,
      damage: atkLog?.value ?? null,
      effectiveness: effTier,
      calloutText:
        effTier === 'super' || effTier === 'resist' || effTier === 'immune'
          ? badge.label
          : undefined,
    });

    schedule(() => {
      setPlayerLunge(false);
      setEnemyHitEntityId(selectedEnemy.entityId);
      setShakeLevel(effTier === 'super' ? 2 : vfxCfg.shakeIntensity);
      if (effTier !== 'status') {
        playHit(effTier);
      }
    }, Math.round(200 * speedScale));

    schedule(() => {
      setEnemyHitEntityId(null);
      setShakeLevel(0);
    }, Math.round(520 * speedScale));

    schedule(() => {
      setSkillVfx(null);
    }, Math.round(700 * speedScale));

    let nextCursor = Math.round(720 * speedScale);
    nextCursor = playShieldEventsFromLogs(newLogs, targetIdx, nextCursor);
    nextCursor = playEnemyCounterFromLogs(newLogs, nextCursor);

    schedule(() => {
      setNarrationOverride(null);
      setIsBusy(false);
    }, nextCursor);
  };

  const handleThrowBall = (itemId: string) => {
    if (isBusy || !selectedEnemy) return;
    clearChoreographyTimers();
    const prevLogCount = session.logs.length;
    const targetIdx = Math.max(
      0,
      enemies.findIndex((e) => e.entityId === selectedEnemy.entityId),
    );

    gameStore.submitPlayerBattleCommand({
      type: 'throw_ball',
      itemId,
      targetEnemyId: selectedEnemy.entityId,
    });

    const newLogs = session.logs.slice(prevLogCount);
    const caught = newLogs.some((l) => l.code === 'CAPTURE_SUCCESS');
    const refunded = newLogs.some((l) => l.code === 'CAPTURE_REFUNDED');
    const wobbles: 1 | 2 | 3 = caught ? 3 : refunded ? 1 : 2;
    const capId = ++vfxIdRef.current;

    setIsBusy(true);
    setCmdView('root');
    setNarrationOverride('投出了精灵球！');
    playBallThrow();

    // Stage 1: Parabola throw
    setCaptureVfx({
      id: capId,
      ballItemId: itemId,
      targetEnemyIndex: targetIdx,
      enemyCount: Math.max(1, enemies.length),
      wobbles,
      caught,
      stage: 'throw',
    });

    // Stage 2: Red absorption beam
    const tAbsorb = Math.round(420 * speedScale);
    schedule(() => {
      setCaptureVfx((prev) => (prev ? { ...prev, stage: 'absorb' } : null));
    }, tAbsorb);

    // Stage 3: Rhythmic 1-3 wobbles with audio ticks
    const tWobble = Math.round(760 * speedScale);
    schedule(() => {
      setCaptureVfx((prev) => (prev ? { ...prev, stage: 'wobble' } : null));
      setNarrationOverride('精灵球正在晃动...');
      for (let w = 0; w < wobbles; w++) {
        schedule(() => playBallWobble(), Math.round(w * 320 * speedScale));
      }
    }, tWobble);

    // Stage 4: Result burst or pop-out
    const tResult = tWobble + Math.round((wobbles * 320 + 180) * speedScale);
    schedule(() => {
      setCaptureVfx((prev) => (prev ? { ...prev, stage: 'result' } : null));
      if (caught) {
        playCaptureSuccess();
        setNarrationOverride(
          newLogs.find((l) => l.code === 'CAPTURE_SUCCESS')?.detail ?? '捕获成功！',
        );
      } else {
        playCaptureFail();
        setNarrationOverride(
          newLogs.find((l) => l.code === 'CAPTURE_FAILED' || l.code === 'CAPTURE_REFUNDED')
            ?.detail ?? '差一点！宝可梦挣脱了！',
        );
      }
    }, tResult);

    const tDone = tResult + Math.round(880 * speedScale);
    schedule(() => {
      setCaptureVfx(null);
    }, tDone);

    let nextCursor = tDone;
    if (!caught) {
      nextCursor = playEnemyCounterFromLogs(newLogs, nextCursor);
    }

    schedule(() => {
      setNarrationOverride(null);
      setIsBusy(false);
    }, nextCursor);
  };

  const handleUseItem = (itemId: string) => {
    if (isBusy) return;
    clearChoreographyTimers();
    const prevLogCount = session.logs.length;

    gameStore.submitPlayerBattleCommand({
      type: 'use_item',
      itemId,
    });

    const newLogs = session.logs.slice(prevLogCount);
    const isEscapeItem = itemId === 'smoke_bomb' || itemId === 'eject_button';

    setIsBusy(true);
    setCmdView('root');

    if (isEscapeItem) {
      playFlee();
      setNarrationOverride(newLogs[0]?.detail ?? '使用了脱战道具，正在撤离！');
      schedule(() => {
        setNarrationOverride(null);
        setIsBusy(false);
      }, Math.round(620 * speedScale));
      return;
    }

    playHeal();
    setHealVfx({
      id: ++vfxIdRef.current,
      amountText: 'HP 回复！',
    });
    setNarrationOverride(newLogs[0]?.detail ?? '使用了回复道具！');

    schedule(() => {
      setHealVfx(null);
    }, Math.round(580 * speedScale));

    const nextCursor = playEnemyCounterFromLogs(newLogs, Math.round(620 * speedScale));
    schedule(() => {
      setNarrationOverride(null);
      setIsBusy(false);
    }, nextCursor);
  };

  const handleSwitchMon = (slotIndex: number) => {
    if (isBusy) return;
    clearChoreographyTimers();
    const prevLogCount = session.logs.length;
    gameStore.submitPlayerBattleCommand({
      type: 'switch',
      switchToSlotIndex: slotIndex,
    });
    const newLogs = session.logs.slice(prevLogCount);
    setIsBusy(true);
    setCmdView('root');
    setNarrationOverride(newLogs[0]?.detail ?? '切换了出战宝可梦！');
    const nextCursor = playEnemyCounterFromLogs(newLogs, Math.round(450 * speedScale));
    schedule(() => {
      setNarrationOverride(null);
      setIsBusy(false);
    }, nextCursor);
  };

  const handleEscape = () => {
    if (isBusy) return;
    clearChoreographyTimers();
    const prevLogCount = session.logs.length;
    gameStore.submitPlayerBattleCommand({ type: 'escape' });
    const newLogs = session.logs.slice(prevLogCount);
    playFlee();
    setIsBusy(true);
    setCmdView('root');
    setNarrationOverride(newLogs[0]?.detail ?? '尝试脱离战斗...');
    const nextCursor = playEnemyCounterFromLogs(newLogs, Math.round(480 * speedScale));
    schedule(() => {
      setNarrationOverride(null);
      setIsBusy(false);
    }, nextCursor);
  };

  const handleToggleBgm = () => {
    toggleBgm();
    playUiSelect();
  };

  const handleToggleSfx = () => {
    const enabled = toggleSfx();
    if (enabled) playUiSelect();
  };

  const countdownPct = Math.round((remainingMs / COMMAND_COUNTDOWN_MS) * 100);
  const recentLogs = session.logs.slice(-4).reverse();

  return (
    <div class="battle-vfx-backdrop">
      <div class="battle-vfx-shell">
        {/* Compact Slate-Gold Top Header Bar */}
        <header class="battle-vfx-topbar">
          <div class="battle-topbar-left">
            <span class="battle-scale-badge">{session.state.coopScale}</span>
            <span class="battle-biome-badge">
              {req.isBoss ? '👑 神兽圣战' : req.isElite ? '⚡ 精英遭遇' : '◆ 野外遭遇'} · {arena.label}
            </span>
            <span class="battle-turn-badge">T{session.state.turn}</span>
          </div>

          <div class="battle-topbar-right">
            {!isEnded && (
              <div class="battle-countdown-pill" title="同时选招倒计时">
                <div class="battle-countdown-track">
                  <div class="battle-countdown-fill" style={{ width: `${countdownPct}%` }} />
                </div>
                <span class="battle-countdown-sec">{Math.ceil(remainingMs / 1000)}s</span>
              </div>
            )}
            <div class="battle-audio-controls" role="group" aria-label="音频开关">
              <button
                type="button"
                class={`battle-audio-pill ${audioSettings.bgmEnabled ? '' : 'is-muted'}`}
                onClick={handleToggleBgm}
                title={audioSettings.bgmEnabled ? '关闭背景音乐 (BGM)' : '开启背景音乐 (BGM)'}
                aria-pressed={audioSettings.bgmEnabled}
              >
                <span class="battle-audio-icon">{audioSettings.bgmEnabled ? '🎵' : '🔇'}</span>
                <span class="battle-audio-label">BGM</span>
              </button>
              <button
                type="button"
                class={`battle-audio-pill ${audioSettings.sfxEnabled ? '' : 'is-muted'}`}
                onClick={handleToggleSfx}
                title={audioSettings.sfxEnabled ? '关闭音效 (SFX)' : '开启音效 (SFX)'}
                aria-pressed={audioSettings.sfxEnabled}
              >
                <span class="battle-audio-icon">{audioSettings.sfxEnabled ? '🔊' : '🔇'}</span>
                <span class="battle-audio-label">SFX</span>
              </button>
            </div>
          </div>
        </header>

        {/* Upper Viewport: Authentic Pixel-Art Biome Arena + Sprites + VFX + NDS Nameplates */}
        <BattleArena
          arena={arena}
          enemies={enemies}
          selectedEnemyId={selectedEnemy?.entityId ?? null}
          onSelectEnemy={(id) => {
            playUiSelect();
            gameStore.selectBattleTarget(id);
          }}
          playerMon={activeMon}
          playerAttackerLunge={playerLunge}
          playerHitFlash={playerHitFlash}
          enemyHitEntityId={enemyHitEntityId}
          enemyLungeEntityId={enemyLungeEntityId}
          shakeLevel={shakeLevel}
          skillVfx={skillVfx}
          captureVfx={captureVfx}
          shieldVfx={shieldVfx}
          healVfx={healVfx}
        >
          <BattleHudCards
            enemies={enemies}
            selectedEnemy={selectedEnemy}
            onSelectEnemy={(id) => {
              playUiSelect();
              gameStore.selectBattleTarget(id);
            }}
            playerMon={activeMon}
            party={playerSlot?.party ?? []}
            activeSlotIndex={playerSlot?.activeSlotIndex ?? 0}
          />
        </BattleArena>

        {/* Lower Viewport: Warm Cream Dialogue Box + NDS 4-Command Deck */}
        <BattleCommandDeck
          view={cmdView}
          onChangeView={setCmdView}
          isBusy={isBusy}
          isBoss={req.isBoss}
          encounterName={req.cnName}
          activeMon={activeMon}
          party={playerSlot?.party ?? []}
          activeSlotIndex={playerSlot?.activeSlotIndex ?? 0}
          selectedEnemy={selectedEnemy}
          itemCounts={itemCounts}
          recentLogs={recentLogs}
          narrationOverride={narrationOverride}
          postSummary={st.battlePostSummary}
          onUseMove={handleUseMove}
          onThrowBall={handleThrowBall}
          onUseItem={handleUseItem}
          onSwitchMon={handleSwitchMon}
          onEscape={handleEscape}
          onCloseSummary={() => {
            playUiSelect();
            gameStore.closeBattleOverlay();
          }}
        />
      </div>
    </div>
  );
}
