import {
  finiteNumber,
  frozenList,
  optionalField,
  positiveNumber,
  record,
  reject,
  text,
} from "./primitives";

export type AuthoredAppearanceTemplate =
  | Readonly<{
      kind: "pixels";
      widthPixels: number;
      heightPixels: number;
      rows: readonly string[];
    }>
  | Readonly<{
      kind: "bomb";
      frameOuterPixels: readonly number[];
      borderPixels: number;
    }>;

export type AuthoredAppearance = Readonly<{
  id: string;
  templateId: string;
  palette: Readonly<Record<string, string>>;
  bodyColor?: string;
  source: string;
  sourceUpscale: number;
  /** Native sprite pixels per tile: the catalogue's value unless the appearance authors its own. */
  pixelsPerTile: number;
  /** Clockwise turn from the shard heading to the sprite and to the hitbox taken from it, degrees. */
  rotationOffsetDegrees?: number;
  /** False keeps the sprite upright on screen; only a harmless `staged` shot may use it. Default true. */
  rotatesWithHeading?: boolean;
  /** Colours the drawn sprite is multiplied by in turn, from the shard's birth. Drawing only. */
  tintCycle?: Readonly<{ secondsPerColor: number; colors: readonly string[] }>;
  /** One colour the sprite is multiplied by, chosen once per shard; drawing only. */
  tintChoices?: readonly string[];
  spinDegreesPerSecond?: number;
}>;

export type AuthoredAppearances = Readonly<{
  pixelsPerTile: number;
  templates: Readonly<Record<string, AuthoredAppearanceTemplate>>;
  appearances: Readonly<Record<string, AuthoredAppearance>>;
}>;

const expectedAppearanceCount = 167;
const expectedAppearanceTemplateCount = 69;

function positiveSafeInteger(value: unknown, path: string): number {
  const number = positiveNumber(value, path);
  if (!Number.isSafeInteger(number)) reject(path, "must be a safe integer");
  return number;
}

/**
 * `sourceUpscale` is optional and defaults to 1 so every downstream
 * consumer of `AuthoredAppearance` reads one field. When present it must be
 * a positive safe integer (P37).
 */
function optionalSourceUpscale(value: unknown, path: string): number {
  if (value === undefined) return 1;
  return positiveSafeInteger(value, path);
}

