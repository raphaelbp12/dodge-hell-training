import { expect, test } from "vitest";
import { Bot, DEFAULT_BOT_OPTIONS } from "../bot/bot";
import { targetOf } from "../bot/strategy";
import { archetypeOf, encounterConfigOf, primaryArchetype, type EncounterConfig } from "../config/encounter";
import { archetypeFromAuthored } from "../config/encounter/authored";
import { validateEncounterConfig } from "../config/encounter/validate";
import { AUTHORED_ARCHETYPES } from "../config/data";
import { SWARM_CONFIG } from "../../test/swarm-config";
import { weaponTouchesEnemy } from "./combat";
import { bodyCenterOf } from "./enemies";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT as idle } from "./test-support";

// Gap E3 (MV-11): the hit area moves up over a boss's sprite while her shots still leave from her feet.

const QUEEN = encounterConfigOf("killer-bee-queen");
const ID = QUEEN.primaryArchetypeId;
const STEP = QUEEN.simulation.fixedStepSeconds;
const UP = -3;

function configWith(bodyOffsetYTiles?: number, extra: object = {}): EncounterConfig {
  const boss = { ...QUEEN.archetypes[ID], ...extra, ...(bodyOffsetYTiles === undefined ? {} : { bodyOffsetYTiles }) };
  return { ...QUEEN, archetypes: { ...QUEEN.archetypes, [ID]: boss } };
}

/** The boss at (0, 0), the player to the west of her at the height `y`. */
function setup(config: EncounterConfig, y: number, x = -2) {
  const state = createSimulation(config, 1);
  const boss = state.enemies[0];
  boss.positionTiles = { x: 0, y: 0 };
  boss.invulnerableUntilSeconds = 0;
  state.player.positionTiles = { x, y };
  return { state, boss };
}

test("bodyCenterOf is the enemy's position, or that many tiles below it", () => {
  const { state, boss } = setup(configWith(), 0);
  expect(bodyCenterOf(state.config, boss)).toBe(boss.positionTiles);
  expect(bodyCenterOf(configWith(0), boss)).toEqual({ x: 0, y: 0 });
  expect(bodyCenterOf(configWith(UP), boss)).toEqual({ x: 0, y: UP });
  expect(bodyCenterOf(configWith(UP), boss, { x: 4, y: 5 })).toEqual({ x: 4, y: 5 + UP });
});

test("the sword strikes the moved hit area and not the feet", () => {
  for (const [offset, struckAt, missedAt] of [[undefined, 0, UP], [0, 0, UP], [UP, UP, 0]] as const) {
    const struck = setup(configWith(offset), struckAt);
    expect(weaponTouchesEnemy(struck.state, struck.boss, 0)).toBe(true);
    const missed = setup(configWith(offset), missedAt);
    expect(weaponTouchesEnemy(missed.state, missed.boss, 0)).toBe(false);
  }
});

test("weapon damage is reported at the middle of the hit area", () => {
  const { state, boss } = setup(configWith(UP), UP);
  const { events } = advanceSimulation(state, STEP, { ...idle, aimRadians: 0 });
  const hit = events.find((event) => event.kind === "enemy-damaged")!;
  expect(hit.positionTiles).toEqual({ x: boss.positionTiles.x, y: boss.positionTiles.y + UP });
});

test("contact follows the hit area", () => {
  const contact = { contactDamageHp: 10, contactCooldownSeconds: 0 };
  const hitsAt = (offset: number | undefined, y: number) => {
    const { state, boss } = setup(configWith(offset, contact), y, 0);
    // Not the honey of the pond, which hits here too.
    return advanceSimulation(state, STEP, idle).acceptedHits.filter((hit) => hit.shardId === -boss.id).length;
  };
  expect([hitsAt(undefined, 0), hitsAt(undefined, UP)]).toEqual([1, 0]);
  expect([hitsAt(UP, 0), hitsAt(UP, UP)]).toEqual([0, 1]);
});

test("shots leave from the position, and movement and the walls keep to it", () => {
  const plain = createSimulation(configWith(), 3);
  const moved = createSimulation(configWith(UP), 3);
  for (const state of [plain, moved]) state.debugSettings = { ...state.debugSettings, godMode: true };
  for (let step = 0; step < 600; step++) for (const state of [plain, moved]) advanceSimulation(state, STEP, idle);
  expect(plain.nextShardId).toBeGreaterThan(20);
  expect(moved.enemies).toEqual(plain.enemies);
  expect(moved.shards).toEqual(plain.shards);
});

test("the bot aims at the hit area and picks its target by it", () => {
  const { state, boss } = setup(configWith(UP), UP);
  expect(targetOf(state)).toBe(boss);
  const { aimRadians } = new Bot(DEFAULT_BOT_OPTIONS).next(state);
  expect(aimRadians).toBe(0);
  const near = { ...boss, id: 99, positionTiles: { x: 0, y: UP } };
  state.enemies.push(near);
  // The second one's feet are beside the player, its hit area is not.
  expect(targetOf(state)).toBe(boss);
});

test("body.offsetYTiles reaches the runtime archetype, and is absent without it", () => {
  const authored = AUTHORED_ARCHETYPES[ID];
  expect(archetypeFromAuthored({ ...authored, body: { ...authored.body, offsetYTiles: UP } }).bodyOffsetYTiles).toBe(UP);
  expect(archetypeFromAuthored(authored)).not.toHaveProperty("bodyOffsetYTiles");
  expect(archetypeOf(QUEEN, ID)).not.toHaveProperty("bodyOffsetYTiles");
});

test("the runtime validator wants a finite offset", () => {
  const swarm = primaryArchetype(SWARM_CONFIG);
  const validate = (bodyOffsetYTiles: number) => () =>
    validateEncounterConfig({ ...SWARM_CONFIG, archetypes: { [swarm.id]: { ...swarm, bodyOffsetYTiles } } });
  expect(validate(UP)).not.toThrow();
  expect(validate(Number.NaN)).toThrow("bodyOffsetYTiles must be finite");
});
