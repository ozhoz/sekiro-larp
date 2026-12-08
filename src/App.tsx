import React, { useCallback, useEffect, useRef, useState } from 'react';
import { sekiroAudio } from './audio/sekiroAudio';
import { DuelCanvas, HudSnapshot, TouchActionType } from './components/DuelCanvas';
import { DuelHud } from './components/DuelHud';
import { LarpArena } from './components/LarpArena';
import { OutcomeModal, OutcomeStats } from './components/OutcomeModal';
import { PersistentRecord, TitleScreen } from './components/TitleScreen';
import { BOSS_CONFIGS, BOSS_ORDER } from './game/bosses';
import { BossId, GameMode, GamePhase, LarpState } from './game/types';

const STORAGE_KEY = 'ashina_blade_record_v1';

function loadRecord(): PersistentRecord {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { executions: 0, bestStreak: 0, fastestClearSec: null };
    const parsed = JSON.parse(raw) as Partial<PersistentRecord>;
    return {
      executions: Number(parsed.executions) || 0,
      bestStreak: Number(parsed.bestStreak) || 0,
      fastestClearSec:
        typeof parsed.fastestClearSec === 'number' ? parsed.fastestClearSec : null,
    };
  } catch {
    return { executions: 0, bestStreak: 0, fastestClearSec: null };
  }
}

function saveRecord(next: PersistentRecord) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

function getInitialPhase(): GamePhase {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') return 'playing';
  }
  return 'title';
}

function makeDefaultHud(bossId: BossId): HudSnapshot {
  const cfg = BOSS_CONFIGS[bossId];
  return {
    playerHp: 140,
    playerHpMax: 140,
    playerHpGhost: 140,
    playerPosture: 0,
    playerPostureMax: 120,
    playerGourds: 3,
    playerEmblems: 6,
    playerResurrections: 2,
    playerAction: 'idle',
    bossHp: cfg.hpMax,
    bossHpMax: cfg.hpMax,
    bossHpGhost: cfg.hpMax,
    bossPosture: 0,
    bossPostureMax: cfg.postureMax,
    bossPipsRemaining: cfg.deathblows,
    bossPipsTotal: cfg.deathblows,
    bossPhase: 1,
    bossAction: 'idle',
    calloutText: null,
    elapsedSec: 0,
    perfectDeflects: 0,
    blocks: 0,
    mikiriCounters: 0,
    sweepCounters: 0,
    hitsTaken: 0,
    resurrectionsUsed: 0,
    deathblowsLanded: 0,
    bestStreak: 0,
    victory: false,
  };
}

