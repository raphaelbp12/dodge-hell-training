import { PALADIN_DERIVED_STATS } from "../stats";
import { nonnegativeNumber, positiveNumber, record, reject } from "./primitives";

export type AuthoredMovement =
  | Readonly<{ kind: "chase"; speedTilesPerSecond: number }>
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
    }>;

const degreesToRadiansLocal = (degrees: number): number =>
  (degrees * Math.PI) / 180;

export function validateMovement(value: unknown, path: string): AuthoredMovement {
  const movement = record(value, path);
  if (movement.kind === "chase") {
    return Object.freeze({
      kind: "chase",
      speedTilesPerSecond: positiveNumber(
        movement.speedTilesPerSecond,
        `${path}.speedTilesPerSecond`,
      ),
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
    const tangentialSpeedTilesPerSecond =
      radiusTiles * degreesToRadiansLocal(degreesPerSecond);
    if (
      tangentialSpeedTilesPerSecond >= PALADIN_DERIVED_STATS.speedTilesPerSecond
    )
      reject(
        `${path}`,
        "orbit tangential speed must stay below the Paladin's",
      );
    return Object.freeze({
      kind: "orbit",
      radiusTiles,
      degreesPerSecond,
      direction: movement.direction,
      approachSpeedTilesPerSecond,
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
    'must be "chase", "stationary", "move-to-point", "orbit" or "wander"',
  );
}
