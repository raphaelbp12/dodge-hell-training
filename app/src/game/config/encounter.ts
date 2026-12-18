import { ENCOUNTER_CONFIG } from "./encounter/build";
import { validateShippedEncounter } from "./encounter/validate";
export {
  RULES_VERSION,
  DEBUG_TUNABLE_ENCOUNTER_ID,
  PRIMARY_ARCHETYPE_ID,
  scaleBody,
  bodyExtentTiles,
  degreesToRadians,
  bodyVertices,
  AUTHORED_TUNING,
  SELECTED_ENCOUNTER_VALUES,
  buildEncounterConfig,
  ENCOUNTER_CONFIG,
} from "./encounter/build";
export type {
  TuningValues,
  BuildOptions,
} from "./encounter/build";
export type {
  ProjectileMotion,
  ProjectileBombSpec,
  ProjectileAppearanceSpec,
  BulletSpec,
  BombSpec,
  ProjectileSpec,
  RingPattern,
  SpreadPattern,
  ScatterPattern,
  ArmPattern,
  OneOfPattern,
  AttackPattern,
  MovementSpec,
  Progression,
  HealthSpec,
  AttackCadence,
  AttackMarks,
  CadencedAttackSpec,
  ProbabilisticAttackSpec,
  ProbabilisticCadence,
  MarkedAttackSpec,
  AttackSpec,
  TelegraphColorName,
  SubPhaseSpec,
  SpawnPlacement,
  PhaseSpawnSpec,
  PhaseVariantSpec,
  ExitWhenSpawnsDestroyedSpec,
  PhaseHealPerLivingMinionSpec,
  SelfHealSpec,
  PhaseSpec,
  EnemyArchetype,
  SpawnWaveSpec,
  SpawnRule,
  EncounterConfig,
} from "./encounter/types";
export {
  attackSpecFromAuthored,
  archetypeFromAuthored,
  PROJECTILE_APPEARANCES,
  ENCOUNTER_CONFIGS,
  DEFAULT_ENCOUNTER_ID,
  ENCOUNTER_LIST,
  encounterConfigOf,
} from "./encounter/authored";
export {
  shortestCooldownSeconds,
  attackShardBound,
  liveShardBoundPerEnemy,
  liveShardBoundForEncounter,
  liveCollisionPartBoundForEncounter,
} from "./encounter/bounds";
export {
  archetypeOf,
  projectileOf,
  bulletOf,
  bombOf,
  primaryArchetype,
} from "./encounter/lookup";
export {
  validateAttackSpec,
} from "./encounter/validate-attack";
export {
  validateEncounterConfig,
  movementSpeedTilesPerSecond,
  validateShippedEncounter,
} from "./encounter/validate";

validateShippedEncounter(ENCOUNTER_CONFIG);
