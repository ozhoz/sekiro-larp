import React from 'react';
import { Mic, MicOff, Volume2, VolumeX } from 'lucide-react';
import { BOSS_CONFIGS, BOSS_ORDER } from '../game/bosses';
import { BossId, GameMode } from '../game/types';
import { AshinaCrestSvg } from './SekiroIcons';

export interface PersistentRecord {
  executions: number;
  bestStreak: number;
  fastestClearSec: number | null;
}

interface TitleScreenProps {
  mode: GameMode;
  bossId: BossId;
  muted: boolean;
  micEnabled: boolean;
  micStatusText: string | null;
  record: PersistentRecord;
  onSelectMode: (mode: GameMode) => void;
  onSelectBoss: (bossId: BossId) => void;
  onToggleMute: () => void;
  onToggleMic: () => void;
  onStart: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  mode,
  bossId,
  muted,
  micEnabled,
  micStatusText,
  record,
  onSelectMode,
  onSelectBoss,
  onToggleMute,
  onToggleMic,
  onStart,
}) => {
  const selectedBoss = BOSS_CONFIGS[bossId];

  return (
    <main className="relative min-h-screen w-full overflow-hidden bg-[#0b0c10] text-[#ede8dc] flex flex-col justify-between">
      {/* Generated Sengoku Key-Art Backdrop */}
      <div className="absolute inset-0 pointer-events-none">
        <img
          src="/src/assets/images/title_bg_1796745392611.jpg"
          alt="Moonlit Ashina courtyard at dusk"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-center opacity-85"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0b0c10]/95 via-[#0b0c10]/70 to-[#0b0c10]/25" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0b0c10]/90 via-transparent to-[#0b0c10]/55" />
      </div>

      {/* Top utility row */}
      <div className="relative z-10 flex items-center justify-end gap-2 px-6 pt-5 md:px-12">
        <button
          type="button"
          onClick={onToggleMic}
          aria-pressed={micEnabled}
          aria-label={micEnabled ? 'Disable Acoustic Clash Sensor' : 'Enable Acoustic Clash Sensor'}
          className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            micEnabled
              ? 'bg-[#9e2424]/85 border-[#d4a359] text-[#fff7ed]'
              : 'bg-[#12141b]/90 border-[#383b46] text-[#cbd5e1] hover:border-[#c89d54]'
          }`}
        >
          {micEnabled ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
          <span>{micEnabled ? 'Clash Mic On' : 'Clash Mic Off'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
          className="inline-flex items-center justify-center w-9 h-9 bg-[#12141b]/90 border border-[#383b46] text-[#ede8dc] hover:border-[#c89d54] transition-colors cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>

      {/* Main Left-Negative-Space Composition */}
      <div className="relative z-10 w-full max-w-[1280px] mx-auto px-6 md:px-12 py-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Third: Bespoke Crest, Display Lockup, Mode Switch & Primary CTA */}
        <section className="lg:col-span-6 flex flex-col items-start gap-5">
          <div className="flex items-center gap-4">
            <AshinaCrestSvg className="w-14 h-14 shrink-0" />
            <div>
              <p className="text-xs tracking-[0.22em] text-[#c89d54] font-medium">
                葦名剣戟 · SENGOKU LARP DUEL
              </p>
              <h1
                className="text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight text-[#f5f0e6] leading-[1.05]"
                style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
              >
                ASHINA BLADE
              </h1>
            </div>
          </div>

          <p className="text-sm sm:text-base text-[#c4bfb2] max-w-md leading-relaxed">
            Master posture, steel deflection, and Mikiri counters in real-time shadow duels or run
            live two-shinobi LARP bouts with acoustic sword-clash detection.
          </p>

          {/* Segmented Mode Selector */}
          <div
            role="group"
            aria-label="Game Mode"
            className="inline-flex items-center p-1 bg-[#12141b]/95 border border-[#2d303b]"
          >
            <button
              type="button"
              onClick={() => onSelectMode('duel')}
              className={`px-4 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'duel'
                  ? 'bg-[#9e2424] text-white'
                  : 'text-[#b6b1a5] hover:text-white'
              }`}
            >
              Solo Shadow-Duel
            </button>
            <button
              type="button"
              onClick={() => onSelectMode('larp')}
              className={`px-4 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'larp'
                  ? 'bg-[#9e2424] text-white'
                  : 'text-[#b6b1a5] hover:text-white'
              }`}
            >
              Live LARP Referee
            </button>
          </div>

          {micStatusText && (
            <p className="text-xs text-[#d4a359]">{micStatusText}</p>
          )}

          {/* Primary Start CTA */}
          <div className="flex flex-wrap items-center gap-5 pt-1">
            <button
              type="button"
              data-start="true"
              onClick={onStart}
              className="px-7 py-3.5 text-sm sm:text-base font-semibold tracking-wide bg-[#b92b27] hover:bg-[#cf342f] text-white border border-[#f0b865]/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {mode === 'duel' ? 'Begin Duel' : 'Open LARP Arena'}
            </button>

            {record.executions > 0 && (
              <div className="flex items-center gap-3 text-xs text-[#b6b1a5] tabular-nums">
                <span>Executions: {record.executions}</span>
                <span aria-hidden="true">·</span>
                <span>Best Streak: {record.bestStreak}</span>
                {record.fastestClearSec !== null && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Fastest: {record.fastestClearSec.toFixed(1)}s</span>
                  </>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Right Side: Rival / Boss Selection */}
        <section className="lg:col-span-6 flex flex-col gap-3" aria-label="Select Adversary">
          <div className="flex items-baseline justify-between border-b border-[#2d303b] pb-2">
            <h2
              className="text-sm tracking-[0.16em] text-[#c89d54] font-semibold"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              CHOOSE ADVERSARY
            </h2>
            <span className="text-xs text-[#9e9a8e]">
              {selectedBoss.deathblows} Deathblow Phases
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {BOSS_ORDER.map((id) => {
              const b = BOSS_CONFIGS[id];
              const active = id === bossId;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectBoss(id)}
                  aria-pressed={active}
                  className={`group text-left bg-[#12141b]/90 border transition-colors cursor-pointer flex flex-col overflow-hidden ${
                    active
                      ? 'border-[#d4a359] ring-1 ring-[#d4a359]/60'
                      : 'border-[#2b2e38] hover:border-[#6e6a5f]'
                  }`}
                >
                  <div className="aspect-square w-full overflow-hidden bg-[#0e1015] relative">
                    <img
                      src={b.portraitPath}
                      alt={b.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#12141b] via-transparent to-transparent" />
                  </div>
                  <div className="p-3 flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-sm font-semibold text-[#f5f0e6] truncate"
                        style={{ fontFamily: 'var(--font-display)' }}
                      >
                        {b.name}
                      </span>
                    </div>
                    <span className="text-xs text-[#a5a095] truncate">{b.subtitle}</span>
                    <div className="pt-1 flex items-center gap-2 text-[11px] text-[#c89d54] tabular-nums">
                      <span>{b.kanji}</span>
                      <span aria-hidden="true">·</span>
                      <span>{b.deathblows} Pips</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Bottom Safe-Margin Single Flat Control Hint */}
      <footer className="relative z-10 px-6 pb-4 md:px-12 text-center">
        <p className="text-xs text-[#9e9a8e] tracking-wide">
          A / D Step · J Deflect · K Strike · L Mikiri · Space Jump · E Shuriken · H Gourd · Esc Pause
        </p>
      </footer>
    </main>
  );
};
