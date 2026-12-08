import { BOSS_CONFIGS } from './bosses';
import {
  AttackKind,
  BossConfig,
  BossId,
  BossMove,
  DuelInput,
  DuelState,
  PlayerAction,
} from './types';

export const ARENA_MIN_X = 80;
export const ARENA_MAX_X = 920;
export const DEFLECT_WINDOW_SEC = 0.21;
export const PLAYER_STRIKE_REACH = 148;
export const PLAYER_MOVE_SPEED = 290;
export const JUMP_VELOCITY = 550;
export const GRAVITY = 1480;

export function clampDt(rawDt: number): number {
  if (!Number.isFinite(rawDt) || rawDt < 0) return 0;
  return Math.min(rawDt, 0.05);
}

/**
 * Authentic Sekiro posture regeneration:
 * Posture recovers quickly at full vitality, slows sharply as vitality drops,
 * and recovers faster when holding guard.
 */
export function calculatePostureRegen(
  hp: number,
  hpMax: number,
  isGuarding: boolean,
  baseRate: number
): number {
  const ratio = Math.max(0, Math.min(1, hp / Math.max(1, hpMax)));
  let vitalityFactor = 1.0;
  if (ratio < 0.25) vitalityFactor = 0.25;
  else if (ratio < 0.5) vitalityFactor = 0.48;
  else if (ratio < 0.75) vitalityFactor = 0.75;
  return baseRate * vitalityFactor * (isGuarding ? 1.65 : 1.0);
}

export interface ClashParams {
  attackKind: AttackKind;
  perilous: boolean;
  damage: number;
  postureDamage: number;
  playerAction: PlayerAction;
  playerActionElapsed: number;
  playerY: number;
}

export type ClashOutcome =
  | 'mikiri'
  | 'jump_evade'
  | 'perfect_deflect'
  | 'block'
  | 'hit';

export function resolveClash(params: ClashParams): ClashOutcome {
  const {
    attackKind,
    perilous,
    playerAction,
    playerActionElapsed,
    playerY,
  } = params;

  if (attackKind === 'thrust' && playerAction === 'mikiri') {
    return 'mikiri';
  }

  if (attackKind === 'sweep' && playerY > 24) {
    return 'jump_evade';
  }

  if (perilous) {
    // Perilous thrusts/sweeps cannot be blocked or normally deflected cleanly here
    return 'hit';
  }

  if (
    playerAction === 'deflect' &&
    playerActionElapsed <= DEFLECT_WINDOW_SEC
  ) {
    return 'perfect_deflect';
  }

  if (playerAction === 'deflect' || playerAction === 'guard') {
    return 'block';
  }

  return 'hit';
}

export function createInitialDuelState(
  bossId: BossId,
  phase: DuelState['phase'] = 'playing'
): DuelState {
  const cfg = BOSS_CONFIGS[bossId];
  return {
    phase,
    bossId,
    player: {
      x: 310,
      y: 0,
      vx: 0,
      vy: 0,
      facing: 1,
      hp: 140,
      hpMax: 140,
      hpGhost: 140,
      posture: 0,
      postureMax: 120,
      gourds: 3,
      gourdsMax: 3,
      emblems: 6,
      emblemsMax: 6,
      resurrections: 2,
      resurrectionsMax: 2,
      action: 'idle',
      actionTimer: 0,
      actionElapsed: 0,
      actionHitApplied: false,
      hitFlashTimer: 0,
      invulnTimer: 0,
      coyoteTimer: 0,
      bufferedAction: null,
      bufferTimer: 0,
    },
    boss: {
      id: bossId,
      x: 690,
      y: 0,
      vx: 0,
      vy: 0,
      facing: -1,
      hp: cfg.hpMax,
      hpMax: cfg.hpMax,
      hpGhost: cfg.hpMax,
      posture: 0,
      postureMax: cfg.postureMax,
      pipsRemaining: cfg.deathblows,
      pipsTotal: cfg.deathblows,
      phase: 1,
      action: 'idle',
      actionTimer: 0,
      actionElapsed: 0,
      currentMoveId: null,
      moveHitResolved: false,
      hitFlashTimer: 0,
      aiCooldown: 0.75,
      strafeDir: 1,
    },
    projectiles: [],
    nextProjectileId: 1,
    hitstopTimer: 0,
    trauma: 0,
    calloutText: null,
    calloutTimer: 0,
    stats: {
      elapsedSec: 0,
      perfectDeflects: 0,
      blocks: 0,
      mikiriCounters: 0,
      sweepCounters: 0,
      hitsTaken: 0,
      resurrectionsUsed: 0,
      deathblowsLanded: 0,
      currentStreak: 0,
      bestStreak: 0,
      victory: false,
    },
    events: [],
    outcomeBeatTimer: 0,
  };
}

