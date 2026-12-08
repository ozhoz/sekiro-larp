import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Pause, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { sekiroAudio } from '../audio/sekiroAudio';
import { BOSS_CONFIGS } from '../game/bosses';
import {
  createInitialLarpState,
  larpBlock,
  larpDeflect,
  larpExecuteDeathblow,
  larpMikiriCounter,
  larpStrikeHit,
  larpTriggerPerilous,
  larpUseGourd,
  tickLarpState,
} from '../game/larp';
import { BossId, GamePhase, LarpFighter, LarpState } from '../game/types';
import {
  DeathblowPipIcon,
  GourdIcon,
  ResurrectionNodeIcon,
} from './SekiroIcons';

interface LarpArenaProps {
  bossId: BossId;
  phase: GamePhase;
  runKey: number;
  muted: boolean;
  micEnabled: boolean;
  onToggleMute: () => void;
  onToggleMic: () => void;
  onPause: () => void;
  onRestart: () => void;
  onFinish: (winner: 'wolf' | 'rival', larpState: LarpState) => void;
}

function playEventAudio(state: LarpState) {
  const ev = state.lastEvent;
  if (!ev) return;
  if (ev.type === 'deflect') sekiroAudio.playDeflect();
  else if (ev.type === 'block') sekiroAudio.playBlock();
  else if (ev.type === 'player_hit' || ev.type === 'boss_hit') sekiroAudio.playHit();
  else if (ev.type === 'perilous') sekiroAudio.playPerilous();
  else if (ev.type === 'mikiri') sekiroAudio.playMikiri();
  else if (ev.type === 'deathblow' || ev.type === 'shinobi_execution')
    sekiroAudio.playDeathblow();
  else if (ev.type === 'gourd' || ev.type === 'resurrect') sekiroAudio.playGourd();
  else if (ev.type === 'posture_break') sekiroAudio.playDeathblow();
}

