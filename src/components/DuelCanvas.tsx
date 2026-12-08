import React, { useEffect, useRef } from 'react';
import { sekiroAudio } from '../audio/sekiroAudio';
import { BOSS_CONFIGS } from '../game/bosses';
import {
  ARENA_MAX_X,
  ARENA_MIN_X,
  createInitialDuelState,
  performResurrection,
  stepDuelSimulation,
} from '../game/combat';
import { BossId, DuelInput, DuelState, GamePhase } from '../game/types';

export interface HudSnapshot {
  playerHp: number;
  playerHpMax: number;
  playerHpGhost: number;
  playerPosture: number;
  playerPostureMax: number;
  playerGourds: number;
  playerEmblems: number;
  playerResurrections: number;
  playerAction: string;
  bossHp: number;
  bossHpMax: number;
  bossHpGhost: number;
  bossPosture: number;
  bossPostureMax: number;
  bossPipsRemaining: number;
  bossPipsTotal: number;
  bossPhase: 1 | 2;
  bossAction: string;
  calloutText: string | null;
  elapsedSec: number;
  perfectDeflects: number;
  blocks: number;
  mikiriCounters: number;
  sweepCounters: number;
  hitsTaken: number;
  resurrectionsUsed: number;
  deathblowsLanded: number;
  bestStreak: number;
  victory: boolean;
}

export type TouchActionType =
  | 'left'
  | 'right'
  | 'deflect'
  | 'attack'
  | 'mikiri'
  | 'jump'
  | 'prosthetic'
  | 'gourd'
  | 'resurrect';

export interface DuelCanvasProps {
  bossId: BossId;
  phase: GamePhase;
  runKey: number;
  micClashEnabled: boolean;
  onHudUpdate: (snap: HudSnapshot) => void;
  onPhaseChange: (next: GamePhase, finalSnap?: HudSnapshot) => void;
  actionDispatchRef: React.MutableRefObject<((action: TouchActionType, down: boolean) => void) | null>;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  gravity: number;
}

const PARTICLE_POOL_SIZE = 180;

function extractSnapshot(s: DuelState): HudSnapshot {
  return {
    playerHp: Math.round(s.player.hp),
    playerHpMax: s.player.hpMax,
    playerHpGhost: Math.round(s.player.hpGhost),
    playerPosture: Math.round(s.player.posture),
    playerPostureMax: s.player.postureMax,
    playerGourds: s.player.gourds,
    playerEmblems: s.player.emblems,
    playerResurrections: s.player.resurrections,
    playerAction: s.player.action,
    bossHp: Math.round(s.boss.hp),
    bossHpMax: s.boss.hpMax,
    bossHpGhost: Math.round(s.boss.hpGhost),
    bossPosture: Math.round(s.boss.posture),
    bossPostureMax: s.boss.postureMax,
    bossPipsRemaining: s.boss.pipsRemaining,
    bossPipsTotal: s.boss.pipsTotal,
    bossPhase: s.boss.phase,
    bossAction: s.boss.action,
    calloutText: s.calloutText,
    elapsedSec: s.stats.elapsedSec,
    perfectDeflects: s.stats.perfectDeflects,
    blocks: s.stats.blocks,
    mikiriCounters: s.stats.mikiriCounters,
    sweepCounters: s.stats.sweepCounters,
    hitsTaken: s.stats.hitsTaken,
    resurrectionsUsed: s.stats.resurrectionsUsed,
    deathblowsLanded: s.stats.deathblowsLanded,
    bestStreak: s.stats.bestStreak,
    victory: s.stats.victory,
  };
}