function clampX(x: number): number {
  return Math.max(ARENA_MIN_X, Math.min(ARENA_MAX_X, x));
}

function canAcceptAction(action: PlayerAction): boolean {
  return (
    action === 'idle' ||
    action === 'move' ||
    action === 'guard' ||
    action === 'deflect'
  );
}

function pickBossMove(cfg: BossConfig, state: DuelState, dist: number): BossMove {
  const poolIds =
    state.boss.phase === 2 ? cfg.phase2MoveIds : cfg.openingMoveIds;
  if (cfg.policy === 'phantom_kiter' && dist > 230) {
    return cfg.moves.kunai_throw ?? cfg.moves[poolIds[0]];
  }
  const index = Math.floor(
    Math.abs(Math.sin(state.stats.elapsedSec * 7.31 + state.boss.hp * 0.17)) *
      poolIds.length
  ) % poolIds.length;
  return cfg.moves[poolIds[index]];
}

function applyEnemyPostureBreak(state: DuelState, dmgX: number) {
  state.boss.posture = state.boss.postureMax;
  state.boss.action = 'deathblow_open';
  state.boss.actionTimer = 2.6;
  state.boss.actionElapsed = 0;
  state.boss.currentMoveId = null;
  state.hitstopTimer = Math.max(state.hitstopTimer, 0.08);
  state.trauma = Math.min(1, state.trauma + 0.55);
  state.calloutText = 'DEATHBLOW [K]';
  state.calloutTimer = 2.0;
  state.events.push({ type: 'posture_break', x: dmgX, y: 80, label: 'POSTURE BROKEN' });
}

function executeDeathblowOnBoss(state: DuelState, cfg: BossConfig) {
  state.boss.pipsRemaining = Math.max(0, state.boss.pipsRemaining - 1);
  state.stats.deathblowsLanded += 1;
  state.hitstopTimer = 0.09;
  state.trauma = 0.78;
  state.events.push({
    type: 'deathblow',
    x: state.boss.x,
    y: 85,
    label: 'DEATHBLOW',
  });

  if (state.boss.pipsRemaining <= 0) {
    state.boss.hp = 0;
    state.boss.action = 'ko';
    state.boss.actionTimer = 0.65;
    state.outcomeBeatTimer = 0.55;
    state.calloutText = 'SHINOBI EXECUTION';
    state.calloutTimer = 2.5;
    state.stats.victory = true;
    state.events.push({
      type: 'shinobi_execution',
      x: state.boss.x,
      y: 110,
      label: '忍殺 · SHINOBI EXECUTION',
    });
  } else {
    state.boss.phase = 2;
    state.boss.hp = state.boss.hpMax;
    state.boss.hpGhost = state.boss.hpMax;
    state.boss.posture = 0;
    state.boss.action = 'phase_shift';
    state.boss.actionTimer = 0.75;
    state.boss.aiCooldown = 0.5;
    state.calloutText = 'PHASE II';
    state.calloutTimer = 1.4;
  }
}

function triggerPlayerDown(state: DuelState) {
  state.player.hp = 0;
  state.stats.currentStreak = 0;
  if (state.player.resurrections > 0) {
    state.player.action = 'resurrect_wait';
    state.player.actionTimer = 4.5;
    state.player.actionElapsed = 0;
    state.calloutText = 'RESURRECT [R]';
    state.calloutTimer = 4.5;
    state.events.push({
      type: 'player_down',
      x: state.player.x,
      y: 60,
      label: 'SHADOWS DIE TWICE',
    });
  } else {
    state.player.action = 'dead';
    state.outcomeBeatTimer = 0.6;
    state.calloutText = 'DEATH';
    state.calloutTimer = 2.0;
    state.stats.victory = false;
    state.events.push({
      type: 'player_down',
      x: state.player.x,
      y: 60,
      label: '死 · DEATH',
    });
  }
}

