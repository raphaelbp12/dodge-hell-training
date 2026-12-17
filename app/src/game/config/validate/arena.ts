import type {
  Arena,
  ArenaShape,
  HazardBand,
  TerrainRegion,
} from "../../models";
import {
  finiteNumber,
  isRecord,
  positiveNumber,
  readPoint,
  record,
  reject,
} from "./primitives";

function validateTerrainRegion(value: unknown, path: string): TerrainRegion {
  const region = record(value, path);
  if (region.shape === "diamond") {
    return Object.freeze({
      shape: "diamond" as const,
      halfDiagonalTiles: positiveNumber(
        region.halfDiagonalTiles,
        `${path}.halfDiagonalTiles`,
      ),
    });
  }
  if (region.shape === "annulus") {
    const innerRadiusTiles = finiteNumber(
      region.innerRadiusTiles,
      `${path}.innerRadiusTiles`,
    );
    const outerRadiusTiles = finiteNumber(
      region.outerRadiusTiles,
      `${path}.outerRadiusTiles`,
    );
    if (innerRadiusTiles < 0)
      reject(`${path}.innerRadiusTiles`, "must be nonnegative");
    if (!(innerRadiusTiles < outerRadiusTiles))
      reject(
        `${path}.outerRadiusTiles`,
        "must be strictly greater than innerRadiusTiles",
      );
    return Object.freeze({
      shape: "annulus" as const,
      innerRadiusTiles,
      outerRadiusTiles,
    });
  }
  reject(`${path}.shape`, 'must be "diamond" or "annulus"');
}

/** An arena shape's inradius: the distance from centre to its nearest wall. */
function arenaShapeInradiusTiles(shape: ArenaShape): number {
  if (shape.kind === "square") return shape.halfWidthTiles;
  if (shape.kind === "rectangle")
    return Math.min(shape.halfWidthTiles, shape.halfHeightTiles);
  return shape.kind === "circle"
    ? shape.radiusTiles
    : Math.min(shape.flatHalfWidthTiles, shape.cornerSumTiles * Math.SQRT1_2);
}

function validateHazard(
  value: unknown,
  path: string,
  shape: ArenaShape,
): HazardBand {
  const hazard = record(value, path);
  if (hazard.kind !== "honey") reject(`${path}.kind`, 'must be "honey"');
  const region = validateTerrainRegion(hazard.region, `${path}.region`);
  if (
    region.shape === "annulus" &&
    region.outerRadiusTiles > arenaShapeInradiusTiles(shape)
  )
    reject(
      `${path}.region.outerRadiusTiles`,
      "must not exceed the arena's own inradius",
    );
  return Object.freeze({ kind: "honey" as const, region });
}

function validateHazards(
  value: unknown,
  path: string,
  shape: ArenaShape,
): readonly HazardBand[] {
  if (!Array.isArray(value)) reject(path, "must be an array of hazards");
  return Object.freeze(
    value.map((hazard, index) =>
      validateHazard(hazard, `${path}[${index}]`, shape),
    ),
  );
}

function validateArenaEntry(value: unknown, path: string): Arena {
  if (!isRecord(value)) reject(path, "must be an object");
  const centerTiles = readPoint(value.centerTiles, `${path}.centerTiles`);
  let shape: ArenaShape;
  if (value.kind === "circle") {
    const radiusTiles = finiteNumber(value.radiusTiles, `${path}.radiusTiles`);
    if (radiusTiles <= 0)
      reject(`${path}.radiusTiles`, "must be a positive number of tiles");
    shape = Object.freeze({ kind: "circle" as const, centerTiles, radiusTiles });
  } else if (value.kind === "octagon") {
    const flatHalfWidthTiles = finiteNumber(
      value.flatHalfWidthTiles,
      `${path}.flatHalfWidthTiles`,
    );
    if (flatHalfWidthTiles <= 0)
      reject(
        `${path}.flatHalfWidthTiles`,
        "must be a positive number of tiles",
      );
    const cornerSumTiles = finiteNumber(
      value.cornerSumTiles,
      `${path}.cornerSumTiles`,
    );
    if (
      cornerSumTiles <= flatHalfWidthTiles ||
      cornerSumTiles >= 2 * flatHalfWidthTiles
    )
      reject(
        `${path}.cornerSumTiles`,
        "must exceed flatHalfWidthTiles and stay below twice it",
      );
    shape = Object.freeze({
      kind: "octagon" as const,
      centerTiles,
      flatHalfWidthTiles,
      cornerSumTiles,
    });
  } else if (value.kind === "square") {
    const halfWidthTiles = finiteNumber(
      value.halfWidthTiles,
      `${path}.halfWidthTiles`,
    );
    if (halfWidthTiles <= 0)
      reject(`${path}.halfWidthTiles`, "must be a positive number of tiles");
    shape = Object.freeze({ kind: "square" as const, centerTiles, halfWidthTiles });
  } else if (value.kind === "rectangle") {
    const halfWidthTiles = finiteNumber(
      value.halfWidthTiles,
      `${path}.halfWidthTiles`,
    );
    if (halfWidthTiles <= 0)
      reject(`${path}.halfWidthTiles`, "must be a positive number of tiles");
    const halfHeightTiles = finiteNumber(
      value.halfHeightTiles,
      `${path}.halfHeightTiles`,
    );
    if (halfHeightTiles <= 0)
      reject(`${path}.halfHeightTiles`, "must be a positive number of tiles");
    shape = Object.freeze({
      kind: "rectangle" as const,
      centerTiles,
      halfWidthTiles,
      halfHeightTiles,
    });
  } else {
    reject(
      `${path}.kind`,
      'must be "circle", "octagon", "square" or "rectangle"',
    );
  }
  const hazards = validateHazards(value.hazards, `${path}.hazards`, shape);
  return Object.freeze({ shape, hazards });
}

export function validateArenaMap(value: unknown): Readonly<Record<string, Arena>> {
  if (!isRecord(value)) reject("arena", "must be an object");
  const arenas = isRecord(value.arenas) ? value.arenas : undefined;
  if (!arenas) reject("arena.arenas", "must be an object of named arenas");
  const ids = Object.keys(arenas);
  if (ids.length === 0) reject("arena.arenas", "must define at least one arena");
  return Object.freeze(
    Object.fromEntries(
      ids.map((id) => [id, validateArenaEntry(arenas[id], `arena.arenas.${id}`)]),
    ),
  );
}