export const DuelCanvas: React.FC<DuelCanvasProps> = ({
  bossId,
  phase,
  runKey,
  micClashEnabled,
  onHudUpdate,
  onPhaseChange,
  actionDispatchRef,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const phaseRef = useRef<GamePhase>(phase);
  phaseRef.current = phase;
  const micRef = useRef<boolean>(micClashEnabled);
  micRef.current = micClashEnabled;

  const onHudUpdateRef = useRef(onHudUpdate);
  onHudUpdateRef.current = onHudUpdate;
  const onPhaseChangeRef = useRef(onPhaseChange);
  onPhaseChangeRef.current = onPhaseChange;

  const simRef = useRef<DuelState>(createInitialDuelState(bossId, phase));

  // Reset simulation whenever bossId or runKey changes
  useEffect(() => {
    simRef.current = createInitialDuelState(bossId, phaseRef.current);
    onHudUpdateRef.current(extractSnapshot(simRef.current));
  }, [bossId, runKey]);

  // Sync external pause/resume phase into simulation
  useEffect(() => {
    simRef.current.phase = phase;
  }, [phase]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Pre-allocated zero-GC particle ring buffer
    const pool: Particle[] = Array.from({ length: PARTICLE_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 0.4,
      size: 2,
      color: '#fbbf24',
      gravity: 400,
    }));
    let poolCursor = 0;

    const spawnBurst = (
      x: number,
      y: number,
      count: number,
      color: string,
      speedMin: number,
      speedMax: number,
      gravity = 500
    ) => {
      for (let i = 0; i < count; i++) {
        const p = pool[poolCursor];
        poolCursor = (poolCursor + 1) % PARTICLE_POOL_SIZE;
        const angle = -Math.PI + Math.random() * Math.PI * 2;
        const speed = speedMin + Math.random() * (speedMax - speedMin);
        p.active = true;
        p.x = x;
        p.y = y;
        p.vx = Math.cos(angle) * speed;
        p.vy = Math.sin(angle) * speed - 60;
        p.life = 0.22 + Math.random() * 0.28;
        p.maxLife = p.life;
        p.size = 2 + Math.random() * 2.8;
        p.color = color;
        p.gravity = gravity;
      }
    };

    // Ambient falling embers/petals (pre-allocated)
    const ambient = Array.from({ length: 28 }, (_, idx) => ({
      x: (idx * 137) % 1000,
      y: (idx * 89) % 500,
      vx: -18 - (idx % 5) * 7,
      vy: 16 + (idx % 4) * 9,
      size: 1.5 + (idx % 3),
    }));

    const heldKeys = new Set<string>();
    const touchHeld = new Set<TouchActionType>();
    const pendingEdges = {
      deflect: false,
      attack: false,
      mikiri: false,
      jump: false,
      prosthetic: false,
      gourd: false,
      resurrect: false,
    };

    actionDispatchRef.current = (action, down) => {
      if (down) {
        touchHeld.add(action);
        if (action === 'deflect') pendingEdges.deflect = true;
        if (action === 'attack') pendingEdges.attack = true;
        if (action === 'mikiri') pendingEdges.mikiri = true;
        if (action === 'jump') pendingEdges.jump = true;
        if (action === 'prosthetic') pendingEdges.prosthetic = true;
        if (action === 'gourd') pendingEdges.gourd = true;
        if (action === 'resurrect') pendingEdges.resurrect = true;
      } else {
        touchHeld.delete(action);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'playing') return;
      if (e.repeat) return;
      const code = e.code;
      heldKeys.add(code);
      if (code === 'KeyJ' || code === 'ShiftLeft' || code === 'ShiftRight') {
        pendingEdges.deflect = true;
      } else if (code === 'KeyK' || code === 'KeyF') {
        pendingEdges.attack = true;
      } else if (code === 'KeyL') {
        pendingEdges.mikiri = true;
      } else if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp') {
        e.preventDefault();
        pendingEdges.jump = true;
      } else if (code === 'KeyE') {
        pendingEdges.prosthetic = true;
      } else if (code === 'KeyH' || code === 'KeyQ') {
        pendingEdges.gourd = true;
      } else if (code === 'KeyR') {
        pendingEdges.resurrect = true;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      heldKeys.delete(e.code);
    };

    const clearInputs = () => {
      heldKeys.clear();
      touchHeld.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearInputs);
    document.addEventListener('visibilitychange', clearInputs);

    let width = container.clientWidth || 1280;
    let height = container.clientHeight || 720;

    const syncSize = () => {
      const rect = container.getBoundingClientRect();
      width = Math.max(320, rect.width);
      height = Math.max(320, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(container);

    let rafId = 0;
    let lastTime = performance.now();
    let hudSyncAccum = 0;
    let lastHudKey = '';

    const toScreenX = (worldX: number) =>
      ((worldX - ARENA_MIN_X) / (ARENA_MAX_X - ARENA_MIN_X)) * (width * 0.78) + width * 0.11;

    const drawFighter = (
      x: number,
      y: number,
      facing: 1 | -1,
      isBoss: boolean,
      action: string,
      elapsed: number,
      hitFlash: number,
      accent: string,
      moveKind?: string,
      perilous?: boolean,
      deathblowOpen?: boolean
    ) => {
      const groundY = height * 0.74;
      const sx = toScreenX(x);
      const sy = groundY - y * (height / 520);
      const scale = Math.min(width / 1200, height / 700) * 1.05;
      const clampedScale = Math.max(0.68, Math.min(1.28, scale));

      // Ground shadow
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      const shadowW = 34 * clampedScale * Math.max(0.4, 1 - y / 220);
      ctx.beginPath();
      ctx.ellipse(sx, groundY + 4, shadowW, 8 * clampedScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(facing * clampedScale, clampedScale);

      // Squash/stretch on jump or crouch
      let scaleX = 1;
      let scaleY = 1;
      let lean = 0;
      if (y > 8) {
        scaleX = 0.9;
        scaleY = 1.12;
      } else if (action === 'mikiri') {
        lean = 0.28;
        scaleX = 1.12;
        scaleY = 0.88;
      } else if (action === 'deathblow_open' || action === 'stagger' || action === 'resurrect_wait') {
        scaleX = 1.08;
        scaleY = 0.76;
      } else if (action === 'ko' || action === 'dead') {
        lean = -1.25;
      }
      ctx.rotate(lean);
      ctx.scale(scaleX, scaleY);

      const primaryBody = hitFlash > 0 ? '#ffffff' : isBoss ? '#1c1f26' : '#16181f';
      const trimColor = hitFlash > 0 ? '#fef3c7' : isBoss ? accent : '#c97b36';

      // Flowing scarf / haori cloth
      const wave = Math.sin(performance.now() * 0.008 + (isBoss ? 2 : 0)) * 7;
      ctx.fillStyle = trimColor;
      ctx.beginPath();
      ctx.moveTo(-10, -82);
      ctx.quadraticCurveTo(-36, -74 + wave, -56, -54 + wave * 1.4);
      ctx.quadraticCurveTo(-32, -52 + wave * 0.5, -8, -68);
      ctx.closePath();
      ctx.fill();

      // Legs (hakama)
      ctx.fillStyle = primaryBody;
      ctx.strokeStyle = '#0a0b0e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-16, -42);
      ctx.lineTo(-22, 0);
      ctx.lineTo(-6, 0);
      ctx.lineTo(0, -34);
      ctx.lineTo(10, 0);
      ctx.lineTo(24, 0);
      ctx.lineTo(16, -42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Torso / armor
      ctx.fillStyle = primaryBody;
      ctx.beginPath();
      ctx.roundRect(-16, -88, 32, 48, 5);
      ctx.fill();
      ctx.stroke();

      // Shoulder trim
      ctx.fillStyle = trimColor;
      ctx.fillRect(-17, -88, 34, 6);

      // Head & Helmet / Shinobi cowl
      ctx.fillStyle = hitFlash > 0 ? '#ffffff' : '#22252e';
      ctx.beginPath();
      ctx.arc(0, -102, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (isBoss) {
        // Samurai kabuto crest
        ctx.fillStyle = '#d4a359';
        ctx.beginPath();
        ctx.moveTo(-18, -112);
        ctx.quadraticCurveTo(0, -104, 18, -112);
        ctx.lineTo(11, -124);
        ctx.lineTo(0, -110);
        ctx.lineTo(-11, -124);
        ctx.closePath();
        ctx.fill();
      } else {
        // Wolf headband & scar
        ctx.fillStyle = '#c97b36';
        ctx.fillRect(-13, -108, 26, 4);
      }

      // Katana angle driven by combat state
      let bladeAngle = -0.35;
      let bladeLen = isBoss ? 86 : 74;
      if (action === 'deflect' || action === 'guard') {
        bladeAngle = -1.25;
      } else if (action === 'attack' || action === 'deathblow') {
        bladeAngle = -1.7 + Math.min(1, elapsed / 0.16) * 2.55;
      } else if (action === 'windup') {
        bladeAngle = moveKind === 'thrust' ? 0.05 : -2.25;
      } else if (action === 'active') {
        bladeAngle = moveKind === 'thrust' ? 0.02 : 0.72;
      } else if (action === 'gourd') {
        bladeAngle = 0.8;
      }

      // Draw katana
      ctx.save();
      ctx.translate(12, -70);
      ctx.rotate(bladeAngle);
      ctx.fillStyle =
        perilous && (action === 'windup' || action === 'active')
          ? '#ef4444'
          : action === 'deflect'
            ? '#fde68a'
            : '#e5e7eb';
      ctx.beginPath();
      ctx.moveTo(0, -2.2);
      ctx.lineTo(bladeLen, -1);
      ctx.lineTo(bladeLen + 7, 1);
      ctx.lineTo(0, 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#c89d54';
      ctx.fillRect(-3, -6, 4, 12);
      ctx.restore();

      // Sword slash smear arc on active attack
      if (
        action === 'attack' ||
        action === 'deathblow' ||
        (action === 'active' && moveKind !== 'thrust')
      ) {
        ctx.strokeStyle = perilous
          ? 'rgba(220, 38, 38, 0.85)'
          : 'rgba(248, 250, 252, 0.8)';
        ctx.lineWidth = perilous ? 6 : 4;
        ctx.beginPath();
        ctx.arc(14, -70, bladeLen * 0.92, -1.35, 0.75);
        ctx.stroke();
      }

      // Perilous thrust gleam
      if (perilous && action === 'active' && moveKind === 'thrust') {
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.9)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(20, -70);
        ctx.lineTo(bladeLen + 45, -70);
        ctx.stroke();
      }

      // Guard / Deflect shield shimmer
      if (action === 'deflect') {
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.75)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(16, -74, 34, -1.1, 1.1);
        ctx.stroke();
      } else if (action === 'guard') {
        ctx.strokeStyle = 'rgba(203, 213, 225, 0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(16, -74, 30, -0.9, 0.9);
        ctx.stroke();
      }

      ctx.restore();

      // Floating Deathblow crimson orb over staggered boss
      if (deathblowOpen) {
        const pulse = 1 + Math.sin(performance.now() * 0.015) * 0.16;
        ctx.save();
        ctx.translate(sx, sy - 76 * clampedScale);
        ctx.scale(pulse, pulse);
        ctx.fillStyle = 'rgba(185, 28, 28, 0.92)';
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Floating Perilous 危 Kanji above boss windup
      if (perilous && action === 'windup') {
        ctx.save();
        ctx.translate(sx, sy - 148 * clampedScale);
        ctx.font = '700 38px "Cinzel", Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ef4444';
        ctx.strokeStyle = '#0b0c10';
        ctx.lineWidth = 5;
        ctx.strokeText('危', 0, 0);
        ctx.fillText('危', 0, 0);
        ctx.restore();
      }
    };

    const tick = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      const state = simRef.current;

      if (phaseRef.current === 'playing' && micRef.current) {
        const { triggered } = sekiroAudio.sampleMicClash(0.4);
        if (triggered) {
          pendingEdges.deflect = true;
        }
      }

      if (phaseRef.current === 'playing') {
        const moveLeft =
          heldKeys.has('KeyA') || heldKeys.has('ArrowLeft') || touchHeld.has('left');
        const moveRight =
          heldKeys.has('KeyD') || heldKeys.has('ArrowRight') || touchHeld.has('right');
        const moveX: -1 | 0 | 1 =
          moveLeft && !moveRight ? -1 : moveRight && !moveLeft ? 1 : 0;

        const input: DuelInput = {
          moveX,
          deflectHeld:
            heldKeys.has('KeyJ') ||
            heldKeys.has('ShiftLeft') ||
            heldKeys.has('ShiftRight') ||
            touchHeld.has('deflect'),
          deflectPressed: pendingEdges.deflect,
          attackPressed: pendingEdges.attack,
          mikiriPressed: pendingEdges.mikiri,
          jumpPressed: pendingEdges.jump,
          jumpHeld:
            heldKeys.has('Space') ||
            heldKeys.has('KeyW') ||
            heldKeys.has('ArrowUp') ||
            touchHeld.has('jump'),
          prostheticPressed: pendingEdges.prosthetic,
          gourdPressed: pendingEdges.gourd,
          resurrectPressed: pendingEdges.resurrect,
        };

        pendingEdges.deflect = false;
        pendingEdges.attack = false;
        pendingEdges.mikiri = false;
        pendingEdges.jump = false;
        pendingEdges.prosthetic = false;
        pendingEdges.gourd = false;
        pendingEdges.resurrect = false;

        const prevPhase = state.phase;
        stepDuelSimulation(state, input, rawDt);

        for (const ev of state.events) {
          const ex = toScreenX(ev.x);
          const ey = height * 0.74 - ev.y * (height / 520);
          if (ev.type === 'deflect') {
            sekiroAudio.playDeflect();
            spawnBurst(ex, ey, 22, '#fbbf24', 180, 520, 600);
            spawnBurst(ex, ey, 8, '#fff7ed', 260, 620, 400);
          } else if (ev.type === 'block') {
            sekiroAudio.playBlock();
            spawnBurst(ex, ey, 9, '#cbd5e1', 100, 260, 500);
          } else if (ev.type === 'player_hit' || ev.type === 'boss_hit') {
            sekiroAudio.playHit();
            spawnBurst(ex, ey, 16, '#dc2626', 120, 380, 650);
          } else if (ev.type === 'perilous') {
            sekiroAudio.playPerilous();
          } else if (ev.type === 'mikiri') {
            sekiroAudio.playMikiri();
            spawnBurst(ex, ey, 26, '#f59e0b', 200, 540, 480);
          } else if (ev.type === 'sweep_jump') {
            sekiroAudio.playDeflect();
            spawnBurst(ex, ey, 20, '#fbbf24', 180, 460, 480);
          } else if (ev.type === 'deathblow' || ev.type === 'shinobi_execution') {
            sekiroAudio.playDeathblow();
            spawnBurst(ex, ey, 34, '#dc2626', 160, 620, 360);
          } else if (ev.type === 'gourd') {
            sekiroAudio.playGourd();
            spawnBurst(ex, ey, 14, '#6ee7b7', 70, 200, -120);
          } else if (ev.type === 'shuriken') {
            sekiroAudio.playShuriken();
          } else if (ev.type === 'swing') {
            sekiroAudio.playSwing();
          } else if (ev.type === 'resurrect') {
            sekiroAudio.playGourd();
            spawnBurst(ex, ey, 26, '#fda4af', 110, 380, -90);
          }
        }

        if (prevPhase === 'playing' && state.phase === 'gameover') {
          const finalSnap = extractSnapshot(state);
          onHudUpdateRef.current(finalSnap);
          onPhaseChangeRef.current('gameover', finalSnap);
        }

        hudSyncAccum += dt;
        const hudKey = `${Math.round(state.player.hp)}:${Math.round(
          state.player.posture
        )}:${state.player.gourds}:${state.player.emblems}:${state.player.resurrections}:${
          state.player.action
        }:${Math.round(state.boss.hp)}:${Math.round(state.boss.posture)}:${
          state.boss.pipsRemaining
        }:${state.boss.action}:${state.calloutText ?? ''}`;
        if (hudSyncAccum >= 0.08 || hudKey !== lastHudKey) {
          hudSyncAccum = 0;
          lastHudKey = hudKey;
          onHudUpdateRef.current(extractSnapshot(state));
        }
      }

      // Render Arena foreground onto transparent canvas
      ctx.clearRect(0, 0, width, height);

      const shakeMag = state.trauma * state.trauma * 14;
      const shakeX = (Math.random() * 2 - 1) * shakeMag;
      const shakeY = (Math.random() * 2 - 1) * shakeMag;

      ctx.save();
      ctx.translate(shakeX, shakeY);

      const groundY = height * 0.74;
      ctx.strokeStyle = 'rgba(214, 195, 150, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(width * 0.06, groundY + 4);
      ctx.lineTo(width * 0.94, groundY + 4);
      ctx.stroke();

      // Ambient embers / rain
      ctx.fillStyle = 'rgba(235, 168, 92, 0.45)';
      for (const a of ambient) {
        a.x = (a.x + a.vx * dt + 1000) % 1000;
        a.y = (a.y + a.vy * dt + 500) % 500;
        ctx.fillRect((a.x / 1000) * width, (a.y / 500) * height, a.size, a.size);
      }

      const cfg = BOSS_CONFIGS[state.bossId];
      const bossMove = state.boss.currentMoveId
        ? cfg.moves[state.boss.currentMoveId]
        : null;

      drawFighter(
        state.boss.x,
        state.boss.y,
        state.boss.facing,
        true,
        state.boss.action,
        state.boss.actionElapsed,
        state.boss.hitFlashTimer,
        cfg.accentHex,
        bossMove?.kind,
        bossMove?.perilous,
        state.boss.action === 'deathblow_open'
      );

      drawFighter(
        state.player.x,
        state.player.y,
        state.player.facing,
        false,
        state.player.action,
        state.player.actionElapsed,
        state.player.hitFlashTimer,
        '#c97b36'
      );

      for (const proj of state.projectiles) {
        const px = toScreenX(proj.x);
        const py = groundY - proj.y * (height / 520);
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(now * 0.025);
        ctx.fillStyle = proj.owner === 'player' ? '#e5e7eb' : '#fbbf24';
        ctx.beginPath();
        ctx.moveTo(0, -7);
        ctx.lineTo(7, 0);
        ctx.lineTo(0, 7);
        ctx.lineTo(-7, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      for (const p of pool) {
        if (!p.active) continue;
        p.life -= dt;
        if (p.life <= 0) {
          p.active = false;
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += p.gravity * dt;
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size * 1.4);
      }
      ctx.globalAlpha = 1;

      ctx.restore();

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearInputs);
      document.removeEventListener('visibilitychange', clearInputs);
      actionDispatchRef.current = null;
    };
  }, [actionDispatchRef]);

  return (
    <div
      ref={containerRef}
      data-testid="duel-arena-canvas-wrap"
      className="fixed inset-0 overflow-hidden bg-[#0b0c10]"
    >
      <img
        src="/src/assets/images/arena_keep_1796745393868.jpg"
        alt="Ashina Keep twilight rooftop"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-[#090a0e]/55 via-[#090a0e]/25 to-[#090a0e]/80 pointer-events-none"
      />
      <canvas
        ref={canvasRef}
        data-testid="duel-canvas"
        className="relative block w-full h-full"
        tabIndex={0}
        aria-label="Ashina Blade Duel Arena"
      />
    </div>
  );
};
