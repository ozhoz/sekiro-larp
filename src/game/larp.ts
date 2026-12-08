import { BOSS_CONFIGS } from './bosses';
import { calculatePostureRegen } from './combat';
import { BossId, LarpFighter, LarpState } from './types';

function createLarpFighter(
  id: 'wolf' | 'rival',
  name: string,
  kanji: string,
  hpMax: number,
  postureMax: number,
  pipsTotal: number,
  resurrections: number
): LarpFighter {
  return {
    id,
    name,
    kanji,
    hp: hpMax,
    hpMax,
    posture: 0,
    postureMax,
    pipsRemaining: pipsTotal,
    pipsTotal,
    resurrections,
    gourds: 3,
    emblems: 6,
    postureBroken: false,
  };
}

export function createInitialLarpState(rivalBossId: BossId = 'genichiro'): LarpState {
  const cfg = BOSS_CONFIGS[rivalBossId];
  return {
    wolf: createLarpFighter('wolf', 'Wolf (Shinobi)', '隻狼', 140, 120, 1, 2),
    rival: createLarpFighter(
      'rival',
      cfg.name,
      cfg.kanji,
      cfg.hpMax,
      cfg.postureMax,
      cfg.deathblows,
      0
    ),
    rivalBossId,
    elapsedSec: 0,
    activeCallout: null,
    clashCount: 0,
    deflectCount: 0,
    winner: null,
    log: [
      {
        id: 1,
        timeSec: 0,
        text: `Live LARP bout initialized: Wolf vs ${cfg.name}.`,
        tone: 'neutral',
      },
    ],
    nextLogId: 2,
    lastEvent: null,
  };
}

function pushLog(
  state: LarpState,
  text: string,
  tone: 'gold' | 'crimson' | 'neutral'
) {
  state.log = [
    { id: state.nextLogId++, timeSec: state.elapsedSec, text, tone },
    ...state.log.slice(0, 9),
  ];
}

export function tickLarpState(state: LarpState, dt: number): LarpState {
  if (state.winner) return state;
  const clamped = Math.min(Math.max(dt, 0), 0.1);
  state.elapsedSec += clamped;

  for (const f of [state.wolf, state.rival]) {
    if (!f.postureBroken && f.posture > 0) {
      const regen = calculatePostureRegen(f.hp, f.hpMax, false, 7.5);
      f.posture = Math.max(0, f.posture - regen * clamped);
    }
  }

  if (state.activeCallout) {
    state.activeCallout.timer = Math.max(0, state.activeCallout.timer - clamped);
    if (state.activeCallout.timer === 0) {
      state.activeCallout = null;
    }
  }
  return state;
}

export function larpDeflect(
  state: LarpState,
  defender: 'wolf' | 'rival'
): LarpState {
  if (state.winner) return state;
  const def = defender === 'wolf' ? state.wolf : state.rival;
  const atk = defender === 'wolf' ? state.rival : state.wolf;

  state.clashCount += 1;
  state.deflectCount += 1;

  // Perfect deflect caps defender posture below break threshold
  def.posture = Math.min(def.postureMax - 1, def.posture + 8);
  atk.posture = Math.min(atk.postureMax, atk.posture + 34);
  if (atk.posture >= atk.postureMax) {
    atk.postureBroken = true;
    pushLog(state, `${def.name} deflected and broke ${atk.name}'s posture!`, 'gold');
    state.lastEvent = { type: 'posture_break', x: 500, y: 100 };
  } else {
    pushLog(state, `${def.name} landed a Perfect Deflect.`, 'gold');
    state.lastEvent = { type: 'deflect', x: 500, y: 100 };
  }
  return state;
}

export function larpBlock(
  state: LarpState,
  defender: 'wolf' | 'rival'
): LarpState {
  if (state.winner) return state;
  const def = defender === 'wolf' ? state.wolf : state.rival;
  state.clashCount += 1;
  def.posture = Math.min(def.postureMax, def.posture + 36);
  def.hp = Math.max(1, def.hp - 4);
  if (def.posture >= def.postureMax) {
    def.postureBroken = true;
    pushLog(state, `${def.name}'s guard shattered! Open to Deathblow.`, 'crimson');
    state.lastEvent = { type: 'posture_break', x: 500, y: 100 };
  } else {
    pushLog(state, `${def.name} absorbed a heavy guard impact.`, 'neutral');
    state.lastEvent = { type: 'block', x: 500, y: 100 };
  }
  return state;
}

