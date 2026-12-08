import React from 'react';
import { Mic, Pause, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { BOSS_CONFIGS } from '../game/bosses';
import { BossId } from '../game/types';
import { HudSnapshot, TouchActionType } from './DuelCanvas';
import {
  DeathblowPipIcon,
  GourdIcon,
  ResurrectionNodeIcon,
  ShurikenEmblemIcon,
} from './SekiroIcons';

interface DuelHudProps {
  bossId: BossId;
  snap: HudSnapshot;
  muted: boolean;
  micEnabled: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
  onTouchAction: (action: TouchActionType, down: boolean) => void;
}

export const DuelHud: React.FC<DuelHudProps> = ({
  bossId,
  snap,
  muted,
  micEnabled,
  onToggleMute,
  onPause,
  onRestart,
  onTouchAction,
}) => {
  const boss = BOSS_CONFIGS[bossId];
  const bossHpPct = Math.max(0, Math.min(100, (snap.bossHp / snap.bossHpMax) * 100));
  const bossGhostPct = Math.max(
    bossHpPct,
    Math.min(100, (snap.bossHpGhost / snap.bossHpMax) * 100)
  );
  const bossPosturePct = Math.max(
    0,
    Math.min(100, (snap.bossPosture / snap.bossPostureMax) * 100)
  );

  const playerHpPct = Math.max(
    0,
    Math.min(100, (snap.playerHp / snap.playerHpMax) * 100)
  );
  const playerGhostPct = Math.max(
    playerHpPct,
    Math.min(100, (snap.playerHpGhost / snap.playerHpMax) * 100)
  );
  const playerPosturePct = Math.max(
    0,
    Math.min(100, (snap.playerPosture / snap.playerPostureMax) * 100)
  );

  const lowHp = playerHpPct > 0 && playerHpPct <= 30;
  const bindHold = (action: TouchActionType) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      onTouchAction(action, true);
    },
    onPointerUp: () => onTouchAction(action, false),
    onPointerLeave: () => onTouchAction(action, false),
    onPointerCancel: () => onTouchAction(action, false),
  });

  return (
    <div className="fixed inset-0 pointer-events-none select-none z-20 flex flex-col justify-between p-4 sm:p-6">
      {/* Critical Low-HP Peripheral Vignette */}
      {lowHp && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none border-[14px] border-[#9e2424]/25"
        />
      )}

      {/* TOP ROW: Boss Vitality + Posture (left/center) & Utility Controls (right) */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left / Center Boss Cluster */}
        <div className="w-full max-w-md bg-[#0e1015]/85 border border-[#2c2f3a] px-3.5 py-2.5">
          <div className="flex items-center justify-between gap-3 mb-1.5">
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex items-center gap-1 shrink-0" aria-label={`Boss phases remaining: ${snap.bossPipsRemaining}`}>
                {Array.from({ length: snap.bossPipsTotal }).map((_, i) => (
                  <DeathblowPipIcon
                    key={i}
                    filled={i < snap.bossPipsRemaining}
                    className="w-4 h-4"
                  />
                ))}
              </div>
              <span
                className="text-sm font-semibold tracking-wide text-[#f5f0e6] truncate"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {boss.name}
              </span>
            </div>
            <span className="text-xs font-mono text-[#c4bfb2] tabular-nums shrink-0">
              {snap.bossHp}/{snap.bossHpMax}
            </span>
          </div>

          {/* Boss Vitality Bar with trailing ghost */}
          <div className="relative h-2.5 w-full bg-[#1a1c23] overflow-hidden border border-[#2f3340]">
            <div
              className="absolute inset-y-0 left-0 bg-[#eab308]/65"
              style={{ width: `${bossGhostPct}%` }}
            />
            <div
              className="absolute inset-y-0 left-0 bg-[#b92b27]"
              style={{ width: `${bossHpPct}%` }}
            />
          </div>

          {/* Boss Symmetrical Center-Expanding Posture Bar */}
          <div className="mt-1.5 flex items-center gap-2">
            <span className="text-[10px] tracking-wider text-[#c89d54] uppercase font-medium shrink-0">
              Posture
            </span>
            <div className="relative h-2 flex-1 bg-[#16181f] border border-[#2a2d37] overflow-hidden">
              <div
                className="absolute inset-y-0 left-1/2 -translate-x-1/2"
                style={{
                  width: `${bossPosturePct}%`,
                  backgroundColor:
                    bossPosturePct >= 80 ? '#ef4444' : '#d97706',
                }}
              />
            </div>
          </div>
        </div>

        {/* Top-Right Compact Utility Icons */}
        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          {micEnabled && (
            <span
              className="inline-flex items-center gap-1 px-2.5 h-9 bg-[#9e2424]/85 border border-[#d4a359] text-xs text-white"
              title="Acoustic Clash Mic Active"
            >
              <Mic className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Mic</span>
            </span>
          )}
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label="Mute or Unmute [M]"
            title="Mute [M]"
            className="w-9 h-9 inline-flex items-center justify-center bg-[#0e1015]/88 border border-[#323643] text-[#ede8dc] hover:border-[#c89d54] cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            aria-label="Restart Duel [R]"
            title="Restart [R]"
            className="w-9 h-9 inline-flex items-center justify-center bg-[#0e1015]/88 border border-[#323643] text-[#ede8dc] hover:border-[#c89d54] cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Pause Game [P]"
            title="Pause [P]"
            className="w-9 h-9 inline-flex items-center justify-center bg-[#0e1015]/88 border border-[#323643] text-[#ede8dc] hover:border-[#c89d54] cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* CENTER CALLOUT (only appears briefly during Perilous / Deathblow / Resurrection) */}
      <div className="flex flex-col items-center justify-center pointer-events-none">
        {snap.calloutText && (
          <div
            className={`px-4 py-1.5 border text-sm sm:text-base font-bold tracking-[0.14em] tabular-nums ${
              snap.calloutText.includes('危') || snap.calloutText.includes('DEATHBLOW')
                ? 'bg-[#7f1d1d]/90 border-[#f87171] text-[#fef2f2]'
                : 'bg-[#0e1015]/90 border-[#d4a359] text-[#fef3c7]'
            }`}
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {snap.calloutText}
          </div>
        )}

        {snap.playerAction === 'resurrect_wait' && (
          <button
            type="button"
            onClick={() => onTouchAction('resurrect', true)}
            className="mt-3 pointer-events-auto px-5 py-2.5 bg-[#9e2424] hover:bg-[#b92b27] border border-[#f5d0d6] text-white text-sm font-semibold tracking-wider cursor-pointer"
          >
            Invoke Resurrection [R]
          </button>
        )}
      </div>

      {/* BOTTOM ROW: Player Vitality & Equipment (left), Player Posture (center), Touch/Click Actions (right) */}
      <div className="flex flex-col md:flex-row items-stretch md:items-end justify-between gap-3">
        {/* Bottom-Left Player Cluster */}
        <div className="w-full md:w-80 bg-[#0e1015]/88 border border-[#2c2f3a] px-3.5 py-2.5">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold tracking-wider text-[#d6c396]">
                WOLF · 隻狼
              </span>
              <div className="flex items-center gap-1" aria-label={`Resurrections: ${snap.playerResurrections}`}>
                {Array.from({ length: 2 }).map((_, i) => (
                  <ResurrectionNodeIcon
                    key={i}
                    filled={i < snap.playerResurrections}
                    className="w-4 h-4"
                  />
                ))}
              </div>
            </div>
            <span className="text-xs font-mono text-[#ede8dc] tabular-nums">
              {snap.playerHp}/{snap.playerHpMax}
            </span>
          </div>

          {/* Player Vitality Bar */}
          <div className="relative h-2.5 w-full bg-[#1a1c23] overflow-hidden border border-[#2f3340]">
            <div
              className="absolute inset-y-0 left-0 bg-[#eab308]/65"
              style={{ width: `${playerGhostPct}%` }}
            />
            <div
              className="absolute inset-y-0 left-0 bg-[#c23b33]"
              style={{ width: `${playerHpPct}%` }}
            />
          </div>

          {/* Player Posture + Consumables */}
          <div className="mt-2 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-1">
              <span className="text-[10px] text-[#c89d54] uppercase font-medium">
                Posture
              </span>
              <div className="relative h-1.5 flex-1 bg-[#16181f] border border-[#2a2d37] overflow-hidden">
                <div
                  className="absolute inset-y-0 left-1/2 -translate-x-1/2"
                  style={{
                    width: `${playerPosturePct}%`,
                    backgroundColor:
                      playerPosturePct >= 80 ? '#ef4444' : '#f59e0b',
                  }}
                />
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs font-mono tabular-nums shrink-0">
              <span className="inline-flex items-center gap-1 text-[#a7f3d0]">
                <GourdIcon empty={snap.playerGourds <= 0} className="w-4 h-4" />
                {snap.playerGourds}
              </span>
              <span className="inline-flex items-center gap-1 text-[#e5e7eb]">
                <ShurikenEmblemIcon className="w-3.5 h-3.5" />
                {snap.playerEmblems}
              </span>
            </div>
          </div>
        </div>

        {/* Bottom-Center Deflect Streak Readout */}
        <div className="hidden lg:flex items-center gap-4 px-3.5 py-2 bg-[#0e1015]/80 border border-[#2c2f3a] text-xs font-mono tabular-nums text-[#c4bfb2]">
          <span>DEFLECTS: {snap.perfectDeflects}</span>
          <span aria-hidden="true">·</span>
          <span>MIKIRI: {snap.mikiriCounters}</span>
          <span aria-hidden="true">·</span>
          <span>TIME: {snap.elapsedSec.toFixed(0)}s</span>
        </div>

        {/* Bottom-Right Tactile Action Pad (>= 44px touch targets) */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            {...bindHold('left')}
            className="min-w-[44px] h-11 px-2.5 bg-[#12141b]/92 border border-[#343846] text-xs font-medium text-[#ede8dc] active:bg-[#2a2f3d] cursor-pointer"
          >
            ← A
          </button>
          <button
            type="button"
            tabIndex={-1}
            {...bindHold('right')}
            className="min-w-[44px] h-11 px-2.5 bg-[#12141b]/92 border border-[#343846] text-xs font-medium text-[#ede8dc] active:bg-[#2a2f3d] cursor-pointer"
          >
            D →
          </button>
          <button
            type="button"
            tabIndex={-1}
            {...bindHold('deflect')}
            className="min-w-[68px] h-11 px-3 bg-[#926220]/90 hover:bg-[#ad7527] border border-[#f59e0b] text-xs font-semibold text-white cursor-pointer"
          >
            Deflect [J]
          </button>
          <button
            type="button"
            tabIndex={-1}
            {...bindHold('attack')}
            className="min-w-[68px] h-11 px-3 bg-[#9e2424]/92 hover:bg-[#b92b27] border border-[#f87171]/70 text-xs font-semibold text-white cursor-pointer"
          >
            Strike [K]
          </button>
          <button
            type="button"
            tabIndex={-1}
            {...bindHold('mikiri')}
            className="min-w-[64px] h-11 px-2.5 bg-[#12141b]/92 hover:border-[#d4a359] border border-[#454a5a] text-xs font-medium text-[#fde68a] cursor-pointer"
          >
            Mikiri [L]
          </button>
          <button
            type="button"
            tabIndex={-1}
            {...bindHold('jump')}
            className="min-w-[54px] h-11 px-2.5 bg-[#12141b]/92 hover:border-[#d4a359] border border-[#454a5a] text-xs font-medium text-[#ede8dc] cursor-pointer"
          >
            Jump
          </button>
          <button
            type="button"
            tabIndex={-1}
            {...bindHold('prosthetic')}
            disabled={snap.playerEmblems <= 0}
            className="min-w-[54px] h-11 px-2.5 bg-[#12141b]/92 border border-[#454a5a] text-xs font-medium text-[#d1d5db] disabled:opacity-40 cursor-pointer"
          >
            Tool [E]
          </button>
          <button
            type="button"
            tabIndex={-1}
            {...bindHold('gourd')}
            disabled={snap.playerGourds <= 0}
            className="min-w-[54px] h-11 px-2.5 bg-[#193329]/92 border border-[#3a7d5c] text-xs font-medium text-[#a7f3d0] disabled:opacity-40 cursor-pointer"
          >
            Gourd [H]
          </button>
        </div>
      </div>
    </div>
  );
};
