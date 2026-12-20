import { validateEncounterData } from "./validate/encounter-data";
import type { AuthoredEncounterData, AuthoredEncounterEntry } from "./validate/encounter-data";
import adolescentBlueBeehemothData from "../data/enemies/adolescent-blue-beehemoth.json";
import adolescentRedBeehemothData from "../data/enemies/adolescent-red-beehemoth.json";
import adolescentYellowBeehemothData from "../data/enemies/adolescent-yellow-beehemoth.json";
import appearancesData from "../data/projectile-appearances.json";
import arenaData from "../data/arena.json";
import blueKillerBeeData from "../data/enemies/blue-killer-bee.json";
import celestialGunnerData from "../data/enemies/celestial-gunner.json";
import celestialPortalData from "../data/enemies/celestial-portal.json";
import celestialPrismData from "../data/enemies/celestial-prism.json";
import celestialSpawnerData from "../data/enemies/celestial-spawner.json";
import crystalWormChildHeadData from "../data/enemies/crystal-worm-child-head.json";
import encounterData from "../data/encounter.json";
import foundryCrucibleData from "../data/enemies/foundry-crucible.json";
import foundryFurnaceData from "../data/enemies/foundry-furnace.json";
import switchyardPostData from "../data/enemies/switchyard-post.json";
import switchyardShunterData from "../data/enemies/switchyard-shunter.json";
import switchyardSignalData from "../data/enemies/switchyard-signal.json";
import switchyardWagonData from "../data/enemies/switchyard-wagon.json";
import killerBeeNestBlueData from "../data/enemies/killer-bee-nest-blue.json";
import killerBeeNestRedData from "../data/enemies/killer-bee-nest-red.json";
import killerBeeNestYellowData from "../data/enemies/killer-bee-nest-yellow.json";
import killerBeeQueenData from "../data/enemies/killer-bee-queen.json";
import leucoryxCylinderData from "../data/enemies/leucoryx-cylinder.json";
import leucoryxGunData from "../data/enemies/leucoryx-gun.json";
import leucoryxPortalData from "../data/enemies/leucoryx-portal.json";
import leucoryxTankColumnData from "../data/enemies/leucoryx-tank-column.json";
import loomCoreData from "../data/enemies/loom-core.json";
import loomPostData from "../data/enemies/loom-post.json";
import loomShuttleData from "../data/enemies/loom-shuttle.json";
import orreryCageInnerData from "../data/enemies/orrery-cage-post-inner.json";
import orreryCageOuterData from "../data/enemies/orrery-cage-post-outer.json";
import orreryCoreData from "../data/enemies/orrery-core.json";
import orreryLampData from "../data/enemies/orrery-lamp.json";
import orreryLaneFarData from "../data/enemies/orrery-lane-post-far.json";
import orreryLaneNearData from "../data/enemies/orrery-lane-post-near.json";
import orreryMoonData from "../data/enemies/orrery-moon.json";
import orreryRimPostData from "../data/enemies/orrery-rim-post.json";
import orrerySkyData from "../data/enemies/orrery-sky.json";
import orreryStarData from "../data/enemies/orrery-star.json";
import orreryTravellerData from "../data/enemies/orrery-traveller.json";
import orreryWandererData from "../data/enemies/orrery-wanderer.json";
import miasmaCubeData from "../data/enemies/miasma-cube.json";
import miasmaPortalData from "../data/enemies/miasma-portal.json";
import miasmaRedPortalData from "../data/enemies/miasma-red-portal.json";
import mikoBurstSpawnerData from "../data/enemies/miko-burst-spawner.json";
import mikoDancerData from "../data/enemies/miko-dancer.json";
import mikoFanCasterData from "../data/enemies/miko-fan-caster.json";
import mikoLanternData from "../data/enemies/miko-lantern.json";
import kaguyaCentre1Data from "../data/enemies/kaguya-centre-1.json";
import kaguyaBolt7CrossData from "../data/enemies/kaguya-bolt-7-cross.json";
import kaguyaBolt7PlusData from "../data/enemies/kaguya-bolt-7-plus.json";
import kaguyaCentre7Data from "../data/enemies/kaguya-centre-7.json";
import kaguyaCentre6Data from "../data/enemies/kaguya-centre-6.json";
import kaguyaHex5Data from "../data/enemies/kaguya-hex-5.json";
import kaguyaCentre5Data from "../data/enemies/kaguya-centre-5.json";
import kaguyaDrummerData from "../data/enemies/kaguya-drummer.json";
import kaguyaLanternData from "../data/enemies/kaguya-lantern.json";
import kaguyaWallAData from "../data/enemies/kaguya-wall-a.json";
import kaguyaWallBData from "../data/enemies/kaguya-wall-b.json";
import kaguyaWallCData from "../data/enemies/kaguya-wall-c.json";
import kaguyaWallDData from "../data/enemies/kaguya-wall-d.json";
import kaguyaCentre2Data from "../data/enemies/kaguya-centre-2.json";
import kaguyaDomeK2Data from "../data/enemies/kaguya-dome-k2.json";
import kaguyaDomeK3Data from "../data/enemies/kaguya-dome-k3.json";
import kaguyaCentre3Data from "../data/enemies/kaguya-centre-3.json";
import kaguyaDrumData from "../data/enemies/kaguya-drum.json";
import kaguyaCentre4Data from "../data/enemies/kaguya-centre-4.json";
import mikoEdgeSpawnerData from "../data/enemies/miko-edge-spawner.json";
import mikoWalker1Data from "../data/enemies/miko-walker-1.json";
import mikoWalker2Data from "../data/enemies/miko-walker-2.json";
import genjiLanternData from "../data/enemies/genji-lantern.json";
import genjiSageData from "../data/enemies/genji-sage.json";
import genjiRig1Data from "../data/enemies/genji-rig-1.json";
import genjiRig2Data from "../data/enemies/genji-rig-2.json";
import genjiRig3Data from "../data/enemies/genji-rig-3.json";
import genjiRig4Data from "../data/enemies/genji-rig-4.json";
import genjiRig5Data from "../data/enemies/genji-rig-5.json";
import genjiRig6Data from "../data/enemies/genji-rig-6.json";
import genjiRig7Data from "../data/enemies/genji-rig-7.json";
import genjiRig8Data from "../data/enemies/genji-rig-8.json";
import mikoWallCasterData from "../data/enemies/miko-wall-caster.json";
import patienceKingData from "../data/enemies/patience-king.json";
import patienceShadeData from "../data/enemies/patience-shade.json";
import patienceTurretData from "../data/enemies/patience-turret.json";
import projectilesData from "../data/projectiles.json";
import redKillerBeeData from "../data/enemies/red-killer-bee.json";
import umiBossData from "../data/enemies/umi-boss.json";
import umiControllerData from "../data/enemies/umi-controller.json";
import umiLanternData from "../data/enemies/umi-lantern.json";
import { reject } from "./validate/primitives";
import smallWorkerBeeData from "../data/enemies/small-worker-bee.json";
import { validateAppearances } from "./validate/appearance";
import { validateArchetypes } from "./validate/monster";
import { validateArenaMap } from "./validate/arena";
import { validateProjectiles } from "./validate/projectile";
import yellowKillerBeeData from "../data/enemies/yellow-killer-bee.json";
// One file per monster, in the order of the original single enemy file. Provenance of the
// set: "Enemy archetypes. Body dimensions are in tiles and scale a named outline
// from shapes.json. Weapon values are the approved v3 tuning; provenance
// docs/mechanics.md." Explicit imports, not a glob, keep the order exact and
// stop a stray file joining the game.
export {
  validateOutline,
  AUTHORED_SHAPES,
  loadOutline,
} from "./validate/outline";
export {
  validateArenaMap,
} from "./validate/arena";
export {
  validateBody,
} from "./validate/body";
export type {
  AuthoredBody,
} from "./validate/body";
export {
  validateAppearances,
} from "./validate/appearance";
export type {
  AuthoredAppearanceTemplate,
  AuthoredAppearance,
  AuthoredAppearances,
} from "./validate/appearance";
export {
  MAXIMUM_PATH_DEVIATION_TILES,
  turningDeviationTiles,
  wavyDeviationTiles,
  validateConditions,
  validateProjectile,
  validateProjectiles,
} from "./validate/projectile";
export type {
  AuthoredProjectileMotion,
  AuthoredBullet,
  AuthoredBomb,
  AuthoredProjectile,
} from "./validate/projectile";
export type {
  ArmPattern,
  AuthoredRingPattern,
  AuthoredSpreadPattern,
  AuthoredScatterPattern,
  AuthoredOneOfPattern,
  AuthoredAttackPattern,
} from "./validate/pattern";
export {
  validateAttack,
} from "./validate/attack";
export type {
  AuthoredCooldownRamp,
  AuthoredCooldownStepRamp,
  AuthoredAttackCadence,
  AuthoredProbabilisticCadence,
  AuthoredAttackMarks,
  AuthoredVolleyOrigins,
  AuthoredAttack,
  CadencedAuthoredAttack,
} from "./validate/attack";
export {
  validateMovement,
} from "./validate/movement";
export type {
  AuthoredMovement,
} from "./validate/movement";
export {
  validateProgression,
  TELEGRAPH_COLOR_NAMES,
  validateArchetypes,
} from "./validate/monster";
export type {
  AuthoredProgression,
  AuthoredHealth,
  TelegraphColorName,
  AuthoredSubPhase,
  AuthoredSpawnPlacement,
  AuthoredPhaseSpawn,
  AuthoredPhase,
  AuthoredArchetype,
} from "./validate/monster";
export {
  WEAPON_HIT_ZONE_WIDTH_TILES,
  validateEncounterData,
} from "./validate/encounter-data";
export type {
  AuthoredSpawns,
  AuthoredEncounterEntry,
  AuthoredWeapon,
  AuthoredEncounterData,
  AuthoredSpawnPlacementRule,
} from "./validate/encounter-data";