export function larpStrikeHit(
  state: LarpState,
  target: 'wolf' | 'rival'
): LarpState {
  if (state.winner) return state;
  const victim = target === 'wolf' ? state.wolf : state.rival;
  const attacker = target === 'wolf' ? state.rival : state.wolf;
  victim.hp = Math.max(0, victim.hp - 28);
  victim.posture = Math.min(victim.postureMax, victim.posture + 22);
  if (victim.posture >= victim.postureMax || victim.hp <= 0) {
    victim.postureBroken = true;
  }
  pushLog(state, `${attacker.name} landed a clean strike on ${victim.name}.`, 'crimson');
  state.lastEvent = {
    type: target === 'wolf' ? 'player_hit' : 'boss_hit',
    x: 500,
    y: 100,
  };
  return state;
}

export function larpTriggerPerilous(
  state: LarpState,
  kind: 'thrust' | 'sweep',
  attacker: 'wolf' | 'rival' = 'rival'
): LarpState {
  if (state.winner) return state;
  state.activeCallout = {
    kind,
    attacker,
    timer: 2.2,
    duration: 2.2,
  };
  const label = kind === 'thrust' ? '危 Thrust (Mikiri!)' : '危 Sweep (Jump!)';
  pushLog(state, `Perilous Callout: ${label}`, 'crimson');
  state.lastEvent = { type: 'perilous', x: 500, y: 100 };
  return state;
}

export function larpMikiriCounter(
  state: LarpState,
  defender: 'wolf' | 'rival'
): LarpState {
  if (state.winner) return state;
  const def = defender === 'wolf' ? state.wolf : state.rival;
  const atk = defender === 'wolf' ? state.rival : state.wolf;
  state.activeCallout = null;
  state.clashCount += 1;
  state.deflectCount += 1;
  atk.posture = Math.min(atk.postureMax, atk.posture + 58);
  if (atk.posture >= atk.postureMax) {
    atk.postureBroken = true;
  }
  pushLog(state, `${def.name} executed a Mikiri Counter!`, 'gold');
  state.lastEvent = { type: 'mikiri', x: 500, y: 100 };
  return state;
}

export function larpUseGourd(
  state: LarpState,
  fighter: 'wolf' | 'rival'
): LarpState {
  if (state.winner) return state;
  const f = fighter === 'wolf' ? state.wolf : state.rival;
  if (f.gourds <= 0) return state;
  f.gourds -= 1;
  f.hp = Math.min(f.hpMax, f.hp + Math.round(f.hpMax * 0.45));
  f.posture = Math.max(0, f.posture - 30);
  f.postureBroken = false;
  pushLog(state, `${f.name} drank from the Healing Gourd.`, 'gold');
  state.lastEvent = { type: 'gourd', x: 500, y: 100 };
  return state;
}

export function larpExecuteDeathblow(
  state: LarpState,
  target: 'wolf' | 'rival'
): LarpState {
  if (state.winner) return state;
  const victim = target === 'wolf' ? state.wolf : state.rival;
  const attacker = target === 'wolf' ? state.rival : state.wolf;

  victim.pipsRemaining = Math.max(0, victim.pipsRemaining - 1);
  victim.posture = 0;
  victim.postureBroken = false;

  if (victim.pipsRemaining > 0) {
    victim.hp = victim.hpMax;
    pushLog(
      state,
      `${attacker.name} landed a Deathblow! ${victim.name} enters next phase.`,
      'crimson'
    );
    state.lastEvent = { type: 'deathblow', x: 500, y: 100 };
  } else if (victim.resurrections > 0) {
    victim.resurrections -= 1;
    victim.hp = Math.round(victim.hpMax * 0.55);
    victim.pipsRemaining = 1;
    pushLog(state, `${victim.name} invoked Resurrection (回生)!`, 'gold');
    state.lastEvent = { type: 'resurrect', x: 500, y: 100 };
  } else {
    victim.hp = 0;
    state.winner = attacker.id;
    pushLog(state, `SHINOBI EXECUTION — ${attacker.name} is victorious!`, 'gold');
    state.lastEvent = { type: 'shinobi_execution', x: 500, y: 100 };
  }
  return state;
}