export function performResurrection(state: DuelState): DuelState {
  if (state.player.action !== 'resurrect_wait' || state.player.resurrections <= 0) {
    return state;
  }
  state.player.resurrections -= 1;
  state.stats.resurrectionsUsed += 1;
  state.player.hp = Math.round(state.player.hpMax * 0.55);
  state.player.hpGhost = state.player.hp;
  state.player.posture = 0;
  state.player.action = 'idle';
  state.player.invulnTimer = 0.85;
  state.boss.aiCooldown = Math.max(state.boss.aiCooldown, 0.75);
  state.calloutText = 'RETURNED FROM DEATH';
  state.calloutTimer = 1.2;
  state.trauma = 0.45;
  state.events.push({
    type: 'resurrect',
    x: state.player.x,
    y: 75,
    label: '回生 · RESURRECT',
  });
  return state;
}

export function stepDuelSimulation(
  state: DuelState,
  input: DuelInput,
  rawDt: number
): DuelState {
  const dt = clampDt(rawDt);
  state.events = [];

  if (state.phase !== 'playing') {
    return state;
  }

  // Always decay trauma, hit flashes, and ghost bars smoothly in real dt
  state.trauma = Math.max(0, state.trauma - dt * 1.9);
  state.player.hitFlashTimer = Math.max(0, state.player.hitFlashTimer - dt);
  state.boss.hitFlashTimer = Math.max(0, state.boss.hitFlashTimer - dt);
  if (state.calloutTimer > 0) {
    state.calloutTimer = Math.max(0, state.calloutTimer - dt);
    if (state.calloutTimer === 0) state.calloutText = null;
  }
  state.player.hpGhost += (state.player.hp - state.player.hpGhost) * Math.min(1, dt * 5);
  state.boss.hpGhost += (state.boss.hp - state.boss.hpGhost) * Math.min(1, dt * 5);

  if (state.hitstopTimer > 0) {
    state.hitstopTimer = Math.max(0, state.hitstopTimer - dt);
    return state;
  }

  // Outcome beat countdown -> gameover
  if (state.outcomeBeatTimer > 0) {
    state.outcomeBeatTimer = Math.max(0, state.outcomeBeatTimer - dt);
    if (state.outcomeBeatTimer === 0) {
      state.phase = 'gameover';
    }
    return state;
  }

  const cfg = BOSS_CONFIGS[state.bossId];
  state.stats.elapsedSec += dt;

  // Handle Resurrection Wait
  if (state.player.action === 'resurrect_wait') {
    if (input.resurrectPressed) {
      return performResurrection(state);
    }
    state.player.actionTimer -= dt;
    if (state.player.actionTimer <= 0) {
      state.player.action = 'dead';
      state.outcomeBeatTimer = 0.45;
      state.calloutText = 'DEATH';
      state.calloutTimer = 1.5;
      state.stats.victory = false;
    }
    return state;
  }

  // Buffer inputs (0.12s)
  if (input.attackPressed) {
    state.player.bufferedAction = 'attack';
    state.player.bufferTimer = 0.12;
  } else if (input.deflectPressed) {
    state.player.bufferedAction = 'deflect';
    state.player.bufferTimer = 0.12;
  } else if (input.mikiriPressed) {
    state.player.bufferedAction = 'mikiri';
    state.player.bufferTimer = 0.12;
  } else if (input.jumpPressed) {
    state.player.bufferedAction = 'jump';
    state.player.bufferTimer = 0.12;
  } else if (input.prostheticPressed) {
    state.player.bufferedAction = 'prosthetic';
    state.player.bufferTimer = 0.12;
  } else if (input.gourdPressed) {
    state.player.bufferedAction = 'gourd';
    state.player.bufferTimer = 0.12;
  } else if (state.player.bufferTimer > 0) {
    state.player.bufferTimer = Math.max(0, state.player.bufferTimer - dt);
    if (state.player.bufferTimer === 0) state.player.bufferedAction = null;
  }

  // Player coyote time & invulnerability
  if (state.player.y <= 0.1) state.player.coyoteTimer = 0.1;
  else state.player.coyoteTimer = Math.max(0, state.player.coyoteTimer - dt);
  state.player.invulnTimer = Math.max(0, state.player.invulnTimer - dt);

  // Facing toward boss when neutral
  if (canAcceptAction(state.player.action)) {
    state.player.facing = state.boss.x >= state.player.x ? 1 : -1;
  }

  // Consume buffered player actions
  const buffered = state.player.bufferedAction;
  if (buffered && canAcceptAction(state.player.action)) {
    const distToBoss = Math.abs(state.boss.x - state.player.x);
    if (buffered === 'attack') {
      state.player.bufferedAction = null;
      if (state.boss.action === 'deathblow_open' && distToBoss <= 190) {
        state.player.action = 'deathblow';
        state.player.actionTimer = 0.42;
        state.player.actionElapsed = 0;
        state.player.x = clampX(state.boss.x - state.player.facing * 72);
        executeDeathblowOnBoss(state, cfg);
      } else if (state.player.y > 20) {
        state.player.action = 'air_kick';
        state.player.actionTimer = 0.28;
        state.player.actionElapsed = 0;
        state.player.actionHitApplied = false;
      } else {
        state.player.action = 'attack';
        state.player.actionTimer = 0.36;
        state.player.actionElapsed = 0;
        state.player.actionHitApplied = false;
        state.events.push({ type: 'swing', x: state.player.x, y: 75 });
      }
    } else if (buffered === 'deflect') {
      state.player.bufferedAction = null;
      state.player.action = 'deflect';
      state.player.actionTimer = DEFLECT_WINDOW_SEC;
      state.player.actionElapsed = 0;
    } else if (buffered === 'mikiri' && state.player.y <= 2) {
      state.player.bufferedAction = null;
      state.player.action = 'mikiri';
      state.player.actionTimer = 0.36;
      state.player.actionElapsed = 0;
      state.player.actionHitApplied = false;
      state.player.vx = state.player.facing * 430;
    } else if (buffered === 'jump' && (state.player.y <= 1 || state.player.coyoteTimer > 0)) {
      state.player.bufferedAction = null;
      state.player.vy = JUMP_VELOCITY;
      state.player.y = 1;
      state.player.coyoteTimer = 0;
    } else if (buffered === 'prosthetic' && state.player.emblems > 0) {
      state.player.bufferedAction = null;
      state.player.emblems -= 1;
      state.player.action = 'prosthetic';
      state.player.actionTimer = 0.24;
      state.player.actionElapsed = 0;
      state.projectiles.push({
        id: state.nextProjectileId++,
        owner: 'player',
        x: state.player.x + state.player.facing * 40,
        y: state.player.y + 72,
        vx: state.player.facing * 880,
        damage: 10,
        postureDamage: 18,
        active: true,
      });
      state.events.push({ type: 'shuriken', x: state.player.x, y: 75 });
    } else if (buffered === 'gourd' && state.player.gourds > 0 && state.player.y <= 1) {
      state.player.bufferedAction = null;
      state.player.gourds -= 1;
      state.player.action = 'gourd';
      state.player.actionTimer = 0.52;
      state.player.actionElapsed = 0;
      state.player.actionHitApplied = false;
    }
  }

  // Guard state transition while holding deflect key
  if (state.player.action === 'deflect') {
    state.player.actionElapsed += dt;
    if (state.player.actionElapsed >= DEFLECT_WINDOW_SEC) {
      state.player.action = input.deflectHeld ? 'guard' : 'idle';
    }
  } else if (state.player.action === 'guard') {
    if (!input.deflectHeld) {
      state.player.action = 'idle';
    }
  } else if (
    state.player.action === 'attack' ||
    state.player.action === 'air_kick' ||
    state.player.action === 'mikiri' ||
    state.player.action === 'prosthetic' ||
    state.player.action === 'gourd' ||
    state.player.action === 'stagger' ||
    state.player.action === 'hurt' ||
    state.player.action === 'deathblow'
  ) {
    state.player.actionElapsed += dt;
    state.player.actionTimer -= dt;

    // Gourd heals partway through sip
    if (
      state.player.action === 'gourd' &&
      !state.player.actionHitApplied &&
      state.player.actionElapsed >= 0.28
    ) {
      state.player.actionHitApplied = true;
      state.player.hp = Math.min(state.player.hpMax, state.player.hp + 62);
      state.player.posture = Math.max(0, state.player.posture - 25);
      state.events.push({ type: 'gourd', x: state.player.x, y: 80, label: '+HP' });
    }

    // Player melee attack active frame
    if (
      (state.player.action === 'attack' || state.player.action === 'air_kick') &&
      !state.player.actionHitApplied &&
      state.player.actionElapsed >= 0.1
    ) {
      const dist = Math.abs(state.boss.x - state.player.x);
      if (dist <= PLAYER_STRIKE_REACH && state.boss.action !== 'ko') {
        state.player.actionHitApplied = true;
        const bossMove = state.boss.currentMoveId
          ? cfg.moves[state.boss.currentMoveId]
          : null;

        if (
          state.player.action === 'air_kick' &&
          bossMove &&
          bossMove.kind === 'sweep'
        ) {
          // Jump sweep punish!
          state.boss.posture += 56;
          state.boss.hp = Math.max(1, state.boss.hp - 18);
          state.boss.hitFlashTimer = 0.08;
          state.hitstopTimer = 0.06;
          state.trauma = Math.min(1, state.trauma + 0.42);
          state.stats.sweepCounters += 1;
          state.stats.currentStreak += 1;
          state.stats.bestStreak = Math.max(
            state.stats.bestStreak,
            state.stats.currentStreak
          );
          state.calloutText = 'SWEEP COUNTER';
          state.calloutTimer = 0.9;
          state.events.push({
            type: 'sweep_jump',
            x: state.boss.x,
            y: 80,
            label: 'SWEEP COUNTER',
          });
          if (state.boss.posture >= state.boss.postureMax) {
            applyEnemyPostureBreak(state, state.boss.x);
          }
        } else if (
          state.boss.action === 'idle' ||
          state.boss.action === 'approach' ||
          state.boss.action === 'retreat'
        ) {
          // Boss guards most neutral hits, taking posture damage + minor chip
          state.boss.action = 'guard';
          state.boss.actionTimer = 0.28;
          state.boss.posture += 20;
          state.boss.hp = Math.max(1, state.boss.hp - 8);
          state.boss.hitFlashTimer = 0.05;
          state.hitstopTimer = 0.03;
          state.trauma = Math.min(1, state.trauma + 0.18);
          state.events.push({ type: 'block', x: state.boss.x, y: 78 });
          if (state.boss.posture >= state.boss.postureMax) {
            applyEnemyPostureBreak(state, state.boss.x);
          }
        } else if (
          state.boss.action === 'recovery' ||
          state.boss.action === 'stagger' ||
          state.boss.action === 'windup'
        ) {
          // Direct vitality hit!
          const dmg = 22;
          state.boss.hp = Math.max(0, state.boss.hp - dmg);
          state.boss.posture += 26;
          state.boss.hitFlashTimer = 0.07;
          state.hitstopTimer = 0.045;
          state.trauma = Math.min(1, state.trauma + 0.25);
          state.events.push({ type: 'boss_hit', x: state.boss.x, y: 78 });
          if (state.boss.hp <= 0 || state.boss.posture >= state.boss.postureMax) {
            applyEnemyPostureBreak(state, state.boss.x);
          }
        }
      }
    }

    if (state.player.actionTimer <= 0) {
      state.player.action = input.deflectHeld ? 'guard' : 'idle';
      state.player.vx = 0;
    }
  }

  // Horizontal movement when neutral or guarding slowly
  if (state.player.action === 'idle' || state.player.action === 'move') {
    state.player.vx = input.moveX * PLAYER_MOVE_SPEED;
    state.player.action = input.moveX !== 0 ? 'move' : 'idle';
  } else if (state.player.action === 'guard') {
    state.player.vx = input.moveX * PLAYER_MOVE_SPEED * 0.42;
  }

  // Variable jump cut
  if (!input.jumpHeld && state.player.vy > 140) {
    state.player.vy *= 0.65;
  }

  // Integrate player position
  state.player.x = clampX(state.player.x + state.player.vx * dt);
  if (state.player.y > 0 || state.player.vy !== 0) {
    state.player.y += state.player.vy * dt;
    state.player.vy -= GRAVITY * dt;
    if (state.player.y <= 0) {
      state.player.y = 0;
      state.player.vy = 0;
    }
  }

  // Player posture regeneration when not staggered or taking a hit
  if (
    state.player.action === 'idle' ||
    state.player.action === 'move' ||
    state.player.action === 'guard'
  ) {
    const regen = calculatePostureRegen(
      state.player.hp,
      state.player.hpMax,
      state.player.action === 'guard',
      18
    );
    state.player.posture = Math.max(0, state.player.posture - regen * dt);
  }

  // Boss AI & simulation
  const boss = state.boss;
  const dist = Math.abs(boss.x - state.player.x);
  const dirToPlayer: 1 | -1 = state.player.x >= boss.x ? 1 : -1;

  if (boss.action === 'idle' || boss.action === 'approach' || boss.action === 'retreat') {
    boss.facing = dirToPlayer;
    boss.aiCooldown = Math.max(0, boss.aiCooldown - dt);

    // Policy-driven spacing
    if (cfg.policy === 'phantom_kiter' && dist < 130 && boss.aiCooldown > 0.15) {
      boss.action = 'retreat';
      boss.vx = -dirToPlayer * cfg.moveSpeed;
    } else if (dist > cfg.preferredRange) {
      boss.action = 'approach';
      boss.vx = dirToPlayer * cfg.moveSpeed;
    } else if (dist < cfg.preferredRange - 45) {
      boss.action = 'retreat';
      boss.vx = -dirToPlayer * cfg.moveSpeed * 0.55;
    } else {
      boss.action = 'idle';
      boss.vx = 0;
    }

    // Regenerate boss posture when calm
    const bossRegen = calculatePostureRegen(
      boss.hp,
      boss.hpMax,
      false,
      cfg.postureRegen
    );
    boss.posture = Math.max(0, boss.posture - bossRegen * dt);

    // Initiate attack when cooldown expires
    if (boss.aiCooldown <= 0) {
      const move = pickBossMove(cfg, state, dist);
      boss.currentMoveId = move.id;
      boss.action = 'windup';
      boss.actionTimer = move.windup;
      boss.actionElapsed = 0;
      boss.moveHitResolved = false;
      boss.vx = 0;
      if (move.perilous) {
        state.calloutText =
          move.kind === 'thrust' ? '危 THRUST · MIKIRI [L]' : '危 SWEEP · JUMP [SPACE]';
        state.calloutTimer = move.windup + 0.15;
        state.events.push({
          type: 'perilous',
          x: boss.x,
          y: 120,
          label: move.kind === 'thrust' ? '危 突' : '危 払',
        });
      }
    }
  } else if (boss.action === 'windup') {
    boss.actionElapsed += dt;
    boss.actionTimer -= dt;
    boss.facing = dirToPlayer;
    if (boss.actionTimer <= 0 && boss.currentMoveId) {
      const move = cfg.moves[boss.currentMoveId];
      boss.action = 'active';
      boss.actionTimer = move.active;
      boss.actionElapsed = 0;
      boss.moveHitResolved = false;
      boss.vx = boss.facing * move.lungeSpeed;
      if (move.kind === 'kunai') {
        state.projectiles.push({
          id: state.nextProjectileId++,
          owner: 'boss',
          x: boss.x + boss.facing * 40,
          y: 72,
          vx: boss.facing * 690,
          damage: move.damage,
          postureDamage: move.postureDamage,
          active: true,
        });
        boss.moveHitResolved = true;
      } else {
        state.events.push({ type: 'swing', x: boss.x, y: 78 });
      }
    }
  } else if (boss.action === 'active') {
    boss.actionElapsed += dt;
    boss.actionTimer -= dt;
    const move = boss.currentMoveId ? cfg.moves[boss.currentMoveId] : null;

    if (
      move &&
      !boss.moveHitResolved &&
      move.kind !== 'kunai' &&
      Math.abs(boss.x - state.player.x) <= move.reach
    ) {
      boss.moveHitResolved = true;
      const outcome = resolveClash({
        attackKind: move.kind,
        perilous: move.perilous,
        damage: move.damage,
        postureDamage: move.postureDamage,
        playerAction: state.player.action,
        playerActionElapsed: state.player.actionElapsed,
        playerY: state.player.y,
      });

      if (outcome === 'mikiri') {
        boss.posture += 64;
        boss.action = 'stagger';
        boss.actionTimer = 0.65;
        boss.currentMoveId = null;
        boss.hitFlashTimer = 0.08;
        state.hitstopTimer = 0.075;
        state.trauma = Math.min(1, state.trauma + 0.5);
        state.stats.mikiriCounters += 1;
        state.stats.currentStreak += 1;
        state.stats.bestStreak = Math.max(
          state.stats.bestStreak,
          state.stats.currentStreak
        );
        state.calloutText = 'MIKIRI COUNTER';
        state.calloutTimer = 0.9;
        state.events.push({
          type: 'mikiri',
          x: (boss.x + state.player.x) / 2,
          y: 75,
          label: '見切り · MIKIRI',
        });
        if (boss.posture >= boss.postureMax) {
          applyEnemyPostureBreak(state, boss.x);
        }
      } else if (outcome === 'jump_evade') {
        state.calloutText = 'SWEEP EVADED';
        state.calloutTimer = 0.55;
      } else if (outcome === 'perfect_deflect') {
        boss.posture += move.postureDamage * 1.15;
        state.player.posture = Math.min(
          state.player.postureMax - 1,
          state.player.posture + move.postureDamage * 0.25
        );
        state.player.hitFlashTimer = 0.04;
        boss.hitFlashTimer = 0.05;
        state.hitstopTimer = 0.055;
        state.trauma = Math.min(1, state.trauma + 0.32);
        state.stats.perfectDeflects += 1;
        state.stats.currentStreak += 1;
        state.stats.bestStreak = Math.max(
          state.stats.bestStreak,
          state.stats.currentStreak
        );
        state.events.push({
          type: 'deflect',
          x: (boss.x + state.player.x) / 2,
          y: 82,
        });
        if (boss.posture >= boss.postureMax) {
          applyEnemyPostureBreak(state, boss.x);
        }
      } else if (outcome === 'block') {
        state.player.posture += move.postureDamage;
        state.player.hp = Math.max(0, state.player.hp - Math.round(move.damage * 0.12));
        state.hitstopTimer = 0.03;
        state.trauma = Math.min(1, state.trauma + 0.18);
        state.stats.blocks += 1;
        state.stats.currentStreak = 0;
        state.events.push({
          type: 'block',
          x: (boss.x + state.player.x) / 2,
          y: 78,
        });
        if (state.player.posture >= state.player.postureMax) {
          state.player.posture = state.player.postureMax;
          state.player.action = 'stagger';
          state.player.actionTimer = 0.72;
          state.player.actionElapsed = 0;
          state.calloutText = 'POSTURE BROKEN';
          state.calloutTimer = 0.9;
        }
      } else if (state.player.invulnTimer <= 0) {
        state.player.hp = Math.max(0, state.player.hp - move.damage);
        state.player.posture = Math.min(
          state.player.postureMax,
          state.player.posture + move.postureDamage * 0.85
        );
        state.player.hitFlashTimer = 0.1;
        state.player.invulnTimer = 0.28;
        state.player.action = 'hurt';
        state.player.actionTimer = 0.34;
        state.player.actionElapsed = 0;
        state.player.vx = boss.facing * 210;
        state.hitstopTimer = 0.06;
        state.trauma = Math.min(1, state.trauma + 0.45);
        state.stats.hitsTaken += 1;
        state.stats.currentStreak = 0;
        state.events.push({
          type: 'player_hit',
          x: state.player.x,
          y: 75,
        });
        if (state.player.hp <= 0) {
          triggerPlayerDown(state);
        }
      }
    }

    if (boss.action === 'active' && boss.actionTimer <= 0) {
      if (move?.comboNextId && cfg.moves[move.comboNextId]) {
        const nextMove = cfg.moves[move.comboNextId];
        boss.currentMoveId = nextMove.id;
        boss.action = 'windup';
        boss.actionTimer = nextMove.windup;
        boss.actionElapsed = 0;
        boss.moveHitResolved = false;
        boss.vx = 0;
        if (nextMove.perilous) {
          state.calloutText =
            nextMove.kind === 'thrust'
              ? '危 THRUST · MIKIRI [L]'
              : '危 SWEEP · JUMP [SPACE]';
          state.calloutTimer = nextMove.windup + 0.15;
          state.events.push({
            type: 'perilous',
            x: boss.x,
            y: 120,
            label: nextMove.kind === 'thrust' ? '危 突' : '危 払',
          });
        }
      } else {
        boss.action = 'recovery';
        boss.actionTimer = move ? move.recovery : 0.45;
        boss.vx = 0;
      }
    }
  } else if (
    boss.action === 'recovery' ||
    boss.action === 'guard' ||
    boss.action === 'stagger' ||
    boss.action === 'phase_shift'
  ) {
    boss.actionTimer -= dt;
    boss.vx *= Math.max(0, 1 - dt * 8);
    if (boss.actionTimer <= 0) {
      boss.action = 'idle';
      boss.currentMoveId = null;
      boss.aiCooldown = boss.phase === 2 ? 0.55 : 0.85;
    }
  } else if (boss.action === 'deathblow_open') {
    boss.actionTimer -= dt;
    boss.vx = 0;
    if (boss.actionTimer <= 0) {
      boss.action = 'idle';
      boss.posture = Math.round(boss.postureMax * 0.65);
      boss.aiCooldown = 0.6;
    }
  }

  // Integrate boss X & keep minimum fighter separation
  boss.x = clampX(boss.x + boss.vx * dt);
  const sep = boss.x - state.player.x;
  if (Math.abs(sep) < 58 && boss.action !== 'ko') {
    const push = (58 - Math.abs(sep)) * 0.5;
    const sign = sep >= 0 ? 1 : -1;
    boss.x = clampX(boss.x + sign * push);
    state.player.x = clampX(state.player.x - sign * push);
  }

  // Step projectiles
  for (const proj of state.projectiles) {
    if (!proj.active) continue;
    proj.x += proj.vx * dt;
    if (proj.x < ARENA_MIN_X - 40 || proj.x > ARENA_MAX_X + 40) {
      proj.active = false;
      continue;
    }
    if (proj.owner === 'player' && Math.abs(proj.x - boss.x) < 36 && boss.action !== 'ko') {
      proj.active = false;
      boss.posture += proj.postureDamage;
      boss.hp = Math.max(1, boss.hp - proj.damage);
      boss.hitFlashTimer = 0.05;
      state.events.push({ type: 'boss_hit', x: boss.x, y: 74 });
      if (boss.posture >= boss.postureMax) {
        applyEnemyPostureBreak(state, boss.x);
      }
    } else if (
      proj.owner === 'boss' &&
      Math.abs(proj.x - state.player.x) < 32 &&
      state.player.y < 60
    ) {
      proj.active = false;
      const outcome = resolveClash({
        attackKind: 'kunai',
        perilous: false,
        damage: proj.damage,
        postureDamage: proj.postureDamage,
        playerAction: state.player.action,
        playerActionElapsed: state.player.actionElapsed,
        playerY: state.player.y,
      });
      if (outcome === 'perfect_deflect') {
        boss.posture += 18;
        state.stats.perfectDeflects += 1;
        state.stats.currentStreak += 1;
        state.stats.bestStreak = Math.max(
          state.stats.bestStreak,
          state.stats.currentStreak
        );
        state.hitstopTimer = 0.035;
        state.events.push({ type: 'deflect', x: state.player.x, y: 74 });
      } else if (outcome === 'block') {
        state.player.posture = Math.min(
          state.player.postureMax,
          state.player.posture + proj.postureDamage
        );
        state.stats.blocks += 1;
        state.events.push({ type: 'block', x: state.player.x, y: 74 });
      } else {
        state.player.hp = Math.max(0, state.player.hp - proj.damage);
        state.player.hitFlashTimer = 0.08;
        state.stats.hitsTaken += 1;
        state.stats.currentStreak = 0;
        state.events.push({ type: 'player_hit', x: state.player.x, y: 74 });
        if (state.player.hp <= 0) triggerPlayerDown(state);
      }
    }
  }
  state.projectiles = state.projectiles.filter((p) => p.active);

  return state;
}
