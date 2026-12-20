import { expect, test } from "vitest";
import { AUTHORED_APPEARANCES, AUTHORED_ARCHETYPES, AUTHORED_PROJECTILES } from "../data";
import type { AuthoredBullet } from "../validate/projectile";
import { archetypeFromAuthored, attackSpecFromAuthored, PROJECTILE_APPEARANCES, projectileFromAuthored } from "./authored";

const archetypes = Object.values(AUTHORED_ARCHETYPES);
const firstAttack = archetypes.flatMap((archetype) => archetype.phases.flatMap((phase) => phase.attacks))[0]!;

test("an attack keeps playerWithinDegrees through the conversion, and one without it has no such key", () => {
  expect(attackSpecFromAuthored({ ...firstAttack, playerWithinDegrees: 37 }).playerWithinDegrees).toBe(37);
  const { playerWithinDegrees: _gate, ...open } = firstAttack as typeof firstAttack & { playerWithinDegrees?: number };
  expect(attackSpecFromAuthored(open)).not.toHaveProperty("playerWithinDegrees");
});

test("a phase spawn keeps staysThroughSubPhases when authored and has no such key otherwise", () => {
  const owner = archetypes.find((archetype) => archetype.phases.some((phase) => phase.spawns?.some((spawn) => spawn.staysThroughSubPhases === true)))!;
  const phaseIndex = owner.phases.findIndex((phase) => phase.spawns?.some((spawn) => spawn.staysThroughSubPhases === true));
  const spawnsOf = (authored: typeof owner) => archetypeFromAuthored(authored).phases[phaseIndex]!.spawns!;
  const withKey = spawnsOf(owner).find((spawn) => spawn.staysThroughSubPhases === true);
  expect(withKey).toBeDefined();
  const stripped = {
    ...owner,
    phases: owner.phases.map((phase, index) =>
      index !== phaseIndex ? phase : { ...phase, spawns: phase.spawns!.map(({ staysThroughSubPhases: _stays, ...spawn }) => spawn) },
    ),
  };
  for (const spawn of spawnsOf(stripped as typeof owner)) expect(spawn).not.toHaveProperty("staysThroughSubPhases");
});

test("a drawing keeps tintChoices and spinDegreesPerSecond when authored and has neither key otherwise", () => {
  expect(PROJECTILE_APPEARANCES["umi-star"]!.tintChoices).toEqual(["#5EC3FF", "#FFFF87", "#66FF69", "#FF7513"]);
  expect(PROJECTILE_APPEARANCES["umi-star"]!.spinDegreesPerSecond).toBe(159);
  expect(AUTHORED_APPEARANCES.appearances["umi-foxfire"]).not.toHaveProperty("tintChoices");
  expect(PROJECTILE_APPEARANCES["umi-foxfire"]).not.toHaveProperty("tintChoices");
  expect(PROJECTILE_APPEARANCES["umi-foxfire"]).not.toHaveProperty("spinDegreesPerSecond");
});

const bullets = Object.values(AUTHORED_PROJECTILES).filter((projectile): projectile is AuthoredBullet => projectile.type !== "bomb");

test("a shot keeps its hit circle when authored and has no such key otherwise", () => {
  const circle = bullets.find((bullet) => bullet.hitCircleRadiusTiles !== undefined)!;
  const plain = bullets.find((bullet) => bullet.hitCircleRadiusTiles === undefined)!;
  expect(projectileFromAuthored({ ...circle, hitCircleRadiusTiles: 1 })).toMatchObject({ hitCircleRadiusTiles: 1 });
  expect(projectileFromAuthored(plain)).not.toHaveProperty("hitCircleRadiusTiles");
});