export const LarpArena: React.FC<LarpArenaProps> = ({
  bossId,
  phase,
  runKey,
  muted,
  micEnabled,
  onToggleMute,
  onToggleMic,
  onPause,
  onRestart,
  onFinish,
}) => {
  const [larp, setLarp] = useState<LarpState>(() => createInitialLarpState(bossId));
  const [micLevel, setMicLevel] = useState(0);
  const [micTarget, setMicTarget] = useState<'wolf' | 'rival'>('wolf');
  const larpRef = useRef<LarpState>(larp);
  larpRef.current = larp;

  useEffect(() => {
    const fresh = createInitialLarpState(bossId);
    larpRef.current = fresh;
    setLarp(fresh);
  }, [bossId, runKey]);

  const mutate = (fn: (s: LarpState) => LarpState) => {
    const draft: LarpState = {
      ...larpRef.current,
      wolf: { ...larpRef.current.wolf },
      rival: { ...larpRef.current.rival },
      activeCallout: larpRef.current.activeCallout
        ? { ...larpRef.current.activeCallout }
        : null,
      log: [...larpRef.current.log],
      lastEvent: null,
    };
    const next = fn(draft);
    playEventAudio(next);
    larpRef.current = next;
    setLarp(next);
    if (next.winner) {
      onFinish(next.winner, next);
    }
  };

  useEffect(() => {
    if (phase !== 'playing') return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = (now - last) / 1000;
      last = now;

      if (micEnabled) {
        const { level, triggered } = sekiroAudio.sampleMicClash(0.4);
        setMicLevel(level);
        if (triggered) {
          mutate((s) => larpDeflect(s, micTarget));
          return;
        }
      } else if (micLevel > 0) {
        setMicLevel(0);
      }

      const draft: LarpState = {
        ...larpRef.current,
        wolf: { ...larpRef.current.wolf },
        rival: { ...larpRef.current.rival },
        activeCallout: larpRef.current.activeCallout
          ? { ...larpRef.current.activeCallout }
          : null,
      };
      tickLarpState(draft, dt);
      larpRef.current = draft;
      setLarp(draft);
    }, 100);
    return () => window.clearInterval(id);
  }, [phase, micEnabled, micTarget]);

  const rivalCfg = BOSS_CONFIGS[bossId];

  const renderFighterPanel = (
    fighter: LarpFighter,
    portraitPath: string | null,
    side: 'wolf' | 'rival'
  ) => {
    const hpPct = Math.max(0, Math.min(100, (fighter.hp / fighter.hpMax) * 100));
    const posturePct = Math.max(
      0,
      Math.min(100, (fighter.posture / fighter.postureMax) * 100)
    );
    const other: 'wolf' | 'rival' = side === 'wolf' ? 'rival' : 'wolf';

    return (
      <section className="bg-[#12141b]/92 border border-[#2d303c] p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {portraitPath ? (
              <img
                src={portraitPath}
                alt={fighter.name}
                referrerPolicy="no-referrer"
                className="w-12 h-12 object-cover border border-[#3a3e4d] shrink-0"
              />
            ) : (
              <div className="w-12 h-12 bg-[#1a1d26] border border-[#c97b36]/60 flex items-center justify-center text-sm font-bold text-[#c97b36] shrink-0">
                狼
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2
                  className="text-base font-semibold text-[#f5f0e6] truncate"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {fighter.name}
                </h2>
                <div className="flex items-center gap-1 shrink-0">
                  {Array.from({ length: fighter.pipsTotal }).map((_, i) => (
                    <DeathblowPipIcon
                      key={i}
                      filled={i < fighter.pipsRemaining}
                      className="w-4 h-4"
                    />
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs text-[#a5a095] tabular-nums">
                <span>{fighter.kanji}</span>
                {fighter.resurrections > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      {Array.from({ length: fighter.resurrections }).map((_, i) => (
                        <ResurrectionNodeIcon key={i} filled className="w-3.5 h-3.5" />
                      ))}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <span className="text-sm font-mono text-[#ede8dc] tabular-nums shrink-0">
            {fighter.hp}/{fighter.hpMax}
          </span>
        </div>

        {/* Vitality */}
        <div>
          <div className="flex justify-between text-[11px] text-[#a5a095] mb-1">
            <span>Vitality</span>
            <span className="tabular-nums">{Math.round(hpPct)}%</span>
          </div>
          <div className="h-3 bg-[#191b22] border border-[#2f3340] overflow-hidden">
            <div
              className="h-full bg-[#b92b27] transition-[width] duration-150"
              style={{ width: `${hpPct}%` }}
            />
          </div>
        </div>

        {/* Posture */}
        <div>
          <div className="flex justify-between text-[11px] text-[#c89d54] mb-1">
            <span>
              Posture {fighter.postureBroken ? '— BROKEN (DEATHBLOW OPEN)' : ''}
            </span>
            <span className="tabular-nums font-mono">{Math.round(posturePct)}%</span>
          </div>
          <div className="relative h-2.5 bg-[#16181f] border border-[#2a2d37] overflow-hidden">
            <div
              className="absolute inset-y-0 left-1/2 -translate-x-1/2 transition-[width] duration-100"
              style={{
                width: `${posturePct}%`,
                backgroundColor: fighter.postureBroken ? '#ef4444' : '#d97706',
              }}
            />
          </div>
        </div>

        {/* Live LARP Referee / Duelist Buttons */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
          <button
            type="button"
            aria-label={`${fighter.name}: Deflect Clash`}
            onClick={() => mutate((s) => larpDeflect(s, side))}
            className="h-11 px-3 bg-[#926220] hover:bg-[#ad7527] border border-[#f59e0b]/70 text-xs font-semibold text-white cursor-pointer"
          >
            Deflect Clash
          </button>
          <button
            type="button"
            aria-label={`${fighter.name}: Late Guard`}
            onClick={() => mutate((s) => larpBlock(s, side))}
            className="h-11 px-3 bg-[#1d202b] hover:bg-[#272b38] border border-[#454a5a] text-xs font-medium text-[#ede8dc] cursor-pointer"
          >
            Late Guard
          </button>
          <button
            type="button"
            aria-label={`${fighter.name}: Hit ${other === 'wolf' ? 'Wolf' : 'Rival'}`}
            onClick={() => mutate((s) => larpStrikeHit(s, other))}
            className="h-11 px-3 bg-[#7f1d1d] hover:bg-[#991b1b] border border-[#f87171]/60 text-xs font-semibold text-white cursor-pointer"
          >
            Hit {other === 'wolf' ? 'Wolf' : 'Rival'}
          </button>
          <button
            type="button"
            aria-label={`${fighter.name}: Mikiri Counter`}
            onClick={() => mutate((s) => larpMikiriCounter(s, side))}
            className="h-11 px-3 bg-[#191c25] hover:border-[#d4a359] border border-[#3a3f4e] text-xs font-medium text-[#fde68a] cursor-pointer"
          >
            Mikiri Counter
          </button>
          <button
            type="button"
            aria-label={`${fighter.name}: Gourd (${fighter.gourds})`}
            disabled={fighter.gourds <= 0}
            onClick={() => mutate((s) => larpUseGourd(s, side))}
            className="h-11 px-3 bg-[#173026] hover:bg-[#1e4032] border border-[#3a7d5c] text-xs font-medium text-[#a7f3d0] disabled:opacity-40 inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <GourdIcon empty={fighter.gourds <= 0} className="w-4 h-4" />
            <span>Gourd ({fighter.gourds})</span>
          </button>
          <button
            type="button"
            aria-label={`${fighter.name}: Execute Deathblow`}
            onClick={() => mutate((s) => larpExecuteDeathblow(s, other))}
            className={`h-11 px-3 border text-xs font-semibold cursor-pointer ${
              (other === 'wolf' ? larp.wolf.postureBroken : larp.rival.postureBroken)
                ? 'bg-[#dc2626] border-[#fde68a] text-white'
                : 'bg-[#2a1416] hover:bg-[#471b1e] border-[#7f1d1d] text-[#fca5a5]'
            }`}
          >
            Deathblow
          </button>
        </div>
      </section>
    );
  };

  return (
    <div className="relative min-h-screen w-full bg-[#0b0c10] text-[#ede8dc] flex flex-col justify-between p-4 sm:p-6">
      {/* Subtle atmospheric backdrop */}
      <div className="fixed inset-0 pointer-events-none">
        <img
          src="/src/assets/images/arena_keep_1796745393868.jpg"
          alt="Ashina Keep courtyard"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-25"
        />
        <div className="absolute inset-0 bg-[#0b0c10]/70" />
      </div>

      {/* Top Bar */}
      <div className="relative z-10 w-full max-w-[1280px] mx-auto flex flex-wrap items-center justify-between gap-4 border-b border-[#2a2d38] pb-3">
        <div>
          <p className="text-xs tracking-[0.18em] text-[#c89d54]">
            LIVE LARP DUEL REFEREE
          </p>
          <h1
            className="text-xl sm:text-2xl font-bold text-[#f5f0e6]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Wolf vs {rivalCfg.name}
          </h1>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-[#c4bfb2]">
          <span>BOUT {larp.elapsedSec.toFixed(0)}s</span>
          <span aria-hidden="true">·</span>
          <span>CLASHES {larp.clashCount}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMic}
            aria-pressed={micEnabled}
            className={`inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium border cursor-pointer ${
              micEnabled
                ? 'bg-[#9e2424] border-[#d4a359] text-white'
                : 'bg-[#12141b] border-[#343846] text-[#cbd5e1]'
            }`}
          >
            {micEnabled ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
            <span>{micEnabled ? 'Mic Listening' : 'Enable Clash Mic'}</span>
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label="Mute [M]"
            className="w-9 h-9 inline-flex items-center justify-center bg-[#12141b] border border-[#343846] cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onRestart}
            aria-label="Restart Bout [R]"
            className="w-9 h-9 inline-flex items-center justify-center bg-[#12141b] border border-[#343846] cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onPause}
            aria-label="Pause [P]"
            className="w-9 h-9 inline-flex items-center justify-center bg-[#12141b] border border-[#343846] cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Two-Shinobi Arena + Perilous Callout Deck */}
      <div className="relative z-10 w-full max-w-[1280px] mx-auto my-4 flex flex-col gap-4">
        {/* Active Perilous Callout Banner */}
        {larp.activeCallout && (
          <div className="bg-[#7f1d1d]/95 border border-[#fca5a5] px-4 py-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span
                className="text-3xl font-bold text-[#fecaca] animate-kanji"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                危
              </span>
              <div>
                <p className="text-sm font-bold tracking-wider text-white">
                  {larp.activeCallout.kind === 'thrust'
                    ? 'PERILOUS THRUST — DEFEND WITH MIKIRI!'
                    : 'PERILOUS SWEEP — JUMP OR EVADE!'}
                </p>
                <p className="text-xs text-[#fecaca]">
                  Physical LARPers: execute the counter now!
                </p>
              </div>
            </div>
            <span className="text-sm font-mono tabular-nums text-white">
              {larp.activeCallout.timer.toFixed(1)}s
            </span>
          </div>
        )}

        {/* Fighter Panels */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {renderFighterPanel(larp.wolf, null, 'wolf')}
          {renderFighterPanel(larp.rival, rivalCfg.portraitPath, 'rival')}
        </div>

        {/* Perilous Prompt Generator & Acoustic Clash Monitor */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 bg-[#12141b]/90 border border-[#2d303c] p-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs tracking-[0.16em] text-[#c89d54] font-semibold">
                LARP SPARRING CALLOUTS & ACOUSTIC SENSOR
              </h3>
              {micEnabled && (
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-[#a5a095]">Mic auto-deflects for:</span>
                  <button
                    type="button"
                    onClick={() =>
                      setMicTarget((t) => (t === 'wolf' ? 'rival' : 'wolf'))
                    }
                    className="px-2.5 py-1 bg-[#1b1e28] border border-[#d4a359] text-[#fde68a] cursor-pointer"
                  >
                    {micTarget === 'wolf' ? 'Wolf' : rivalCfg.name}
                  </button>
                </div>
              )}
            </div>

            {micEnabled && (
              <div className="flex items-center gap-3">
                <span className="text-xs text-[#a5a095] shrink-0">Clash Peak</span>
                <div className="h-2 flex-1 bg-[#181a22] border border-[#2d303c] overflow-hidden">
                  <div
                    className="h-full bg-[#f59e0b] transition-[width] duration-75"
                    style={{ width: `${Math.min(100, micLevel * 140)}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => mutate((s) => larpTriggerPerilous(s, 'thrust', 'rival'))}
                className="h-11 px-4 bg-[#631717] hover:bg-[#7f1d1d] border border-[#f87171]/60 text-xs font-semibold text-white cursor-pointer"
              >
                Call 危 Thrust (Mikiri)
              </button>
              <button
                type="button"
                onClick={() => mutate((s) => larpTriggerPerilous(s, 'sweep', 'rival'))}
                className="h-11 px-4 bg-[#631717] hover:bg-[#7f1d1d] border border-[#f87171]/60 text-xs font-semibold text-white cursor-pointer"
              >
                Call 危 Sweep (Jump)
              </button>
              <button
                type="button"
                onClick={() =>
                  mutate((s) =>
                    larpTriggerPerilous(
                      s,
                      Math.random() < 0.5 ? 'thrust' : 'sweep',
                      'rival'
                    )
                  )
                }
                className="h-11 px-4 bg-[#1a1d26] hover:border-[#d4a359] border border-[#454a5a] text-xs font-medium text-[#ede8dc] cursor-pointer"
              >
                Random Perilous Drill
              </button>
            </div>
          </div>

          {/* Bout Log */}
          <div className="lg:col-span-5 bg-[#12141b]/90 border border-[#2d303c] p-4 flex flex-col gap-2">
            <h3 className="text-xs tracking-[0.16em] text-[#c89d54] font-semibold">
              BOUT CHRONICLE
            </h3>
            <ul className="space-y-1.5 max-h-28 overflow-y-auto text-xs">
              {larp.log.map((entry) => (
                <li key={entry.id} className="flex items-baseline gap-2">
                  <span className="font-mono text-[#7c786e] tabular-nums shrink-0">
                    {entry.timeSec.toFixed(1)}s
                  </span>
                  <span
                    className={
                      entry.tone === 'gold'
                        ? 'text-[#fde68a]'
                        : entry.tone === 'crimson'
                          ? 'text-[#fca5a5]'
                          : 'text-[#cbd5e1]'
                    }
                  >
                    {entry.text}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Bottom Rule Hint */}
      <footer className="relative z-10 text-center text-xs text-[#8f8b80]">
        Foam / Shinai LARP Rule: Clean parry raises attacker Posture · Guarding fills your own Posture · Broken Posture opens an immediate Deathblow
      </footer>
    </div>
  );
};