export const AUTHORED_ARENAS = validateArenaMap(arenaData);

export const AUTHORED_ENCOUNTER_DATA = validateEncounterData(encounterData);
/** The Crystal Worm entry specifically: the only encounter the debug panel ever tunes (K12). */
export const AUTHORED_ENCOUNTER: AuthoredEncounterEntry &
  Omit<AuthoredEncounterData, "defaultEncounter" | "encounters"> = Object.freeze(
  {
    ...AUTHORED_ENCOUNTER_DATA.encounters["crystal-worm"],
    maxConcurrentMinions: AUTHORED_ENCOUNTER_DATA.maxConcurrentMinions,
    simulation: AUTHORED_ENCOUNTER_DATA.simulation,
    player: AUTHORED_ENCOUNTER_DATA.player,
    camera: AUTHORED_ENCOUNTER_DATA.camera,
    presentation: AUTHORED_ENCOUNTER_DATA.presentation,
  },
);
if (!AUTHORED_ENCOUNTER_DATA.encounters["crystal-worm"])
  reject(
    "encounter.encounters",
    'must define a "crystal-worm" entry; the debug panel is hardwired to it',
  );
export const AUTHORED_APPEARANCES = validateAppearances(appearancesData);
export const AUTHORED_PROJECTILES = validateProjectiles(
  projectilesData,
  AUTHORED_ENCOUNTER_DATA.simulation.fixedStepSeconds,
  new Set(Object.keys(AUTHORED_APPEARANCES.appearances)),
);
export const AUTHORED_MONSTER_FILES: Readonly<Record<string, unknown>> = Object.freeze({
  "crystal-worm-child-head": crystalWormChildHeadData,
  "killer-bee-queen": killerBeeQueenData,
  "red-killer-bee": redKillerBeeData,
  "blue-killer-bee": blueKillerBeeData,
  "yellow-killer-bee": yellowKillerBeeData,
  "small-worker-bee": smallWorkerBeeData,
  "killer-bee-nest-red": killerBeeNestRedData,
  "killer-bee-nest-blue": killerBeeNestBlueData,
  "killer-bee-nest-yellow": killerBeeNestYellowData,
  "adolescent-red-beehemoth": adolescentRedBeehemothData,
  "adolescent-blue-beehemoth": adolescentBlueBeehemothData,
  "adolescent-yellow-beehemoth": adolescentYellowBeehemothData,
  "loom-core": loomCoreData,
  "loom-shuttle": loomShuttleData,
  "loom-post": loomPostData,
  "miasma-cube": miasmaCubeData,
  "miasma-portal": miasmaPortalData,
  "miasma-red-portal": miasmaRedPortalData,
  "patience-king": patienceKingData,
  "patience-turret": patienceTurretData,
  "patience-shade": patienceShadeData,
  "celestial-prism": celestialPrismData,
  "celestial-gunner": celestialGunnerData,
  "celestial-spawner": celestialSpawnerData,
  "celestial-portal": celestialPortalData,
  "orrery-core": orreryCoreData,
  "orrery-lamp": orreryLampData,
  "orrery-wanderer": orreryWandererData,
  "orrery-cage-post-inner": orreryCageInnerData,
  "orrery-cage-post-outer": orreryCageOuterData,
  "orrery-rim-post": orreryRimPostData,
  "orrery-sky": orrerySkyData,
  "orrery-star": orreryStarData,
  "orrery-lane-post-near": orreryLaneNearData,
  "orrery-lane-post-far": orreryLaneFarData,
  "orrery-moon": orreryMoonData,
  "orrery-traveller": orreryTravellerData,
  "leucoryx-cylinder": leucoryxCylinderData,
  "leucoryx-gun": leucoryxGunData,
  "leucoryx-portal": leucoryxPortalData,
  "leucoryx-tank-column": leucoryxTankColumnData,
  "umi-controller": umiControllerData,
  "umi-boss": umiBossData,
  "umi-lantern": umiLanternData,
  "foundry-crucible": foundryCrucibleData,
  "foundry-furnace": foundryFurnaceData,
  "switchyard-shunter": switchyardShunterData,
  "switchyard-signal": switchyardSignalData,
  "switchyard-wagon": switchyardWagonData,
  "switchyard-post": switchyardPostData,
  "miko-burst-spawner": mikoBurstSpawnerData,
  "miko-dancer": mikoDancerData,
  "miko-fan-caster": mikoFanCasterData,
  "miko-lantern": mikoLanternData,
  "kaguya-drummer": kaguyaDrummerData,
  "kaguya-lantern": kaguyaLanternData,
  "kaguya-centre-1": kaguyaCentre1Data,
  "kaguya-bolt-7-cross": kaguyaBolt7CrossData,
  "kaguya-bolt-7-plus": kaguyaBolt7PlusData,
  "kaguya-centre-7": kaguyaCentre7Data,
  "kaguya-centre-6": kaguyaCentre6Data,
  "kaguya-hex-5": kaguyaHex5Data,
  "kaguya-centre-5": kaguyaCentre5Data,
  "kaguya-wall-a": kaguyaWallAData,
  "kaguya-wall-b": kaguyaWallBData,
  "kaguya-wall-c": kaguyaWallCData,
  "kaguya-wall-d": kaguyaWallDData,
  "kaguya-centre-4": kaguyaCentre4Data,
  "kaguya-drum": kaguyaDrumData,
  "kaguya-centre-3": kaguyaCentre3Data,
  "kaguya-dome-k3": kaguyaDomeK3Data,
  "kaguya-dome-k2": kaguyaDomeK2Data,
  "kaguya-centre-2": kaguyaCentre2Data,
  "miko-edge-spawner": mikoEdgeSpawnerData,
  "miko-walker-1": mikoWalker1Data,
  "miko-walker-2": mikoWalker2Data,
  "genji-lantern": genjiLanternData,
  "genji-sage": genjiSageData,
  "genji-rig-1": genjiRig1Data,
  "genji-rig-2": genjiRig2Data,
  "genji-rig-3": genjiRig3Data,
  "genji-rig-4": genjiRig4Data,
  "genji-rig-5": genjiRig5Data,
  "genji-rig-6": genjiRig6Data,
  "genji-rig-7": genjiRig7Data,
  "genji-rig-8": genjiRig8Data,
  "miko-wall-caster": mikoWallCasterData,
});

export const AUTHORED_ARCHETYPES = validateArchetypes(
  { archetypes: AUTHORED_MONSTER_FILES },
  new Set(Object.keys(AUTHORED_PROJECTILES)),
  // Archetypes are shared; each encounter's own cap is re-checked in validateSpawnSpec.
  Math.max(
    AUTHORED_ENCOUNTER_DATA.maxConcurrentMinions,
    ...Object.values(AUTHORED_ENCOUNTER_DATA.encounters).map(
      (entry) => entry.maxConcurrentMinions ?? 0,
    ),
  ),
);

for (const [id, entry] of Object.entries(AUTHORED_ENCOUNTER_DATA.encounters)) {
  if (!AUTHORED_ARCHETYPES[entry.primaryArchetype])
    reject(
      `encounter.encounters.${id}.primaryArchetype`,
      "must name an archetype defined in game/data/enemies/",
    );
  if (!AUTHORED_ARCHETYPES[entry.spawns.archetype])
    reject(
      `encounter.encounters.${id}.spawns.archetype`,
      "must name an archetype defined in game/data/enemies/",
    );
}
