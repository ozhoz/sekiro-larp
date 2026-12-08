import React from 'react';
import { BOSS_CONFIGS } from '../game/bosses';
import { BossId, GamePhase } from '../game/types';

export interface OutcomeStats {
  victory: boolean;
  elapsedSec: number;
  perfectDeflects: number;
  mikiriCounters: number;
  bestStreak: number;
  bossHpRemaining: number;
  bossPipsRemaining: number;
}

interface OutcomeModalProps {
  phase: GamePhase;
  bossId: BossId;
  stats: OutcomeStats | null;
  onResume: () => void;
  onRestart: () => void;
  onNextBoss: () => void;
  onReturnTitle: () => void;
}

export const OutcomeModal: React.FC<OutcomeModalProps> = ({
  phase,
  bossId,
  stats,
  onResume,
  onRestart,
  onNextBoss,
  onReturnTitle,
}) => {
  if (phase !== 'paused' && phase !== 'gameover') return null;

  const boss = BOSS_CONFIGS[bossId];

  if (phase === 'paused') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Duel Paused"
        className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
      >
        <div className="w-full max-w-md bg-[#111319] border border-[#c89d54]/60 p-6 flex flex-col gap-5">
          <div>
            <p className="text-xs tracking-[0.2em] text-[#c89d54]">PAUSED</p>
            <h2
              className="text-2xl font-bold text-[#f5f0e6] mt-1"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {boss.name}
            </h2>
          </div>

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="h-11 px-4 bg-[#9e2424] hover:bg-[#b92b27] border border-[#f0b865]/60 text-sm font-semibold text-white cursor-pointer"
            >
              Resume Duel
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="h-11 px-4 bg-[#1a1d26] hover:border-[#c89d54] border border-[#343846] text-sm font-medium text-[#ede8dc] cursor-pointer"
            >
              Restart Duel
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="h-11 px-4 bg-transparent hover:bg-[#1a1d26] border border-[#2c2f3a] text-sm font-medium text-[#a5a095] cursor-pointer"
            >
              Return to Title
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isVictory = Boolean(stats?.victory);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isVictory ? 'Shinobi Execution' : 'Death'}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4"
    >
      <div className="w-full max-w-lg bg-[#111319] border border-[#c89d54]/70 p-6 sm:p-8 flex flex-col gap-6">
        <div className="border-b border-[#2a2d38] pb-4">
          <p
            className={`text-xs tracking-[0.24em] font-semibold ${
              isVictory ? 'text-[#d4a359]' : 'text-[#ef4444]'
            }`}
          >
            {isVictory ? '忍殺 · SHINOBI EXECUTION' : '死 · DEATH'}
          </p>
          <h2
            className="text-3xl font-bold text-[#f5f0e6] mt-1"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {isVictory ? `${boss.name} Defeated` : 'Shadow Fallen'}
          </h2>
          <p className="text-sm text-[#a5a095] mt-1">
            {isVictory ? 'Prey slaughtered. Your blade stayed true.' : boss.titleQuote}
          </p>
        </div>

        {/* Mastery / Progress Metrics */}
        {stats && (
          <div className="grid grid-cols-3 gap-3 tabular-nums">
            <div className="bg-[#171922] border border-[#2a2d38] p-3">
              <div className="text-[11px] text-[#a5a095]">Clear Time</div>
              <div className="text-lg font-mono font-semibold text-[#f5f0e6] mt-0.5">
                {stats.elapsedSec.toFixed(1)}s
              </div>
            </div>
            <div className="bg-[#171922] border border-[#2a2d38] p-3">
              <div className="text-[11px] text-[#a5a095]">
                {isVictory ? 'Perfect Deflects' : 'Best Streak'}
              </div>
              <div className="text-lg font-mono font-semibold text-[#fde68a] mt-0.5">
                {isVictory ? stats.perfectDeflects : stats.bestStreak}
              </div>
            </div>
            <div className="bg-[#171922] border border-[#2a2d38] p-3">
              <div className="text-[11px] text-[#a5a095]">
                {isVictory ? 'Mikiri Counters' : 'Boss Phases Left'}
              </div>
              <div className="text-lg font-mono font-semibold text-[#fca5a5] mt-0.5">
                {isVictory ? stats.mikiriCounters : stats.bossPipsRemaining}
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onRestart}
            className="flex-1 min-w-[140px] h-11 px-5 bg-[#9e2424] hover:bg-[#b92b27] border border-[#f0b865]/60 text-sm font-semibold text-white cursor-pointer"
          >
            {isVictory ? 'Duel Again' : 'Try Again'}
          </button>
          {isVictory && (
            <button
              type="button"
              onClick={onNextBoss}
              className="flex-1 min-w-[140px] h-11 px-5 bg-[#1a1d26] hover:border-[#c89d54] border border-[#343846] text-sm font-semibold text-[#fde68a] cursor-pointer"
            >
              Next Adversary
            </button>
          )}
          <button
            type="button"
            onClick={onReturnTitle}
            className="h-11 px-4 bg-transparent hover:bg-[#1a1d26] border border-[#2c2f3a] text-sm font-medium text-[#a5a095] cursor-pointer"
          >
            Title
          </button>
        </div>
      </div>
    </div>
  );
};