function colour(value: unknown, path: string): string {
  const colourText = text(value, path);
  if (!/^#[0-9a-fA-F]{6}$/.test(colourText))
    reject(path, "must be a #rrggbb colour");
  return colourText;
}

function validateTintCycle(value: unknown, path: string): NonNullable<AuthoredAppearance["tintCycle"]> {
  const cycle = record(value, path);
  const reason = "must be a nonempty array of colours";
  return Object.freeze({
    secondsPerColor: positiveNumber(cycle.secondsPerColor, `${path}.secondsPerColor`),
    colors: frozenList(cycle.colors, `${path}.colors`, reason, reason, colour),
  });
}

function validateSpin(value: unknown, path: string): number {
  const spin = finiteNumber(value, path);
  if (spin === 0) reject(path, "must not be 0: leave the field out for a still drawing");
  return spin;
}

function validateTintChoices(value: unknown, path: string): readonly string[] {
  const reason = "must be a nonempty array of colours";
  return frozenList(value, path, reason, reason, colour);
}

function validateAppearanceTemplate(
  value: unknown,
  path: string,
): AuthoredAppearanceTemplate {
  const template = record(value, path);
  const hasRows = "rows" in template;
  const hasBombFrames = "frameOuterPixels" in template;
  if (hasRows === hasBombFrames)
    reject(path, "must define exactly one of rows or frameOuterPixels");
  if (hasRows) {
    const widthPixels = positiveSafeInteger(
      template.widthPixels,
      `${path}.widthPixels`,
    );
    const heightPixels = positiveSafeInteger(
      template.heightPixels,
      `${path}.heightPixels`,
    );
    if (!Array.isArray(template.rows))
      reject(`${path}.rows`, "must be an array");
    if (template.rows.length !== heightPixels)
      reject(`${path}.rows`, "must have one row per height pixel");
    const rows = template.rows.map((row, index) => {
      const rowText = text(row, `${path}.rows[${index}]`);
      if (rowText.length !== widthPixels)
        reject(
          `${path}.rows[${index}]`,
          `must be exactly ${widthPixels} characters`,
        );
      if (/[^A-Za-z0-9.]/.test(rowText))
        reject(
          `${path}.rows[${index}]`,
          "must contain only palette letters, digits or transparent dots",
        );
      return rowText;
    });
    return Object.freeze({
      kind: "pixels" as const,
      widthPixels,
      heightPixels,
      rows: Object.freeze(rows),
    });
  }
  const frameOuterPixels = frozenList(
    template.frameOuterPixels,
    `${path}.frameOuterPixels`,
    "must be a nonempty array",
    "must be a nonempty array",
    positiveSafeInteger,
  );
  const borderPixels = positiveSafeInteger(
    template.borderPixels,
    `${path}.borderPixels`,
  );
  if (frameOuterPixels.some((outer) => borderPixels * 2 >= outer))
    reject(
      `${path}.borderPixels`,
      "must leave a positive interior in every frame",
    );
  return Object.freeze({
    kind: "bomb" as const,
    frameOuterPixels,
    borderPixels,
  });
}

export function validateAppearances(value: unknown): AuthoredAppearances {
  const data = record(value, "appearances");
  const pixelsPerTile = positiveNumber(
    data.pixelsPerTile,
    "appearances.pixelsPerTile",
  );
  const templatesRecord = record(data.templates, "appearances.templates");
  const templates = Object.freeze(
    Object.fromEntries(
      Object.entries(templatesRecord).map(([id, template]) => [
        id,
        validateAppearanceTemplate(template, `appearances.templates.${id}`),
      ]),
    ),
  );
  const templateIds = Object.keys(templates);
  if (templateIds.length !== expectedAppearanceTemplateCount)
    reject(
      "appearances.templates",
      `must define exactly ${expectedAppearanceTemplateCount} templates`,
    );

  const appearancesRecord = record(data.appearances, "appearances.appearances");
  const appearances = Object.freeze(
    Object.fromEntries(
      Object.entries(appearancesRecord).map(([id, value]) => {
        const path = `appearances.appearances.${id}`;
        const appearance = record(value, path);
        const templateId = text(appearance.template, `${path}.template`);
        const template = templates[templateId];
        if (!template)
          reject(`${path}.template`, "must name a defined template");
        const paletteRecord = record(appearance.palette, `${path}.palette`);
        const palette = Object.freeze(
          Object.fromEntries(
            Object.entries(paletteRecord).map(([key, colourValue]) => {
              if (!/^[A-Za-z0-9]$/.test(key))
                reject(`${path}.palette.${key}`, "must be a single letter or digit");
              return [key, colour(colourValue, `${path}.palette.${key}`)];
            }),
          ),
        );
        if (Object.keys(palette).length === 0)
          reject(`${path}.palette`, "must define at least one colour");
        const source = text(appearance.source, `${path}.source`);
        const sourceUpscale = optionalSourceUpscale(
          appearance.sourceUpscale,
          `${path}.sourceUpscale`,
        );
        const ownPixelsPerTile =
          appearance.pixelsPerTile === undefined
            ? pixelsPerTile
            : positiveNumber(appearance.pixelsPerTile, `${path}.pixelsPerTile`);
        const rotationOffsetDegrees =
          appearance.rotationOffsetDegrees === undefined
            ? undefined
            : finiteNumber(
                appearance.rotationOffsetDegrees,
                `${path}.rotationOffsetDegrees`,
              );
        if (
          appearance.rotatesWithHeading !== undefined &&
          typeof appearance.rotatesWithHeading !== "boolean"
        )
          reject(`${path}.rotatesWithHeading`, "must be a boolean");
        const rotationFields = {
          ...(rotationOffsetDegrees === undefined ? {} : { rotationOffsetDegrees }),
          ...(appearance.rotatesWithHeading === undefined
            ? {}
            : { rotatesWithHeading: appearance.rotatesWithHeading }),
          ...optionalField(appearance, "tintCycle", path, validateTintCycle),
          ...optionalField(appearance, "tintChoices", path, validateTintChoices),
          ...optionalField(appearance, "spinDegreesPerSecond", path, validateSpin),
        };
        if (template.kind === "pixels") {
          for (const [rowIndex, row] of template.rows.entries()) {
            for (const [columnIndex, character] of [...row].entries()) {
              if (character !== "." && !(character in palette))
                reject(
                  `${path}.palette`,
                  `is missing colour ${character} used at ${templateId}.rows[${rowIndex}][${columnIndex}]`,
                );
            }
          }
          return [
            id,
            Object.freeze({
              id,
              templateId,
              palette,
              source,
              sourceUpscale,
              pixelsPerTile: ownPixelsPerTile,
              ...rotationFields,
            }),
          ];
        }
        if (!("A" in palette) || !("B" in palette))
          reject(`${path}.palette`, "bomb appearances require A and B colours");
        if (!("bodyColor" in appearance))
          reject(`${path}.bodyColor`, "bomb appearances require a body colour");
        const bodyColor = colour(appearance.bodyColor, `${path}.bodyColor`);
        return [
          id,
          Object.freeze({
            id,
            templateId,
            palette,
            source,
            sourceUpscale,
            pixelsPerTile: ownPixelsPerTile,
            bodyColor,
            ...rotationFields,
          }),
        ];
      }),
    ),
  );
  if (Object.keys(appearances).length !== expectedAppearanceCount)
    reject(
      "appearances.appearances",
      `must define exactly ${expectedAppearanceCount} appearances`,
    );
  return Object.freeze({ pixelsPerTile, templates, appearances });
}
