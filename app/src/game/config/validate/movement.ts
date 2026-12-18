import type { Vector2 } from "../../models";
import {
  finiteNumber,
  frozenList,
  nonnegativeNumber,
  optionalField,
  positiveNumber,
  readPoint,
  record,
  reject,
} from "./primitives";

export type AuthoredMovement =
  | Readonly<{
      kind: "chase";
      speedTilesPerSecond: number;
      /** Stops pursuing once the centre distance is at most this many tiles; absent means 0. */
      stopWithinTiles?: number;
    }>
  | Readonly<{ kind: "stationary" }>
  | Readonly<{
      kind: "move-to-point";
      target: "arena-center";
      speedTilesPerSecond: number;
    }>
  | Readonly<{
      kind: "orbit";
      radiusTiles: number;
      degreesPerSecond: number;
      direction: "cw" | "ccw";
      approachSpeedTilesPerSecond: number;
      /** The orbit holds its spawn position until this age; absent means it moves at once. */
      startAfterSeconds?: number;
      /** The bearing the orbit starts from; a per-instance placement phase replaces it. */
      initialPhaseDegrees?: number;
      /** Orbit the enemy's owner instead of the arena centre; requires an owner. */
      center?: "owner";
    }>
  | Readonly<{
      kind: "wander";
      speedTilesPerSecond: number;
      retargetSeconds: number;
      radiusTiles: number;
    }>
  | Readonly<{ kind: "square-orbit"; speedTilesPerSecond: number }>
  | Readonly<{
      kind: "square-loop";
      speedFromInitialOwnerDistancePerSecond: number;
      startAfterSeconds: number;
      firstTurnAfterSeconds: number;
      turnIntervalSeconds: number;
    }>
  | Readonly<{
      kind: "chase-return-cycle";
      leadInSeconds: number;
      chaseSeconds: number;
      returnSeconds: number;
      stopSeconds: number;
      chaseSpeedTilesPerSecond: number;
      chaseWithinTiles: number;
    }>
  | Readonly<{
      kind: "drift-rest-orbit-cycle";
      driftSpeedTilesPerSecond: number;
      driftSeconds: number;
      restSeconds: number;
      orbitSeconds: number;
      orbitDegreesPerSecond: number;
      direction: "cw" | "ccw";
      orbitRadiusTiles: number;
      /** Waits this long at its spawn position before the drift; absent means it drifts at once. */
      holdSeconds?: number;
    }>
  | Readonly<{
      kind: "waypoint-loop";
      speedTilesPerSecond: number;
      /** Corners of a closed path, relative to the spawn position, which is its first and last corner. */
      offsetsTiles: readonly Vector2[];
    }>;