export default function App() {
  const [phase, setPhase] = useState<GamePhase>(getInitialPhase);
  const [mode, setMode] = useState<GameMode>('duel');
  const [bossId, setBossId] = useState<BossId>('genichiro');
  const [runKey, setRunKey] = useState(0);
  const [muted, setMuted] = useState(false);
  const [micEnabled, setMicEnabled] = useState(false);
  const [micStatusText, setMicStatusText] = useState<string | null>(null);
  const [hudSnap, setHudSnap] = useState<HudSnapshot>(() => makeDefaultHud('genichiro'));
  const [outcomeStats, setOutcomeStats] = useState<OutcomeStats | null>(null);
  const [record, setRecord] = useState<PersistentRecord>(loadRecord);

  const actionDispatchRef = useRef<
    ((action: TouchActionType, down: boolean) => void) | null
  >(null);

  // Mirror state machine onto document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state = phase;
  }, [phase]);

  const startDuel = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setOutcomeStats(null);
    setHudSnap(makeDefaultHud(bossId));
    setRunKey((k) => k + 1);
    setPhase('playing');
  }, [bossId]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      sekiroAudio.setMuted(next);
      return next;
    });
  }, []);

  const handleToggleMic = useCallback(async () => {
    if (micEnabled) {
      sekiroAudio.disableMicClashDetector();
      setMicEnabled(false);
      setMicStatusText(null);
      return;
    }
    const ok = await sekiroAudio.enableMicClashDetector();
    if (ok) {
      setMicEnabled(true);
      setMicStatusText('Acoustic Clash Sensor active — foam/bokken impacts trigger deflections.');
    } else {
      setMicEnabled(false);
      setMicStatusText('Microphone permission unavailable; use keyboard or touch triggers.');
    }
  }, [micEnabled]);

  const handlePhaseChange = useCallback(
    (next: GamePhase, finalSnap?: HudSnapshot) => {
      setPhase(next);
      if (next === 'gameover' && finalSnap) {
        setOutcomeStats({
          victory: finalSnap.victory,
          elapsedSec: finalSnap.elapsedSec,
          perfectDeflects: finalSnap.perfectDeflects,
          mikiriCounters: finalSnap.mikiriCounters,
          bestStreak: finalSnap.bestStreak,
          bossHpRemaining: finalSnap.bossHp,
          bossPipsRemaining: finalSnap.bossPipsRemaining,
        });
        setRecord((prev) => {
          const updated: PersistentRecord = {
            executions: prev.executions + (finalSnap.victory ? 1 : 0),
            bestStreak: Math.max(prev.bestStreak, finalSnap.bestStreak),
            fastestClearSec: finalSnap.victory
              ? prev.fastestClearSec === null
                ? finalSnap.elapsedSec
                : Math.min(prev.fastestClearSec, finalSnap.elapsedSec)
              : prev.fastestClearSec,
          };
          saveRecord(updated);
          return updated;
        });
      }
    },
    []
  );

  const handleLarpFinish = useCallback(
    (winner: 'wolf' | 'rival', larpState: LarpState) => {
      setOutcomeStats({
        victory: winner === 'wolf',
        elapsedSec: larpState.elapsedSec,
        perfectDeflects: larpState.deflectCount,
        mikiriCounters: 0,
        bestStreak: larpState.deflectCount,
        bossHpRemaining: larpState.rival.hp,
        bossPipsRemaining: larpState.rival.pipsRemaining,
      });
      setPhase('gameover');
    },
    []
  );

  const handleNextBoss = useCallback(() => {
    const idx = BOSS_ORDER.indexOf(bossId);
    const nextBoss = BOSS_ORDER[(idx + 1) % BOSS_ORDER.length];
    setBossId(nextBoss);
    setOutcomeStats(null);
    setHudSnap(makeDefaultHud(nextBoss));
    setRunKey((k) => k + 1);
    setPhase('playing');
  }, [bossId]);

  // Global keyboard shortcuts for Title start, Pause, Mute, Quick Restart
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phase === 'title') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          startDuel();
        }
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (phase === 'playing') {
          e.preventDefault();
          setPhase('paused');
        } else if (phase === 'paused') {
          e.preventDefault();
          setPhase('playing');
        }
      } else if (e.code === 'KeyM') {
        handleToggleMute();
      } else if (e.code === 'KeyR' && phase === 'paused') {
        startDuel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, startDuel, handleToggleMute]);

  return (
    <div className="min-h-screen w-full bg-[#0b0c10] text-[#ede8dc]">
      {phase === 'title' ? (
        <TitleScreen
          mode={mode}
          bossId={bossId}
          muted={muted}
          micEnabled={micEnabled}
          micStatusText={micStatusText}
          record={record}
          onSelectMode={setMode}
          onSelectBoss={(id) => {
            setBossId(id);
            setHudSnap(makeDefaultHud(id));
          }}
          onToggleMute={handleToggleMute}
          onToggleMic={handleToggleMic}
          onStart={startDuel}
        />
      ) : mode === 'duel' ? (
        <>
          <DuelCanvas
            bossId={bossId}
            phase={phase}
            runKey={runKey}
            micClashEnabled={micEnabled}
            onHudUpdate={setHudSnap}
            onPhaseChange={handlePhaseChange}
            actionDispatchRef={actionDispatchRef}
          />
          <DuelHud
            bossId={bossId}
            snap={hudSnap}
            muted={muted}
            micEnabled={micEnabled}
            onToggleMute={handleToggleMute}
            onPause={() => setPhase('paused')}
            onRestart={startDuel}
            onTouchAction={(action, down) =>
              actionDispatchRef.current?.(action, down)
            }
          />
        </>
      ) : (
        <LarpArena
          bossId={bossId}
          phase={phase}
          runKey={runKey}
          muted={muted}
          micEnabled={micEnabled}
          onToggleMute={handleToggleMute}
          onToggleMic={handleToggleMic}
          onPause={() => setPhase('paused')}
          onRestart={startDuel}
          onFinish={handleLarpFinish}
        />
      )}

      <OutcomeModal
        phase={phase}
        bossId={bossId}
        stats={outcomeStats}
        onResume={() => setPhase('playing')}
        onRestart={startDuel}
        onNextBoss={handleNextBoss}
        onReturnTitle={() => {
          setOutcomeStats(null);
          setPhase('title');
        }}
      />
    </div>
  );
}
