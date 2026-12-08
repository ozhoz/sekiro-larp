export type GameMode = 'duel' | 'larp';
export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';
export type BossId = 'genichiro' | 'butterfly' | 'isshin';
export type AttackKind = 'slash' | 'thrust' | 'sweep' | 'kunai';

export type BossPolicy = 'balanced_duelist' | 'phantom_kiter' | 'iai_master';

export interface BossMove {
  id: string;
  label: string;
  kind: AttackKind;
  perilous: boolean;
  windup: number;
  active: number;
  recovery: number;
  damage: number;
  postureDamage: number;
  reach: number;
  lungeSpeed: number;
  comboNextId?: string;
}

export interface BossConfig {
  id: BossId;
  name: string;
  subtitle: string;
  kanji: string;
  titleQuote: string;
  portraitPath: string;
  policy: BossPolicy;
  hpMax: number;
  postureMax: number;
  postureRegen: number;
  deathblows: number;
  moveSpeed: number;
  preferredRange: number;
  accentHex: string;
  moves: Record<string, BossMove>;
  openingMoveIds: string[];
  phase2MoveIds: string[];
}

export type PlayerAction =
  | 'idle'
  | 'move'
  | 'deflect'
  | 'guard'
  | 'attack'
  | 'air_kick'
  | 'mikiri'
  | 'prosthetic'
  | 'gourd'
  | 'stagger'
  | 'hurt'
  | 'deathblow'
  | 'resurrect_wait'
  | 'dead';

export type EnemyAction =
  | 'idle'
  | 'approach'
  | 'retreat'
  | 'windup'
  | 'active'
  | 'recovery'
  | 'guard'
  | 'stagger'
  | 'deathblow_open'
  | 'phase_shift'
  | 'ko';

export interface Projectile {
  id: number;
  owner: 'player' | 'boss';
  x: number;
  y: number;
  vx: number;
  damage: number;
  postureDamage: number;
  active: boolean;
}

export interface DuelEvent {
  type:
    | 'deflect'
    | 'block'
    | 'player_hit'
    | 'boss_hit'
    | 'mikiri'
    | 'sweep_jump'
    | 'perilous'
    | 'posture_break'
    | 'deathblow'
    | 'shinobi_execution'
    | 'player_down'
    | 'resurrect'
    | 'gourd'
    | 'shuriken'
    | 'swing';
  x: number;
  y: number;
  label?: string;
}

export interface MatchStats {
  elapsedSec: number;
  perfectDeflects: number;
  blocks: number;
  mikiriCounters: number;
  sweepCounters: number;
  hitsTaken: number;
  resurrectionsUsed: number;
  deathblowsLanded: number;
  currentStreak: number;
  bestStreak: number;
  victory: boolean;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  hpMax: number;
  hpGhost: number;
  posture: number;
  postureMax: number;
  gourds: number;
  gourdsMax: number;
  emblems: number;
  emblemsMax: number;
  resurrections: number;
  resurrectionsMax: number;
  action: PlayerAction;
  actionTimer: number;
  actionElapsed: number;
  actionHitApplied: boolean;
  hitFlashTimer: number;
  invulnTimer: number;
  coyoteTimer: number;
  bufferedAction: 'attack' | 'deflect' | 'mikiri' | 'jump' | 'prosthetic' | 'gourd' | null;
  bufferTimer: number;
}

export interface BossState {
  id: BossId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  hpMax: number;
  hpGhost: number;
  posture: number;
  postureMax: number;
  pipsRemaining: number;
  pipsTotal: number;
  phase: 1 | 2;
  action: EnemyAction;
  actionTimer: number;
  actionElapsed: number;
  currentMoveId: string | null;
  moveHitResolved: boolean;
  hitFlashTimer: number;
  aiCooldown: number;
  strafeDir: 1 | -1;
}

export interface DuelState {
  phase: GamePhase;
  bossId: BossId;
  player: PlayerState;
  boss: BossState;
  projectiles: Projectile[];
  nextProjectileId: number;
  hitstopTimer: number;
  trauma: number;
  calloutText: string | null;
  calloutTimer: number;
  stats: MatchStats;
  events: DuelEvent[];
  outcomeBeatTimer: number;
}

export interface DuelInput {
  moveX: -1 | 0 | 1;
  deflectHeld: boolean;
  deflectPressed: boolean;
  attackPressed: boolean;
  mikiriPressed: boolean;
  jumpPressed: boolean;
  jumpHeld: boolean;
  prostheticPressed: boolean;
  gourdPressed: boolean;
  resurrectPressed: boolean;
}

export interface LarpFighter {
  id: 'wolf' | 'rival';
  name: string;
  kanji: string;
  hp: number;
  hpMax: number;
  posture: number;
  postureMax: number;
  pipsRemaining: number;
  pipsTotal: number;
  resurrections: number;
  gourds: number;
  emblems: number;
  postureBroken: boolean;
}

export interface LarpCallout {
  kind: 'thrust' | 'sweep';
  attacker: 'wolf' | 'rival';
  timer: number;
  duration: number;
}

export interface LarpLogEntry {
  id: number;
  timeSec: number;
  text: string;
  tone: 'gold' | 'crimson' | 'neutral';
}

export interface LarpState {
  wolf: LarpFighter;
  rival: LarpFighter;
  rivalBossId: BossId;
  elapsedSec: number;
  activeCallout: LarpCallout | null;
  clashCount: number;
  deflectCount: number;
  winner: 'wolf' | 'rival' | null;
  log: LarpLogEntry[];
  nextLogId: number;
  lastEvent: DuelEvent | null;
}