export function validateMovement(value: unknown, path: string): AuthoredMovement {
  const movement = record(value, path);
  if (movement.kind !== "orbit") {
    if (movement.kind !== "square-loop" && movement.startAfterSeconds !== undefined)
      reject(`${path}.startAfterSeconds`, 'must only be present when kind is "orbit"');
    if (movement.initialPhaseDegrees !== undefined)
      reject(`${path}.initialPhaseDegrees`, 'must only be present when kind is "orbit"');
    if (movement.center !== undefined)
      reject(`${path}.center`, 'must only be present when kind is "orbit"');
  }
  if (movement.kind !== "chase" && movement.stopWithinTiles !== undefined)
    reject(`${path}.stopWithinTiles`, 'must only be present when kind is "chase"');
  if (movement.kind === "chase") {
    return Object.freeze({
      kind: "chase",
      speedTilesPerSecond: positiveNumber(
        movement.speedTilesPerSecond,
        `${path}.speedTilesPerSecond`,
      ),
      ...optionalField(movement, "stopWithinTiles", path, nonnegativeNumber),
    });
  }
  if (movement.kind === "stationary") return Object.freeze({ kind: "stationary" });
  if (movement.kind === "move-to-point") {
    if (movement.target !== "arena-center")
      reject(`${path}.target`, 'must be "arena-center"');
    return Object.freeze({
      kind: "move-to-point",
      target: "arena-center",
      speedTilesPerSecond: positiveNumber(
        movement.speedTilesPerSecond,
        `${path}.speedTilesPerSecond`,
      ),
    });
  }
  if (movement.kind === "orbit") {
    const radiusTiles = positiveNumber(movement.radiusTiles, `${path}.radiusTiles`);
    const degreesPerSecond = positiveNumber(
      movement.degreesPerSecond,
      `${path}.degreesPerSecond`,
    );
    const approachSpeedTilesPerSecond = positiveNumber(
      movement.approachSpeedTilesPerSecond,
      `${path}.approachSpeedTilesPerSecond`,
    );
    if (movement.direction !== "cw" && movement.direction !== "ccw")
      reject(`${path}.direction`, 'must be "cw" or "ccw"');
    if (movement.center !== undefined && movement.center !== "owner")
      reject(`${path}.center`, 'must be "owner" when present');
    return Object.freeze({
      kind: "orbit",
      radiusTiles,
      degreesPerSecond,
      direction: movement.direction,
      approachSpeedTilesPerSecond,
      ...optionalField(movement, "startAfterSeconds", path, nonnegativeNumber),
      ...optionalField(movement, "initialPhaseDegrees", path, finiteNumber),
      ...(movement.center === undefined ? {} : { center: "owner" as const }),
    });
  }
  if (movement.kind === "square-orbit") {
    return Object.freeze({
      kind: "square-orbit",
      speedTilesPerSecond: positiveNumber(
        movement.speedTilesPerSecond,
        `${path}.speedTilesPerSecond`,
      ),
    });
  }
  if (movement.kind === "square-loop") {
    const startAfterSeconds = nonnegativeNumber(
      movement.startAfterSeconds,
      `${path}.startAfterSeconds`,
    );
    const firstTurnAfterSeconds = positiveNumber(
      movement.firstTurnAfterSeconds,
      `${path}.firstTurnAfterSeconds`,
    );
    if (firstTurnAfterSeconds <= startAfterSeconds)
      reject(
        `${path}.firstTurnAfterSeconds`,
        "must be after movement starts",
      );
    return Object.freeze({
      kind: "square-loop",
      speedFromInitialOwnerDistancePerSecond: positiveNumber(
        movement.speedFromInitialOwnerDistancePerSecond,
        `${path}.speedFromInitialOwnerDistancePerSecond`,
      ),
      startAfterSeconds,
      firstTurnAfterSeconds,
      turnIntervalSeconds: positiveNumber(
        movement.turnIntervalSeconds,
        `${path}.turnIntervalSeconds`,
      ),
    });
  }
  if (movement.kind === "chase-return-cycle") {
    return Object.freeze({
      kind: "chase-return-cycle",
      leadInSeconds: positiveNumber(movement.leadInSeconds, `${path}.leadInSeconds`),
      chaseSeconds: positiveNumber(movement.chaseSeconds, `${path}.chaseSeconds`),
      returnSeconds: positiveNumber(movement.returnSeconds, `${path}.returnSeconds`),
      stopSeconds: positiveNumber(movement.stopSeconds, `${path}.stopSeconds`),
      chaseSpeedTilesPerSecond: positiveNumber(
        movement.chaseSpeedTilesPerSecond,
        `${path}.chaseSpeedTilesPerSecond`,
      ),
      chaseWithinTiles: positiveNumber(
        movement.chaseWithinTiles,
        `${path}.chaseWithinTiles`,
      ),
    });
  }
  if (movement.kind === "drift-rest-orbit-cycle") {
    if (movement.direction !== "cw" && movement.direction !== "ccw")
      reject(`${path}.direction`, 'must be "cw" or "ccw"');
    return Object.freeze({
      kind: "drift-rest-orbit-cycle",
      driftSpeedTilesPerSecond: positiveNumber(
        movement.driftSpeedTilesPerSecond,
        `${path}.driftSpeedTilesPerSecond`,
      ),
      driftSeconds: positiveNumber(movement.driftSeconds, `${path}.driftSeconds`),
      restSeconds: nonnegativeNumber(movement.restSeconds, `${path}.restSeconds`),
      orbitSeconds: positiveNumber(movement.orbitSeconds, `${path}.orbitSeconds`),
      orbitDegreesPerSecond: positiveNumber(
        movement.orbitDegreesPerSecond,
        `${path}.orbitDegreesPerSecond`,
      ),
      direction: movement.direction,
      orbitRadiusTiles: positiveNumber(
        movement.orbitRadiusTiles,
        `${path}.orbitRadiusTiles`,
      ),
      ...optionalField(movement, "holdSeconds", path, nonnegativeNumber),
    });
  }
  if (movement.kind === "waypoint-loop") {
    const offsetsPath = `${path}.offsetsTiles`;
    const offsetsReason = "must be a nonempty array of points";
    const offsetsTiles = frozenList(
      movement.offsetsTiles,
      offsetsPath,
      offsetsReason,
      offsetsReason,
      readPoint,
    );
    if (!offsetsTiles.some((offset) => offset.x !== 0 || offset.y !== 0))
      reject(offsetsPath, "must leave the spawn position");
    return Object.freeze({
      kind: "waypoint-loop",
      speedTilesPerSecond: positiveNumber(
        movement.speedTilesPerSecond,
        `${path}.speedTilesPerSecond`,
      ),
      offsetsTiles,
    });
  }
  if (movement.kind === "wander") {
    return Object.freeze({
      kind: "wander",
      speedTilesPerSecond: positiveNumber(
        movement.speedTilesPerSecond,
        `${path}.speedTilesPerSecond`,
      ),
      retargetSeconds: positiveNumber(
        movement.retargetSeconds,
        `${path}.retargetSeconds`,
      ),
      radiusTiles: positiveNumber(movement.radiusTiles, `${path}.radiusTiles`),
    });
  }
  reject(
    `${path}.kind`,
    'must be "chase", "stationary", "move-to-point", "orbit", "wander", "square-orbit", "square-loop", "chase-return-cycle", "drift-rest-orbit-cycle" or "waypoint-loop"',
  );
}
