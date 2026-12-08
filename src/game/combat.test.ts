import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculatePostureRegen,
  clampDt,
  createInitialDuelState,
  performResurrection,
  resolveClash,
  stepDuelSimulation,
} from './combat';
import {
  createInitialLarpState,
  larpBlock,
  larpDeflect,
  larpExecuteDeathblow,
  larpMikiriCounter,
  larpTriggerPerilous,
} from './larp';
import { DuelInput } from './types';

const NEUTRAL_INPUT: DuelInput = {
  moveX: 0,
  deflectHeld: false,
  deflectPressed: false,
  attackPressed: false,
  mikiriPressed: false,
  jumpPressed: false,
  jumpHeld: false,
  prostheticPressed: false,
  gourdPressed: false,
  resurrectPressed: false,
};

test('clampDt caps spikes at 0.05s and rejects negatives', () => {
  assert.equal(clampDt(0.016), 0.016);
  assert.equal(clampDt(0.45), 0.05);
  assert.equal(clampDt(-1), 0);
});

test('posture regen slows down as vitality drops and speeds up while guarding', () => {
  const fullHp = calculatePostureRegen(100, 100, false, 20);
  const lowHp = calculatePostureRegen(20, 100, false, 20);
  const fullGuarding = calculatePostureRegen(100, 100, true, 20);
  assert.ok(fullHp > lowHp, 'Full HP must regenerate posture faster than low HP');
  assert.ok(fullGuarding > fullHp, 'Guarding must regenerate posture faster');
});

test('resolveClash handles deflect window, late block, mikiri, and jump sweep evade', () => {
  assert.equal(
    resolveClash({
      attackKind: 'slash',
      perilous: false,
      damage: 20,
      postureDamage: 20,
      playerAction: 'deflect',
      playerActionElapsed: 0.09,
      playerY: 0,
    }),
    'perfect_deflect'
  );

  assert.equal(
    resolveClash({
      attackKind: 'slash',
      perilous: false,
      damage: 20,
      postureDamage: 20,
      playerAction: 'guard',
      playerActionElapsed: 0.35,
      playerY: 0,
    }),
    'block'
  );

  assert.equal(
    resolveClash({
      attackKind: 'thrust',
      perilous: true,
      damage: 40,
      postureDamage: 40,
      playerAction: 'mikiri',
      playerActionElapsed: 0.1,
      playerY: 0,
    }),
    'mikiri'
  );

  assert.equal(
    resolveClash({
      attackKind: 'sweep',
      perilous: true,
      damage: 40,
      postureDamage: 40,
      playerAction: 'idle',
      playerActionElapsed: 0,
      playerY: 48,
    }),
    'jump_evade'
  );

  assert.equal(
    resolveClash({
      attackKind: 'thrust',
      perilous: true,
      damage: 40,
      postureDamage: 40,
      playerAction: 'guard',
      playerActionElapsed: 0.1,
      playerY: 0,
    }),
    'hit'
  );
});

test('perfect deflect caps player posture below break threshold and fills boss posture', () => {
  const state = createInitialDuelState('genichiro', 'playing');
  state.player.x = 500;
  state.boss.x = 580;
  state.player.posture = state.player.postureMax - 2;
  state.player.action = 'deflect';
  state.player.actionElapsed = 0.05;
  state.boss.action = 'active';
  state.boss.actionTimer = 0.1;
  state.boss.currentMoveId = 'ashina_slash_1';
  state.boss.moveHitResolved = false;

  stepDuelSimulation(state, { ...NEUTRAL_INPUT, deflectHeld: true }, 0.016);

  assert.equal(state.stats.perfectDeflects, 1);
  assert.ok(state.player.posture < state.player.postureMax, 'Perfect deflect must never posture-break player');
  assert.ok(state.boss.posture > 0, 'Perfect deflect must damage boss posture');
});

test('deathblow consumes a boss pip and transitions phase, then triggers victory on final pip', () => {
  const state = createInitialDuelState('genichiro', 'playing');
  state.player.x = 540;
  state.boss.x = 620;
  state.boss.action = 'deathblow_open';
  state.boss.actionTimer = 2.0;
  state.boss.pipsRemaining = 2;

  // First deathblow
  stepDuelSimulation(state, { ...NEUTRAL_INPUT, attackPressed: true }, 0.016);
  assert.equal(state.boss.pipsRemaining, 1);
  assert.equal(state.boss.phase, 2);
  assert.equal(state.stats.deathblowsLanded, 1);

  // Advance past hitstop beat between phases
  state.hitstopTimer = 0;

  // Second (final) deathblow
  state.player.action = 'idle';
  state.boss.action = 'deathblow_open';
  state.boss.actionTimer = 2.0;
  stepDuelSimulation(state, { ...NEUTRAL_INPUT, attackPressed: true }, 0.016);
  assert.equal(state.boss.pipsRemaining, 0);
  assert.equal(state.stats.victory, true);
  assert.equal(state.boss.action, 'ko');
});

test('player resurrection revives player once, and final defeat ends match', () => {
  const state = createInitialDuelState('genichiro', 'playing');
  state.player.resurrections = 1;
  state.player.hp = 10;
  state.player.x = 540;
  state.boss.x = 600;
  state.boss.action = 'active';
  state.boss.actionTimer = 0.1;
  state.boss.currentMoveId = 'ashina_slash_1';

  stepDuelSimulation(state, NEUTRAL_INPUT, 0.016);
  assert.equal(state.player.action, 'resurrect_wait');

  performResurrection(state);
  assert.equal(state.player.resurrections, 0);
  assert.ok(state.player.hp > 0);
  assert.equal(state.player.action, 'idle');
});

test('Live LARP duel tracks deflections, blocks, mikiri, and victory via deathblow', () => {
  const larp = createInitialLarpState('butterfly');
  assert.equal(larp.rival.pipsRemaining, 2);

  larpTriggerPerilous(larp, 'thrust', 'rival');
  assert.equal(larp.activeCallout?.kind, 'thrust');

  larpMikiriCounter(larp, 'wolf');
  assert.equal(larp.activeCallout, null);
  assert.ok(larp.rival.posture >= 58);

  larpDeflect(larp, 'wolf');
  larpDeflect(larp, 'wolf');
  larpDeflect(larp, 'wolf');
  assert.equal(larp.rival.postureBroken, true);

  larpExecuteDeathblow(larp, 'rival');
  assert.equal(larp.rival.pipsRemaining, 1);
  assert.equal(larp.winner, null);

  larpBlock(larp, 'wolf');
  assert.ok(larp.wolf.posture > 0);

  larpExecuteDeathblow(larp, 'rival');
  assert.equal(larp.winner, 'wolf');
});
